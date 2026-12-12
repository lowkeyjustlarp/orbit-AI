import { memo, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, Download, ExternalLink, FileText, Globe, Heart, Image as ImageIcon, Share2, Sparkles, Volume2, VolumeX } from "lucide-react";
import { AlertTriangle, Check, Copy, Pencil, RefreshCw, Square, User } from "lucide-react";
import type { AttachmentMeta, AvatarStyle, Grounding, LanguageId, LayoutId, Message, PersonalityId, ThemeId } from "../types";
import { parseDuet } from "../lib/characterLife";
import { STICKERS, parseAdventure } from "../lib/fun";
import { Markdown } from "./Markdown";
import { ThemeAvatar } from "./ThemeAvatar";
import { Mascot, type MascotMood } from "./Mascot";
import { Modal } from "./ui/Modal";
import { attachmentStore } from "../lib/attachments";
import { speechLang, tts } from "../lib/speech";
import { getPersonality } from "../lib/appearance";
import { IconButton } from "./ui/IconButton";
import { cn, copyToClipboard, formatBytes } from "../lib/utils";
import { useToast } from "../lib/toast";
import { tr } from "../lib/i18n";

interface Props {
  message: Message;
  isLast: boolean;
  /** False while any reply is streaming. */
  canAct: boolean;
  layout: LayoutId;
  theme: ThemeId;
  avatar: AvatarStyle;
  /** Talking to the character: show its name on every reply */
  immersive: boolean;
  /** Reaction for the latest reply's character */
  mood?: MascotMood;
  typewriter: boolean;
  language: LanguageId;
  /** True while the reply is waiting on a web search */
  searching?: boolean;
  onRegenerate: () => void;
  onEdit: (messageId: string, content: string) => void;
  onFollowup: (text: string) => void;
  /** Show another version of this message */
  onSwitchBranch?: (messageId: string, to: number) => void;
  /** Save a reply as a pretty image */
  onShare?: (message: Message) => void;
  /** Text adventure chat: show inventory, HP and choice buttons */
  adventure?: boolean;
}

/** ‹ 2/3 › switcher for messages that have other versions. */
function BranchNav({ message, disabled, onSwitch }: { message: Message; disabled: boolean; onSwitch?: (id: string, to: number) => void }) {
  const set = message.branchSet;
  if (!set || set.tails.length < 2 || !onSwitch) return null;
  const n = set.tails.length;
  return (
    <span className="flex items-center text-[11px] text-subtle" data-testid="branch-nav">
      <IconButton label={tr("Previous version")} size="sm" disabled={disabled || set.active === 0} onClick={() => onSwitch(message.id, set.active - 1)}>
        <ChevronLeft className="size-3.5" />
      </IconButton>
      <span className="tabular-nums">
        {set.active + 1}/{n}
      </span>
      <IconButton label={tr("Next version")} size="sm" disabled={disabled || set.active === n - 1} onClick={() => onSwitch(message.id, set.active + 1)}>
        <ChevronRight className="size-3.5" />
      </IconButton>
    </span>
  );
}

