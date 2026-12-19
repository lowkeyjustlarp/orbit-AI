import { useEffect, useRef, useState } from "react";
import { getTheme } from "../lib/appearance";
import { createScene, glowSprite, mix, rgba, THEME_SCENES, type Cam, type Flare, type Palette, type Rgb } from "../lib/cinemaScenes";
import type { ThemeId } from "../types";

/**
 * Cinematic 3D: every theme gets its own moving 3D scene (see lib/cinemaScenes.ts)
 * behind floating glass panels. This component runs the camera (mouse parallax,
 * a slow dolly and a fly-in when the theme changes), the shared lens effects
 * (anamorphic flare, vignette, letterbox shading, grain) and the 3D card tilt.
 *
 * Plain 2D canvas, no extra library. It stops while the tab is hidden and shows a
 * still frame when the system asks for reduced motion.
 */

/** Reads a theme color (e.g. the accent) as RGB numbers. */
function readColor(cssColor: string, fallback: Rgb): Rgb {
  const probe = document.createElement("span");
  probe.style.color = cssColor;
  probe.style.display = "none";
  document.body.appendChild(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  const m = value.match(/(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : fallback;
}

const FLY_IN_MS = 3200;
const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

export function CinematicScene({ theme, colorKey }: { theme: ThemeId; colorKey: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const light = !!getTheme(theme).light;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bg = readColor("var(--color-bg)", [7, 11, 24]);
    const palette: Palette = {
      bg,
      deep: light ? mix(bg, [0, 0, 0], 0.08) : mix(bg, [0, 0, 0], 0.4),
      accent: readColor("var(--color-accent)", [34, 211, 238]),
      accent2: readColor("var(--color-accent-2)", [59, 130, 246]),
      fg: readColor("var(--color-fg)", [230, 236, 255]),
      light,
    };
    const scene = createScene(THEME_SCENES[theme] ?? "space", palette);
    const flareGlow = glowSprite(mix(palette.accent, [255, 255, 255], 0.5), 128, 0.08);

    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene.resize(w, h);
    };
    resize();

    // Mouse parallax, eased so the camera glides instead of snapping.
    const target = { x: 0, y: 0 };
    const cam: Cam = { x: 0, y: 0, t: 0, dt: 0, push: 0 };
    const born = performance.now();

    const drawFlare = (f: Flare) => {
      const cx = w / 2;
      const cy = h / 2;
      const s = f.strength * (light ? 0.5 : 1);
      ctx.save();
      ctx.globalCompositeOperation = light ? "source-over" : "lighter";
      // Source glow.
      const size = Math.min(w, h) * 0.35;
      ctx.globalAlpha = 0.55 * s;
      ctx.drawImage(flareGlow, f.x - size / 2, f.y - size / 2, size, size);
      // Anamorphic streak, the wide horizontal line of a movie lens.
      const streak = ctx.createLinearGradient(f.x - w * 0.6, 0, f.x + w * 0.6, 0);
      streak.addColorStop(0, rgba(palette.accent, 0));
      streak.addColorStop(0.5, rgba(mix(palette.accent, [255, 255, 255], 0.6), 0.5 * s));
      streak.addColorStop(1, rgba(palette.accent, 0));
      ctx.globalAlpha = 1;
      ctx.fillStyle = streak;
      ctx.fillRect(f.x - w * 0.6, f.y - 1.5, w * 1.2, 3);
      ctx.globalAlpha = 0.35;
      ctx.fillRect(f.x - w * 0.6, f.y - 6, w * 1.2, 12);
      // Ghosts along the line through the center of the frame.
      const ghosts: [number, number, Rgb, number][] = [
        [0.45, 0.05, palette.accent, 0.1],
        [1.15, 0.09, palette.accent2, 0.07],
        [1.6, 0.03, [255, 255, 255], 0.12],
        [2.05, 0.14, palette.accent, 0.05],
      ];
      for (const [at, r, c, a] of ghosts) {
        const gx = f.x + (cx - f.x) * at;
        const gy = f.y + (cy - f.y) * at;
        const gr = Math.min(w, h) * r;
        const g = ctx.createRadialGradient(gx, gy, gr * 0.2, gx, gy, gr);
        g.addColorStop(0, rgba(c, a * s));
        g.addColorStop(0.8, rgba(c, a * s * 0.6));
        g.addColorStop(1, rgba(c, 0));
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    // Quality check: if this computer can't keep ~38 fps, drop the costly
    // extras (glass blur, moving grain). The 3D scene itself keeps running.
    const root = document.documentElement;
    let measureFrom = 0;
    let frames = 0;
    let checked = reduced;
    const checkSpeed = (now: number) => {
      if (!measureFrom) measureFrom = now + 1500; // skip start-up hiccups
      if (now < measureFrom) return;
      frames++;
      if (now - measureFrom >= 3000) {
        checked = true;
        if ((frames * 1000) / (now - measureFrom) < 38) root.dataset.cineLite = "on";
      }
    };

    let last = performance.now();
    const frame = (now: number) => {
      const rawDt = now - last;
      if (!checked && !document.hidden) checkSpeed(now);
      cam.dt = reduced ? 0 : Math.min(50, rawDt);
      last = now;
      cam.t = now;
      cam.x += (target.x - cam.x) * 0.04;
      cam.y += (target.y - cam.y) * 0.04;
      // Fly in from far away, then breathe in and out slowly (a dolly shot).
      const fly = reduced ? 1 : easeOut((now - born) / FLY_IN_MS);
      cam.push = -0.45 * (1 - fly) + 0.05 * Math.sin(now * 0.00005);

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      const flare = scene.draw(ctx, cam);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      if (flare) drawFlare(flare);

      // Lens vignette and soft letterbox shading at the top and bottom.
      const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.78);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, light ? "rgba(60,40,30,0.22)" : "rgba(0,0,0,0.62)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
      if (!light) {
        const bars = ctx.createLinearGradient(0, 0, 0, h);
        bars.addColorStop(0, "rgba(0,0,0,0.45)");
        bars.addColorStop(0.1, "rgba(0,0,0,0)");
        bars.addColorStop(0.9, "rgba(0,0,0,0)");
        bars.addColorStop(1, "rgba(0,0,0,0.45)");
        ctx.fillStyle = bars;
        ctx.fillRect(0, 0, w, h);
      }

      // Share the eased camera with the CSS so the panels move with it.
      root.style.setProperty("--nx-mx", cam.x.toFixed(3));
      root.style.setProperty("--nx-my", cam.y.toFixed(3));
    };

    // 3D tilt and glare on cards marked .nx-tilt.
    let tilted: HTMLElement | null = null;
    const untilt = () => {
      if (!tilted) return;
      tilted.style.removeProperty("--tilt-x");
      tilted.style.removeProperty("--tilt-y");
      tilted = null;
    };
    const onMove = (e: PointerEvent) => {
      target.x = (e.clientX / w - 0.5) * 2;
      target.y = (e.clientY / h - 0.5) * 2;
      if (reduced || e.pointerType !== "mouse") return;
      const el = (e.target as Element | null)?.closest?.(".nx-tilt") as HTMLElement | null;
      if (el !== tilted) untilt();
      if (!el) return;
      tilted = el;
      const r = el.getBoundingClientRect();
      const u = (e.clientX - r.left) / r.width;
      const v = (e.clientY - r.top) / r.height;
      el.style.setProperty("--tilt-x", ((u - 0.5) * 12).toFixed(2) + "deg");
      el.style.setProperty("--tilt-y", ((0.5 - v) * 10).toFixed(2) + "deg");
      el.style.setProperty("--glare-x", (u * 100).toFixed(1) + "%");
      el.style.setProperty("--glare-y", (v * 100).toFixed(1) + "%");
    };

    let raf = 0;
    const loop = (now: number) => {
      frame(now);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      if (reduced || document.hidden) {
        frame(performance.now());
        return;
      }
      last = performance.now();
      // Measuring restarts after a pause so a hidden tab doesn't count as slow.
      if (!checked) {
        frames = 0;
        measureFrom = 0;
      }
      raf = requestAnimationFrame(loop);
    };
    const onResize = () => {
      resize();
      if (reduced) frame(performance.now());
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove);
    document.addEventListener("visibilitychange", start);
    start();
    return () => {
      cancelAnimationFrame(raf);
      untilt();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", start);
      root.style.removeProperty("--nx-mx");
      root.style.removeProperty("--nx-my");
      delete root.dataset.cineLite;
    };
  }, [theme, colorKey, light]);

  return (
    <>
      <canvas ref={canvasRef} className="nx-cine-canvas" aria-hidden="true" data-scene={THEME_SCENES[theme]} />
      {/* A quick fade through black whenever the theme (the "scene") changes. */}
      <div key={colorKey} className="nx-cine-cut" aria-hidden="true" />
      <div className="nx-cine-grain" aria-hidden="true" />
      <CinematicIntro themeLabel={getTheme(theme).label} />
    </>
  );
}

/** Letterbox bars and a title card, once per browser session. */
function CinematicIntro({ themeLabel }: { themeLabel: string }) {
  const [show, setShow] = useState(() => {
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
      return sessionStorage.getItem("nx-cine-intro") !== "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!show) return;
    try {
      sessionStorage.setItem("nx-cine-intro", "1");
    } catch {
      // Storage can be blocked; the intro just plays again next time.
    }
    const t = setTimeout(() => setShow(false), 3400);
    return () => clearTimeout(t);
  }, [show]);

  if (!show) return null;
  return (
    <div className="nx-cine-intro" aria-hidden="true" data-testid="cinematic-intro">
      <div className="nx-cine-bar nx-cine-bar-top" />
      <div className="nx-cine-bar nx-cine-bar-bottom" />
      <div className="nx-cine-title">
        <div>
          <p className="nx-cine-kicker">Now showing</p>
          <span>ORBIT AI</span>
          <p className="nx-cine-sub">{themeLabel} · Cinematic</p>
        </div>
      </div>
    </div>
  );
}
