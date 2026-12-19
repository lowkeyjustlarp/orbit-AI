import { useMemo, useRef, useState, type ReactNode } from "react";
import { BarChart3, BookMarked, Brain, Check, Cpu, Smile, X, Database, Keyboard, MessagesSquare, Palette, Plus, ShieldAlert, SlidersHorizontal, Trash2, Upload } from "lucide-react";
import type { UiLanguage, AvatarStyle, Conversation, FontFamilyId, FontSizeId, LanguageId, LayoutId, ModeId, Persona, ServerConfig, Settings } from "../types";
import { Modal } from "./ui/Modal";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { MODES } from "../lib/modes";
import { cn, exportAllConversations, formatBytes, formatNumber, parseBackup } from "../lib/utils";
import { ACCENTS, CHAT_STYLES, LANGUAGES, getTheme, visiblePersonalities, visibleThemes, type ThemeEffect } from "../lib/appearance";
import { IconButton } from "./ui/IconButton";
import { Mascot } from "./Mascot";

const PERSONA_TEMPLATES = [
  { name: "Code reviewer", emoji: "🧐", instructions: "You are a strict senior code reviewer. Point out bugs, security issues and bad practices first, then style. Be direct and specific. Suggest improved code." },
  { name: "English tutor", emoji: "📚", instructions: "You are a friendly English tutor. Correct my grammar in every reply, explain each correction briefly, then answer my question." },
  { name: "Game designer", emoji: "🎮", instructions: "You are a creative indie game designer who loves retro pixel art. Help brainstorm mechanics, levels, characters and balance. Think about fun first." },
  { name: "Pirate", emoji: "🏴‍☠️", instructions: "Talk like a cheerful pirate in every reply, but still give accurate, helpful answers." },
];

const EFFECT_LABELS: Record<ThemeEffect, string> = {
  none: "no animation",
  matrix: "matrix rain",
  petals: "falling petals",
  synthwave: "neon grid and sunset",
  scan: "scanning beam",
  embers: "fog and embers",
  stars: "pixel starfield",
  aurora: "drifting aurora",
  rain: "rain on the window",
};
import { storage } from "../lib/storage";
import { useToast } from "../lib/toast";
import { playSound } from "../lib/sounds";
import { tr } from "../lib/i18n";

export type SettingsTab = "model" | "style" | "characters" | "prompts" | "appearance" | "instructions" | "data" | "usage" | "shortcuts";
type Tab = SettingsTab;

interface Props {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  serverConfig: ServerConfig | null;
  conversations: Conversation[];
  onClearAll: () => void;
  onImport: (list: Conversation[]) => number;
  initialTab?: Tab;
  /** Opens the character collection (outfits, colors, duet, create your own) */
  onOpenCharacters?: () => void;
  /** Login info when the server has an access code or accounts */
  account?: { mode: "code" | "accounts"; user: string | null; usage: { chat: { used: number; limit: number }; image: { used: number; limit: number } } } | null;
  onLogOut?: (everywhere?: boolean) => void;
}

const TABS: { id: Tab; label: string; icon: typeof Cpu }[] = [
  { id: "model", label: "Model", icon: Cpu },
  { id: "style", label: "Chat style", icon: MessagesSquare },
  { id: "characters", label: "Characters", icon: Smile },
  { id: "prompts", label: "Prompts", icon: BookMarked },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "instructions", label: "Personas", icon: SlidersHorizontal },
  { id: "data", label: "Data & privacy", icon: Database },
  { id: "usage", label: "Usage", icon: BarChart3 },
  { id: "shortcuts", label: "Shortcuts", icon: Keyboard },
];

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div>
        <p className="text-sm font-medium text-fg">{tr(label)}</p>
        {hint && <p className="mt-0.5 text-xs leading-relaxed text-muted">{typeof hint === "string" ? tr(hint) : hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-line bg-bg/50 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm transition-colors",
            value === o.value ? "bg-surface-2 text-fg shadow-sm" : "text-muted hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", checked ? "bg-accent" : "bg-surface-2 ring-1 ring-line")}
    >
      <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", checked ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}

