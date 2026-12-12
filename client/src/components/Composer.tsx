import { forwardRef, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { ArrowUp, AudioLines, BookMarked, FileText, Globe, ImagePlus, Loader2, Mic, MicOff, Paperclip, Square, X } from "lucide-react";
import type { LanguageId, ModeId, Persona, PersonalityId, SavedPrompt, ServerLimits, StyleId, ThemeId } from "../types";
import { ModeMenu, StyleMenu } from "./ModeMenu";
import { ChipMenu } from "./ui/ChipMenu";
import { IconButton } from "./ui/IconButton";
import { cn, formatBytes } from "../lib/utils";
import { ACCEPT_ATTRIBUTE, processFile, type ProcessedFile } from "../lib/attachments";
import { commandSuggestions, parseCommand } from "../lib/commands";
import { visiblePersonalities, visibleThemes } from "../lib/appearance";
import { getSpeechRecognition, speechLang, type SpeechRecognitionLike } from "../lib/speech";
import { useToast } from "../lib/toast";
import { tr } from "../lib/i18n";

interface Props {
  mode: ModeId;
  onModeChange: (mode: ModeId) => void;
  chatStyle: StyleId;
  onStyleChange: (style: StyleId) => void;
  personality: PersonalityId;
  onPersonalityChange: (personality: PersonalityId) => void;
  webSearch: boolean;
  onWebSearchChange: (on: boolean) => void;
  personas: Persona[];
  activePersonaId: string;
  onPersonaChange: (id: string) => void;
  onSend: (text: string, files: ProcessedFile[]) => void;
  /** Return true if the slash command was handled. */
  onCommand: (name: string, arg?: string) => boolean;
  onStop: () => void;
  isStreaming: boolean;
  limits: ServerLimits;
  language: LanguageId;
  unlockedThemes: ThemeId[];
  /** Secret characters you've found, and whether you made your own */
  unlockedCharacters: PersonalityId[];
  hasCustomCharacter: boolean;
  notice?: string | null;
  placeholder?: string;
  /** Saved prompts (prompt library) */
  prompts: SavedPrompt[];
  onManagePrompts?: () => void;
  /** Picture mode: the next message is sent to /image instead of the chat */
  imageEnabled: boolean;
  imageMode: boolean;
  onImageModeChange: (on: boolean) => void;
  onImage: (prompt: string) => void;
  /** Opens hands-free voice mode */
  onVoiceMode?: () => void;
  /** Daily limit info from the server */
  quotaNote?: string | null;
}

export interface ComposerHandle {
  setText: (text: string) => void;
  focus: () => void;
  addFiles: (files: File[]) => void;
}


interface Pending {
  key: string;
  name: string;
  file?: ProcessedFile;
}

export const Composer = forwardRef<ComposerHandle, Props>(function Composer(props, ref) {
  const { mode, isStreaming, limits, placeholder = "Message Orbit AI…" } = props;
  const notify = useToast();
  const [text, setText] = useState("");
  const [pending, setPending] = useState<Pending[]>([]);
  const [listening, setListening] = useState(false);
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speechBaseRef = useRef("");

  const maxChars = limits.maxMessageChars;
  const Recognition = useMemo(() => getSpeechRecognition(), []);

  // ---------- Files ----------
  const addFiles = (files: File[]) => {
    const room = limits.maxAttachmentsPerMessage - pending.length;
    if (room <= 0) {
      notify(`You can attach up to ${limits.maxAttachmentsPerMessage} files per message.`, "error");
      return;
    }
    if (files.length > room) notify(`Only the first ${room} file(s) were added.`, "error");
    for (const file of files.slice(0, room)) {
      const key = `${file.name}-${file.size}-${Math.random()}`;
      setPending((p) => [...p, { key, name: file.name }]);
      processFile(file, limits)
        .then((processed) => setPending((p) => p.map((x) => (x.key === key ? { ...x, file: processed } : x))))
        .catch((err: Error) => {
          setPending((p) => p.filter((x) => x.key !== key));
          notify(err.message, "error");
        });
    }
  };

  useImperativeHandle(ref, () => ({
    setText: (value: string) => {
      setText(value);
      textareaRef.current?.focus();
    },
    focus: () => textareaRef.current?.focus(),
    addFiles,
  }));

  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData.files);
    if (files.length) {
      e.preventDefault();
      addFiles(files);
    }
  };

  // Grow the textarea with its content, up to a max height.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
  }, [text]);

  // ---------- Slash commands ----------
  const themes = useMemo(() => visibleThemes(props.unlockedThemes), [props.unlockedThemes]);
  const personalityItems = useMemo(
    () =>
      visiblePersonalities(props.unlockedCharacters, props.hasCustomCharacter).map((p) => ({
        id: p.id,
        label: p.group === "Mine" ? p.helper : p.label,
        emoji: p.emoji,
        description: p.description,
      })),
    [props.unlockedCharacters, props.hasCustomCharacter],
  );
  const suggestions = useMemo(() => commandSuggestions(text, themes), [text, themes]);
  const showSuggestions = suggestions.length > 0;

  const applySuggestion = (index: number) => {
    const s = suggestions[index];
    if (!s) return;
    setText(s.insert);
    setSuggestionIndex(0);
    textareaRef.current?.focus();
  };

  // ---------- Sending ----------
  const processing = pending.some((p) => !p.file);
  const tooLong = text.length > maxChars;
  const hasContent = text.trim().length > 0 || pending.length > 0;
  const canSend = hasContent && !tooLong && !isStreaming && !processing;
  const showCounter = text.length > maxChars * 0.8;

  const submit = () => {
    const command = pending.length === 0 ? parseCommand(text) : null;
    if (command && props.onCommand(command.name, command.arg)) {
      setText("");
      return;
    }
    if (!canSend) return;
    stopListening();
    if (props.imageMode && pending.length === 0) {
      props.onImage(text);
      setText("");
      return;
    }
    props.onSend(text, pending.map((p) => p.file!).filter(Boolean));
    setText("");
    setPending([]);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (showSuggestions) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const delta = e.key === "ArrowDown" ? 1 : -1;
        setSuggestionIndex((i) => (i + delta + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        applySuggestion(suggestionIndex);
        return;
      }
      // Enter completes the highlighted suggestion, unless the text already matches it exactly.
      const current = suggestions[suggestionIndex % suggestions.length];
      if (e.key === "Enter" && !e.shiftKey && current && current.insert.trim() !== text.trim()) {
        e.preventDefault();
        applySuggestion(suggestionIndex);
        return;
      }
    }
    // Enter sends, Shift+Enter adds a new line. Ignore Enter while an IME is composing.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  // ---------- Voice input ----------
  const stopListening = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setListening(false);
  };

  const toggleListening = () => {
    if (!Recognition) return;
    if (listening) {
      stopListening();
      return;
    }
    const rec = new Recognition();
    rec.lang = speechLang(props.language);
    rec.continuous = true;
    rec.interimResults = true;
    speechBaseRef.current = text ? `${text.trimEnd()} ` : "";
    rec.onresult = (event) => {
      let finalText = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else interim += result[0].transcript;
      }
      setText(speechBaseRef.current + finalText + interim);
    };
    rec.onerror = (event) => {
      if (event.error === "not-allowed") notify("Microphone access was blocked. Allow it in your browser's site settings.", "error");
      else if (event.error !== "aborted" && event.error !== "no-speech") notify(`Voice input error: ${event.error}`, "error");
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };

  const personaItems = props.personas.map((p) => ({ id: p.id, label: p.name, emoji: p.emoji, description: p.instructions.slice(0, 60) || "No instructions yet" }));

  return (
    <div className="nx-no-print relative z-10 mx-auto w-full max-w-3xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5">
      {/* Slash command suggestions */}
      {showSuggestions && (
        <div className="animate-fade-up absolute right-3 bottom-full left-3 mb-2 max-h-72 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-2xl sm:right-6 sm:left-6">
          <p className="px-3 pt-1.5 pb-1 text-[11px] font-medium tracking-wider text-subtle uppercase">Commands · Tab to complete</p>
          {suggestions.map((s, i) => (
            <button
              key={s.insert}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applySuggestion(i)}
              className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left", i === suggestionIndex % suggestions.length ? "bg-surface-2" : "hover:bg-surface-2/60")}
            >
              <span className="font-mono text-sm text-accent">{s.label}</span>
              <span className="truncate text-xs text-subtle">{s.description}</span>
            </button>
          ))}
        </div>
      )}

      <div
        className={cn(
          "nx-glass rounded-2xl border shadow-[0_8px_40px_-12px_rgb(0_0_0/0.6)] transition-colors",
          tooLong ? "border-danger/50" : "border-line focus-within:border-accent/40",
        )}
      >
        {/* Pending attachments */}
        {pending.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3 pt-3">
            {pending.map((p) => (
              <div key={p.key} className="group/att relative flex items-center gap-2 rounded-xl border border-line bg-surface-2/60 p-1.5 pr-7">
                {p.file?.meta.thumb ? (
                  <img src={p.file.meta.thumb} alt="" className="size-10 rounded-lg object-cover" />
                ) : (
                  <div className="flex size-10 items-center justify-center rounded-lg bg-bg/50 text-muted">
                    {p.file ? <FileText className="size-5" /> : <Loader2 className="size-5 animate-spin" />}
                  </div>
                )}
                <div className="max-w-36 min-w-0">
                  <p className="truncate text-xs text-fg">{p.name}</p>
                  <p className="text-[10px] text-subtle">{p.file ? `${p.file.meta.kind.toUpperCase()} · ${formatBytes(p.file.meta.size)}` : "Preparing…"}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${p.name}`}
                  onClick={() => setPending((list) => list.filter((x) => x.key !== p.key))}
                  className="absolute top-1 right-1 rounded-md p-0.5 text-subtle hover:bg-surface hover:text-fg"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          id="nx-composer"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setSuggestionIndex(0);
          }}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          rows={1}
          placeholder={listening ? "Listening… speak now" : placeholder}
          aria-label={tr("Message")}
          className="block max-h-60 w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-fg placeholder:text-subtle focus:outline-none focus-visible:outline-none"
        />

        <div className="flex items-center justify-between gap-2 px-2 pt-1 pb-2.5 sm:px-3">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPT_ATTRIBUTE}
              className="hidden"
              onChange={(e) => {
                addFiles(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
            <IconButton label={tr("Attach images, PDFs or code files")} size="sm" onClick={() => fileInputRef.current?.click()}>
              <Paperclip className="size-4" />
            </IconButton>
            <ModeMenu mode={mode} onChange={props.onModeChange} disabled={isStreaming} />
            {mode === "custom" && (
              <ChipMenu value={props.activePersonaId} items={personaItems} onChange={props.onPersonaChange} title={tr("Persona")} tone="subtle" compactOnMobile disabled={isStreaming} />
            )}
            <ChipMenu
              value={props.personality}
              items={personalityItems}
              onChange={props.onPersonalityChange}
              title={tr("Personality")}
              tone="subtle"
              compactOnMobile
              disabled={isStreaming}
            />
            <StyleMenu style={props.chatStyle} onChange={props.onStyleChange} disabled={isStreaming} />
            <button
              type="button"
              onClick={() => props.onWebSearchChange(!props.webSearch)}
              aria-pressed={props.webSearch}
              title={props.webSearch ? "Web search is ON (uses Google Search)" : "Web search is off"}
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                props.webSearch ? "border-accent/40 bg-accent/15 text-accent" : "border-line bg-surface-2/50 text-muted hover:text-fg",
              )}
            >
              <Globe className="size-3.5" />
              <span className="hidden sm:inline">{tr("Web")}</span>
            </button>
            {props.imageEnabled && (
              <button
                type="button"
                onClick={() => props.onImageModeChange(!props.imageMode)}
                aria-pressed={props.imageMode}
                title={props.imageMode ? "Picture mode is ON: your next message becomes a picture" : "Make a picture"}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                  props.imageMode ? "border-accent/40 bg-accent/15 text-accent" : "border-line bg-surface-2/50 text-muted hover:text-fg",
                )}
              >
                <ImagePlus className="size-3.5" />
                <span className="hidden sm:inline">{tr("Image")}</span>
              </button>
            )}
            <PromptLibrary
              prompts={props.prompts}
              onPick={(p) => {
                setText((t) => (t.trim() ? `${t.trimEnd()}\n\n${p.text}` : p.text));
                requestAnimationFrame(() => textareaRef.current?.focus());
              }}
              onManage={props.onManagePrompts}
            />
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {showCounter && (
              <span className={cn("font-mono text-xs", tooLong ? "text-danger" : "text-subtle")}>
                {text.length.toLocaleString()} / {maxChars.toLocaleString()}
              </span>
            )}
            {Recognition && props.onVoiceMode && (
              <IconButton label={tr("Hands-free voice mode")} onClick={props.onVoiceMode}>
                <AudioLines className="size-4" />
              </IconButton>
            )}
            {Recognition && (
              <IconButton label={listening ? "Stop voice input" : "Voice input"} onClick={toggleListening} className={cn(listening && "bg-danger/15 text-danger hover:text-danger")}>
                {listening ? <MicOff className="size-4 animate-pulse" /> : <Mic className="size-4" />}
              </IconButton>
            )}
            {isStreaming ? (
              <button
                type="button"
                onClick={props.onStop}
                title={tr("Stop generating (Esc)")}
                aria-label={tr("Stop generating")}
                className="flex size-9 items-center justify-center rounded-xl border border-line bg-surface-2 text-fg transition-colors hover:border-accent/40"
              >
                <Square className="size-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={submit}
                disabled={!canSend && !parseCommand(text)}
                title={tr("Send (Enter)")}
                aria-label={tr("Send message")}
                className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent-2 text-on-accent shadow-[0_0_20px_-6px_var(--nx-accent)] transition-all hover:brightness-110 disabled:from-surface-2 disabled:to-surface-2 disabled:text-subtle disabled:shadow-none"
              >
                {processing ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" strokeWidth={2.5} />}
              </button>
            )}
          </div>
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-subtle">
        {props.notice ?? (
          <>
            {props.quotaNote ? (
              <span data-testid="quota-note">{props.quotaNote} · </span>
            ) : (
              <>
                <kbd className="font-mono">Enter</kbd> to send · <kbd className="font-mono">/</kbd> for commands · <kbd className="font-mono">Ctrl+K</kbd> palette ·{" "}
              </>
            )}
            AI can make mistakes
          </>
        )}
      </p>
    </div>
  );
});

/** 📚 Saved prompts: click one to put it in the message box. */
function PromptLibrary({ prompts, onPick, onManage }: { prompts: SavedPrompt[]; onPick: (p: SavedPrompt) => void; onManage?: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <IconButton label={tr("Prompt library")} size="sm" onClick={() => setOpen((o) => !o)} active={open}>
        <BookMarked className="size-4" />
      </IconButton>
      {open && (
        <div className="animate-fade-up absolute bottom-full left-0 z-30 mb-2 w-64 rounded-xl border border-line bg-surface p-1 shadow-2xl" role="menu">
          <p className="px-3 pt-1.5 pb-1 text-[11px] font-medium tracking-wider text-subtle uppercase">{tr("Prompt library")}</p>
          <div className="max-h-64 overflow-y-auto">
            {prompts.length === 0 && <p className="px-3 py-2 text-xs text-muted">{tr("No saved prompts yet.")}</p>}
            {prompts.map((p) => (
              <button
                key={p.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  onPick(p);
                  setOpen(false);
                }}
                className="block w-full rounded-lg px-3 py-2 text-left hover:bg-surface-2"
              >
                <span className="block truncate text-sm text-fg">{p.title}</span>
                <span className="block truncate text-xs text-subtle">{p.text}</span>
              </button>
            ))}
          </div>
          {onManage && (
            <button
              type="button"
              onClick={() => {
                onManage();
                setOpen(false);
              }}
              className="mt-1 block w-full rounded-lg border-t border-line px-3 py-2 text-left text-xs text-accent hover:bg-surface-2"
            >
              {tr("Manage prompts…")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
