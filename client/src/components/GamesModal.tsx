import { useState } from "react";
import { Brain, Gamepad2, Hash, Map as MapIcon, Scissors } from "lucide-react";
import type { PersonalityId } from "../types";
import { getPersonality } from "../lib/appearance";
import { cn } from "../lib/utils";
import { Modal } from "./ui/Modal";
import { Mascot, type MascotMood } from "./Mascot";
import { tr } from "../lib/i18n";

interface Props {
  open: boolean;
  onClose: () => void;
  personality: PersonalityId;
  /** Starts a quiz in the chat */
  onQuiz: (topic: string) => void;
  /** Starts a text adventure in a new chat */
  onAdventure: (setting: string) => void;
  /** A game was won (friendship points, sounds) */
  onWin?: () => void;
  onSound?: (event: "click" | "receive" | "error" | "secret") => void;
  /** Results, for little achievements */
  onResult?: (result: { game: "rps"; outcome: "win" | "lose" | "tie" } | { game: "guess"; tries: number }) => void;
}

type Game = "rps" | "guess" | "quiz" | "adventure";

const RPS = [
  { id: "rock", emoji: "✊", beats: "scissors" },
  { id: "paper", emoji: "✋", beats: "rock" },
  { id: "scissors", emoji: "✌️", beats: "paper" },
] as const;