/** Pictures made with /image. */
function GeneratedImages({ items }: { items: AttachmentMeta[] }) {
  const [srcs, setSrcs] = useState<Record<string, string>>({});
  const [viewing, setViewing] = useState<AttachmentMeta | null>(null);
  useEffect(() => {
    let alive = true;
    void Promise.all(
      items.map(async (a) => {
        const stored = await attachmentStore.get(a.id).catch(() => undefined);
        return [a.id, stored ? `data:${stored.mimeType};base64,${stored.data}` : ""] as const;
      }),
    ).then((pairs) => alive && setSrcs(Object.fromEntries(pairs)));
    return () => {
      alive = false;
    };
  }, [items]);
  return (
    <div className="mt-1 flex flex-wrap gap-2">
      {items.map((a) =>
        srcs[a.id] ? (
          <div key={a.id} className="group/img relative">
            <button type="button" onClick={() => setViewing(a)} className="overflow-hidden rounded-2xl border border-line" title="View full size">
              <img src={srcs[a.id]} alt="Generated picture" className="max-h-80 max-w-full object-contain" data-testid="generated-image" />
            </button>
            <a
              href={srcs[a.id]}
              download={a.name}
              className="absolute top-2 right-2 hidden rounded-lg bg-black/60 p-1.5 text-white group-hover/img:block"
              title="Download"
              aria-label="Download picture"
            >
              <Download className="size-4" />
            </a>
          </div>
        ) : (
          <div key={a.id} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-xs text-muted">
            <ImageIcon className="size-4" /> {srcs[a.id] === "" ? "Picture no longer stored in this browser" : "Loading picture…"}
          </div>
        ),
      )}
      <Modal open={!!viewing} onClose={() => setViewing(null)} title="Picture" size="lg">
        {viewing && <img src={srcs[viewing.id]} alt="Generated picture" className="mx-auto max-h-[75dvh] w-auto object-contain p-3" />}
      </Modal>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1.5 py-2" aria-label="Orbit AI is thinking">
      {[0, 1, 2].map((i) => (
        <span key={i} className="animate-pulse-dot size-1.5 rounded-full bg-accent" style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
    </div>
  );
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const sameDay = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return sameDay ? time : `${d.toLocaleDateString([], { day: "numeric", month: "short" })}, ${time}`;
}

function useCopy() {
  const notify = useToast();
  const [copied, setCopied] = useState(false);
  const copy = async (text: string) => {
    if (await copyToClipboard(text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } else {
      notify("Couldn't copy to clipboard", "error");
    }
  };
  return { copied, copy };
}

/** Reveals streamed text gradually, like typing. Terminal themes type slower. */
function useTypewriter(content: string, enabled: boolean, terminal: boolean): { text: string; caughtUp: boolean } {
  const [shown, setShown] = useState(enabled ? 0 : content.length);
  const contentRef = useRef(content);
  contentRef.current = content;

  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 30) return;
      last = t;
      setShown((s) => {
        const target = contentRef.current.length;
        if (s >= target) return s;
        const remaining = target - s;
        const step = terminal ? Math.max(2, Math.ceil(remaining / 45)) : Math.max(4, Math.ceil(remaining / 6));
        return Math.min(target, s + step);
      });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled, terminal]);

  if (!enabled) return { text: content, caughtUp: true };
  return { text: content.slice(0, shown), caughtUp: shown >= content.length };
}

/** Thumbnails and file chips for a user's attachments. Click an image to view it full size. */
function Attachments({ items, align }: { items: AttachmentMeta[]; align: "start" | "end" }) {
  const [viewing, setViewing] = useState<{ name: string; src: string } | null>(null);
  const notify = useToast();

  const open = async (a: AttachmentMeta) => {
    const stored = await attachmentStore.get(a.id).catch(() => undefined);
    if (!stored) {
      notify("This file is no longer stored in this browser.", "error");
      return;
    }
    const src = `data:${stored.mimeType};base64,${stored.data}`;
    if (a.kind === "image") setViewing({ name: a.name, src });
    else {
      // PDFs and text open in a new tab.
      const blob = await (await fetch(src)).blob();
      window.open(URL.createObjectURL(blob), "_blank", "noopener");
    }
  };

  return (
    <>
      <div className={cn("flex flex-wrap gap-2", align === "end" ? "justify-end" : "justify-start")}>
        {items.map((a) =>
          a.kind === "image" && a.thumb ? (
            <button key={a.id} type="button" onClick={() => open(a)} title={a.name} className="overflow-hidden rounded-xl border border-line transition hover:border-accent/50">
              <img src={a.thumb} alt={a.name} className="h-28 max-w-48 object-cover" />
            </button>
          ) : (
            <button key={a.id} type="button" onClick={() => open(a)} className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/60 px-3 py-2 text-left transition hover:border-accent/50">
              <FileText className="size-5 shrink-0 text-accent" />
              <span className="min-w-0">
                <span className="block max-w-48 truncate text-xs text-fg">{a.name}</span>
                <span className="block text-[10px] text-subtle">{a.kind.toUpperCase()} · {formatBytes(a.size)}</span>
              </span>
            </button>
          ),
        )}
      </div>
      <Modal open={!!viewing} onClose={() => setViewing(null)} title={viewing?.name ?? ""} size="lg">
        {viewing && <img src={viewing.src} alt={viewing.name} className="mx-auto max-h-[75dvh] w-auto object-contain p-3" />}
      </Modal>
    </>
  );
}

/**
 * Web sources plus Google's "Search suggestions" widget. Google's terms require
 * showing that widget when it is returned, so it is rendered as-is in a sandboxed frame.
 */
function WebSources({ grounding }: { grounding: Grounding }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(56);
  const srcDoc = grounding.searchSuggestionsHtml
    ? `<!doctype html><html><head><base target="_blank"><style>body{margin:0;background:transparent}</style></head><body>${grounding.searchSuggestionsHtml}</body></html>`
    : null;

  return (
    <div className="mt-3 space-y-2">
      {grounding.sources.length > 0 && (
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium tracking-wider text-subtle uppercase">
            <Globe className="size-3" /> {tr("Sources")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {grounding.sources.map((src, i) => (
              <a
                key={src.uri}
                href={src.uri}
                target="_blank"
                rel="noopener noreferrer"
                className="flex max-w-60 items-center gap-1.5 rounded-lg border border-line bg-surface-2/50 px-2 py-1 text-xs text-muted transition hover:border-accent/40 hover:text-fg"
              >
                <span className="font-mono text-[10px] text-accent">{i + 1}</span>
                <span className="truncate">{src.title}</span>
                <ExternalLink className="size-3 shrink-0 opacity-60" />
              </a>
            ))}
          </div>
        </div>
      )}
      {srcDoc && (
        <iframe
          ref={frameRef}
          title="Google Search suggestions"
          srcDoc={srcDoc}
          sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          className="w-full rounded-lg border-0"
          style={{ height, colorScheme: "normal" }}
          onLoad={() => {
            const h = frameRef.current?.contentDocument?.body.scrollHeight;
            if (h) setHeight(Math.min(h + 4, 160));
          }}
        />
      )}
    </div>
  );
}

/** Inline editor for a user message. Saving resends it and replaces the replies after it. */
function EditBox({ initial, onSave, onCancel }: { initial: string; onSave: (text: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(initial);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [text]);

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (text.trim()) onSave(text);
    }
    if (e.key === "Escape") {
      e.stopPropagation();
      onCancel();
    }
  };

  return (
    <div className="w-full rounded-2xl border border-accent/40 bg-surface p-3">
      <textarea
        ref={ref}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKey}
        aria-label="Edit message"
        className="block w-full resize-none bg-transparent leading-relaxed text-fg focus:outline-none focus-visible:outline-none"
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[11px] text-subtle">{tr("The old version is kept. Switch back with ‹ ›.")}</span>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="rounded-lg px-3 py-1.5 text-xs text-muted hover:bg-surface-2 hover:text-fg">
            {tr("Cancel")}
          </button>
          <button
            type="button"
            disabled={!text.trim()}
            onClick={() => onSave(text)}
            className="rounded-lg bg-gradient-to-r from-accent to-accent-2 px-3 py-1.5 text-xs font-medium text-on-accent hover:brightness-110 disabled:opacity-40"
          >
            {tr("Save & send")}
          </button>
        </div>
      </div>
    </div>
  );
}

