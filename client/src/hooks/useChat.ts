import { useCallback, useMemo, useRef, useState } from "react";
import type { AttachmentMeta, ChatRequestBody, Message, ModeId, ServerLimits, Settings } from "../types";
import { ChatError, fetchAssist, generateImage as requestImage, streamChat } from "../lib/api";
import { attachmentStore, type ProcessedFile } from "../lib/attachments";
import { createId, makeTitle } from "../lib/utils";
import { localTimeString } from "../lib/characterLife";
import { pickSticker } from "../lib/fun";
import type { ConversationStore } from "./useConversations";

export const FALLBACK_LIMITS: ServerLimits = {
  maxMessageChars: 12_000,
  maxMessages: 60,
  maxTotalChars: 120_000,
  maxCustomInstructionChars: 4_000,
  maxAttachmentsPerMessage: 4,
  maxAttachmentBytes: 7 * 1024 * 1024,
  maxTextAttachmentBytes: 1024 * 1024,
  maxRequestAttachmentBytes: 18 * 1024 * 1024,
};

/** Removes the branch list from a message (stored tails never contain their own list). */
function stripHead(tail: Message[]): Message[] {
  if (tail.length === 0) return tail;
  const [head, ...rest] = tail;
  const { branchSet: _unused, ...plain } = head;
  return [plain, ...rest];
}

/**
 * Starts a new branch at `index`: the current messages from there on are saved,
 * and `newHead` becomes the visible message (with the branch list on it).
 */
export function forkAt(messages: Message[], index: number, newHead: Message): Message[] {
  const oldHead = messages[index];
  const set = oldHead?.branchSet ?? { tails: [[]], active: 0 };
  const tails = [...set.tails];
  tails[set.active] = stripHead(messages.slice(index));
  tails.push([]);
  return [...messages.slice(0, index), { ...newHead, branchSet: { tails, active: tails.length - 1 } }];
}

/** Shows another saved branch at `index` (the current one is saved first). */
export function switchBranchAt(messages: Message[], index: number, to: number): Message[] {
  const head = messages[index];
  const set = head?.branchSet;
  if (!set || to < 0 || to >= set.tails.length || to === set.active || set.tails[to].length === 0) return messages;
  const tails = [...set.tails];
  tails[set.active] = stripHead(messages.slice(index));
  const next = tails[to];
  tails[to] = [];
  return [...messages.slice(0, index), { ...next[0], branchSet: { tails, active: to } }, ...next.slice(1)];
}

/** Only the files from the most recent messages are re-sent, to keep requests small. */
const MESSAGES_WITH_FILES_TO_SEND = 3;

/**
 * Picks the most recent messages that fit inside the server limits
 * (older context is dropped first) and loads their attachments from IndexedDB.
 */
async function buildHistory(messages: Message[], limits: ServerLimits): Promise<ChatRequestBody["messages"]> {
  const usable = messages.filter((m) => m.status !== "error" && (m.content.trim().length > 0 || m.attachments?.length));
  const picked: Message[] = [];
  let chars = 0;
  for (let i = usable.length - 1; i >= 0; i--) {
    const m = usable[i];
    if (picked.length >= limits.maxMessages || chars + m.content.length > limits.maxTotalChars) break;
    picked.unshift(m);
    chars += m.content.length;
  }
  while (picked.length > 0 && picked[0].role !== "user") picked.shift();

  // Decide which messages still send their real files.
  const withFiles = picked.filter((m) => m.role === "user" && m.attachments?.length).slice(-MESSAGES_WITH_FILES_TO_SEND);
  let budget = limits.maxRequestAttachmentBytes;

  const result: ChatRequestBody["messages"] = [];
  // Walk newest -> oldest so the newest files get the size budget first.
  for (const m of [...picked].reverse()) {
    let content = m.content;
    let attachments: ChatRequestBody["messages"][number]["attachments"];
    if (m.attachments?.length) {
      const sendFiles = withFiles.includes(m);
      const loaded: NonNullable<typeof attachments> = [];
      const missing: string[] = [];
      for (const meta of m.attachments) {
        const stored = sendFiles ? await attachmentStore.get(meta.id).catch(() => undefined) : undefined;
        if (stored && stored.data.length * 0.75 <= budget) {
          loaded.push({ name: meta.name, mimeType: stored.mimeType, data: stored.data });
          budget -= stored.data.length * 0.75;
        } else {
          missing.push(meta.name);
        }
      }
      if (loaded.length) attachments = loaded;
      if (missing.length) content = `${content}\n\n[Earlier attached: ${missing.join(", ")}]`.trim();
    }
    result.unshift({ role: m.role, content, ...(attachments ? { attachments } : {}) });
  }
  return result;
}