const WIN_LINES = ["Nooo! You got me!", "GG, well played!", "Okay okay, you win this one."];
const LOSE_LINES = ["Hehe, I win!", "Too easy~", "Victory is mine!"];
const TIE_LINES = ["Great minds think alike!", "A tie! Again?", "Jinx!"];
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/** Little games to play with your character while you take a break. */
export function GamesModal({ open, onClose, personality, onQuiz, onAdventure, onWin, onSound, onResult }: Props) {
  const info = getPersonality(personality);
  const [game, setGame] = useState<Game>("rps");
  const [line, setLine] = useState(`${info.helper} wants to play!`);
  const [mood, setMood] = useState<MascotMood>(null);
  const [hops, setHops] = useState(0);

  // Rock paper scissors
  const [score, setScore] = useState({ you: 0, me: 0 });
  const [last, setLast] = useState<{ you: string; me: string } | null>(null);

  // Guess the number
  const [secret, setSecret] = useState(() => 1 + Math.floor(Math.random() * 100));
  const [guess, setGuess] = useState("");
  const [tries, setTries] = useState(0);
  const [solved, setSolved] = useState(false);

  // Quiz and adventure
  const [topic, setTopic] = useState("");
  const [setting, setSetting] = useState("");

  const react = (text: string, m: MascotMood, hop = false) => {
    setLine(text);
    setMood(m);
    if (hop) setHops((h) => h + 1);
  };

  const playRps = (you: (typeof RPS)[number]) => {
    const me = pick(RPS);
    setLast({ you: you.emoji, me: me.emoji });
    if (you.id === me.id) {
      react(pick(TIE_LINES), "surprised");
      onSound?.("click");
      onResult?.({ game: "rps", outcome: "tie" });
    } else if (you.beats === me.id) {
      setScore((s) => ({ ...s, you: s.you + 1 }));
      react(pick(WIN_LINES), "sad");
      onSound?.("receive");
      onWin?.();
      onResult?.({ game: "rps", outcome: "win" });
    } else {
      setScore((s) => ({ ...s, me: s.me + 1 }));
      react(pick(LOSE_LINES), "happy", true);
      onSound?.("error");
      onResult?.({ game: "rps", outcome: "lose" });
    }
  };

  const submitGuess = () => {
    const n = Number(guess);
    if (!Number.isInteger(n) || n < 1 || n > 100) {
      react("Between 1 and 100, please!", "surprised");
      return;
    }
    const t = tries + 1;
    setTries(t);
    setGuess("");
    if (n === secret) {
      setSolved(true);
      react(`YES! It was ${secret}! You got it in ${t} ${t === 1 ? "try" : "tries"}!`, "happy", true);
      onSound?.("secret");
      onWin?.();
      onResult?.({ game: "guess", tries: t });
    } else {
      const far = Math.abs(n - secret) > 25;
      react(n < secret ? (far ? "Way higher!" : "A bit higher…") : far ? "Way lower!" : "A bit lower…", far ? null : "surprised");
      onSound?.("click");
    }
  };

  const newNumber = () => {
    setSecret(1 + Math.floor(Math.random() * 100));
    setTries(0);
    setSolved(false);
    react("I'm thinking of a new number from 1 to 100…", null);
  };

  return (
    <Modal open={open} onClose={onClose} title={tr("Play")}>
      <div className="flex gap-1 border-b border-line px-4 pt-2">
        {(
          [
            ["rps", "Rock paper scissors", Scissors],
            ["guess", "Guess the number", Hash],
            ["quiz", "Quiz", Brain],
            ["adventure", "Adventure", MapIcon],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setGame(id);
              setMood(null);
              setLine(id === "guess" ? "I'm thinking of a number from 1 to 100…" : id === "quiz" ? "Pick a topic and I'll quiz you in the chat!" : id === "adventure" ? "A text adventure! I'll be your narrator." : `${info.helper} wants to play!`);
            }}
            className={cn("flex items-center gap-1.5 border-b-2 px-2 py-2 text-xs transition sm:text-sm", game === id ? "border-accent text-fg" : "border-transparent text-muted hover:text-fg")}
          >
            <Icon className="size-4" /> {tr(label)}
          </button>
        ))}
      </div>

      <div className="flex flex-col items-center p-5">
        <div key={line} className="animate-fade-up mb-1 rounded-2xl border border-accent/25 bg-surface-2/60 px-4 py-2 text-sm">
          {line}
        </div>
        <Mascot personality={personality} mood={mood} bounceKey={hops} className="size-24" pixelable />

        {game === "rps" && (
          <div className="mt-3 flex w-full flex-col items-center gap-3">
            <p className="text-sm text-muted">
              You <span className="font-semibold text-fg">{score.you}</span> : <span className="font-semibold text-fg">{score.me}</span> {info.helper}
            </p>
            {last && (
              <p className="text-2xl">
                {last.you} <span className="text-sm text-subtle">vs</span> {last.me}
              </p>
            )}
            <div className="flex gap-2">
              {RPS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => playRps(r)}
                  aria-label={r.id}
                  className="size-14 rounded-2xl border border-line bg-surface-2 text-2xl transition hover:-translate-y-0.5 hover:border-accent/50"
                >
                  {r.emoji}
                </button>
              ))}
            </div>
          </div>
        )}

        {game === "guess" && (
          <div className="mt-3 flex w-full flex-col items-center gap-2">
            <p className="text-xs text-subtle">Tries: {tries}</p>
            {solved ? (
              <button type="button" onClick={newNumber} className="text-on-accent rounded-lg bg-accent px-4 py-1.5 text-sm font-medium">
                {tr("Play again")}
              </button>
            ) : (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  submitGuess();
                }}
              >
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={guess}
                  onChange={(e) => setGuess(e.target.value)}
                  aria-label="Your guess"
                  autoFocus
                  className="w-24 rounded-lg border border-line bg-surface-2 px-3 py-1.5 text-center text-sm outline-none focus:border-accent"
                />
                <button type="submit" className="text-on-accent rounded-lg bg-accent px-4 py-1.5 text-sm font-medium">
                  {tr("Guess")}
                </button>
              </form>
            )}
          </div>
        )}

        {game === "adventure" && (
          <form
            className="mt-3 flex w-full flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              onAdventure(setting.trim());
              onClose();
            }}
          >
            <div className="flex flex-wrap justify-center gap-1.5">
              {["A haunted pixel castle", "Lost on a space station", "A dragon's library", "Cyberpunk city heist"].map((idea) => (
                <button key={idea} type="button" onClick={() => setSetting(idea)} className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted hover:border-accent/40 hover:text-fg">
                  {idea}
                </button>
              ))}
            </div>
            <input
              value={setting}
              maxLength={120}
              onChange={(e) => setSetting(e.target.value)}
              placeholder="Setting (empty = surprise me)"
              className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <button type="submit" className="text-on-accent flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium">
              <MapIcon className="size-4" /> {tr("Start adventure")}
            </button>
            <p className="text-center text-[11px] text-subtle">Opens a new chat. Pick choices with the buttons, or type your own action.</p>
          </form>
        )}

        {game === "quiz" && (
          <form
            className="mt-3 flex w-full flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              onQuiz(topic.trim());
              onClose();
            }}
          >
            <input
              value={topic}
              maxLength={80}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Topic (empty = surprise me): space, JavaScript, history…"
              className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <button type="submit" className="text-on-accent flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium">
              <Gamepad2 className="size-4" /> {tr("Start quiz in chat")}
            </button>
          </form>
        )}
      </div>
    </Modal>
  );
}
