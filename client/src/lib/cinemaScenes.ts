import type { ThemeId } from "../types";

/**
 * Cinematic 3D scenes, one per theme family. Each scene draws itself on a 2D
 * canvas with a small perspective camera (no WebGL, no extra library).
 * CinematicScene.tsx owns the loop, the camera and the shared lens effects.
 */

export type Rgb = [number, number, number];

export interface Palette {
  bg: Rgb;
  deep: Rgb;
  accent: Rgb;
  accent2: Rgb;
  fg: Rgb;
  light: boolean;
}

export interface Cam {
  /** Eased mouse position, -1..1 */
  x: number;
  y: number;
  /** Time in ms and frame step in ms (0 when motion is reduced) */
  t: number;
  dt: number;
  /** Dolly: 0 = resting, negative = pulled back, positive = pushed in */
  push: number;
}

export interface Flare {
  x: number;
  y: number;
  strength: number;
}

export interface Scene {
  resize(w: number, h: number): void;
  /** Draws one frame; may return a light source for the lens flare. */
  draw(ctx: CanvasRenderingContext2D, cam: Cam): Flare | null;
}

export type SceneKind =
  | "space"
  | "matrix"
  | "petals"
  | "synthwave"
  | "city"
  | "embers"
  | "warp"
  | "aurora"
  | "rain"
  | "deepsea"
  | "geometry"
  | "paper";

export const THEME_SCENES: Record<ThemeId, SceneKind> = {
  navy: "space",
  hacker: "matrix",
  sakura: "petals",
  synthwave: "synthwave",
  vapor: "synthwave",
  cyberpunk: "city",
  noir: "embers",
  arcade: "warp",
  aurora: "aurora",
  lofi: "rain",
  abyss: "deepsea",
  graphite: "geometry",
  paper: "paper",
};

// ---------- small helpers ----------

