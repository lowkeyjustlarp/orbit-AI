import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { PersonalityId } from "../types";
import { getPersonality } from "../lib/appearance";
import { storage } from "../lib/storage";
import { idleScene } from "../lib/fun";
import { Mascot, type MascotMood, type MascotState } from "./Mascot";
import { tr } from "../lib/i18n";

interface Props {
  personality: PersonalityId;
  state: MascotState;
  mood: MascotMood;
  bounceKey: number;
  /** A line the companion should say by itself (e.g. late-night reminder) */
  say?: string | null;
  onPoke?: () => void;
  onHide: () => void;
  /** Other characters who might drop by to chat when you're idle */
  friends?: { id: PersonalityId; name: string }[];
  /** Pause idle chatter (e.g. while a reply streams) */
  busy?: boolean;
}

const IDLE_MS = 50_000;

const SIZE = 72;

/** Keeps the companion inside the window. */
function clamp(pos: { x: number; y: number }) {
  return {
    x: Math.min(Math.max(8, pos.x), window.innerWidth - SIZE - 8),
    y: Math.min(Math.max(8, pos.y), window.innerHeight - SIZE - 8),
  };
}

/**
 * A little floating copy of your character. Drag it anywhere (the spot is
 * remembered), click it for a reaction, or hide it with the ×.
 */
export function Companion({ personality, state, mood, bounceKey, say, onPoke, onHide, friends = [], busy = false }: Props) {
  const info = getPersonality(personality);
  const [pos, setPos] = useState(() => clamp(storage.loadCompanionPos() ?? { x: window.innerWidth - SIZE - 24, y: window.innerHeight - SIZE - 150 }));
  const [line, setLine] = useState<string | null>(null);
  const [pokeMood, setPokeMood] = useState<MascotMood>(null);
  const [hops, setHops] = useState(0);
  const drag = useRef<{ dx: number; dy: number; moved: boolean } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const lastLine = useRef(-1);

  useEffect(() => {
    const onResize = () => setPos((p) => clamp(p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Say things by itself (once per new line).
  useEffect(() => {
    if (!say) return;
    setLine(say);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setLine(null), 7000);
  }, [say]);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Idle banter: after a while with no activity, say something (sometimes a friend visits).
  const [visitor, setVisitor] = useState<{ id: PersonalityId; line: string } | null>(null);
  const friendsRef = useRef(friends);
  friendsRef.current = friends;
  useEffect(() => {
    if (busy) return;
    let idle: number | undefined;
    const scene: number[] = [];
    const reset = () => {
      clearTimeout(idle);
      idle = window.setTimeout(play, IDLE_MS);
    };
    const play = () => {
      const s = idleScene(friendsRef.current.filter((f) => f.id !== personality));
      setLine(s.a);
      if (s.kind === "duo") {
        scene.push(window.setTimeout(() => setVisitor({ id: s.friend, line: s.b }), 2600));
        scene.push(window.setTimeout(() => setVisitor(null), 7500));
      }
      scene.push(window.setTimeout(() => setLine(null), s.kind === "duo" ? 7500 : 4500));
      reset();
    };
    reset();
    const events = ["pointerdown", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, reset));
    return () => {
      clearTimeout(idle);
      scene.forEach(clearTimeout);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [busy, personality]);

  const poke = () => {
    let i = Math.floor(Math.random() * info.pokes.length);
    if (info.pokes.length > 1 && i === lastLine.current) i = (i + 1) % info.pokes.length;
    lastLine.current = i;
    setLine(info.pokes[i]);
    setPokeMood("surprised");
    setHops((h) => h + 1);
    onPoke?.();
    clearTimeout(timer.current);
    window.setTimeout(() => setPokeMood("happy"), 500);
    timer.current = window.setTimeout(() => {
      setLine(null);
      setPokeMood(null);
    }, 3500);
  };

  const bubbleLeft = pos.x > window.innerWidth / 2;

  return (
    <div
      className="nx-companion group fixed z-30 hidden select-none sm:block"
      style={{ left: pos.x, top: pos.y, width: SIZE, height: SIZE }}
      data-testid="companion"
    >
      {line && (
        <div
          key={line}
          className="nx-bubble-in absolute bottom-full mb-1 w-max max-w-56 rounded-2xl border border-accent/25 bg-surface/95 px-3 py-2 text-xs text-fg shadow-xl backdrop-blur"
          style={bubbleLeft ? { right: 0 } : { left: 0 }}
        >
          {line}
        </div>
      )}
      {visitor && (
        <div className="nx-bubble-in absolute top-1/2 flex -translate-y-1/2 items-center gap-1" style={bubbleLeft ? { right: "100%" } : { left: "100%" }} data-testid="companion-visitor">
          {!bubbleLeft && <Mascot key={visitor.id} entrance personality={visitor.id} mood="happy" className="size-12" animated={false} />}
          <span className="w-max max-w-44 rounded-2xl border border-line bg-surface/95 px-2.5 py-1.5 text-xs shadow-lg">{visitor.line}</span>
          {bubbleLeft && <Mascot key={visitor.id} entrance personality={visitor.id} mood="happy" className="size-12" animated={false} />}
        </div>
      )}
      <button
        type="button"
        aria-label={`${info.helper} (drag to move, click to poke)`}
        title={`${info.helper}: drag me, or click to poke`}
        className="size-full cursor-grab touch-none rounded-full active:cursor-grabbing"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const next = clamp({ x: e.clientX - d.dx, y: e.clientY - d.dy });
          if (Math.abs(next.x - pos.x) + Math.abs(next.y - pos.y) > 3) d.moved = true;
          if (d.moved) setPos(next);
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (!d) return;
          if (d.moved) storage.saveCompanionPos(pos);
          else poke();
        }}
      >
        <Mascot personality={personality} state={state} mood={pokeMood ?? mood} bounceKey={bounceKey + hops} className="size-full drop-shadow-lg" pixelable />
      </button>
      <button
        type="button"
        onClick={onHide}
        aria-label={tr("Hide companion")}
        title="Hide companion (turn it back on in Settings → Characters)"
        className="absolute -top-1 -right-1 hidden size-5 items-center justify-center rounded-full border border-line bg-surface text-muted shadow group-hover:flex hover:text-fg"
      >
        <X className="size-3" />
      </button>
    </div>
  );
}
