import { useCallback, useEffect, useRef, useState } from "react";
import type { Conversation, Folder, ModeId } from "../types";
import { storage } from "../lib/storage";
import { createId } from "../lib/utils";
import { attachmentStore } from "../lib/attachments";

const attachmentIds = (list: Conversation[]) => list.flatMap((c) => c.messages.flatMap((m) => (m.attachments ?? []).map((a) => a.id)));

/**
 * Holds every conversation (and folder) in memory and saves them to localStorage.
 * A "new chat" is just activeId = null; the conversation is created
 * when the first message is sent, so empty chats never pile up.
 */
export function useConversations(onSaveError: () => void) {
  const [conversations, setConversations] = useState<Conversation[]>(() => storage.loadConversations());
  const [folders, setFolders] = useState<Folder[]>(() => storage.loadFolders());
  const [activeId, setActiveId] = useState<string | null>(() => {
    const saved = storage.loadActiveId();
    return saved && storage.loadConversations().some((c) => c.id === saved) ? saved : null;
  });

  const onSaveErrorRef = useRef(onSaveError);
  onSaveErrorRef.current = onSaveError;

  // Save (debounced so streaming doesn't write on every chunk).
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!storage.saveConversations(conversations)) onSaveErrorRef.current();
    }, 400);
    return () => clearTimeout(timer);
  }, [conversations]);

  useEffect(() => {
    storage.saveFolders(folders);
  }, [folders]);

  useEffect(() => {
    storage.saveActiveId(activeId);
  }, [activeId]);

  const active = conversations.find((c) => c.id === activeId) ?? null;

  const createConversation = useCallback((mode: ModeId, title: string, extra: Partial<Conversation> = {}): string => {
    const now = Date.now();
    const conversation: Conversation = { id: createId(), title, mode, messages: [], createdAt: now, updatedAt: now, ...extra };
    setConversations((list) => [conversation, ...list]);
    setActiveId(conversation.id);
    return conversation.id;
  }, []);

  const updateConversation = useCallback((id: string, updater: (c: Conversation) => Conversation) => {
    setConversations((list) => list.map((c) => (c.id === id ? updater(c) : c)));
  }, []);

  /** Rename by the user: locks the title so auto-titles never replace it. */
  const renameConversation = useCallback(
    (id: string, title: string) => {
      const clean = title.trim().slice(0, 80);
      if (clean) updateConversation(id, (c) => ({ ...c, title: clean, titleLocked: true }));
    },
    [updateConversation],
  );

  /** Title from Gemini: only applied if the user hasn't renamed the chat. */
  const setAutoTitle = useCallback(
    (id: string, title: string) => updateConversation(id, (c) => (c.titleLocked ? c : { ...c, title: title.slice(0, 80) })),
    [updateConversation],
  );

  const setConversationMode = useCallback(
    (id: string, mode: ModeId) => updateConversation(id, (c) => ({ ...c, mode })),
    [updateConversation],
  );

  const deleteConversation = useCallback(
    (id: string) => {
      const target = conversations.find((c) => c.id === id);
      if (target) void attachmentStore.remove(attachmentIds([target])).catch(() => {});
      setConversations((list) => list.filter((c) => c.id !== id));
      setActiveId((current) => (current === id ? null : current));
    },
    [conversations],
  );

  const togglePin = useCallback(
    (id: string) => updateConversation(id, (c) => ({ ...c, pinned: !c.pinned })),
    [updateConversation],
  );

  /** Adds conversations from a backup. Returns how many were new. Existing ids are skipped. */
  const importConversations = useCallback(
    (incoming: Conversation[]): number => {
      const known = new Set(conversations.map((c) => c.id));
      const fresh = incoming.filter((c) => !known.has(c.id));
      if (fresh.length > 0) setConversations((list) => [...fresh.filter((c) => !list.some((x) => x.id === c.id)), ...list]);
      return fresh.length;
    },
    [conversations],
  );

  const clearAll = useCallback(() => {
    void attachmentStore.clear().catch(() => {});
    setConversations([]);
    setActiveId(null);
  }, []);

  // ---------- Folders ----------

  const createFolder = useCallback((name: string): string => {
    const folder: Folder = { id: createId(), name: name.trim().slice(0, 40) || "New folder", createdAt: Date.now() };
    setFolders((list) => [...list, folder]);
    return folder.id;
  }, []);

  const renameFolder = useCallback((id: string, name: string) => {
    const clean = name.trim().slice(0, 40);
    if (clean) setFolders((list) => list.map((f) => (f.id === id ? { ...f, name: clean } : f)));
  }, []);

  /** Deletes the folder only; its chats move back to the main list. */
  const deleteFolder = useCallback((id: string) => {
    setFolders((list) => list.filter((f) => f.id !== id));
    setConversations((list) => list.map((c) => (c.folderId === id ? { ...c, folderId: null } : c)));
  }, []);

  const moveToFolder = useCallback(
    (conversationId: string, folderId: string | null) => updateConversation(conversationId, (c) => ({ ...c, folderId })),
    [updateConversation],
  );

  return {
    conversations,
    folders,
    active,
    activeId,
    setActiveId,
    createConversation,
    updateConversation,
    renameConversation,
    setAutoTitle,
    setConversationMode,
    deleteConversation,
    togglePin,
    importConversations,
    clearAll,
    createFolder,
    renameFolder,
    deleteFolder,
    moveToFolder,
  };
}

export type ConversationStore = ReturnType<typeof useConversations>;