/** A setting row with a title, description and an on/off switch. */
function ToggleRow({ title, hint, checked, onChange }: { title: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-fg">{tr(title)}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{tr(hint)}</p>
      </div>
      <Switch checked={checked} onChange={onChange} label={tr(title)} />
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-line bg-bg/60 px-3 py-2 text-sm text-fg placeholder:text-subtle focus:border-accent/50 focus:outline-none";

export function SettingsModal({ open, onClose, settings, onChange, serverConfig, conversations, onClearAll, onImport, initialTab = "model", onOpenCharacters, account, onLogOut }: Props) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [confirmClear, setConfirmClear] = useState(false);
  const notify = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const currentTheme = getTheme(settings.theme);
  const activePersona = settings.personas.find((p) => p.id === settings.activePersonaId) ?? settings.personas[0];
  const updatePersona = (patch: Partial<Persona>) =>
    onChange({ personas: settings.personas.map((p) => (p.id === activePersona.id ? { ...p, ...patch } : p)) });
  const maxInstr = serverConfig?.limits.maxCustomInstructionChars ?? 4000;

  // Re-open on the requested tab.
  const [lastOpen, setLastOpen] = useState(open);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) setTab(initialTab);
  }

  const usage = useMemo(() => {
    let messages = 0;
    let prompt = 0;
    let output = 0;
    let total = 0;
    let withUsage = 0;
    for (const c of conversations) {
      for (const m of c.messages) {
        messages++;
        if (m.usage) {
          withUsage++;
          prompt += m.usage.promptTokens ?? 0;
          output += m.usage.outputTokens ?? 0;
          total += m.usage.totalTokens ?? 0;
        }
      }
    }
    return { messages, prompt, output, total, withUsage, bytes: open ? storage.usageBytes() : 0 };
  }, [conversations, open]);

  return (
    <>
      <Modal open={open} onClose={onClose} title={tr("Settings")} size="lg">
        <div className="flex flex-col sm:min-h-[420px] sm:flex-row">
          <nav className="flex gap-1 overflow-x-auto border-b border-line p-2 sm:w-48 sm:flex-col sm:border-r sm:border-b-0">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                    tab === t.id ? "bg-surface-2 text-fg" : "text-muted hover:bg-surface-2/60 hover:text-fg",
                  )}
                >
                  <Icon className={cn("size-4", tab === t.id && "text-accent")} />
                  {tr(t.label)}
                </button>
              );
            })}
          </nav>

          <div className="flex-1 space-y-6 p-5">
            {tab === "model" && (
              <>
                <Field
                  label={tr("Gemini model")}
                  hint="Models available here are controlled by GEMINI_ALLOWED_MODELS in server/.env. The server rejects anything else."
                >
                  {serverConfig ? (
                    <select
                      value={settings.model ?? ""}
                      onChange={(e) => onChange({ model: e.target.value || null })}
                      className={inputClass}
                    >
                      <option value="">Server default ({serverConfig.defaultModel})</option>
                      {serverConfig.allowedModels.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-sm text-warn">
                      Can't load models: the server is offline.
                    </p>
                  )}
                </Field>
                <Field label={tr("Default mode for new chats")}>
                  <select value={settings.defaultMode} onChange={(e) => onChange({ defaultMode: e.target.value as ModeId })} className={inputClass}>
                    {MODES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}

            {tab === "style" && (
              <>
                <Field label={tr("Personality")} hint="Each personality has its own helper character. Works with every mode. Facts and code stay accurate, and serious topics get a plain, kind answer.">
                  <div className="space-y-4">
                    {(["Classic", "Dere", "Chess", "Secret", "Mine"] as const).map((group) => {
                      const list = visiblePersonalities(settings.unlockedCharacters, !!settings.customCharacter).filter((pe) => pe.group === group);
                      if (list.length === 0) return null;
                      return (
                      <div key={group}>
                        <p className="mb-1.5 text-[11px] font-medium tracking-wider text-subtle uppercase">
                          {group === "Dere" ? "Anime “dere” types" : group === "Chess" ? "Chess club" : group === "Secret" ? "Secret (found!)" : group === "Mine" ? "Your character" : "Classic"}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {list.map((pe) => {
                            const selected = settings.personality === pe.id;
                            return (
                              <button
                                key={pe.id}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => onChange({ personality: pe.id })}
                                className={cn(
                                  "flex items-start gap-3 rounded-xl border p-2.5 text-left transition-colors",
                                  selected ? "border-accent/50 bg-accent/10" : "border-line hover:bg-surface-2",
                                )}
                              >
                                <Mascot personality={pe.id} animated={selected} className="size-12 shrink-0" />
                                <span className="min-w-0">
                                  <span className="block text-sm text-fg">
                                    {pe.helper} <span className="text-xs text-subtle">· {pe.label}</span>
                                  </span>
                                  <span className="block text-xs text-subtle">{pe.description}</span>
                                  <span className="mt-1 block truncate text-[11px] text-muted italic">“{pe.sample}”</span>
                                  {pe.disclaimer && <span className="mt-1 block text-[10px] leading-snug text-warn">⚠ {pe.disclaimer}</span>}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      );
                    })}
                    {onOpenCharacters && (
                      <button type="button" onClick={onOpenCharacters} className="w-full rounded-xl border border-dashed border-line px-3 py-2 text-sm text-muted hover:border-accent/40 hover:text-fg">
                        ✨ Open the character collection: outfits, colors, duets, secret characters and create your own
                      </button>
                    )}
                  </div>
                </Field>
                <Field label={tr("Reply style")} hint="Length and tone of replies. Combine it with any personality, for example Sarcastic Bot + Concise.">
                  <div className="grid gap-2 sm:grid-cols-2">
                    {CHAT_STYLES.map((st) => {
                      const Icon = st.icon;
                      const selected = settings.chatStyle === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => onChange({ chatStyle: st.id })}
                          aria-pressed={selected}
                          className={cn(
                            "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                            selected ? "border-accent/50 bg-accent/10" : "border-line hover:bg-surface-2",
                          )}
                        >
                          <Icon className={cn("mt-0.5 size-4 shrink-0", selected ? "text-accent" : "text-muted")} />
                          <span>
                            <span className="block text-sm text-fg">{st.label}</span>
                            <span className="block text-xs text-subtle">{st.description}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </Field>
                <Field label={tr("Reply language")} hint="'Match my language' answers in whatever language you write in.">
                  <Segmented<LanguageId>
                    value={settings.responseLanguage}
                    onChange={(responseLanguage) => onChange({ responseLanguage })}
                    options={LANGUAGES.map((l) => ({ value: l.id, label: l.label }))}
                  />
                </Field>
                <Field label="App language" hint="Buttons, menus and labels. Replies follow the reply language above.">
                  <Segmented<UiLanguage>
                    value={settings.uiLanguage}
                    onChange={(uiLanguage) => onChange({ uiLanguage })}
                    options={[
                      { value: "en", label: "English" },
                      { value: "id", label: "Bahasa Indonesia" },
                    ]}
                  />
                </Field>
                <div className="space-y-4 rounded-xl border border-line bg-bg/30 p-4">
                  <ToggleRow
                    title={tr("Talk to the character")}
                    hint="The helper speaks as itself (Tsuki, Blaze, Frost…) with a chat-app header and greeting. Needs the Character avatar."
                    checked={settings.immersive}
                    onChange={(immersive) => onChange({ immersive })}
                  />
                  <ToggleRow
                    title={tr("Suggested follow-ups")}
                    hint="After each reply, show 3 questions you might ask next. Uses one small extra request."
                    checked={settings.followups}
                    onChange={(followups) => onChange({ followups })}
                  />
                  <ToggleRow
                    title={tr("Automatic chat titles")}
                    hint="Gemini names new chats after the first reply. Renaming a chat yourself always wins."
                    checked={settings.autoTitle}
                    onChange={(autoTitle) => onChange({ autoTitle })}
                  />
                  <ToggleRow
                    title={tr("Web search by default")}
                    hint="Same as the Web chip in the message box. Uses Google Search, which has its own free monthly limit."
                    checked={settings.webSearch}
                    onChange={(webSearch) => onChange({ webSearch })}
                  />
                </div>
              </>
            )}

            {tab === "prompts" && <PromptsTab settings={settings} onChange={onChange} />}

            {tab === "characters" && <CharactersTab settings={settings} onChange={onChange} onOpenCharacters={onOpenCharacters} />}

            {tab === "appearance" && (
              <>
                <Field label={tr("Theme")} hint="Each theme has its own colors, fonts, corner style and animated background.">
                  <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
                          {visibleThemes(settings.unlockedThemes).map((t) => {
                            const selected = settings.theme === t.id;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => onChange({ theme: t.id, accent: "auto" })}
                                className={cn(
                                  "group overflow-hidden rounded-xl border text-left transition-all",
                                  selected ? "border-accent/70 ring-2 ring-accent/40" : "border-line hover:-translate-y-0.5 hover:border-accent/30",
                                )}
                              >
                                {/* Mini preview drawn in the theme's own colors and fonts */}
                                <div className="relative h-20 overflow-hidden p-2.5" style={{ background: t.swatch.bg, color: t.swatch.text }}>
                                  <span
                                    className="absolute top-2 left-3 leading-none"
                                    style={{ fontFamily: t.fonts.display, fontSize: t.id === "arcade" ? 13 : t.id === "hacker" ? 30 : 24 }}
                                  >
                                    Aa
                                  </span>
                                  <div
                                    className="absolute right-2.5 bottom-2.5 h-2.5 w-14 rounded-full"
                                    style={{ background: `linear-gradient(90deg, ${t.swatch.accent[0]}, ${t.swatch.accent[1]})` }}
                                  />
                                  <div className="absolute bottom-6 left-3 h-2 w-16 rounded-full opacity-60" style={{ background: t.swatch.surface }} />
                                  <div className="absolute bottom-2.5 left-3 h-2 w-10 rounded-full opacity-60" style={{ background: t.swatch.surface }} />
                                  <span
                                    className="absolute top-2 right-2 rounded-full px-1.5 py-0.5 text-[9px] font-semibold tracking-wider uppercase"
                                    style={{ background: `${t.swatch.accent[0]}26`, color: t.swatch.accent[0] }}
                                  >
                                    {t.category}
                                  </span>
                                  {selected && (
                                    <span
                                      className="absolute right-2.5 bottom-6 flex size-5 items-center justify-center rounded-full"
                                      style={{ background: t.swatch.accent[0], color: t.swatch.bg }}
                                    >
                                      <Check className="size-3" strokeWidth={3} />
                                    </span>
                                  )}
                                </div>
                                <div className="bg-surface px-3 py-2">
                                  <span className="block truncate text-sm text-fg" style={{ fontFamily: t.fonts.body }}>
                                    {t.label}
                                  </span>
                                  <span className="block truncate text-[11px] text-subtle">{t.description}</span>
                                </div>
                              </button>
                            );
                          })}
                  </div>
                </Field>

                <div className="space-y-4 rounded-xl border border-line bg-bg/30 p-4">
                  <ToggleRow
                    title={tr("Cinematic 3D")}
                    hint="Every theme gets its own moving 3D scene, floating glass panels and a movie-style intro. Turn off on slow computers. Becomes still if your system asks for reduced motion."
                    checked={settings.cinematic}
                    onChange={(cinematic) => onChange({ cinematic })}
                  />
                  <ToggleRow
                    title={tr("Animated background")}
                    hint={`This theme: ${EFFECT_LABELS[currentTheme.effect]}. Turns off automatically if your system asks for reduced motion.`}
                    checked={settings.effects}
                    onChange={(effects) => onChange({ effects })}
                  />
                  <ToggleRow
                    title={tr("Sound effects")}
                    hint="Little synthesized sounds when you send and receive. Each theme has its own sound pack (Arcade = 8-bit)."
                    checked={settings.sounds}
                    onChange={(sounds) => {
                      onChange({ sounds });
                      if (sounds) playSound("receive", settings.theme, true);
                    }}
                  />
                  <ToggleRow
                    title={tr("Typewriter effect")}
                    hint="Replies appear smoothly as they stream. Hacker and Arcade type like a terminal."
                    checked={settings.typewriter}
                    onChange={(typewriter) => onChange({ typewriter })}
                  />
                </div>

                <Field label={tr("Accent color")} hint="'Theme default' uses the colors designed for the theme.">
                  <div className="flex flex-wrap gap-2.5">
                    {ACCENTS.map((a) => {
                      const selected = settings.accent === a.id;
                      const colors = a.id === "auto" ? currentTheme.swatch.accent : a.colors;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          title={a.label}
                          aria-label={a.label}
                          aria-pressed={selected}
                          onClick={() => onChange({ accent: a.id })}
                          className={cn(
                            "relative flex size-9 items-center justify-center rounded-full ring-offset-2 ring-offset-surface transition-transform hover:scale-105",
                            selected && "ring-2 ring-fg/70",
                          )}
                          style={{ background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})` }}
                        >
                          {selected ? (
                            <Check className="size-4 text-black/70" strokeWidth={3} />
                          ) : (
                            a.id === "auto" && <span className="text-[10px] font-bold text-black/60">AUTO</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </Field>

                <Field label={tr("AI avatar")} hint="Characters change with the personality (Orbi, Blaze, Frost…). Theme icon uses each theme's symbol instead.">
                  <Segmented<AvatarStyle>
                    value={settings.avatar}
                    onChange={(avatar) => onChange({ avatar })}
                    options={[
                      { value: "character", label: "Character" },
                      { value: "theme", label: "Theme icon" },
                    ]}
                  />
                </Field>

                <Field label={tr("Message layout")} hint="Bubbles is chat-app style. Flat puts both sides full width, like a document.">
                  <Segmented<LayoutId>
                    value={settings.layout}
                    onChange={(layout) => onChange({ layout })}
                    options={[
                      { value: "bubbles", label: "Bubbles" },
                      { value: "flat", label: "Flat" },
                    ]}
                  />
                </Field>
                <div className="flex flex-wrap gap-6">
                  <Field label={tr("Font")}>
                    <Segmented<FontFamilyId>
                      value={settings.fontFamily}
                      onChange={(fontFamily) => onChange({ fontFamily })}
                      options={[
                        { value: "theme", label: "Theme font" },
                        { value: "mono", label: "Mono" },
                      ]}
                    />
                  </Field>
                  <Field label={tr("Text size")}>
                    <Segmented<FontSizeId>
                      value={settings.fontSize}
                      onChange={(fontSize) => onChange({ fontSize })}
                      options={[
                        { value: "sm", label: "S" },
                        { value: "md", label: "M" },
                        { value: "lg", label: "L" },
                      ]}
                    />
                  </Field>
                </div>
              </>
            )}

            {tab === "instructions" && (
              <>
                <p className="text-xs leading-relaxed text-muted">
                  Personas are saved instructions for <strong className="text-fg">Custom</strong> mode. Switch between them from the chip in the message box.
                  The server wraps them in its own safety rules and limits each to {formatNumber(maxInstr)} characters.
                </p>
                <div className="flex flex-wrap gap-2">
                  {settings.personas.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onChange({ activePersonaId: p.id })}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm transition-colors",
                        p.id === activePersona.id ? "border-accent/50 bg-accent/10 text-fg" : "border-line text-muted hover:bg-surface-2",
                      )}
                    >
                      <span>{p.emoji}</span>
                      {p.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const id = `persona-${Date.now().toString(36)}`;
                      onChange({ personas: [...settings.personas, { id, name: "New persona", emoji: "✨", instructions: "" }], activePersonaId: id });
                    }}
                    className="flex items-center gap-1.5 rounded-xl border border-dashed border-line px-3 py-1.5 text-sm text-muted hover:border-accent/40 hover:text-fg"
                  >
                    <Plus className="size-3.5" /> New
                  </button>
                </div>

                <div className="space-y-3 rounded-xl border border-line bg-bg/30 p-4">
                  <div className="flex gap-2">
                    <input
                      value={activePersona.emoji}
                      onChange={(e) => updatePersona({ emoji: [...e.target.value].slice(-2).join("") || "🤖" })}
                      aria-label="Persona emoji"
                      className={cn(inputClass, "w-14 text-center text-lg")}
                    />
                    <input
                      value={activePersona.name}
                      maxLength={40}
                      onChange={(e) => updatePersona({ name: e.target.value })}
                      aria-label="Persona name"
                      placeholder="Persona name"
                      className={inputClass}
                    />
                    {settings.personas.length > 1 && (
                      <IconButton
                        label="Delete persona"
                        onClick={() => {
                          const rest = settings.personas.filter((p) => p.id !== activePersona.id);
                          onChange({ personas: rest, activePersonaId: rest[0].id });
                        }}
                        className="hover:text-danger"
                      >
                        <Trash2 className="size-4" />
                      </IconButton>
                    )}
                  </div>
                  <textarea
                    value={activePersona.instructions}
                    maxLength={maxInstr}
                    onChange={(e) => updatePersona({ instructions: e.target.value })}
                    rows={8}
                    placeholder={"Example:\nYou are a strict but friendly English teacher. Correct my grammar in every reply, explain each correction briefly, then answer my question."}
                    className={cn(inputClass, "resize-y font-mono text-[13px] leading-relaxed")}
                  />
                  <div className="flex items-center justify-between">
                    <div className="flex flex-wrap gap-1.5">
                      {PERSONA_TEMPLATES.map((t) => (
                        <button
                          key={t.name}
                          type="button"
                          onClick={() => updatePersona({ name: t.name, emoji: t.emoji, instructions: t.instructions })}
                          className="rounded-lg border border-line px-2 py-1 text-[11px] text-muted hover:border-accent/40 hover:text-fg"
                          title="Fill this persona with a template"
                        >
                          {t.emoji} {t.name}
                        </button>
                      ))}
                    </div>
                    <span className="shrink-0 font-mono text-xs text-subtle">
                      {activePersona.instructions.length.toLocaleString()} / {maxInstr.toLocaleString()}
                    </span>
                  </div>
                </div>
              </>
            )}

            {tab === "data" && (
              <>
                {account && (
                  <div className="flex items-center gap-3 rounded-xl border border-line bg-bg/30 p-4" data-testid="account-box">
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="font-medium text-fg">{account.mode === "code" ? "Unlocked with the access code" : `Logged in as ${account.user}`}</p>
                      <p className="text-xs text-muted">
                        {account.usage.chat.limit ? `${account.usage.chat.used}/${account.usage.chat.limit} messages today` : "No daily message limit"}
                        {account.usage.image.limit ? ` · ${account.usage.image.used}/${account.usage.image.limit} pictures` : ""}
                      </p>
                    </div>
                    {onLogOut && (
                      <div className="flex shrink-0 flex-col gap-1.5">
                        <button type="button" onClick={() => onLogOut()} className="rounded-lg border border-line px-3 py-1.5 text-sm text-muted hover:text-fg">
                          Log out
                        </button>
                        {account.mode === "accounts" && (
                          <button
                            type="button"
                            onClick={() => onLogOut(true)}
                            title="Signs this account out on every phone and computer"
                            className="rounded-lg px-3 py-1 text-xs text-danger hover:underline"
                          >
                            Log out everywhere
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                <div className="flex gap-3 rounded-xl border border-warn/25 bg-warn/5 p-4">
                  <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warn" />
                  <div className="space-y-1.5 text-xs leading-relaxed text-muted">
                    <p className="text-sm font-medium text-fg">How your data is stored</p>
                    <p>
                      Conversations and settings are saved in this browser's <code className="text-fg">localStorage</code>. It is{" "}
                      <strong className="text-fg">not encrypted</strong>: anyone using this browser profile (or any extension with access) can read
                      it. Clearing browser data deletes it.
                    </p>
                    <p>Attached files are kept in this browser's IndexedDB (also not encrypted) so they can be re-sent and viewed later.</p>
                    <p>Messages and files are sent to your Orbit server and then to Google's Gemini API to generate replies. Avoid sharing passwords or secrets.</p>
                  </div>
                </div>
                <Field label={tr("Export all conversations")} hint="Downloads every conversation as a JSON file (a full backup).">
                  <button
                    type="button"
                    disabled={conversations.length === 0}
                    onClick={() => {
                      exportAllConversations(conversations);
                      notify("Export started");
                    }}
                    className="rounded-lg border border-line bg-surface-2 px-4 py-2 text-sm text-fg hover:border-accent/40 disabled:opacity-40"
                  >
                    Export {conversations.length} conversation{conversations.length === 1 ? "" : "s"}
                  </button>
                </Field>
                <Field label={tr("Import a backup")} hint="Adds conversations from a Orbit AI .json export. Chats you already have are skipped.">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      if (file.size > 20 * 1024 * 1024) {
                        notify("That file is too large (max 20 MB).", "error");
                        return;
                      }
                      try {
                        const list = parseBackup(await file.text());
                        const added = onImport(list);
                        notify(added > 0 ? `Imported ${added} conversation${added === 1 ? "" : "s"}` : "Nothing new: all chats were already here");
                      } catch (err) {
                        notify(err instanceof Error ? err.message : "Import failed.", "error");
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-4 py-2 text-sm text-fg hover:border-accent/40"
                  >
                    <Upload className="size-4" /> Choose .json file
                  </button>
                </Field>
                <Field label={tr("Clear conversation history")} hint="Permanently deletes all conversations stored in this browser.">
                  <button
                    type="button"
                    disabled={conversations.length === 0}
                    onClick={() => setConfirmClear(true)}
                    className="rounded-lg bg-danger/15 px-4 py-2 text-sm font-medium text-danger ring-1 ring-danger/30 hover:bg-danger/25 disabled:opacity-40"
                  >
                    Clear all history
                  </button>
                </Field>
              </>
            )}

            {tab === "usage" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Conversations", value: formatNumber(conversations.length) },
                    { label: "Messages", value: formatNumber(usage.messages) },
                    { label: "Input tokens", value: formatNumber(usage.prompt) },
                    { label: "Output tokens", value: formatNumber(usage.output) },
                    { label: "Total tokens", value: formatNumber(usage.total) },
                    { label: "Local storage used", value: formatBytes(usage.bytes) },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl border border-line bg-bg/40 p-3">
                      <p className="text-xs text-muted">{s.label}</p>
                      <p className="mt-1 font-mono text-lg text-fg">{s.value}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs leading-relaxed text-subtle">
                  Token counts come from Gemini's usage metadata for {formatNumber(usage.withUsage)} replies stored in this browser. Input tokens
                  include the conversation history sent with each request. For billing and quota, check Google AI Studio.
                </p>
              </>
            )}
            {tab === "shortcuts" && (
              <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                {[
                  ["Command palette (actions, themes, chats)", "Ctrl + K"],
                  ["Send message", "Enter"],
                  ["New line", "Shift + Enter"],
                  ["New chat", "Ctrl + Alt + N"],
                  ["Toggle sidebar", "Ctrl + B"],
                  ["Open settings", "Ctrl + ,"],
                  ["Focus message box", "/"],
                  ["Stop generating", "Esc"],
                  ["Slash commands: /theme /personality /style /mode /web /new", "type /"],
                  ["Paste an image straight into the message box", "Ctrl + V"],
                  ["There's a secret somewhere… 🎮", "↑ ↑ ↓ ↓ …?"],
                ].map(([label, keys]) => (
                  <div key={label} className="flex items-center justify-between bg-bg/30 px-4 py-2.5 text-sm">
                    <span className="text-muted">{label}</span>
                    <kbd className="rounded-md border border-line bg-surface-2 px-2 py-0.5 font-mono text-xs text-fg">{keys}</kbd>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmClear}
        title={tr("Clear all history?")}
        description={`This permanently deletes ${conversations.length} conversation(s) from this browser. Export them first if you want a backup.`}
        confirmLabel="Delete everything"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          onClearAll();
          setConfirmClear(false);
          notify("History cleared");
        }}
      />
    </>
  );
}

function CharactersTab({ settings, onChange, onOpenCharacters }: { settings: Settings; onChange: (patch: Partial<Settings>) => void; onOpenCharacters?: () => void }) {
  const [note, setNote] = useState("");
  const addNote = () => {
    const text = note.trim().slice(0, 200);
    if (!text) return;
    if (!settings.memory.some((m) => m.toLowerCase() === text.toLowerCase())) onChange({ memory: [...settings.memory, text].slice(-20) });
    setNote("");
  };
  return (
    <>
      {onOpenCharacters && (
        <button type="button" onClick={onOpenCharacters} className="text-on-accent w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-medium">
          {tr("Open character collection")}
        </button>
      )}
      <div className="space-y-4 rounded-xl border border-line bg-bg/30 p-4">
        <ToggleRow
          title={tr("Floating companion")}
          hint="A small copy of your character floats in the corner during chats. Drag it anywhere, click it to poke. (Hidden on small screens.)"
          checked={settings.companion}
          onChange={(companion) => onChange({ companion })}
        />
        <ToggleRow
          title={tr("Voice blips")}
          hint="Retro game-style 'talking' sounds while the character types. Each character has its own pitch. Needs sound effects on."
          checked={settings.voiceBlips}
          onChange={(voiceBlips) => onChange({ voiceBlips })}
        />
        <ToggleRow
          title={tr("Stickers")}
          hint="Characters sometimes react to a reply with a sticker (more often when you say thanks or something funny)."
          checked={settings.stickers}
          onChange={(stickers) => onChange({ stickers })}
        />
        <ToggleRow
          title={tr("Holiday events")}
          hint="Christmas, New Year and Halloween outfits and decorations, based on your computer's date."
          checked={settings.seasonal}
          onChange={(seasonal) => onChange({ seasonal })}
        />
        <ToggleRow
          title={tr("Pixel-art characters in Arcade")}
          hint="In the Arcade theme, characters are drawn as chunky pixel art."
          checked={settings.pixelArt}
          onChange={(pixelArt) => onChange({ pixelArt })}
        />
      </div>

      <Field
        label={tr("Memory")}
        hint="Small facts about you (like your name or the projects you work on) that are sent with each message so the character remembers them. Stored only in this browser. Sensitive details are skipped on purpose."
      >
        <div className="space-y-3 rounded-xl border border-line bg-bg/30 p-4">
          <ToggleRow
            title={tr("Remember things about me")}
            hint="Every few messages, Gemini picks out lasting facts you said about yourself. You can edit or delete them here anytime."
            checked={settings.memoryEnabled}
            onChange={(memoryEnabled) => onChange({ memoryEnabled })}
          />
          {settings.memory.length === 0 ? (
            <p className="flex items-center gap-2 text-xs text-subtle">
              <Brain className="size-4" /> {tr("Nothing remembered yet.")}
            </p>
          ) : (
            <ul className="space-y-1">
              {settings.memory.map((m) => (
                <li key={m} className="flex items-center gap-2 rounded-lg bg-surface-2/60 px-3 py-1.5 text-sm">
                  <span className="min-w-0 flex-1 break-words">{m}</span>
                  <IconButton label={`Forget: ${m}`} size="sm" onClick={() => onChange({ memory: settings.memory.filter((x) => x !== m) })}>
                    <X className="size-3.5" />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addNote();
            }}
          >
            <input
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add something, e.g. I am learning React"
              className="min-w-0 flex-1 rounded-lg border border-line bg-surface-2 px-3 py-1.5 text-sm outline-none focus:border-accent"
            />
            <button type="submit" className="rounded-lg border border-line px-3 text-sm text-muted hover:text-fg">
              {tr("Add")}
            </button>
          </form>
          {settings.memory.length > 0 && (
            <button type="button" onClick={() => onChange({ memory: [] })} className="text-xs text-danger hover:underline">
              {tr("Forget everything")}
            </button>
          )}
        </div>
      </Field>
    </>
  );
}

function PromptsTab({ settings, onChange }: { settings: Settings; onChange: (patch: Partial<Settings>) => void }) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const save = () => {
    const t = title.trim().slice(0, 60);
    const body = text.trim().slice(0, 4000);
    if (!t || !body) return;
    const prompts = editing
      ? settings.prompts.map((p) => (p.id === editing ? { ...p, title: t, text: body } : p))
      : [...settings.prompts, { id: `p-${Date.now().toString(36)}`, title: t, text: body }].slice(-50);
    onChange({ prompts });
    setTitle("");
    setText("");
    setEditing(null);
  };
  return (
    <>
      <Field label={tr("Prompt library")} hint="Prompts you use often. Open them from the 📚 button in the message box.">
        <ul className="space-y-1.5">
          {settings.prompts.length === 0 && <li className="text-sm text-subtle">{tr("No prompts saved.")}</li>}
          {settings.prompts.map((p) => (
            <li key={p.id} className="flex items-start gap-2 rounded-lg border border-line bg-surface-2/40 px-3 py-2">
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => {
                  setEditing(p.id);
                  setTitle(p.title);
                  setText(p.text);
                }}
                title="Edit"
              >
                <span className="block truncate text-sm font-medium text-fg">{p.title}</span>
                <span className="block truncate text-xs text-subtle">{p.text}</span>
              </button>
              <IconButton label={`Delete ${p.title}`} size="sm" onClick={() => onChange({ prompts: settings.prompts.filter((x) => x.id !== p.id) })}>
                <Trash2 className="size-3.5" />
              </IconButton>
            </li>
          ))}
        </ul>
      </Field>
      <Field label={editing ? "Edit prompt" : "New prompt"}>
        <div className="space-y-2">
          <input
            value={title}
            maxLength={60}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title, e.g. Translate to Indonesian"
            className="w-full rounded-lg border border-line bg-surface-2 px-3 py-1.5 text-sm outline-none focus:border-accent"
          />
          <textarea
            value={text}
            maxLength={4000}
            rows={4}
            onChange={(e) => setText(e.target.value)}
            placeholder="The prompt text…"
            className="w-full resize-y rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent"
          />
          <div className="flex gap-2">
            <button type="button" onClick={save} disabled={!title.trim() || !text.trim()} className="text-on-accent rounded-lg bg-accent px-4 py-1.5 text-sm font-medium disabled:opacity-40">
              {editing ? "Save changes" : "Add prompt"}
            </button>
            {editing && (
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setTitle("");
                  setText("");
                }}
                className="rounded-lg border border-line px-4 py-1.5 text-sm text-muted"
              >
                {tr("Cancel")}
              </button>
            )}
          </div>
        </div>
      </Field>
    </>
  );
}
