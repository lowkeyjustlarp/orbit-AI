import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, Download, FileText, Menu, SquarePen, Upload } from "lucide-react";
import type { Conversation, Message, ModeId, ServerLimits, Settings } from "../types";
import type { ProcessedFile } from "../lib/attachments";
import { getPersonality, getTheme, visiblePersonalities } from "../lib/appearance";
import { Mascot, type MascotMood } from "./Mascot";
import { ThemeEffects } from "./ThemeEffects";
import { MessageBubble } from "./MessageBubble";
import { WelcomeScreen } from "./WelcomeScreen";
import { Composer, type ComposerHandle } from "./Composer";
import { IconButton } from "./ui/IconButton";
import { getMode } from "../lib/modes";
import { cn, exportConversation } from "../lib/utils";
import { reactionFor, timeLine, isLateNight, userTextBefore } from "../lib/characterLife";
import { playBlip } from "../lib/sounds";
import { Companion } from "./Companion";
import { SeasonEffects } from "./SeasonEffects";
import type { Season } from "../lib/fun";
import { tr } from "../lib/i18n";

interface Props {
  conversation: Conversation | null;
  mode: ModeId;
  onModeChange: (mode: ModeId) => void;
  settings: Settings;
  onSettingsChange: (patch: Partial<Settings>) => void;
  limits: ServerLimits;
  onSend: (text: string, files: ProcessedFile[]) => void;
  onEdit: (messageId: string, content: string) => void;
  onCommand: (name: string, arg?: string) => boolean;
  onStop: () => void;
  onRegenerate: () => void;
  onNewChat: () => void;
  onOpenSidebar: () => void;
  onOpenSettings: () => void;
  onPoke?: () => void;
  /** Open the character collection */
  onOpenCharacters?: () => void;
  onImage: (prompt: string) => void;
  imageEnabled: boolean;
  onSwitchBranch: (messageId: string, to: number) => void;
  onShare: (message: Message) => void;
  onVoiceMode: () => void;
  onManagePrompts: () => void;
  streak: number;
  season: Season;
  /** "12 of 50 messages left today" (when the server has a daily limit) */
  quotaNote?: string | null;
  isStreaming: boolean;
  serverNotice: string | null;
}