export const rgba = (c: Rgb, a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, Math.min(1, a))})`;
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** A soft round glow drawn once, then stamped many times (much cheaper than gradients per particle). */
export function glowSprite(color: Rgb, size = 64, core = 0.15): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, rgba(mix(color, WHITE, 0.6), 1));
  grad.addColorStop(core, rgba(color, 0.85));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/** Perspective projection for the current frame. */
function camera(w: number, h: number, cam: Cam, fovScale = 0.9) {
  const fov = Math.min(w, h) * fovScale * (1 + cam.push);
  const sway = cam.t * 0.00007;
  const cx = cam.x * 60 + Math.sin(sway) * 30;
  const cy = cam.y * 40 + Math.cos(sway * 0.8) * 18;
  return {
    fov,
    /** Returns screen x, y and scale, or null when the point is behind the camera. */
    p(x: number, y: number, z: number) {
      if (z <= 5) return null;
      const k = fov / z;
      return { x: (x - cx) * k + w / 2, y: (y - cy) * k + h / 2, k };
    },
  };
}

function skyGradient(ctx: CanvasRenderingContext2D, h: number, w: number, top: Rgb, bottom: Rgb) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(top, 1));
  g.addColorStop(1, rgba(bottom, 1));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** Wire floor grid on a horizontal plane, scrolling toward the camera. */
function floorGrid(ctx: CanvasRenderingContext2D, proj: ReturnType<typeof camera>, y: number, color: Rgb, alpha: number, scroll: number, step = 220, far = 3200) {
  ctx.lineWidth = 1;
  for (let x = -2600; x <= 2600; x += step) {
    const a = proj.p(x, y, 60);
    const b = proj.p(x, y, far);
    if (!a || !b) continue;
    const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    g.addColorStop(0, rgba(color, alpha));
    g.addColorStop(1, rgba(color, 0));
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const off = scroll % step;
  for (let z = step - off; z < far; z += step) {
    const a = proj.p(-2600, y, z);
    const b = proj.p(2600, y, z);
    if (!a || !b) continue;
    ctx.strokeStyle = rgba(color, alpha * (1 - z / far));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

interface P3 {
  x: number;
  y: number;
  z: number;
  s: number;
  v: number;
  a: number;
}
function cloud(n: number, sx: number, sy: number, z0: number, z1: number): P3[] {
  return Array.from({ length: n }, () => ({ x: rand(-sx, sx), y: rand(-sy, sy), z: rand(z0, z1), s: rand(0.4, 1.4), v: Math.random(), a: Math.random() * Math.PI * 2 }));
}

function starfield(ctx: CanvasRenderingContext2D, stars: P3[], proj: ReturnType<typeof camera>, w: number, h: number, speed: number, tint: Rgb, depth = 1600) {
  for (const s of stars) {
    s.z -= speed;
    if (s.z < 1) {
      s.z = depth;
      s.x = rand(-2400, 2400);
      s.y = rand(-1600, 1600);
    }
    const q = proj.p(s.x, s.y, s.z);
    if (!q || q.x < -4 || q.x > w + 4 || q.y < -4 || q.y > h + 4) continue;
    const near = 1 - s.z / depth;
    const size = s.s * (0.4 + near * 1.8);
    ctx.fillStyle = rgba(s.v > 0.82 ? mix(tint, WHITE, 0.5) : [232, 238, 255], Math.min(1, near * 1.4));
    ctx.fillRect(q.x, q.y, size, size);
  }
}

// ---------- scenes ----------

function space(p: Palette): Scene {
  let w = 0;
  let h = 0;
  let nebula: HTMLCanvasElement | null = null;
  const stars = cloud(520, 2400, 1600, 1, 1600);
  let comet: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
  return {
    resize(W, H) {
      w = W;
      h = H;
      nebula = document.createElement("canvas");
      nebula.width = Math.max(1, (w / 4) | 0);
      nebula.height = Math.max(1, (h / 4) | 0);
      const g = nebula.getContext("2d")!;
      for (const [x, y, r, c, a] of [
        [0.18, 0.3, 0.55, p.accent2, 0.22],
        [0.78, 0.72, 0.6, p.accent, 0.16],
        [0.55, 0.15, 0.35, mix(p.accent, p.accent2, 0.5), 0.12],
      ] as [number, number, number, Rgb, number][]) {
        const grad = g.createRadialGradient(x * nebula.width, y * nebula.height, 0, x * nebula.width, y * nebula.height, r * nebula.width);
        grad.addColorStop(0, rgba(c, a));
        grad.addColorStop(1, rgba(c, 0));
        g.fillStyle = grad;
        g.fillRect(0, 0, nebula.width, nebula.height);
      }
    },
    draw(ctx, cam) {
      const proj = camera(w, h, cam);
      skyGradient(ctx, h, w, mix(p.bg, p.accent2, 0.08), p.deep);
      if (nebula) ctx.drawImage(nebula, -cam.x * 14 - 20, -cam.y * 10 - 20, w + 40, h + 40);
      starfield(ctx, stars, proj, w, h, cam.dt * 0.035, p.accent);

      // A comet now and then.
      if (!comet && cam.dt && Math.random() < 0.002) comet = { x: rand(0.1, 0.6) * w, y: -20, vx: rand(0.25, 0.45), vy: rand(0.12, 0.22), life: 1 };
      if (comet) {
        comet.x += comet.vx * cam.dt;
        comet.y += comet.vy * cam.dt;
        comet.life -= cam.dt * 0.0006;
        const g = ctx.createLinearGradient(comet.x, comet.y, comet.x - comet.vx * 260, comet.y - comet.vy * 260);
        g.addColorStop(0, rgba(WHITE, comet.life));
        g.addColorStop(1, rgba(p.accent, 0));
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(comet.x, comet.y);
        ctx.lineTo(comet.x - comet.vx * 260, comet.y - comet.vy * 260);
        ctx.stroke();
        if (comet.life <= 0 || comet.x > w + 300 || comet.y > h + 300) comet = null;
      }

      // Planet with tilted rings and two moons that pass in front and behind.
      const t = cam.t;
      const r = Math.min(w, h) * 0.2 * (1 + cam.push * 0.6);
      const px = w * 0.74 - cam.x * 26 + Math.sin(t * 0.00005) * 12;
      const py = h * 0.36 - cam.y * 18 + Math.cos(t * 0.00004) * 8;
      const tilt = -0.32;
      const moons = [
        { a: t * 0.00016, d: 2.5, s: 0.13, c: mix(p.accent, WHITE, 0.55) },
        { a: t * 0.00009 + 2.4, d: 3.3, s: 0.08, c: mix(p.accent2, WHITE, 0.4) },
      ].map((m) => {
        const mx = Math.cos(m.a) * r * m.d;
        const my = Math.sin(m.a) * r * m.d * 0.2;
        return { x: px + mx * Math.cos(tilt) - my * Math.sin(tilt), y: py + mx * Math.sin(tilt) + my * Math.cos(tilt), z: Math.sin(m.a), r: r * m.s * (1 + Math.sin(m.a) * 0.15), c: m.c };
      });
      const moon = (m: (typeof moons)[number]) => {
        const g = ctx.createRadialGradient(m.x - m.r * 0.4, m.y - m.r * 0.4, m.r * 0.1, m.x, m.y, m.r);
        g.addColorStop(0, rgba(m.c, 1));
        g.addColorStop(1, rgba(mix(m.c, p.deep, 0.75), 1));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      };
      const ring = (front: boolean) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(tilt);
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 2.05 * (1 - i * 0.09), r * 0.42 * (1 - i * 0.09), 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
          ctx.strokeStyle = rgba(mix(p.accent, WHITE, 0.3), (front ? 0.55 : 0.3) - i * 0.12);
          ctx.lineWidth = r * (0.05 - i * 0.012);
          ctx.stroke();
        }
        ctx.restore();
      };
      const halo = ctx.createRadialGradient(px, py, r * 0.8, px, py, r * 1.9);
      halo.addColorStop(0, rgba(p.accent, 0.22));
      halo.addColorStop(1, rgba(p.accent, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(px - r * 2, py - r * 2, r * 4, r * 4);
      moons.filter((m) => m.z < 0).forEach(moon);
      ring(false);
      const body = ctx.createRadialGradient(px - r * 0.45, py - r * 0.5, r * 0.08, px, py, r);
      body.addColorStop(0, rgba(mix(p.accent, WHITE, 0.45), 1));
      body.addColorStop(0.45, rgba(mix(p.accent2, p.deep, 0.25), 1));
      body.addColorStop(1, rgba(p.deep, 1));
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.clip();
      for (let i = -3; i <= 3; i++) {
        ctx.fillStyle = rgba(mix(p.accent, WHITE, 0.2), 0.05);
        ctx.beginPath();
        ctx.ellipse(px - r + ((t * 0.004 + i * 37) % (r * 2)), py + i * r * 0.26, r * 1.1, r * 0.06, -0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      const shade = ctx.createLinearGradient(px - r, py - r, px + r, py + r);
      shade.addColorStop(0.35, "rgba(0,0,0,0)");
      shade.addColorStop(1, "rgba(0,0,0,0.7)");
      ctx.fillStyle = shade;
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
      ctx.restore();
      ctx.strokeStyle = rgba(p.accent, 0.5);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, r, Math.PI * 0.95, Math.PI * 1.65);
      ctx.stroke();
      ring(true);
      moons.filter((m) => m.z >= 0).forEach(moon);

      // The "sun" that lights the planet, off to the upper left.
      return { x: w * 0.14 - cam.x * 40, y: h * 0.16 - cam.y * 25, strength: 0.9 };
    },
  };
}

function matrix(p: Palette): Scene {
  let w = 0;
  let h = 0;
  const GLYPHS = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ0123456789ABCDEF<>/{}=+*";
  const pick = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
  const cols = Array.from({ length: 110 }, () => ({
    x: rand(-1600, 1600),
    z: rand(150, 1900),
    y: rand(-1400, 600),
    speed: rand(0.12, 0.32),
    chars: Array.from({ length: 14 }, pick),
  })).sort((a, b) => b.z - a.z);
  let scroll = 0;
  return {
    resize(W, H) {
      w = W;
      h = H;
    },
    draw(ctx, cam) {
      const proj = camera(w, h, cam);
      skyGradient(ctx, h, w, mix(p.bg, p.accent, 0.05), p.deep);
      scroll += cam.dt * 0.12;
      floorGrid(ctx, proj, 520, p.accent, 0.3, scroll);
      floorGrid(ctx, proj, -900, p.accent, 0.08, scroll);
      const STEP = 52;
      for (const c of cols) {
        c.y += c.speed * cam.dt;
        if (c.y - c.chars.length * STEP > 900) c.y = rand(-1500, -900);
        if (cam.dt && Math.random() < 0.05) c.chars[(Math.random() * c.chars.length) | 0] = pick();
        const head = proj.p(c.x, c.y, c.z);
        if (!head) continue;
        const size = 44 * head.k;
        if (size < 3) continue;
        const depthA = Math.min(1, 1.25 - c.z / 2000);
        ctx.font = `${size.toFixed(1)}px "JetBrains Mono Variable", monospace`;
        for (let i = 0; i < c.chars.length; i++) {
          const y = head.y - i * STEP * head.k;
          if (y < -size || y > h + size) continue;
          const a = (1 - i / c.chars.length) * depthA;
          ctx.fillStyle = i === 0 ? rgba(mix(p.accent, WHITE, 0.75), depthA) : rgba(p.accent, a * 0.85);
          ctx.fillText(c.chars[i], head.x, y);
        }
      }
      // Green fog near the floor.
      const fog = ctx.createLinearGradient(0, h * 0.55, 0, h);
      fog.addColorStop(0, rgba(p.accent, 0));
      fog.addColorStop(1, rgba(p.accent, 0.1));
      ctx.fillStyle = fog;
      ctx.fillRect(0, h * 0.55, w, h * 0.45);
      return { x: w * 0.5 - cam.x * 30, y: h * 0.62 - cam.y * 20, strength: 0.35 };
    },
  };
}

function petals(p: Palette): Scene {
  let w = 0;
  let h = 0;
  let bokeh: HTMLCanvasElement | null = null;
  const blooms = cloud(160, 1800, 1100, 80, 1800).map((q) => ({ ...q, rx: rand(0, 6), rz: rand(0, 6), spin: rand(0.0006, 0.0018) }));
  const lights = cloud(22, 1, 1, 0, 1);
  const hills = [0, 1, 2].map(() => Array.from({ length: 9 }, () => rand(0, 1)));
  const petalColor = mix(p.accent, WHITE, 0.35);
  return {
    resize(W, H) {
      w = W;
      h = H;
      bokeh = glowSprite(mix(p.accent, WHITE, 0.5), 96, 0.4);
    },
    draw(ctx, cam) {
      const proj = camera(w, h, cam);
      skyGradient(ctx, h, w, mix(p.bg, WHITE, 0.35), mix(p.bg, p.accent, 0.18));
      // Soft sun.
      const sx = w * 0.78 - cam.x * 30;
      const sy = h * 0.22 - cam.y * 20;
      const sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.min(w, h) * 0.35);
      sun.addColorStop(0, "rgba(255,255,255,0.95)");
      sun.addColorStop(0.2, rgba(mix(p.accent, WHITE, 0.7), 0.5));
      sun.addColorStop(1, rgba(p.accent, 0));
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);
      // Rolling hills, far to near, each with its own parallax.
      hills.forEach((pts, li) => {
        const base = h * (0.66 + li * 0.1);
        const par = (li + 1) * 18;
        ctx.fillStyle = rgba(mix(mix(p.bg, p.accent2, 0.25 + li * 0.15), WHITE, 0.3 - li * 0.1), 1);
        ctx.beginPath();
        ctx.moveTo(-50, h);
        pts.forEach((v, i) => {
          const x = (i / (pts.length - 1)) * (w + 100) - 50 - cam.x * par;
          ctx.lineTo(x, base - v * h * 0.08);
        });
        ctx.lineTo(w + 50, h);
        ctx.fill();
      });
      if (bokeh) {
        for (const l of lights) {
          const x = l.x * w - cam.x * 50 * l.s;
          const y = (l.y * 0.8 + 0.1) * h + Math.sin(cam.t * 0.0003 + l.a) * 10;
          const s = 40 + l.s * 70;
          ctx.globalAlpha = 0.18 + 0.1 * Math.sin(cam.t * 0.001 + l.a);
          ctx.drawImage(bokeh, x - s / 2, y - s / 2, s, s);
        }
        ctx.globalAlpha = 1;
      }
      // Tumbling petals.
      blooms.sort((a, b) => b.z - a.z);
      for (const q of blooms) {
        q.y += cam.dt * 0.035 * q.s;
        q.x += Math.sin(cam.t * 0.0007 + q.a) * cam.dt * 0.03;
        q.rx += q.spin * cam.dt;
        q.rz += q.spin * 0.6 * cam.dt;
        if (q.y > 1100) {
          q.y = -1100;
          q.x = rand(-1800, 1800);
        }
        const s = proj.p(q.x, q.y, q.z);
        if (!s) continue;
        const size = 16 * s.k * q.s;
        if (size < 1 || s.x < -40 || s.x > w + 40 || s.y < -40 || s.y > h + 40) continue;
        const flip = Math.cos(q.rx);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(q.rz);
        ctx.scale(1, Math.abs(flip) * 0.85 + 0.15);
        ctx.globalAlpha = Math.min(1, 0.35 + (1 - q.z / 1800));
        ctx.fillStyle = rgba(mix(petalColor, flip > 0 ? WHITE : p.accent, 0.25), 1);
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.bezierCurveTo(size * 0.9, -size * 0.6, size * 0.7, size * 0.8, 0, size);
        ctx.bezierCurveTo(-size * 0.7, size * 0.8, -size * 0.9, -size * 0.6, 0, -size);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      return { x: sx, y: sy, strength: 0.5 };
    },
  };
}

function synthwave(p: Palette): Scene {
  let w = 0;
  let h = 0;
  const stars = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random() * 0.5, s: rand(0.5, 1.6), a: rand(0, 6) }));
  const ridge = Array.from({ length: 22 }, (_, i) => (i === 0 || i === 21 ? 0 : rand(0.2, 1)));
  let scroll = 0;
  const sunTop = mix([255, 220, 120], p.accent, 0.25);
  const sunBottom = mix(p.accent, p.accent2, 0.4);
  return {
    resize(W, H) {
      w = W;
      h = H;
    },
    draw(ctx, cam) {
      const horizon = h * 0.6 - cam.y * 12;
      skyGradient(ctx, horizon, w, p.deep, mix(p.bg, p.accent, 0.35));
      ctx.fillStyle = rgba(p.deep, 1);
      ctx.fillRect(0, horizon, w, h - horizon);
      for (const s of stars) {
        ctx.fillStyle = rgba(WHITE, 0.4 + 0.4 * Math.sin(cam.t * 0.002 + s.a));
        ctx.fillRect(s.x * w - cam.x * 10, s.y * horizon, s.s, s.s);
      }
      // Striped retro sun.
      const R = Math.min(w, h) * 0.24 * (1 + cam.push * 0.5);
      const sx = w / 2 - cam.x * 24;
      const sy = horizon - R * 0.38;
      const glow = ctx.createRadialGradient(sx, sy, R * 0.6, sx, sy, R * 2.2);
      glow.addColorStop(0, rgba(p.accent, 0.35));
      glow.addColorStop(1, rgba(p.accent, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, horizon);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, horizon);
      ctx.clip();
      const sg = ctx.createLinearGradient(0, sy - R, 0, sy + R);
      sg.addColorStop(0, rgba(sunTop, 1));
      sg.addColorStop(1, rgba(sunBottom, 1));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, R, 0, Math.PI * 2);
      ctx.fill();
      const drift = (cam.t * 0.01) % 18;
      ctx.fillStyle = rgba(mix(p.bg, p.accent, 0.3), 1);
      for (let i = 0; i < 9; i++) {
        const y = sy + R * 0.05 + i * 18 + drift;
        const th = 2 + i * 1.6;
        if (y < sy + R) ctx.fillRect(sx - R, y, R * 2, th);
      }
      ctx.restore();
      // Wireframe mountains on the horizon.
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ridge.forEach((v, i) => {
          const x = w / 2 + side * (w * 0.08 + (i / (ridge.length - 1)) * w * 0.55) - cam.x * 40;
          const y = horizon - v * h * 0.13 * Math.sin((i / (ridge.length - 1)) * Math.PI);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.fillStyle = rgba(p.deep, 1);
        ctx.fill();
        ctx.strokeStyle = rgba(p.accent2, 0.8);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      // Neon road grid rushing toward the camera.
      scroll += cam.dt * 0.4;
      const vx = w / 2 - cam.x * 40;
      const camH = h * 0.5;
      ctx.lineWidth = 1.4;
      for (let i = -14; i <= 14; i++) {
        ctx.strokeStyle = rgba(p.accent, 0.55);
        ctx.beginPath();
        ctx.moveTo(vx, horizon);
        ctx.lineTo(vx + i * w * 0.18, h + 40);
        ctx.stroke();
      }
      const step = 60;
      for (let z = step - (scroll % step); z < 1800; z += step) {
        const y = horizon + (camH * 60) / z;
        if (y > h) continue;
        ctx.strokeStyle = rgba(p.accent, 0.7 * Math.min(1, (y - horizon) / 60));
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      const haze = ctx.createLinearGradient(0, horizon - 30, 0, horizon + 50);
      haze.addColorStop(0, rgba(p.accent, 0));
      haze.addColorStop(0.5, rgba(p.accent, 0.35));
      haze.addColorStop(1, rgba(p.accent, 0));
      ctx.fillStyle = haze;
      ctx.fillRect(0, horizon - 30, w, 80);
      return { x: sx, y: sy, strength: 0.55 };
    },
  };
}

function city(p: Palette): Scene {
  let w = 0;
  let h = 0;
  const FAR = 3600;
  type Building = { side: number; x: number; bw: number; bh: number; z: number; seed: number; sign: boolean };
  const make = (z: number): Building => {
    const side = Math.random() < 0.5 ? -1 : 1;
    return { side, x: rand(420, 700), bw: rand(260, 520), bh: rand(700, 2400), z, seed: Math.random() * 1000, sign: Math.random() < 0.4 };
  };
  const buildings: Building[] = Array.from({ length: 26 }, (_, i) => make((i / 26) * FAR + 200));
  const skyline = Array.from({ length: 40 }, () => ({ x: Math.random(), w: rand(0.02, 0.05), h: rand(0.05, 0.22) }));
  const rain = cloud(260, 1, 1, 0, 1);
  const cars = Array.from({ length: 4 }, () => ({ x: Math.random(), y: rand(0.12, 0.35), v: rand(0.00008, 0.0002) * (Math.random() < 0.5 ? -1 : 1) }));
  const lit = (seed: number, i: number) => ((Math.sin(seed + i * 12.9898) * 43758.5453) % 1 + 1) % 1;
  const warm = mix(p.accent, [255, 190, 120], 0.4);
  return {
    resize(W, H) {
      w = W;
      h = H;
    },
    draw(ctx, cam) {
      const proj = camera(w, h, cam, 0.8);
      const ground = 420;
      const horizon = proj.p(0, ground, FAR)?.y ?? h * 0.6;
      skyGradient(ctx, h, w, p.deep, mix(p.bg, p.accent, 0.22));
      // Distant skyline.
      ctx.fillStyle = rgba(mix(p.deep, p.accent, 0.12), 1);
      for (const b of skyline) ctx.fillRect(b.x * w * 1.2 - w * 0.1 - cam.x * 12, horizon - b.h * h, b.w * w, b.h * h);
      // Flying cars.
      for (const c of cars) {
        c.x = (c.x + c.v * cam.dt + 1.2) % 1.2;
        const x = (c.x - 0.1) * w - cam.x * 20;
        const y = c.y * h;
        ctx.fillStyle = rgba(c.v > 0 ? [255, 80, 80] : WHITE, 0.9);
        ctx.fillRect(x, y, 3, 2);
        ctx.fillStyle = rgba(p.accent, 0.25);
        ctx.fillRect(x - Math.sign(c.v) * 30, y, 30, 1);
      }
      // Wet street: dark, with streaks of neon reflected in the puddles.
      const street = ctx.createLinearGradient(0, horizon, 0, h);
      street.addColorStop(0, rgba(mix(p.deep, p.accent, 0.12), 1));
      street.addColorStop(1, rgba(mix(p.deep, BLACK, 0.4), 1));
      ctx.fillStyle = street;
      ctx.fillRect(0, horizon, w, h - horizon);
      for (let i = 0; i < 7; i++) {
        const x = w / 2 + (i - 3) * w * 0.07 - cam.x * 30;
        const g = ctx.createLinearGradient(0, horizon, 0, h);
        g.addColorStop(0, rgba(i % 2 ? p.accent : p.accent2, 0.22));
        g.addColorStop(1, rgba(p.accent, 0));
        ctx.fillStyle = g;
        ctx.fillRect(x - 2 - i, horizon, 4 + i * 2, h - horizon);
      }
      // Street buildings, far to near, gliding past.
      for (const b of buildings) {
        b.z -= cam.dt * 0.45;
        if (b.z < 60) Object.assign(b, make(FAR));
      }
      buildings.sort((a, b) => b.z - a.z);
      for (const b of buildings) {
        const inner = b.side * b.x;
        const outer = b.side * (b.x + b.bw);
        const top = ground - b.bh;
        const D = 320;
        const fog = Math.min(1, b.z / FAR);
        const tl = proj.p(Math.min(inner, outer), top, b.z);
        const br = proj.p(Math.max(inner, outer), ground, b.z);
        const it = proj.p(inner, top, b.z);
        const ib = proj.p(inner, ground, b.z);
        const it2 = proj.p(inner, top, b.z + D);
        const ib2 = proj.p(inner, ground, b.z + D);
        if (!tl || !br || !it || !ib || !it2 || !ib2) continue;
        const body = mix(mix(p.deep, p.bg, 0.6), mix(p.bg, p.accent, 0.25), fog);
        // Side wall facing the street.
        ctx.fillStyle = rgba(mix(body, BLACK, 0.3), 1);
        ctx.beginPath();
        ctx.moveTo(it.x, it.y);
        ctx.lineTo(it2.x, it2.y);
        ctx.lineTo(ib2.x, ib2.y);
        ctx.lineTo(ib.x, ib.y);
        ctx.fill();
        // Front face.
        ctx.fillStyle = rgba(body, 1);
        ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
        // Windows.
        const fw = br.x - tl.x;
        const fh = br.y - tl.y;
        if (fw > 14) {
          const cols = 5;
          const rows = Math.min(28, Math.max(4, Math.round(b.bh / 90)));
          const cw = fw / cols;
          const rh = fh / rows;
          for (let r = 0; r < rows; r++)
            for (let c = 0; c < cols; c++) {
              const v = lit(b.seed, r * cols + c);
              if (v < 0.55) continue;
              ctx.fillStyle = rgba(v > 0.92 ? p.accent : warm, (0.35 + v * 0.5) * (1 - fog * 0.8));
              ctx.fillRect(tl.x + c * cw + cw * 0.25, tl.y + r * rh + rh * 0.3, cw * 0.5, rh * 0.4);
            }
        }
        // Neon sign on the street edge.
        if (b.sign) {
          const sTop = proj.p(inner, top + b.bh * 0.25, b.z + 10);
          const sBot = proj.p(inner, top + b.bh * 0.55, b.z + 10);
          if (sTop && sBot) {
            const flick = Math.sin(cam.t * 0.02 + b.seed) > -0.9 ? 1 : 0.3;
            ctx.fillStyle = rgba(b.seed % 2 > 1 ? p.accent : p.accent2, 0.9 * flick * (1 - fog * 0.7));
            ctx.shadowColor = rgba(p.accent, 0.9);
            ctx.shadowBlur = 16 * sTop.k * 3;
            ctx.fillRect(sTop.x - 6 * sTop.k * 3, sTop.y, 12 * sTop.k * 3, sBot.y - sTop.y);
            ctx.shadowBlur = 0;
          }
        }
        // Distance fog.
        ctx.fillStyle = rgba(mix(p.bg, p.accent, 0.18), fog * 0.75);
        ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
      }
      // Rain.
      ctx.strokeStyle = rgba(mix(p.accent, WHITE, 0.5), 0.25);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const d of rain) {
        d.y = (d.y + cam.dt * 0.0018 * (0.6 + d.s)) % 1.1;
        const x = d.x * w + d.y * 60;
        const y = d.y * h;
        const len = 10 + d.s * 22;
        ctx.moveTo(x, y);
        ctx.lineTo(x + len * 0.25, y + len);
      }
      ctx.stroke();
      return { x: w / 2 - cam.x * 30, y: horizon, strength: 0.4 };
    },
  };
}

function embers(p: Palette): Scene {
  let w = 0;
  let h = 0;
  let spark: HTMLCanvasElement | null = null;
  let smoke: HTMLCanvasElement | null = null;
  const pts = cloud(150, 1700, 1100, 100, 1600);
  const puffs = cloud(9, 1, 1, 0, 1);
  const warm = mix(p.accent, [255, 150, 60], 0.35);
  return {
    resize(W, H) {
      w = W;
      h = H;
      spark = glowSprite(warm, 48, 0.12);
      smoke = glowSprite(mix(p.fg, p.bg, 0.6), 128, 0.5);
    },
    draw(ctx, cam) {
      const proj = camera(w, h, cam);
      skyGradient(ctx, h, w, mix(p.deep, [30, 18, 10], 0.4), mix(p.bg, [60, 30, 12], 0.4));
      // Light through a high window.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 4; i++) {
        const sway = Math.sin(cam.t * 0.0002 + i) * 30;
        const x0 = w * (0.05 + i * 0.09) - cam.x * 20 + sway;
        const g = ctx.createLinearGradient(x0, 0, x0 + w * 0.5, h);
        g.addColorStop(0, rgba(warm, 0.09));
        g.addColorStop(1, rgba(warm, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x0, -10);
        ctx.lineTo(x0 + 50, -10);
        ctx.lineTo(x0 + w * 0.55 + 140, h);
        ctx.lineTo(x0 + w * 0.55, h);
        ctx.fill();
      }
      ctx.restore();
      if (smoke) {
        for (const s of puffs) {
          s.x = (s.x + cam.dt * 0.00001 * (0.5 + s.s)) % 1.3;
          const size = w * (0.25 + s.s * 0.2);
          ctx.globalAlpha = 0.07;
          ctx.drawImage(smoke, s.x * w * 1.3 - w * 0.3 - cam.x * 30, s.y * h - size / 2 - cam.y * 20, size, size);
        }
        ctx.globalAlpha = 1;
      }
      if (spark) {
        ctx.globalCompositeOperation = "lighter";
        for (const e of pts) {
          e.y -= cam.dt * 0.03 * (0.5 + e.s);
          e.x += Math.sin(cam.t * 0.001 + e.a) * cam.dt * 0.02;
          if (e.y < -1200) {
            e.y = 1200;
            e.x = rand(-1700, 1700);
          }
          const q = proj.p(e.x, e.y, e.z);
          if (!q) continue;
          const size = 26 * q.k * e.s;
          ctx.globalAlpha = (0.5 + 0.5 * Math.sin(cam.t * 0.008 + e.a * 10)) * Math.min(1, 1.3 - e.z / 1600);
          ctx.drawImage(spark, q.x - size / 2, q.y - size / 2, size, size);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }
      return { x: w * 0.1 - cam.x * 25, y: -h * 0.02, strength: 0.45 };
    },
  };
}

function warp(p: Palette): Scene {
  let w = 0;
  let h = 0;
  let planet: HTMLCanvasElement | null = null;
  const stars = cloud(420, 2000, 1400, 1, 1800);
  return {
    resize(W, H) {
      w = W;
      h = H;
      // Pixel planet drawn at low resolution, scaled up without smoothing.
      const R = 22;
      planet = document.createElement("canvas");
      planet.width = planet.height = R * 2 + 4;
      const g = planet.getContext("2d")!;
      for (let y = -R; y <= R; y++)
        for (let x = -R; x <= R; x++) {
          const d = Math.hypot(x, y) / R;
          if (d > 1) continue;
          const light = (-x - y) / (R * 1.4) + 0.4;
          const band = Math.sin(y * 0.55) > 0.3;
          const dither = (x + y) % 2 === 0 ? 0.08 : 0;
          const c = light + dither > 0.55 ? mix(p.accent, WHITE, 0.4) : light + dither > 0.15 ? (band ? p.accent2 : p.accent) : mix(p.accent2, p.deep, 0.6);
          g.fillStyle = rgba(c, 1);
          g.fillRect(x + R + 2, y + R + 2, 1, 1);
        }
    },
    draw(ctx, cam) {
      const proj = camera(w, h, cam);
      skyGradient(ctx, h, w, p.deep, mix(p.bg, p.accent2, 0.12));
      // Every few seconds: jump to hyperspace.
      const pulse = Math.pow(Math.max(0, Math.sin(cam.t * 0.00045)), 6);
      const speed = cam.dt * (0.05 + pulse * 1.2);
      ctx.lineCap = "square";
      for (const s of stars) {
        const a = proj.p(s.x, s.y, s.z + speed * 6 + 2);
        s.z -= speed;
        if (s.z < 2) {
          s.z = 1800;
          s.x = rand(-2000, 2000);
          s.y = rand(-1400, 1400);
          continue;
        }
        const b = proj.p(s.x, s.y, s.z);
        if (!a || !b || b.x < 0 || b.x > w || b.y < 0 || b.y > h) continue;
        const near = 1 - s.z / 1800;
        ctx.strokeStyle = rgba(s.v > 0.7 ? p.accent : WHITE, Math.min(1, near * 1.5));
        ctx.lineWidth = Math.max(1, Math.round(near * 3));
        ctx.beginPath();
        ctx.moveTo(Math.round(a.x / 2) * 2, Math.round(a.y / 2) * 2);
        ctx.lineTo(Math.round(b.x / 2) * 2, Math.round(b.y / 2) * 2);
        ctx.stroke();
      }
      if (planet) {
        const size = Math.round(Math.min(w, h) * 0.3 / planet.width) * planet.width;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(planet, Math.round(w * 0.72 - cam.x * 30), Math.round(h * 0.2 - cam.y * 20 + Math.sin(cam.t * 0.0008) * 6), size, size);
        ctx.imageSmoothingEnabled = true;
      }
      if (pulse > 0.2) {
        ctx.fillStyle = rgba(p.accent, (pulse - 0.2) * 0.12);
        ctx.fillRect(0, 0, w, h);
      }
      return null;
    },
  };
}

function aurora(p: Palette): Scene {
  let w = 0;
  let h = 0;
  let strips: HTMLCanvasElement[] = [];
  const stars = Array.from({ length: 220 }, () => ({ x: Math.random(), y: Math.random() * 0.7, s: rand(0.4, 1.5), a: rand(0, 6) }));
  const ridges = [0, 1, 2].map(() => Array.from({ length: 14 }, () => rand(0, 1)));
  const colors = [p.accent, p.accent2, mix(p.accent, [180, 120, 255], 0.5)];
  return {
    resize(W, H) {
      w = W;
      h = H;
      strips = colors.map((c) => {
        const s = document.createElement("canvas");
        s.width = 4;
        s.height = 128;
        const g = s.getContext("2d")!;
        const grad = g.createLinearGradient(0, 0, 0, 128);
        grad.addColorStop(0, rgba(c, 0));
        grad.addColorStop(0.55, rgba(c, 0.9));
        grad.addColorStop(1, rgba(c, 0));
        g.fillStyle = grad;
        g.fillRect(0, 0, 4, 128);
        return s;
      });
    },
    draw(ctx, cam) {
      const lake = h * 0.74;
      skyGradient(ctx, lake, w, p.deep, mix(p.bg, p.accent2, 0.15));
      for (const s of stars) {
        ctx.fillStyle = rgba(WHITE, 0.3 + 0.5 * Math.abs(Math.sin(cam.t * 0.001 + s.a)));
        ctx.fillRect(s.x * w - cam.x * 8, s.y * lake, s.s, s.s);
      }
      const ribbons = (mirror: boolean) => {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        strips.forEach((strip, ri) => {
          const n = 160;
          for (let i = 0; i < n; i++) {
            const u = i / n;
            const x = u * w * 1.3 - w * 0.15 - cam.x * (30 + ri * 15);
            const wave = Math.sin(u * 6 + cam.t * 0.00035 * (1 + ri * 0.3) + ri * 2) * 0.06 + Math.sin(u * 13 - cam.t * 0.0006) * 0.02;
            const top = h * (0.12 + ri * 0.07 + wave) - cam.y * 15;
            const len = h * (0.22 + 0.1 * Math.sin(u * 9 + cam.t * 0.0005 + ri));
            const y = mirror ? lake + (lake - top) - len * 0.2 : top;
            ctx.globalAlpha = (mirror ? 0.07 : 0.2) * (0.8 + 0.2 * Math.sin(u * 7 + cam.t * 0.0015 + ri));
            ctx.drawImage(strip, x, y, (w * 1.3) / n + 2, mirror ? -len * 0.5 : len);
          }
        });
        ctx.restore();
      };
      ribbons(false);
      // Mountains, far to near.
      ridges.forEach((pts, li) => {
        ctx.fillStyle = rgba(mix(p.deep, BLACK, 0.2 + li * 0.25), 1);
        ctx.beginPath();
        ctx.moveTo(-60, lake + 1);
        pts.forEach((v, i) => ctx.lineTo((i / (pts.length - 1)) * (w + 120) - 60 - cam.x * (10 + li * 14), lake - (0.05 + v * (0.1 - li * 0.02)) * h));
        ctx.lineTo(w + 60, lake + 1);
        ctx.fill();
      });
      // Lake with the aurora reflected in it.
      ctx.fillStyle = rgba(mix(p.deep, BLACK, 0.3), 1);
      ctx.fillRect(0, lake, w, h - lake);
      ribbons(true);
      ctx.fillStyle = rgba(WHITE, 0.05);
      for (let i = 0; i < 18; i++) {
        const y = lake + 6 + i * ((h - lake) / 18);
        const x = ((Math.sin(i * 7.3 + cam.t * 0.0004) + 1) / 2) * w;
        ctx.fillRect(x - 40, y, 80 + i * 3, 1);
      }
      return { x: w * 0.82 - cam.x * 12, y: h * 0.1, strength: 0.25 };
    },
  };
}

function rain(p: Palette): Scene {
  let w = 0;
  let h = 0;
  let bokeh: HTMLCanvasElement[] = [];
  const lights = Array.from({ length: 46 }, () => ({ x: Math.random(), y: rand(0.35, 1), s: rand(0.5, 1.6), c: (Math.random() * 3) | 0, a: rand(0, 6) }));
  const drops = cloud(320, 1, 1, 0, 1);
  const beads = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), r: rand(2, 6), v: rand(0.00001, 0.00006) }));
  return {
    resize(W, H) {
      w = W;
      h = H;
      bokeh = [p.accent, p.accent2, [255, 196, 120] as Rgb].map((c) => glowSprite(c, 96, 0.55));
    },
    draw(ctx, cam) {
      skyGradient(ctx, h, w, mix(p.deep, [30, 22, 18], 0.4), mix(p.bg, [70, 45, 30], 0.35));
      // Out-of-focus city lights behind the window.
      for (const l of lights) {
        const s = 40 + l.s * 70;
        ctx.globalAlpha = 0.22 + 0.12 * Math.sin(cam.t * 0.0007 + l.a);
        ctx.drawImage(bokeh[l.c], l.x * w * 1.1 - w * 0.05 - cam.x * 25 * l.s - s / 2, l.y * h - cam.y * 15 - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      // Rain falling at different depths.
      ctx.lineWidth = 1;
      for (const d of drops) {
        d.y += cam.dt * 0.0012 * (0.5 + d.s);
        if (d.y > 1.1) {
          d.y = -0.1;
          d.x = Math.random();
        }
        const len = 8 + d.s * 26;
        ctx.strokeStyle = rgba(mix(p.fg, p.accent, 0.3), 0.08 + d.s * 0.12);
        ctx.beginPath();
        ctx.moveTo(d.x * w - cam.x * 20 * d.s, d.y * h);
        ctx.lineTo(d.x * w - cam.x * 20 * d.s + len * 0.12, d.y * h + len);
        ctx.stroke();
      }
      // Drops sliding down the glass.
      for (const b of beads) {
        b.y += b.v * cam.dt * (1 + Math.max(0, Math.sin(cam.t * 0.001 + b.x * 40)) * 3);
        if (b.y > 1.05) {
          b.y = -0.05;
          b.x = Math.random();
        }
        const x = b.x * w;
        const y = b.y * h;
        const trail = ctx.createLinearGradient(x, y - 60, x, y);
        trail.addColorStop(0, rgba(WHITE, 0));
        trail.addColorStop(1, rgba(WHITE, 0.08));
        ctx.fillStyle = trail;
        ctx.fillRect(x - b.r * 0.4, y - 60, b.r * 0.8, 60);
        ctx.fillStyle = rgba(WHITE, 0.14);
        ctx.beginPath();
        ctx.arc(x, y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rgba(WHITE, 0.5);
        ctx.fillRect(x - b.r * 0.4, y - b.r * 0.5, 1.5, 1.5);
      }
      return { x: w * 0.86 - cam.x * 20, y: h * 0.08, strength: 0.3 };
    },
  };
}

function deepsea(p: Palette): Scene {
  let w = 0;
  let h = 0;
  let glow: HTMLCanvasElement | null = null;
  const snow = cloud(300, 1800, 1200, 60, 1800);
  const jellies = Array.from({ length: 7 }, () => ({ x: rand(-1300, 1300), y: rand(-900, 900), z: rand(500, 1700), a: rand(0, 6), s: rand(0.7, 1.3) }));
  return {
    resize(W, H) {
      w = W;
      h = H;
      glow = glowSprite(mix(p.accent, p.accent2, 0.4), 96, 0.2);
    },
    draw(ctx, cam) {
      const proj = camera(w, h, cam);
      skyGradient(ctx, h, w, mix(p.bg, p.accent2, 0.28), mix(p.deep, BLACK, 0.5));
      // Light rays from the surface far above.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 6; i++) {
        const sway = Math.sin(cam.t * 0.00025 + i * 1.7) * w * 0.05;
        const x = w * (0.1 + i * 0.16) + sway - cam.x * 25;
        const g = ctx.createLinearGradient(0, 0, 0, h * 0.85);
        g.addColorStop(0, rgba(mix(p.accent, WHITE, 0.4), 0.1));
        g.addColorStop(1, rgba(p.accent, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - 20, 0);
        ctx.lineTo(x + 30, 0);
        ctx.lineTo(x + 140 + sway, h * 0.85);
        ctx.lineTo(x - 90 + sway, h * 0.85);
        ctx.fill();
      }
      ctx.restore();
      // Marine snow drifting past.
      for (const s of snow) {
        s.y -= cam.dt * 0.006;
        s.z -= cam.dt * 0.02;
        if (s.z < 20 || s.y < -1200) {
          s.z = 1800;
          s.y = rand(-1200, 1200);
          s.x = rand(-1800, 1800);
        }
        const q = proj.p(s.x, s.y, s.z);
        if (!q || q.x < 0 || q.x > w || q.y < 0 || q.y > h) continue;
        ctx.fillStyle = rgba(mix(p.fg, p.accent, 0.4), (1 - s.z / 1800) * 0.7);
        const size = s.s * (0.5 + (1 - s.z / 1800) * 2);
        ctx.fillRect(q.x, q.y, size, size);
      }
      // Glowing jellyfish.
      jellies.sort((a, b) => b.z - a.z);
      for (const j of jellies) {
        j.y -= cam.dt * 0.012 * j.s;
        if (j.y < -1300) {
          j.y = 1300;
          j.x = rand(-1300, 1300);
        }
        const q = proj.p(j.x, j.y, j.z);
        if (!q) continue;
        const r = 60 * q.k * j.s;
        if (r < 2) continue;
        const beat = 1 + 0.12 * Math.sin(cam.t * 0.003 + j.a);
        const fade = Math.min(1, 1.4 - j.z / 1700);
        if (glow) {
          ctx.globalAlpha = 0.5 * fade;
          ctx.drawImage(glow, q.x - r * 2.5, q.y - r * 2.2, r * 5, r * 5);
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = rgba(mix(p.accent, WHITE, 0.3), 0.35 * fade);
        ctx.beginPath();
        ctx.ellipse(q.x, q.y, r * beat, r * 0.7 / beat, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rgba(mix(p.accent, WHITE, 0.4), 0.35 * fade);
        ctx.lineWidth = Math.max(1, r * 0.04);
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath();
          ctx.moveTo(q.x + k * r * 0.3, q.y);
          for (let s = 1; s <= 8; s++) ctx.lineTo(q.x + k * r * 0.3 + Math.sin(cam.t * 0.003 + s * 0.8 + k + j.a) * r * 0.12, q.y + s * r * 0.28);
          ctx.stroke();
        }
      }
      return { x: w * 0.5 - cam.x * 30, y: -h * 0.05, strength: 0.35 };
    },
  };
}

function geometry(p: Palette): Scene {
  let w = 0;
  let h = 0;
  // Icosahedron vertices and edges.
  const t = (1 + Math.sqrt(5)) / 2;
  const V: [number, number, number][] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  const E: [number, number][] = [];
  for (let i = 0; i < V.length; i++)
    for (let j = i + 1; j < V.length; j++) {
      const d = Math.hypot(V[i][0] - V[j][0], V[i][1] - V[j][1], V[i][2] - V[j][2]);
      if (Math.abs(d - 2) < 0.01) E.push([i, j]);
    }
  const shapes = [
    { x: 700, y: -260, z: 1300, s: 230, sp: 0.00025 },
    { x: -900, y: 200, z: 1900, s: 300, sp: -0.00018 },
    { x: -300, y: -420, z: 2600, s: 200, sp: 0.0003 },
  ];
  const dust = cloud(220, 2000, 1300, 100, 2200);
  let scroll = 0;
  return {
    resize(W, H) {
      w = W;
      h = H;
    },
    draw(ctx, cam) {
      const proj = camera(w, h, cam);
      skyGradient(ctx, h, w, mix(p.bg, p.fg, 0.05), p.deep);
      const spot = ctx.createRadialGradient(w * 0.55, -h * 0.1, 0, w * 0.55, -h * 0.1, h * 1.1);
      spot.addColorStop(0, rgba(p.fg, 0.1));
      spot.addColorStop(1, rgba(p.fg, 0));
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, w, h);
      scroll += cam.dt * 0.05;
      floorGrid(ctx, proj, 560, p.fg, 0.14, scroll, 260);
      for (const sh of shapes) {
        const a = cam.t * sh.sp;
        const b = cam.t * sh.sp * 0.7;
        const pts = V.map(([x, y, z]) => {
          const x1 = x * Math.cos(a) - z * Math.sin(a);
          const z1 = x * Math.sin(a) + z * Math.cos(a);
          const y1 = y * Math.cos(b) - z1 * Math.sin(b);
          const z2 = y * Math.sin(b) + z1 * Math.cos(b);
          return proj.p(sh.x + x1 * sh.s * 0.6, sh.y + y1 * sh.s * 0.6 + Math.sin(cam.t * 0.0005 + sh.z) * 30, sh.z + z2 * sh.s * 0.6);
        });
        ctx.strokeStyle = rgba(mix(p.fg, p.accent, 0.3), 0.55 * (1.2 - sh.z / 2600));
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (const [i, j] of E) {
          const A = pts[i];
          const B = pts[j];
          if (!A || !B) continue;
          ctx.moveTo(A.x, A.y);
          ctx.lineTo(B.x, B.y);
        }
        ctx.stroke();
        ctx.fillStyle = rgba(p.fg, 0.8);
        for (const q of pts) if (q) ctx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3);
      }
      for (const d of dust) {
        d.y += Math.sin(cam.t * 0.0004 + d.a) * 0.05;
        const q = proj.p(d.x, d.y, d.z);
        if (!q) continue;
        ctx.fillStyle = rgba(p.fg, (1 - d.z / 2200) * 0.5);
        ctx.fillRect(q.x, q.y, 1.4, 1.4);
      }
      return { x: w * 0.55 - cam.x * 20, y: -h * 0.04, strength: 0.25 };
    },
  };
}

function paper(p: Palette): Scene {
  let w = 0;
  let h = 0;
  const ink = mix(p.fg, p.accent, 0.25);
  const planes = Array.from({ length: 11 }, () => ({ x: rand(-1800, 1800), y: rand(-700, 500), z: rand(300, 1800), v: rand(0.12, 0.25), a: rand(0, 6) }));
  const sheets = Array.from({ length: 8 }, () => ({ x: rand(-1600, 1600), y: rand(-900, 900), z: rand(400, 1900), rx: rand(0, 6), ry: rand(0, 6), sp: rand(0.0002, 0.0005) }));
  const motes = cloud(120, 1800, 1100, 100, 1800);
  return {
    resize(W, H) {
      w = W;
      h = H;
    },
    draw(ctx, cam) {
      const proj = camera(w, h, cam);
      skyGradient(ctx, h, w, mix(p.bg, WHITE, 0.4), mix(p.bg, p.accent, 0.06));
      // Faint ruled lines, like a notebook seen at an angle.
      floorGrid(ctx, proj, 600, ink, 0.12, cam.t * 0.02, 240);
      const sx = w * 0.2 - cam.x * 25;
      const sy = h * 0.15 - cam.y * 15;
      const sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.min(w, h) * 0.4);
      sun.addColorStop(0, "rgba(255,255,255,0.9)");
      sun.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, w, h);
      // Floating sheets tumbling in 3D.
      for (const s of sheets) {
        s.rx += s.sp * cam.dt;
        s.ry += s.sp * 0.7 * cam.dt;
        s.y += Math.sin(cam.t * 0.0005 + s.rx) * 0.1;
        const corners = [
          [-1, -1.3],
          [1, -1.3],
          [1, 1.3],
          [-1, 1.3],
        ].map(([cx, cy]) => {
          const x = cx * 110;
          const y = cy * 110;
          const y1 = y * Math.cos(s.rx);
          const z1 = y * Math.sin(s.rx);
          const x2 = x * Math.cos(s.ry) + z1 * Math.sin(s.ry);
          const z2 = -x * Math.sin(s.ry) + z1 * Math.cos(s.ry);
          return proj.p(s.x + x2, s.y + y1, s.z + z2);
        });
        if (corners.some((c) => !c)) continue;
        const fade = 1 - s.z / 2200;
        ctx.fillStyle = rgba(mix(WHITE, p.bg, 0.15 + Math.abs(Math.sin(s.ry)) * 0.25), 0.85 * fade);
        ctx.strokeStyle = rgba(ink, 0.25 * fade);
        ctx.beginPath();
        corners.forEach((c, i) => (i ? ctx.lineTo(c!.x, c!.y) : ctx.moveTo(c!.x, c!.y)));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Paper planes gliding through.
      for (const pl of planes) {
        pl.x += pl.v * cam.dt;
        pl.y += Math.sin(cam.t * 0.001 + pl.a) * 0.15;
        if (pl.x > 2000) {
          pl.x = -2000;
          pl.y = rand(-700, 500);
        }
        const bank = Math.sin(cam.t * 0.001 + pl.a) * 0.4;
        const nose = proj.p(pl.x + 90, pl.y, pl.z);
        const tailL = proj.p(pl.x - 70, pl.y - 10 + bank * 30, pl.z - 60);
        const tailR = proj.p(pl.x - 70, pl.y - 10 - bank * 30, pl.z + 60);
        const keel = proj.p(pl.x - 60, pl.y + 25, pl.z);
        if (!nose || !tailL || !tailR || !keel) continue;
        const fade = 1 - pl.z / 2100;
        ctx.fillStyle = rgba(BLACK, 0.06 * fade);
        ctx.beginPath();
        ctx.moveTo(nose.x + 8, nose.y + 40 * nose.k * 3);
        ctx.lineTo(tailL.x + 8, tailL.y + 40 * nose.k * 3);
        ctx.lineTo(tailR.x + 8, tailR.y + 40 * nose.k * 3);
        ctx.fill();
        for (const [side, shade] of [
          [tailL, 0.98],
          [tailR, 0.86],
        ] as const) {
          ctx.fillStyle = rgba(mix(WHITE, p.bg, 1 - shade), fade);
          ctx.strokeStyle = rgba(ink, 0.45 * fade);
          ctx.beginPath();
          ctx.moveTo(nose.x, nose.y);
          ctx.lineTo(side.x, side.y);
          ctx.lineTo(keel.x, keel.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      for (const m of motes) {
        m.y -= cam.dt * 0.004;
        if (m.y < -1100) m.y = 1100;
        const q = proj.p(m.x, m.y, m.z);
        if (!q) continue;
        ctx.fillStyle = rgba(ink, (1 - m.z / 1800) * 0.35);
        ctx.fillRect(q.x, q.y, 1.5, 1.5);
      }
      return { x: sx, y: sy, strength: 0.3 };
    },
  };
}

const FACTORIES: Record<SceneKind, (p: Palette) => Scene> = { space, matrix, petals, synthwave, city, embers, warp, aurora, rain, deepsea, geometry, paper };

export function createScene(kind: SceneKind, palette: Palette): Scene {
  return FACTORIES[kind](palette);
}
