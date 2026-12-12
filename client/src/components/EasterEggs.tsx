import { useEffect, useMemo, useRef } from "react";

// Fun full-screen effects for /matrix and /party (and the Konami code).
// They remove themselves after a few seconds.

export type EggId = "matrix" | "party" | null;

function MatrixOverlay() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const size = 18;
    const drops = Array.from({ length: Math.ceil(canvas.width / size) }, () => Math.random() * -40);
    const glyphs = "アカサタナハマヤラワ0123456789ORBIT";
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    let raf = 0;
    let last = 0;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 40) return;
      last = t;
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = `${size}px monospace`;
      drops.forEach((y, i) => {
        ctx.fillStyle = Math.random() < 0.05 ? "#eaffea" : "#22ff66";
        ctx.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], i * size, y * size);
        drops[i] = y * size > canvas.height && Math.random() > 0.96 ? 0 : y + 1;
      });
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="animate-fade-in pointer-events-none fixed inset-0 z-[80]">
      <canvas ref={ref} className="h-full w-full" />
      <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-mono text-2xl tracking-[0.3em] text-[#22ff66] [text-shadow:0_0_14px_#22ff66]">
        ACCESS GRANTED
      </p>
    </div>
  );
}

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        duration: 2.2 + Math.random() * 1.6,
        color: ["var(--nx-accent)", "var(--nx-accent-2)", "#fde047", "#f472b6", "#4ade80"][i % 5],
        size: 6 + Math.random() * 6,
        drift: (Math.random() - 0.5) * 200,
        spin: (Math.random() - 0.5) * 1080,
      })),
    [],
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-[80] overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute -top-4 block rounded-[2px]"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 0.6,
            background: p.color,
            animation: `confetti-fall ${p.duration}s cubic-bezier(.2,.6,.4,1) ${p.delay}s forwards`,
            ["--drift" as string]: `${p.drift}px`,
            ["--spin" as string]: `${p.spin}deg`,
          }}
        />
      ))}
    </div>
  );
}

export function EasterEggs({ egg, onDone }: { egg: EggId; onDone: () => void }) {
  useEffect(() => {
    if (!egg) return;
    const t = setTimeout(onDone, egg === "matrix" ? 5000 : 4200);
    return () => clearTimeout(t);
  }, [egg, onDone]);

  if (egg === "matrix") return <MatrixOverlay />;
  if (egg === "party") return <Confetti />;
  return null;
}

/** Calls `onUnlock` when the Konami code (↑↑↓↓←→←→BA) is typed outside of text fields. */
export function useKonami(onUnlock: () => void) {
  const progress = useRef(0);
  const cb = useRef(onUnlock);
  cb.current = onUnlock;
  useEffect(() => {
    const code = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === code[progress.current]) {
        progress.current++;
        if (progress.current === code.length) {
          progress.current = 0;
          cb.current();
        }
      } else {
        progress.current = key === code[0] ? 1 : 0;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