function ExportMenu({ conversation }: { conversation: Conversation }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <IconButton label={tr("Export conversation")} onClick={() => setOpen((o) => !o)} active={open}>
        <Download className="size-4" />
      </IconButton>
      {open && (
        <div className="animate-fade-up absolute right-0 z-30 mt-2 w-48 rounded-xl border border-line bg-surface p-1 shadow-2xl">
          {(["md", "txt"] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => {
                exportConversation(conversation, fmt);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-fg hover:bg-surface-2"
            >
              <FileText className="size-4 text-muted" />
              {fmt === "md" ? "Markdown (.md)" : "Plain text (.txt)"}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setTimeout(() => window.print(), 50);
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-fg hover:bg-surface-2"
          >
            <FileText className="size-4 text-muted" />
            PDF (print / save)
          </button>
        </div>
      )}
    </div>
  );
}

export function ChatView(props: Props) {
  const { conversation, mode, isStreaming } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<ComposerHandle>(null);
  const pinnedRef = useRef(true); // true while the user is at (or near) the bottom
  const [showJump, setShowJump] = useState(false);

  const messages = conversation?.messages ?? [];
  const lastMessage = messages[messages.length - 1];
  const contentSignature = `${messages.length}:${lastMessage?.content.length ?? 0}:${lastMessage?.status ?? ""}`;

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    pinnedRef.current = distance < 80;
    setShowJump(distance > 300);
  };

  // Jump to the bottom when switching conversations.
  useLayoutEffect(() => {
    pinnedRef.current = true;
    scrollToBottom();
    setShowJump(false);
  }, [conversation?.id, scrollToBottom]);

  // Follow new content only if the user hasn't scrolled up to read.
  useLayoutEffect(() => {
    if (pinnedRef.current) scrollToBottom();
  }, [contentSignature, scrollToBottom]);

  const handleSend = (text: string, files: ProcessedFile[]) => {
    pinnedRef.current = true;
    props.onSend(text, files);
  };

  const handleFollowup = useCallback(
    (text: string) => {
      pinnedRef.current = true;
      props.onSend(text, []);
    },
    [props.onSend],
  );

  const handleEdit = useCallback(
    (messageId: string, content: string) => {
      pinnedRef.current = true;
      props.onEdit(messageId, content);
    },
    [props.onEdit],
  );

  const modeInfo = getMode(mode);
  const { settings } = props;
  const themeInfo = getTheme(settings.theme);
  const helper = getPersonality(settings.personality);
  const chatWithCharacter = settings.immersive && settings.avatar === "character";

  // React to the latest reply: based on what was said when it finishes, sad on errors.
  const [mood, setMood] = useState<MascotMood>(null);
  const [hops, setHops] = useState(0);
  const lastAssistant = [...(conversation?.messages ?? [])].reverse().find((m) => m.role === "assistant");
  const prevStatus = useRef<string | undefined>(undefined);
  useEffect(() => {
    const status = lastAssistant?.status;
    const was = prevStatus.current;
    prevStatus.current = status;
    if (was !== "streaming" || !lastAssistant) return;
    if (status === "done") {
      const r = reactionFor(userTextBefore(conversation?.messages ?? [], lastAssistant.id), lastAssistant.content);
      setMood(r.mood);
      if (r.hop) setHops((h) => h + 1);
    } else if (status === "error") setMood("sad");
    else return;
    const t = setTimeout(() => setMood(null), status === "error" ? 4000 : 2800);
    return () => clearTimeout(t);
  }, [lastAssistant?.status, lastAssistant?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Voice blips: little retro "talking" sounds while the reply streams in.
  const blipAt = useRef(0);
  const streamedLength = lastAssistant?.status === "streaming" ? lastAssistant.content.length : 0;
  useEffect(() => {
    if (!streamedLength || !settings.sounds || !settings.voiceBlips) return;
    const now = performance.now();
    if (now - blipAt.current < 85) return;
    blipAt.current = now;
    playBlip(helper.voice, settings.theme);
  }, [streamedLength]); // eslint-disable-line react-hooks/exhaustive-deps

  // Late at night, the companion gently reminds you to rest (once per session).
  const [companionLine, setCompanionLine] = useState<string | null>(null);
  useEffect(() => {
    if (!isLateNight() || sessionStorage.getItem("nx-late-reminder")) return;
    const t = setTimeout(() => {
      sessionStorage.setItem("nx-late-reminder", "1");
      setCompanionLine(timeLine());
    }, 4000);
    return () => clearTimeout(t);
  }, []);

  const [imageMode, setImageMode] = useState(false);
  const friends = useMemo(
    () => visiblePersonalities(settings.unlockedCharacters, !!settings.customCharacter).filter((p) => p.id !== settings.personality).map((p) => ({ id: p.id, name: p.helper })),
    [settings.unlockedCharacters, settings.customCharacter, settings.personality],
  );
  const companionState = isStreaming ? (lastAssistant?.content ? "talking" : "thinking") : "idle";
  const showCompanion = settings.companion && settings.avatar === "character" && messages.length > 0;

  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const activePersona = settings.personas.find((p) => p.id === settings.activePersonaId) ?? settings.personas[0];
  const ModeIcon = modeInfo.icon;

  return (
    <main
      className="nx-backdrop nx-chat-panel relative flex h-full min-w-0 flex-1 flex-col overflow-hidden"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        dragDepth.current++;
        setDragging(true);
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length) composerRef.current?.addFiles(files);
      }}
    >
      <ThemeEffects effect={themeInfo.effect} enabled={settings.effects && !settings.cinematic} colorKey={`${settings.theme}-${settings.accent}`} />
      {settings.effects && <SeasonEffects season={props.season} />}

      {dragging && (
        <div className="animate-fade-in pointer-events-none absolute inset-3 z-40 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-accent/60 bg-bg/80 backdrop-blur-sm">
          <Upload className="size-10 text-accent" />
          <p className="nx-display text-lg font-semibold">
            <span className="nx-display-scale">{tr("Drop files to attach")}</span>
          </p>
          <p className="text-sm text-muted">{tr("Images, PDFs, code and text files")}</p>
        </div>
      )}

      {/* Header */}
      <header className="relative z-10 flex h-14 shrink-0 items-center gap-2 border-b border-line px-3 sm:px-5">
        <IconButton label={tr("Open sidebar")} onClick={props.onOpenSidebar} className="md:hidden">
          <Menu className="size-5" />
        </IconButton>
        {chatWithCharacter ? (
          // Messaging-app style header: who you're talking to and whether they're typing.
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="relative">
              <button type="button" onClick={props.onOpenCharacters} title={tr("Characters")} aria-label={tr("Open characters")} className="block rounded-full">
                <Mascot key={settings.personality} entrance personality={settings.personality} state={isStreaming ? "talking" : "idle"} mood={mood} bounceKey={hops} className="size-9" />
              </button>
              <span className="absolute right-0 bottom-0.5 size-2.5 rounded-full border-2 border-bg bg-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold">
                {helper.helper}
                {settings.duetWith && settings.duetWith !== settings.personality && <> &amp; {getPersonality(settings.duetWith).helper}</>}{" "}
                <span className="font-normal text-subtle">· {settings.duetWith && settings.duetWith !== settings.personality ? "duet" : helper.label}</span>
              </h2>
              <p className={cn("truncate text-xs", isStreaming ? "text-accent" : "text-subtle")}>
                {isStreaming ? "typing…" : conversation ? conversation.title : "online"}
              </p>
            </div>
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-medium">{conversation?.title ?? "New chat"}</h2>
          </div>
        )}
        <span className="hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs text-muted sm:flex">
          <ModeIcon className="size-3.5 text-accent" />
          {modeInfo.label}
        </span>
        {conversation && conversation.messages.length > 0 && <ExportMenu conversation={conversation} />}
        <IconButton label={tr("New chat")} onClick={props.onNewChat} className="md:hidden">
          <SquarePen className="size-4" />
        </IconButton>
      </header>

      {/* Messages */}
      <div ref={scrollRef} onScroll={onScroll} className="relative z-[1] flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <WelcomeScreen
            mode={mode}
            theme={settings.theme}
            personality={settings.personality}
            avatar={settings.avatar}
            immersive={settings.immersive}
            onPoke={props.onPoke}
            onOpenCharacters={props.onOpenCharacters}
            streak={props.streak}
            season={props.season}
            onPick={(prompt) => composerRef.current?.setText(prompt)}
            customConfigured={!!activePersona?.instructions.trim()}
            onOpenSettings={props.onOpenSettings}
          />
        ) : (
          <div className={cn("mx-auto flex w-full max-w-3xl flex-col px-4 py-8 sm:px-6", settings.layout === "flat" ? "gap-5" : "gap-7")}>
            {messages.map((m, i) => (
              <MessageBubble
                key={m.id}
                message={m}
                isLast={i === messages.length - 1}
                canAct={!isStreaming}
                layout={settings.layout}
                theme={settings.theme}
                avatar={settings.avatar}
                immersive={chatWithCharacter}
                mood={i === messages.length - 1 ? mood : null}
                typewriter={settings.typewriter}
                language={settings.responseLanguage}
                searching={m.role === "assistant" && m.status === "streaming" && !!messages[i - 1]?.webSearch}
                onRegenerate={props.onRegenerate}
                onEdit={handleEdit}
                onFollowup={handleFollowup}
                onSwitchBranch={props.onSwitchBranch}
                onShare={m.role === "assistant" ? props.onShare : undefined}
                adventure={!!conversation?.adventure}
              />
            ))}
          </div>
        )}
      </div>

      {/* Jump to latest */}
      <button
        type="button"
        onClick={() => {
          pinnedRef.current = true;
          scrollToBottom("smooth");
        }}
        className={cn(
          "absolute bottom-36 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-line bg-surface/90 px-3 py-1.5 text-xs text-muted shadow-lg backdrop-blur transition-all hover:text-fg",
          showJump ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0",
        )}
      >
        <ArrowDown className="size-3.5" /> Jump to latest
      </button>

      <Composer
        ref={composerRef}
        mode={mode}
        onModeChange={props.onModeChange}
        chatStyle={settings.chatStyle}
        onStyleChange={(chatStyle) => props.onSettingsChange({ chatStyle })}
        personality={settings.personality}
        onPersonalityChange={(personality) => props.onSettingsChange({ personality })}
        webSearch={settings.webSearch}
        onWebSearchChange={(webSearch) => props.onSettingsChange({ webSearch })}
        personas={settings.personas}
        activePersonaId={settings.activePersonaId}
        onPersonaChange={(activePersonaId) => props.onSettingsChange({ activePersonaId })}
        onSend={handleSend}
        onCommand={props.onCommand}
        onStop={props.onStop}
        isStreaming={isStreaming}
        limits={props.limits}
        language={settings.responseLanguage}
        unlockedThemes={settings.unlockedThemes}
        unlockedCharacters={settings.unlockedCharacters}
        hasCustomCharacter={!!settings.customCharacter}
        notice={props.serverNotice}
        placeholder={imageMode ? "Describe the picture you want…" : conversation?.adventure ? "What do you do? (type a number or your own action)" : chatWithCharacter ? `Message ${helper.helper}…` : themeInfo.placeholder}
        prompts={settings.prompts}
        onManagePrompts={props.onManagePrompts}
        imageEnabled={props.imageEnabled}
        imageMode={imageMode}
        onImageModeChange={setImageMode}
        onImage={(prompt) => {
          setImageMode(false);
          props.onImage(prompt);
        }}
        onVoiceMode={props.onVoiceMode}
        quotaNote={props.quotaNote}
      />

      {showCompanion && (
        <Companion
          personality={settings.personality}
          state={companionState}
          mood={mood}
          bounceKey={hops}
          say={companionLine}
          onPoke={props.onPoke}
          onHide={() => props.onSettingsChange({ companion: false })}
          busy={isStreaming}
          friends={friends}
        />
      )}
    </main>
  );
}
