import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { AvatarStyle, ModeId, PersonalityId, ThemeId } from "../types";
import { getPersonality, getTheme } from "../lib/appearance";
import { getMode } from "../lib/modes";
import { ThemeAvatar } from "./ThemeAvatar";
import { Mascot, type MascotMood } from "./Mascot";
import { timeLine } from "../lib/characterLife";
import { SEASON_LINES, quoteOfTheDay, type Season } from "../lib/fun";
import { tr } from "../lib/i18n";

interface Props {
  mode: ModeId;
  theme: ThemeId;
  personality: PersonalityId;
  avatar: AvatarStyle;
  immersive: boolean;
  onPick: (prompt: string) => void;
  customConfigured: boolean;
  onOpenSettings: () => void;
  /** Called when the character is clicked (for a sound effect) */
  onPoke?: () => void;
  onOpenCharacters?: () => void;
  /** Days in a row you've opened Orbit */
  streak?: number;
  season?: Season;
}

const SLEEP_AFTER_MS = 60_000;

export function WelcomeScreen({ mode, theme, personality, avatar, immersive, onPick, customConfigured, onOpenSettings, onPoke, onOpenCharacters, streak = 0, season = null }: Props) {
  const info = getMode(mode);
  const [before, highlight, after] = getTheme(theme).greeting;
  const pInfo = getPersonality(personality);
  const greetingBubble = immersive && avatar === "character";
  const Icon = info.icon;

  // ---------- Character reactions: poke it, or leave it alone until it dozes off ----------
  const [line, setLine] = useState<string | null>(null);
  const [mood, setMood] = useState<MascotMood>(null);
  const [hops, setHops] = useState(0);
  const timers = useRef<number[]>([]);
  const lastPoke = useRef(-1);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const poke = () => {
    clearTimers();
    // Pick a different line than last time.
    let i = Math.floor(Math.random() * pInfo.pokes.length);
    if (pInfo.pokes.length > 1 && i === lastPoke.current) i = (i + 1) % pInfo.pokes.length;
    lastPoke.current = i;
    setLine(pInfo.pokes[i]);
    setMood("surprised");
    setHops((h) => h + 1);
    onPoke?.();
    timers.current.push(window.setTimeout(() => setMood("happy"), 600));
    timers.current.push(window.setTimeout(() => { setMood(null); setLine(null); }, 3800));
  };

  // Doze off after a minute without any activity; wake up on mouse/keyboard.
  useEffect(() => {
    let sleepTimer = window.setTimeout(() => setMood("sleepy"), SLEEP_AFTER_MS);
    const wake = () => {
      clearTimeout(sleepTimer);
      setMood((m) => (m === "sleepy" ? null : m));
      sleepTimer = window.setTimeout(() => setMood("sleepy"), SLEEP_AFTER_MS);
    };
    window.addEventListener("pointermove", wake);
    window.addEventListener("keydown", wake);
    return () => {
      clearTimeout(sleepTimer);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);

  // New personality: reset reactions.
  useEffect(() => {
    clearTimers();
    setLine(null);
    setMood(null);
  }, [personality]);

  useEffect(() => clearTimers, []);

  const bubbleText = mood === "sleepy" ? "zzz… *mumbles* …five more minutes…" : (line ?? pInfo.hello);
  const [clockLine] = useState(() => (season ? SEASON_LINES[season] : timeLine()));
  const [quote] = useState(() => quoteOfTheDay());

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 pt-[8vh] pb-8 sm:px-6">
      {avatar === "character" ? (
        <div className="animate-fade-up relative mb-4 flex flex-col items-center">
          {(immersive || line) && (
            // The character greets you first (and answers when you poke it).
            <div
              key={bubbleText}
              className="animate-fade-up relative mb-2 max-w-sm rounded-2xl rounded-bl-md border border-accent/25 bg-surface/90 px-4 py-2.5 text-sm text-fg shadow-lg backdrop-blur"
            >
              {bubbleText}
              {!line && mood !== "sleepy" && clockLine && <span className="mt-1 block text-xs text-muted">{clockLine}</span>}
              <span className="absolute -bottom-1.5 left-6 size-3 rotate-45 border-r border-b border-accent/25 bg-surface/90" />
            </div>
          )}
          <div className="absolute inset-x-0 bottom-8 mx-auto size-20 rounded-full bg-accent/20 blur-2xl" />
          <button
            type="button"
            onClick={poke}
            title={`Poke ${pInfo.helper}`}
            aria-label={`Poke ${pInfo.helper}`}
            className="relative cursor-pointer rounded-full transition-transform hover:scale-105 active:scale-95"
          >
            <Mascot key={personality} entrance personality={personality} mood={mood} bounceKey={hops} className="size-28" pixelable />
          </button>
          <button
            type="button"
            onClick={onOpenCharacters}
            title={tr("Meet all the characters")}
            className="mt-1 rounded-full border border-line bg-surface/70 px-3 py-0.5 text-xs text-muted transition hover:border-accent/40 hover:text-fg"
          >
            {pInfo.helper} · {pInfo.label} <span className="text-accent">· switch</span>
          </button>
        </div>
      ) : (
        <div className="animate-fade-up relative mb-6">
          <div className="absolute inset-0 rounded-full bg-accent/20 blur-2xl" />
          <ThemeAvatar theme={theme} className="relative size-14" />
        </div>
      )}
      <h1 className="nx-display animate-fade-up text-center text-2xl leading-snug font-semibold sm:text-3xl">
        <span className="nx-display-scale nx-cursor">
          {before}
          <span className="nx-highlight">{highlight}</span>
          {after}
        </span>
      </h1>
      <p className="animate-fade-up mt-3 text-center text-sm text-muted">
        <Icon className="mr-1.5 inline size-4 -translate-y-px text-accent" />
        {info.label} mode · {info.tagline}
      </p>
      {personality !== "nexus" && !greetingBubble && (
        <p className="animate-fade-up mt-3 max-w-md rounded-2xl border border-line bg-surface/60 px-4 py-2 text-center text-sm text-muted">
          <span className="mr-1.5">{getPersonality(personality).emoji}</span>
          <span className="font-medium text-fg">{getPersonality(personality).helper}:</span> <span className="italic">“{getPersonality(personality).sample}”</span>
          {getPersonality(personality).disclaimer && <span className="mt-1 block text-[11px] text-subtle not-italic">⚠ {getPersonality(personality).disclaimer}</span>}
        </p>
      )}

      {mode === "custom" && !customConfigured && (
        <button
          type="button"
          onClick={onOpenSettings}
          className="mt-5 rounded-xl border border-warn/30 bg-warn/10 px-4 py-2.5 text-sm text-warn hover:bg-warn/15"
        >
          Custom mode has no instructions yet. Set them up in Settings →
        </button>
      )}

      {greetingBubble && pInfo.disclaimer && <p className="mt-3 max-w-md text-center text-[11px] text-subtle">⚠ {pInfo.disclaimer}</p>}

      <div className="animate-fade-up mt-6 flex w-full max-w-lg items-center gap-3 rounded-2xl border border-line bg-surface/60 px-4 py-3" data-testid="daily-card">
        <span className="text-2xl">💡</span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium tracking-wider text-subtle uppercase">{tr("Quote of the day")}</p>
          <p className="text-sm text-fg italic">“{quote}”</p>
        </div>
        {streak > 0 && (
          <span className="shrink-0 rounded-full border border-orange-400/30 bg-orange-400/10 px-2.5 py-1 text-xs font-semibold text-orange-500" title={tr("Days in a row you've opened Orbit")}>
            🔥 {streak} {streak === 1 ? "day" : "days"}
          </span>
        )}
      </div>

      <div className="mt-6 grid w-full gap-3 sm:grid-cols-2">
        {info.suggestions.map((s, i) => (
          <button
            key={s.title}
            type="button"
            onClick={() => onPick(s.prompt)}
            style={{ animationDelay: `${i * 50}ms` }}
            className="nx-tilt group animate-fade-up rounded-xl border border-line bg-surface/60 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:bg-surface"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-fg">{s.title}</span>
              <ArrowUpRight className="size-4 text-subtle transition-colors group-hover:text-accent" />
            </div>
            <p className="mt-1.5 line-clamp-2 text-sm text-muted">{s.prompt}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