export const MessageBubble = memo(function MessageBubble({ message, isLast, canAct, layout, theme, avatar, immersive, mood, typewriter, language, searching, onRegenerate, onEdit, onFollowup, onSwitchBranch, onShare, adventure }: Props) {
  const { copied, copy } = useCopy();
  const [editing, setEditing] = useState(false);
  const time = formatTime(message.createdAt);
  const flat = layout === "flat";

  // ---------- User message ----------
  if (message.role === "user") {
    const actions = (
      <div className="flex items-center gap-0.5">
        <BranchNav message={message} disabled={!canAct} onSwitch={onSwitchBranch} />
        <span className="flex items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
        <span className="mr-1 text-[11px] text-subtle">{time}</span>
        <IconButton label={tr("Edit & resend")} size="sm" onClick={() => setEditing(true)} disabled={!canAct}>
          <Pencil className="size-3.5" />
        </IconButton>
        <IconButton label={copied ? "Copied" : "Copy message"} size="sm" onClick={() => copy(message.content)}>
          {copied ? <Check className="size-3.5 text-accent" /> : <Copy className="size-3.5" />}
        </IconButton>
        </span>
      </div>
    );

    const save = (text: string) => {
      setEditing(false);
      if (text.trim() !== message.content.trim()) onEdit(message.id, text);
    };

    if (flat) {
      return (
        <div className="nx-msg group animate-fade-up -mx-3 flex gap-3 rounded-xl bg-surface-2/40 px-3 pt-2 pb-3 sm:-mx-4 sm:gap-4 sm:px-4">
          <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-muted">
            <User className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex h-7 items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-muted">You</p>
              {!editing && actions}
            </div>
            {editing ? (
              <EditBox initial={message.content} onSave={save} onCancel={() => setEditing(false)} />
            ) : (
              <div className="space-y-2">
                {message.attachments?.length ? <Attachments items={message.attachments} align="start" /> : null}
                {message.content && <div className="leading-relaxed break-words whitespace-pre-wrap text-fg">{message.content}</div>}
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="nx-msg group animate-fade-up flex justify-end">
        <div className={cn("flex flex-col items-end gap-1", editing ? "w-full" : "max-w-[85%] sm:max-w-[75%]")}>
          {editing ? (
            <EditBox initial={message.content} onSave={save} onCancel={() => setEditing(false)} />
          ) : (
            <>
              {message.attachments?.length ? <Attachments items={message.attachments} align="end" /> : null}
              {message.content && (
                <div className="rounded-2xl rounded-br-md border border-accent/20 bg-gradient-to-br from-accent/15 to-accent-2/10 px-4 py-2.5 leading-relaxed break-words whitespace-pre-wrap text-fg">
                  {message.content}
                </div>
              )}
              {message.webSearch && (
                <span className="flex items-center gap-1 text-[10px] text-subtle">
                  <Globe className="size-3" /> web search on
                </span>
              )}
              {actions}
            </>
          )}
        </div>
      </div>
    );
  }

  // ---------- Assistant message ----------
  return (
    <AssistantMessage
      message={message}
      isLast={isLast}
      canAct={canAct}
      flat={flat}
      theme={theme}
      avatar={avatar}
      immersive={immersive}
      mood={mood ?? null}
      typewriter={typewriter}
      language={language}
      searching={searching}
      time={time}
      copied={copied}
      copy={copy}
      onRegenerate={onRegenerate}
      onFollowup={onFollowup}
      onSwitchBranch={onSwitchBranch}
      onShare={onShare}
      adventure={adventure}
    />
  );
});

function AssistantMessage({
  message,
  isLast,
  canAct,
  flat,
  theme,
  avatar,
  immersive,
  mood,
  typewriter,
  language,
  searching,
  time,
  copied,
  copy,
  onRegenerate,
  onFollowup,
  onSwitchBranch,
  onShare,
  adventure,
}: {
  message: Message;
  isLast: boolean;
  canAct: boolean;
  flat: boolean;
  theme: ThemeId;
  avatar: AvatarStyle;
  immersive: boolean;
  mood: MascotMood;
  typewriter: boolean;
  language: LanguageId;
  searching?: boolean;
  time: string;
  copied: boolean;
  copy: (text: string) => void;
  onRegenerate: () => void;
  onFollowup: (text: string) => void;
  onSwitchBranch?: (messageId: string, to: number) => void;
  onShare?: (message: Message) => void;
  adventure?: boolean;
}) {
  const streaming = message.status === "streaming";
  const isError = message.status === "error";
  const [animate, setAnimate] = useState(streaming && typewriter);
  const [speaking, setSpeaking] = useState(false);
  const terminal = theme === "hacker" || theme === "arcade";
  const persona = getPersonality(message.personality);

  useEffect(() => {
    if (streaming && typewriter) setAnimate(true);
  }, [streaming, typewriter]);

  const { text: shown, caughtUp } = useTypewriter(message.content, animate, terminal);
  useEffect(() => {
    if (animate && !streaming && caughtUp) setAnimate(false);
  }, [animate, streaming, caughtUp]);

  useEffect(() => () => {
    if (speaking) tts.stop();
  }, [speaking]);

  const typing = streaming || (animate && !caughtUp);
  const finished = !typing && !isError && !!message.content;
  const game = adventure ? parseAdventure(shown) : null;
  const sticker = finished && message.sticker ? STICKERS[message.sticker] : null;

  const toggleSpeak = () => {
    if (speaking) {
      tts.stop();
      setSpeaking(false);
    } else {
      setSpeaking(true);
      tts.speak(message.content, speechLang(language, message.content), () => setSpeaking(false));
    }
  };

  return (
    <div className="nx-msg group animate-fade-up flex gap-3 sm:gap-4">
      {avatar === "character" ? (
        <div className="relative -mt-1 flex size-10 shrink-0 items-start justify-center" title={`${persona.helper} · ${persona.label}`}>
          <Mascot
            personality={message.personality ?? "nexus"}
            state={streaming && !shown ? "thinking" : typing ? "talking" : "idle"}
            mood={isError ? "sad" : mood}
            animated={isLast}
            className="size-10"
          />
        </div>
      ) : (
        <div className="relative mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface" title={persona.label}>
          <ThemeAvatar theme={theme} className="size-5" />
          {persona.id !== "nexus" && (
            <span className="absolute -right-1.5 -bottom-1.5 flex size-4 items-center justify-center rounded-full border border-line bg-surface text-[10px] leading-none">
              {persona.emoji}
            </span>
          )}
        </div>
      )}

      <div className="min-w-0 flex-1">
        {(flat || immersive) && (
          <p className="mb-1 text-xs font-semibold tracking-wide text-accent">
            {message.duet ? (
              <>
                {getPersonality(message.duet[0]).helper} <span className="font-normal text-muted">&amp;</span> {getPersonality(message.duet[1]).helper}
                <span className="font-normal text-muted"> · duet</span>
              </>
            ) : (
              <>
                {avatar === "character" ? persona.helper : "Orbit"}
                {persona.id !== "nexus" && <span className="font-normal text-muted"> · {persona.label}</span>}
              </>
            )}
          </p>
        )}

        {shown && message.duet ? (
          <DuetTurns text={shown} pair={message.duet} />
        ) : shown && game ? (
          <Markdown content={game.body} />
        ) : shown ? (
          <Markdown content={shown} />
        ) : streaming ? (
          searching ? (
            <p className="flex items-center gap-2 py-2 text-sm text-muted">
              <Globe className="size-4 animate-spin text-accent [animation-duration:2.5s]" /> {tr("Searching the web…")}
            </p>
          ) : immersive ? (
            <div className="flex items-center gap-2 py-2 text-sm text-muted">
              <TypingIndicator /> {persona.helper} is typing…
            </div>
          ) : (
            <TypingIndicator />
          )
        ) : null}

        {typing && shown && <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse rounded-sm bg-accent/80" />}

        {isError && message.error && (
          <div className="mt-2 flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" />
            <div className="flex-1">
              <p className="text-fg">{message.error.message}</p>
              {isLast && canAct && (
                <button type="button" onClick={onRegenerate} className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline">
                  <RefreshCw className="size-3.5" /> {tr("Try again")}
                </button>
              )}
            </div>
          </div>
        )}

        {message.status === "stopped" && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-subtle">
            <Square className="size-3" /> {tr("Generation stopped")}
          </p>
        )}

        {message.images?.length ? <GeneratedImages items={message.images} /> : null}

        {finished && game && (game.inventory || game.hp) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs" data-testid="adventure-status">
            {game.hp && (
              <span className="flex items-center gap-1 rounded-full border border-danger/30 bg-danger/10 px-2 py-0.5 text-fg">
                <Heart className="size-3 text-danger" /> {game.hp}
              </span>
            )}
            {game.inventory?.length === 0 && <span className="rounded-full border border-line px-2 py-0.5 text-subtle">🎒 empty</span>}
            {game.inventory?.map((item) => (
              <span key={item} className="rounded-full border border-line bg-surface-2/60 px-2 py-0.5 text-muted">
                🎒 {item}
              </span>
            ))}
          </div>
        )}
        {finished && game && isLast && canAct && game.choices.length > 0 && (
          <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {game.choices.map((c, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onFollowup(`${i + 1}. ${c}`)}
                className="rounded-xl border border-accent/30 bg-accent/5 px-3 py-2 text-left text-sm text-fg transition hover:border-accent hover:bg-accent/10"
              >
                <span className="mr-1.5 font-mono text-accent">{i + 1}</span>
                {c}
              </button>
            ))}
          </div>
        )}

        {sticker && (
          <div className="nx-bubble-in mt-2 flex w-fit items-end gap-1" title={sticker.label} data-testid="sticker">
            <Mascot personality={message.personality ?? "nexus"} mood={sticker.mood} animated={false} className="size-12" />
            <span className="-ml-3 mb-6 text-xl drop-shadow">{sticker.emoji}</span>
          </div>
        )}

        {finished && message.grounding && <WebSources grounding={message.grounding} />}

        {!typing && <div className="mt-1 flex"><BranchNav message={message} disabled={!canAct} onSwitch={onSwitchBranch} /></div>}

        {finished && (
          <div className="mt-1.5 flex items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
            <IconButton label={copied ? "Copied" : "Copy response"} size="sm" onClick={() => copy(message.content)}>
              {copied ? <Check className="size-3.5 text-accent" /> : <Copy className="size-3.5" />}
            </IconButton>
            {tts.supported() && (
              <IconButton label={speaking ? "Stop reading" : "Read aloud"} size="sm" onClick={toggleSpeak} active={speaking}>
                {speaking ? <VolumeX className="size-3.5 text-accent" /> : <Volume2 className="size-3.5" />}
              </IconButton>
            )}
            {onShare && (
              <IconButton label={tr("Save as image")} size="sm" onClick={() => onShare(message)}>
                <Share2 className="size-3.5" />
              </IconButton>
            )}
            {isLast && canAct && (
              <IconButton label={tr("Regenerate response")} size="sm" onClick={onRegenerate}>
                <RefreshCw className="size-3.5" />
              </IconButton>
            )}
            <span className="ml-2 text-[11px] text-subtle">{time}</span>
            {message.model && <span className="ml-2 hidden font-mono text-[11px] text-subtle sm:inline">· {message.model}</span>}
          </div>
        )}

        {finished && isLast && canAct && !adventure && message.followups && message.followups.length > 0 && (
          <div className="animate-fade-up mt-3 flex flex-col items-start gap-1.5">
            {message.followups.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => onFollowup(f)}
                className="flex items-center gap-2 rounded-xl border border-line bg-surface/60 px-3 py-1.5 text-left text-sm text-muted transition hover:border-accent/40 hover:text-fg"
              >
                <Sparkles className="size-3.5 shrink-0 text-accent" />
                {f}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Duet replies: each character's lines get their own little row. */
function DuetTurns({ text, pair }: { text: string; pair: [PersonalityId, PersonalityId] }) {
  const people = pair.map((id) => getPersonality(id));
  const turns = parseDuet(text, [people[0].helper, people[1].helper]);
  if (!turns) return <Markdown content={text} />;
  return (
    <div className="flex flex-col gap-2.5">
      {turns.map((t, i) => (
        <div
          key={i}
          className={cn(
            "rounded-2xl border px-3 py-2",
            t.speaker === 0 ? "border-accent/25 bg-accent/5" : "ml-4 border-accent-2/25 bg-accent-2/5 sm:ml-8",
          )}
        >
          <p className="mb-0.5 flex items-center gap-1.5 text-xs font-semibold text-accent">
            <Mascot personality={pair[t.speaker]} animated={false} className="size-5" />
            {people[t.speaker].helper}
          </p>
          <Markdown content={t.text} />
        </div>
      ))}
    </div>
  );
}
