import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { ThemeEffect } from "../lib/appearance";

// Animated backgrounds for themes. They sit behind the chat, ignore the mouse,
// pause when the tab is hidden, and turn off for "reduce motion" users.

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/** Small deterministic random so particles look scattered but don't jump on re-render. */
function seeded(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// ---------------- Canvas effects (matrix, stars, rain) ----------------

type CanvasMode = "matrix" | "stars" | "rain";

function CanvasEffect({ mode, accent }: { mode: CanvasMode; accent: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Particle state per mode
    const fontSize = 16;
    let drops: number[] = [];
    let stars: { x: number; y: number; speed: number; size: number }[] = [];
    let rain: { x: number; y: number; len: number; speed: number }[] = [];
    const glyphs = "アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789ABCDEF<>/{}$#";

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const columns = Math.ceil(width / fontSize);
      drops = Array.from({ length: columns }, () => Math.floor(Math.random() * -50));
      stars = Array.from({ length: Math.floor((width * height) / 9000) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        speed: 0.2 + Math.random() * 1.2,
        size: Math.random() < 0.15 ? 3 : 2,
      }));
      rain = Array.from({ length: Math.floor(width / 9) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        len: 10 + Math.random() * 18,
        speed: 4 + Math.random() * 5,
      }));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const fps = mode === "matrix" ? 18 : 40;

    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      if (document.hidden || time - last < 1000 / fps) return;
      last = time;

      if (mode === "matrix") {
        // Fade old characters to transparent instead of painting a background.
        ctx.globalCompositeOperation = "destination-out";
        ctx.fillStyle = "rgba(0,0,0,0.12)";
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = "source-over";
        ctx.font = `${fontSize}px "JetBrains Mono Variable", monospace`;
        for (let i = 0; i < drops.length; i++) {
          const y = drops[i] * fontSize;
          if (y > 0) {
            const char = glyphs[Math.floor(Math.random() * glyphs.length)];
            ctx.fillStyle = Math.random() < 0.04 ? "#eafff0" : accent;
            ctx.fillText(char, i * fontSize, y);
          }
          if (y > height && Math.random() > 0.975) drops[i] = 0;
          drops[i]++;
        }
      } else if (mode === "stars") {
        ctx.clearRect(0, 0, width, height);
        for (const s of stars) {
          s.y += s.speed;
          if (s.y > height) {
            s.y = -4;
            s.x = Math.random() * width;
          }
          ctx.fillStyle = s.size === 3 ? accent : "#ffffff";
          ctx.globalAlpha = s.size === 3 ? 0.9 : 0.35 + s.speed * 0.3;
          ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size); // square = pixel look
        }
        ctx.globalAlpha = 1;
      } else {
        ctx.clearRect(0, 0, width, height);
        ctx.strokeStyle = "rgba(255, 228, 200, 0.22)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const r of rain) {
          r.y += r.speed;
          r.x -= r.speed * 0.15;
          if (r.y > height) {
            r.y = -r.len;
            r.x = Math.random() * (width + 60);
          }
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x - r.len * 0.15, r.y + r.len);
        }
        ctx.stroke();
      }
    };
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [mode, accent]);

  const opacity = mode === "matrix" ? 0.22 : mode === "stars" ? 0.8 : 0.6;
  return <canvas ref={ref} className="h-full w-full" style={{ opacity }} />;
}

// ---------------- CSS effects ----------------

function Petals() {
  const petals = useMemo(() => Array.from({ length: 16 }, (_, i) => i), []);
  return (
    <>
      {petals.map((i) => (
        <span
          key={i}
          className="fx-petal"
          style={
            {
              left: `${seeded(i, 1) * 100}%`,
              animationDuration: `${11 + seeded(i, 2) * 10}s`,
              animationDelay: `${-seeded(i, 3) * 20}s`,
              transform: `scale(${0.6 + seeded(i, 4) * 0.7})`,
              "--sway": `${30 + seeded(i, 5) * 60}px`,
            } as CSSProperties
          }
        />
      ))}
    </>
  );
}

function Embers() {
  const embers = useMemo(() => Array.from({ length: 18 }, (_, i) => i), []);
  return (
    <>
      <div className="fx-fog" style={{ left: "-20%", top: "10%", background: "rgb(155 28 49 / 0.10)" }} />
      <div className="fx-fog" style={{ right: "-25%", bottom: "-10%", background: "rgb(212 175 55 / 0.07)", animationDelay: "-14s" }} />
      {embers.map((i) => (
        <span
          key={i}
          className="fx-ember"
          style={
            {
              left: `${seeded(i, 7) * 100}%`,
              animationDuration: `${9 + seeded(i, 8) * 12}s`,
              animationDelay: `${-seeded(i, 9) * 20}s`,
              "--sway": `${(seeded(i, 10) - 0.5) * 120}px`,
            } as CSSProperties
          }
        />
      ))}
    </>
  );
}

function Aurora() {
  return (
    <>
      <div className="fx-blob" style={{ left: "-10%", top: "-10%", background: "var(--nx-accent)" }} />
      <div className="fx-blob" style={{ right: "-15%", top: "5%", background: "var(--nx-accent-2)", animationDelay: "-8s" }} />
      <div className="fx-blob" style={{ left: "25%", top: "20%", background: "#38bdf8", animationDelay: "-15s", opacity: 0.14 }} />
    </>
  );
}

function Synthwave() {
  return (
    <>
      <div className="fx-sun" />
      <div className="fx-grid" />
    </>
  );
}

// ---------------- Main component ----------------

interface Props {
  effect: ThemeEffect;
  enabled: boolean;
  /** Changes when theme/accent change so canvas colors refresh. */
  colorKey: string;
}

export function ThemeEffects({ effect, enabled, colorKey }: Props) {
  const reduced = usePrefersReducedMotion();
  const [accent, setAccent] = useState("#22d3ee");

  useEffect(() => {
    // Read the live accent color from CSS after the theme switches.
    const id = requestAnimationFrame(() => {
      const value = getComputedStyle(document.documentElement).getPropertyValue("--nx-accent").trim();
      if (value) setAccent(value);
    });
    return () => cancelAnimationFrame(id);
  }, [colorKey]);

  if (!enabled || reduced || effect === "none") return null;

  return (
    <div className="fx-layer" aria-hidden="true">
      {effect === "matrix" && <CanvasEffect mode="matrix" accent={accent} />}
      {effect === "stars" && <CanvasEffect mode="stars" accent={accent} />}
      {effect === "rain" && <CanvasEffect mode="rain" accent={accent} />}
      {effect === "petals" && <Petals />}
      {effect === "embers" && <Embers />}
      {effect === "aurora" && <Aurora />}
      {effect === "synthwave" && <Synthwave />}
      {effect === "scan" && <div className="fx-scan" />}
    </div>
  );
}