interface Options {
  store: ConversationStore;
  settings: Settings;
  limits: ServerLimits;
  draftMode: ModeId;
  /** Called on reply finished / error, e.g. for sound effects and friendship points */
  onEvent?: (event: "receive" | "error") => void;
  /** New facts the user mentioned about themselves (memory) */
  onMemory?: (facts: string[]) => void;
}

/** Every Nth message you send, Orbit checks whether there's something worth remembering. */
const MEMORY_EVERY = 3;

export function useChat({ store, settings, limits, draftMode, onEvent, onMemory }: Options) {
  const [streamingConversationId, setStreamingConversationId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;
  const onMemoryRef = useRef(onMemory);
  onMemoryRef.current = onMemory;
  const { updateConversation, setAutoTitle } = store;

  const patchMessage = useCallback(
    (conversationId: string, messageId: string, patch: (m: Message) => Partial<Message>) => {
      updateConversation(conversationId, (c) => ({
        ...c,
        updatedAt: Date.now(),
        messages: c.messages.map((m) => (m.id === messageId ? { ...m, ...patch(m) } : m)),
      }));
    },
    [updateConversation],
  );

  /** Who answers: the current character, plus the duet partner if duet mode is on. */
  const speaker = useMemo<Pick<Message, "personality" | "duet">>(
    () =>
      settings.duetWith && settings.duetWith !== settings.personality
        ? { personality: settings.personality, duet: [settings.personality, settings.duetWith] }
        : { personality: settings.personality },
    [settings.personality, settings.duetWith],
  );

  const activePersona = settings.personas.find((p) => p.id === settings.activePersonaId) ?? settings.personas[0];

  /** After a reply: ask for a title (first exchange) and follow-up suggestions. */
  const runExtras = useCallback(
    (conversationId: string, history: Message[], assistantId: string, reply: string, isFirstExchange: boolean) => {
      const transcript = [...history.slice(-3), { role: "assistant" as const, content: reply }]
        .filter((m) => m.content.trim())
        .map((m) => ({ role: m.role, content: m.content }));
      if (settings.autoTitle && isFirstExchange) {
        void fetchAssist("title", transcript, settings.responseLanguage).then((r) => {
          if (r.title) setAutoTitle(conversationId, r.title);
        });
      }
      const userTurns = history.filter((m) => m.role === "user").length;
      if (settings.memoryEnabled && userTurns % MEMORY_EVERY === 1) {
        const userOnly = history.slice(-6).filter((m) => m.role === "user" && m.content.trim()).map((m) => ({ role: m.role, content: m.content }));
        if (userOnly.length) {
          void fetchAssist("memory", userOnly, settings.responseLanguage).then((r) => {
            if (r.facts?.length) onMemoryRef.current?.(r.facts);
          });
        }
      }
      if (settings.followups) {
        void fetchAssist("followups", transcript, settings.responseLanguage).then((r) => {
          if (r.followups?.length) patchMessage(conversationId, assistantId, () => ({ followups: r.followups }));
        });
      }
    },
    [patchMessage, setAutoTitle, settings.autoTitle, settings.followups, settings.responseLanguage, settings.memoryEnabled],
  );

  const run = useCallback(
    async (conversationId: string, history: Message[], assistantId: string, mode: ModeId, webSearch: boolean, adventure = false) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setStreamingConversationId(conversationId);
      let reply = "";

      try {
        const body: ChatRequestBody = {
          messages: await buildHistory(history, limits),
          mode,
          style: settings.chatStyle,
          personality: settings.personality,
          roleplay: settings.immersive,
          localTime: localTimeString(),
          ...(settings.personality === "mine" && settings.customCharacter
            ? { customPersonality: { name: settings.customCharacter.name.slice(0, 30) || "Buddy", description: settings.customCharacter.description.slice(0, 600) } }
            : {}),
          ...(settings.duetWith && settings.duetWith !== settings.personality ? { duetWith: settings.duetWith } : {}),
          ...(settings.memoryEnabled && settings.memory.length ? { userNotes: settings.memory.slice(0, 20).map((n) => n.slice(0, 200)) } : {}),
          language: settings.responseLanguage,
          webSearch,
          ...(adventure ? { adventure: true } : {}),
          ...(settings.model ? { model: settings.model } : {}),
          ...(mode === "custom" ? { customInstructions: (activePersona?.instructions ?? "").slice(0, limits.maxCustomInstructionChars) } : {}),
        };
        if (controller.signal.aborted) throw new DOMException("Aborted", "AbortError");

        const result = await streamChat(body, controller.signal, (text) => {
          reply += text;
          patchMessage(conversationId, assistantId, (m) => ({ content: m.content + text }));
        });
        const lastUser = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
        const sticker = settings.stickers && settings.avatar === "character" && !adventure ? pickSticker(lastUser) : undefined;
        patchMessage(conversationId, assistantId, (m): Partial<Message> => {
          if (m.content) return { status: "done", model: result.model, usage: result.usage, grounding: result.grounding, ...(sticker ? { sticker } : {}) };
          if (result.finishReason === "SAFETY") {
            return { status: "done", model: result.model, content: "_The response was blocked by Gemini's safety filters._" };
          }
          return { status: "error", error: { code: "EMPTY", message: "Gemini returned an empty response. Try regenerating." } };
        });
        if (reply.trim()) {
          onEventRef.current?.("receive");
          const userTurns = history.filter((m) => m.role === "user").length;
          runExtras(conversationId, history, assistantId, reply, userTurns === 1);
        }
      } catch (err) {
        if (controller.signal.aborted) {
          patchMessage(conversationId, assistantId, () => ({ status: "stopped" }));
        } else {
          const info =
            err instanceof ChatError
              ? { code: err.code, message: err.message }
              : { code: "ERROR", message: "Something unexpected went wrong." };
          patchMessage(conversationId, assistantId, () => ({ status: "error", error: info }));
          onEventRef.current?.("error");
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setStreamingConversationId(null);
      }
    },
    [limits, patchMessage, runExtras, activePersona, settings.model, settings.chatStyle, settings.personality, settings.immersive, settings.responseLanguage, settings.customCharacter, settings.duetWith, settings.memoryEnabled, settings.memory, settings.stickers, settings.avatar],
  );

  /** Sends a new message. Files are saved to IndexedDB first, then sent. */
  const send = useCallback(
    async (text: string, files: ProcessedFile[] = [], webSearch = settings.webSearch) => {
      const content = text.trim();
      if ((!content && files.length === 0) || abortRef.current) return;

      const metas: AttachmentMeta[] = [];
      for (const f of files) {
        try {
          await attachmentStore.put({ id: f.meta.id, mimeType: f.meta.mimeType, data: f.data });
          metas.push(f.meta);
        } catch {
          // Storage failed: skip this file rather than breaking the send.
        }
      }

      const existing = store.active;
      const mode = existing?.mode ?? draftMode;
      const title = makeTitle(content || files[0]?.meta.name || "New chat");
      const conversationId = existing?.id ?? store.createConversation(mode, title);
      const now = Date.now();
      const userMessage: Message = {
        id: createId(),
        role: "user",
        content,
        createdAt: now,
        mode,
        ...(metas.length ? { attachments: metas } : {}),
        ...(webSearch ? { webSearch: true } : {}),
      };
      const assistantMessage: Message = { id: createId(), role: "assistant", content: "", createdAt: now + 1, status: "streaming", mode, ...speaker };
      const history = [...(existing?.messages ?? []), userMessage];

      updateConversation(conversationId, (c) => ({
        ...c,
        updatedAt: now,
        title: c.messages.length === 0 && !c.titleLocked ? title : c.title,
        // Clear old follow-up suggestions once the user moves on.
        messages: [...c.messages.map((m) => (m.followups ? { ...m, followups: undefined } : m)), userMessage, assistantMessage],
      }));
      void run(conversationId, history, assistantMessage.id, mode, webSearch, !!existing?.adventure);
    },
    [draftMode, run, settings.webSearch, speaker, store, updateConversation],
  );

  /** Replaces the last assistant reply with a fresh one (also used for "Retry"). */
  const regenerate = useCallback(() => {
    const conversation = store.active;
    if (!conversation || abortRef.current) return;
    const lastIndex = conversation.messages.length - 1;
    const last = conversation.messages[lastIndex];
    const history = last?.role === "assistant" ? conversation.messages.slice(0, lastIndex) : conversation.messages;
    if (history.length === 0 || history[history.length - 1].role !== "user") return;

    const assistantMessage: Message = { id: createId(), role: "assistant", content: "", createdAt: Date.now(), status: "streaming", mode: conversation.mode, ...speaker };
    // The old reply is kept as a branch you can switch back to (‹ 1/2 ›).
    updateConversation(conversation.id, (c) => ({
      ...c,
      updatedAt: Date.now(),
      messages: last?.role === "assistant" ? forkAt(c.messages, lastIndex, assistantMessage) : [...history, assistantMessage],
    }));
    void run(conversation.id, history, assistantMessage.id, conversation.mode, !!history[history.length - 1].webSearch, !!conversation.adventure);
  }, [run, speaker, store.active, updateConversation]);

  /** Changes an earlier user message, drops everything after it, and asks again. */
  const editMessage = useCallback(
    (messageId: string, newContent: string) => {
      const conversation = store.active;
      const content = newContent.trim();
      if (!conversation || abortRef.current) return;
      const index = conversation.messages.findIndex((m) => m.id === messageId && m.role === "user");
      if (index < 0) return;
      const original = conversation.messages[index];
      if (!content && !original.attachments?.length) return;

      const now = Date.now();
      const { branchSet: _old, ...originalPlain } = original;
      const edited: Message = { ...originalPlain, id: createId(), content, createdAt: now };
      const history = [...conversation.messages.slice(0, index), edited];
      const assistantMessage: Message = { id: createId(), role: "assistant", content: "", createdAt: now + 1, status: "streaming", mode: conversation.mode, ...speaker };

      updateConversation(conversation.id, (c) => ({
        ...c,
        updatedAt: now,
        title: index === 0 && !c.titleLocked ? makeTitle(content) : c.title,
        // The old version (and its replies) is kept as a branch.
        messages: [...forkAt(c.messages, index, edited), assistantMessage],
      }));
      void run(conversation.id, history, assistantMessage.id, conversation.mode, !!original.webSearch, !!conversation.adventure);
    },
    [run, speaker, store.active, updateConversation],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  /** Shows another version of a message (‹ 1/2 ›). */
  const switchBranch = useCallback(
    (messageId: string, to: number) => {
      const conversation = store.active;
      if (!conversation || abortRef.current) return;
      const index = conversation.messages.findIndex((m) => m.id === messageId);
      if (index < 0) return;
      updateConversation(conversation.id, (c) => ({ ...c, messages: switchBranchAt(c.messages, index, to) }));
    },
    [store.active, updateConversation],
  );

  /** Starts a new text adventure chat. */
  const startAdventure = useCallback(
    (theme: string) => {
      if (abortRef.current) return;
      const now = Date.now();
      const content = theme ? `Start a new adventure: ${theme}` : "Start a new adventure in a surprising setting!";
      const conversationId = store.createConversation("creative", `🗺️ ${theme || "Adventure"}`.slice(0, 60), { adventure: true });
      const userMessage: Message = { id: createId(), role: "user", content, createdAt: now, mode: "creative" };
      const assistantMessage: Message = { id: createId(), role: "assistant", content: "", createdAt: now + 1, status: "streaming", mode: "creative", personality: settings.personality };
      updateConversation(conversationId, (c) => ({ ...c, titleLocked: true, messages: [userMessage, assistantMessage] }));
      void run(conversationId, [userMessage], assistantMessage.id, "creative", false, true);
    },
    [run, settings.personality, store, updateConversation],
  );

  /** "/image a pixel-art dragon": asks Gemini for a picture and shows it in the chat. */
  const generateImage = useCallback(
    async (prompt: string, aspectRatio?: string) => {
      const clean = prompt.trim();
      if (!clean || abortRef.current) return false;
      const existing = store.active;
      const mode = existing?.mode ?? draftMode;
      const conversationId = existing?.id ?? store.createConversation(mode, makeTitle(`🎨 ${clean}`));
      const now = Date.now();
      const userMessage: Message = { id: createId(), role: "user", content: `🎨 /image ${clean}`, createdAt: now, mode };
      const assistantId = createId();
      const assistantMessage: Message = { id: assistantId, role: "assistant", content: "", createdAt: now + 1, status: "streaming", mode, personality: settings.personality };
      updateConversation(conversationId, (c) => ({ ...c, updatedAt: now, messages: [...c.messages, userMessage, assistantMessage] }));

      const controller = new AbortController();
      abortRef.current = controller;
      setStreamingConversationId(conversationId);
      try {
        const result = await requestImage(clean, aspectRatio, controller.signal);
        const id = createId();
        await attachmentStore.put({ id, mimeType: result.image.mimeType, data: result.image.data });
        const meta: AttachmentMeta = {
          id,
          name: `nexus-image-${new Date(now).toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${result.image.mimeType.split("/")[1] ?? "png"}`,
          mimeType: result.image.mimeType,
          kind: "image",
          size: Math.round(result.image.data.length * 0.75),
        };
        patchMessage(conversationId, assistantId, () => ({
          status: "done",
          images: [meta],
          content: result.text ? result.text : `Here's your picture: *${clean.slice(0, 200)}*`,
        }));
        onEventRef.current?.("receive");
        return true;
      } catch (err) {
        if (controller.signal.aborted) patchMessage(conversationId, assistantId, () => ({ status: "stopped" }));
        else {
          const info = err instanceof ChatError ? { code: err.code, message: err.message } : { code: "ERROR", message: "Couldn't make the picture." };
          patchMessage(conversationId, assistantId, () => ({ status: "error", error: info }));
          onEventRef.current?.("error");
        }
        return false;
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setStreamingConversationId(null);
      }
    },
    [draftMode, patchMessage, settings.personality, store, updateConversation],
  );

  return {
    send,
    regenerate,
    editMessage,
    stop,
    switchBranch,
    startAdventure,
    generateImage,
    streamingConversationId,
    isStreaming: streamingConversationId !== null,
  };
}
