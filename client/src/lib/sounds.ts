import type { ThemeId } from "../types";

// Tiny synthesized sound effects (Web Audio). No audio files are downloaded.
// Each theme has its own "sound pack" built from simple oscillators.

export type SoundEvent = "send" | "receive" | "error" | "click" | "secret";

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

interface Note {
  freq: number;
  start: number; // seconds from now
  dur: number;
  type?: OscillatorType;
  gain?: number;
  slideTo?: number;
}

function play(notes: Note[]) {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  for (const n of notes) {
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = n.type ?? "sine";
    osc.frequency.setValueAtTime(n.freq, now + n.start);
    if (n.slideTo) osc.frequency.exponentialRampToValueAtTime(n.slideTo, now + n.start + n.dur);
    const peak = n.gain ?? 0.08;
    amp.gain.setValueAtTime(0.0001, now + n.start);
    amp.gain.exponentialRampToValueAtTime(peak, now + n.start + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
    osc.connect(amp).connect(ac.destination);
    osc.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.02);
  }
}

type Pack = Record<SoundEvent, Note[]>;

const arcade: Pack = {
  send: [{ freq: 660, start: 0, dur: 0.06, type: "square", gain: 0.05 }, { freq: 990, start: 0.06, dur: 0.08, type: "square", gain: 0.05 }],
  receive: [523, 659, 784, 1047].map((f, i) => ({ freq: f, start: i * 0.07, dur: 0.09, type: "square" as const, gain: 0.045 })),
  error: [{ freq: 220, start: 0, dur: 0.25, type: "square", gain: 0.05, slideTo: 110 }],
  click: [{ freq: 1200, start: 0, dur: 0.03, type: "square", gain: 0.03 }],
  secret: [523, 659, 784, 1047, 784, 1047, 1319].map((f, i) => ({ freq: f, start: i * 0.08, dur: 0.1, type: "square" as const, gain: 0.05 })),
};

const hacker: Pack = {
  send: [{ freq: 1800, start: 0, dur: 0.04, type: "sine", gain: 0.04 }],
  receive: [{ freq: 1400, start: 0, dur: 0.05, gain: 0.04 }, { freq: 1900, start: 0.07, dur: 0.05, gain: 0.04 }],
  error: [{ freq: 300, start: 0, dur: 0.12, type: "sawtooth", gain: 0.03 }, { freq: 300, start: 0.16, dur: 0.12, type: "sawtooth", gain: 0.03 }],
  click: [{ freq: 2400, start: 0, dur: 0.02, gain: 0.025 }],
  secret: [{ freq: 400, start: 0, dur: 0.6, type: "sawtooth", gain: 0.03, slideTo: 2400 }],
};

const soft: Pack = {
  send: [{ freq: 880, start: 0, dur: 0.12, type: "triangle", gain: 0.05 }],
  receive: [{ freq: 1047, start: 0, dur: 0.35, type: "triangle", gain: 0.05 }, { freq: 1568, start: 0.08, dur: 0.45, type: "sine", gain: 0.035 }],
  error: [{ freq: 440, start: 0, dur: 0.2, type: "triangle", gain: 0.05, slideTo: 330 }],
  click: [{ freq: 1320, start: 0, dur: 0.05, type: "triangle", gain: 0.03 }],
  secret: [784, 988, 1175, 1568].map((f, i) => ({ freq: f, start: i * 0.1, dur: 0.4, type: "triangle" as const, gain: 0.045 })),
};

const neon: Pack = {
  send: [{ freq: 330, start: 0, dur: 0.12, type: "sawtooth", gain: 0.025, slideTo: 660 }],
  receive: [{ freq: 440, start: 0, dur: 0.25, type: "sawtooth", gain: 0.022 }, { freq: 660, start: 0.1, dur: 0.3, type: "sawtooth", gain: 0.02 }],
  error: [{ freq: 200, start: 0, dur: 0.3, type: "sawtooth", gain: 0.03, slideTo: 90 }],
  click: [{ freq: 880, start: 0, dur: 0.04, type: "sawtooth", gain: 0.02 }],
  secret: [262, 330, 392, 523, 659].map((f, i) => ({ freq: f, start: i * 0.09, dur: 0.3, type: "sawtooth" as const, gain: 0.022 })),
};

const dark: Pack = {
  send: [{ freq: 392, start: 0, dur: 0.2, type: "sine", gain: 0.05 }],
  receive: [{ freq: 294, start: 0, dur: 0.6, type: "sine", gain: 0.05 }, { freq: 440, start: 0.12, dur: 0.7, type: "sine", gain: 0.03 }],
  error: [{ freq: 196, start: 0, dur: 0.5, type: "sine", gain: 0.06 }],
  click: [{ freq: 600, start: 0, dur: 0.06, gain: 0.03 }],
  secret: [220, 262, 330, 440].map((f, i) => ({ freq: f, start: i * 0.15, dur: 0.6, type: "sine" as const, gain: 0.045 })),
};

const PACKS: Partial<Record<ThemeId, Pack>> = {
  arcade,
  hacker,
  cyberpunk: hacker,
  sakura: soft,
  lofi: soft,
  paper: soft,
  synthwave: neon,
  vapor: neon,
  noir: dark,
  abyss: dark,
};

export function playSound(event: SoundEvent, theme: ThemeId, enabled: boolean) {
  if (!enabled) return;
  play((PACKS[theme] ?? soft)[event]);
}

/**
 * A tiny "voice" blip, like characters talking in retro games.
 * pitch ~0.6 (deep) to ~1.5 (squeaky); each blip varies a little so it sounds alive.
 */
export function playBlip(pitch: number, theme: ThemeId) {
  const base = 330 * pitch * (0.9 + Math.random() * 0.25);
  const type: OscillatorType = theme === "arcade" ? "square" : theme === "hacker" || theme === "cyberpunk" ? "sawtooth" : "triangle";
  play([{ freq: base, start: 0, dur: 0.045, type, gain: type === "triangle" ? 0.035 : 0.018 }]);
}
