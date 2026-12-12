import { useId, type ReactNode } from "react";
import type { AccessoryId, CustomCharacter, MascotEyes, MascotMouth, MascotShapeId, PersonalityId } from "../types";
import { useMascotLook } from "../lib/mascotStore";
import { THEME_OUTFITS } from "../lib/appearance";
import { SEASON_OUTFITS, type Season } from "../lib/fun";
import { cn } from "../lib/utils";

// Orbit helper characters. Every personality has its own original character
// with its own shape, colors and face (Orbi the robot, Blaze the flame, Frost the
// ice crystal…). They blink, float, "think" while waiting and "talk" while
// a reply streams in. Everything is plain SVG, so it scales to any size.

export type MascotState = "idle" | "thinking" | "talking";
/** Short-lived reactions layered on top of the personality's face */
export type MascotMood = "happy" | "sad" | "surprised" | "sleepy" | null;

type Eyes = MascotEyes;
type Mouth = MascotMouth;
type Brows = "none" | "angry" | "worried" | "raised";
type Extra = "blush" | "sweat" | "sparkles" | "crown" | "shades" | "patch" | "fedora" | "glasses" | "halo" | "steam" | "tricorn" | "beret" | "helmet" | "ahoge" | "stitches" | "whiskers" | "mic";
type ShapeId = MascotShapeId;

interface Character {
  shape: ShapeId;
  eyes: Eyes;
  mouth: Mouth;
  brows?: Brows;
  extras?: Extra[];
}

const CHARACTERS: Record<Exclude<PersonalityId, "mine">, Character> = {
  nexus: { shape: "robot", eyes: "round", mouth: "smile" },
  hype: { shape: "flame", eyes: "sparkle", mouth: "big", extras: ["sparkles"] },
  chill: { shape: "slime", eyes: "round", mouth: "smirk", extras: ["shades"] },
  sensei: { shape: "cloud", eyes: "closed", mouth: "smile" },
  sarcastic: { shape: "cube", eyes: "half", mouth: "smirk", brows: "raised" },
  hacker: { shape: "crt", eyes: "half", mouth: "flat" },
  detective: { shape: "owl", eyes: "half", mouth: "flat", extras: ["fedora"] },
  pirate: { shape: "ball", eyes: "round", mouth: "grin", extras: ["patch", "tricorn"] },
  bard: { shape: "blob", eyes: "closed", mouth: "o", extras: ["beret", "sparkles"] },
  robot: { shape: "boxbot", eyes: "square", mouth: "flat" },
  cat: { shape: "cat", eyes: "happy", mouth: "cat", extras: ["blush", "whiskers"] },
  sergeant: { shape: "block", eyes: "round", mouth: "flat", brows: "angry", extras: ["helmet"] },
  storyteller: { shape: "book", eyes: "happy", mouth: "smile", extras: ["glasses"] },
  tsundere: { shape: "cactus", eyes: "aside", mouth: "pout", brows: "angry", extras: ["blush", "steam"] },
  deredere: { shape: "sun", eyes: "sparkle", mouth: "big", extras: ["blush"] },
  kuudere: { shape: "crystal", eyes: "flat", mouth: "flat" },
  dandere: { shape: "ghost", eyes: "down", mouth: "o", brows: "worried", extras: ["blush", "sweat"] },
  himedere: { shape: "jelly", eyes: "smug", mouth: "smirk", extras: ["crown", "sparkles"] },
  kamidere: { shape: "orb", eyes: "smug", mouth: "grin", extras: ["halo", "sparkles"] },
  bakadere: { shape: "mochi", eyes: "happy", mouth: "big", extras: ["ahoge", "sweat", "blush"] },
  yandere: { shape: "bunny", eyes: "hollow", mouth: "sweet", extras: ["stitches", "blush"] },
  commentator: { shape: "knight", eyes: "round", mouth: "big", brows: "raised", extras: ["mic"] },
  blitz: { shape: "bishop", eyes: "smug", mouth: "smirk" },
  grandmaster: { shape: "king", eyes: "half", mouth: "smile" },
  oldschool: { shape: "rook", eyes: "round", mouth: "flat", brows: "raised", extras: ["glasses"] },
  alien: { shape: "pawn", eyes: "wide", mouth: "grin" },
  glitch: { shape: "glitchcube", eyes: "square", mouth: "grin" },
  nyx: { shape: "moth", eyes: "round", mouth: "smile", extras: ["blush"] },
  xyzzy: { shape: "hat", eyes: "smug", mouth: "grin", extras: ["sparkles"] },
  duck: { shape: "duck", eyes: "round", mouth: "smile" },
  cosmo: { shape: "planet", eyes: "sparkle", mouth: "big", extras: ["sparkles"] },
  ember: { shape: "chick", eyes: "happy", mouth: "big", extras: ["blush"] },
  inky: { shape: "octopus", eyes: "round", mouth: "cat", extras: ["blush"] },
  mimic: { shape: "chest", eyes: "smug", mouth: "grin" },
};

/** Shapes, eyes and mouths offered in "Create your own character". */
export const BUILDER_SHAPES: { id: ShapeId; label: string }[] = [
  { id: "robot", label: "Robot" }, { id: "slime", label: "Slime" }, { id: "flame", label: "Flame" }, { id: "cloud", label: "Cloud" },
  { id: "cube", label: "Cube" }, { id: "cat", label: "Cat" }, { id: "bunny", label: "Bunny" }, { id: "ghost", label: "Ghost" },
  { id: "mochi", label: "Mochi" }, { id: "sun", label: "Sun" }, { id: "crystal", label: "Crystal" }, { id: "jelly", label: "Jelly" },
  { id: "orb", label: "Orb" }, { id: "owl", label: "Owl" }, { id: "cactus", label: "Cactus" }, { id: "crt", label: "Old monitor" },
  { id: "book", label: "Book" }, { id: "ball", label: "Ball" }, { id: "blob", label: "Blob" }, { id: "pawn", label: "Pawn" },
  { id: "duck", label: "Duck" }, { id: "planet", label: "Planet" }, { id: "chick", label: "Chick" }, { id: "octopus", label: "Octopus" },
  { id: "chest", label: "Chest" }, { id: "knight", label: "Knight" }, { id: "bishop", label: "Bishop" }, { id: "rook", label: "Rook" }, { id: "king", label: "King" },
];
export const BUILDER_EYES: Eyes[] = ["round", "happy", "sparkle", "half", "smug", "closed", "flat", "square", "wide", "aside"];
export const BUILDER_MOUTHS: Mouth[] = ["smile", "big", "grin", "smirk", "cat", "o", "pout", "flat"];

function characterFor(personality: PersonalityId, custom: CustomCharacter | null): Character {
  if (personality === "mine") return custom ? { shape: custom.shape, eyes: custom.eyes, mouth: custom.mouth } : CHARACTERS.nexus;
  return CHARACTERS[personality] ?? CHARACTERS.nexus;
}

/** How each character appears when you switch to it. */
function entranceOf(shape: ShapeId): string {
  if (["flame", "sun"].includes(shape)) return "rise";
  if (["ghost", "moth", "cloud"].includes(shape)) return "fade";
  if (["glitchcube", "crt", "boxbot", "robot"].includes(shape)) return "glitch";
  if (["knight", "bishop", "king", "rook", "pawn"].includes(shape)) return "drop";
  if (["orb", "hat", "crystal", "planet"].includes(shape)) return "spin";
  if (["chest", "duck", "chick", "octopus"].includes(shape)) return "rise";
  return "pop";
}

// ---------------- Body shapes ----------------
// Each shape draws the body behind the face. "screen" shapes have a dark face
// screen with glowing eyes; the others draw dark features directly on the body.

interface ShapeDef {
  screen?: boolean;
  /** Face color and screen color for screen shapes with their own look */
  screenInk?: string;
  screenBg?: string;
  /** Where the top of the head is (for hats and other accessories) */
  top: number;
  /** Where a scarf sits */
  neck?: number;
  /** Color for eyes/mouth when there is no screen */
  ink?: string;
  /** Moves the face up/down to fit the body */
  faceDy?: number;
  back: (grad: string) => ReactNode;
  front?: (grad: string) => ReactNode;
}

const INK = "#24132e";

const SHAPES: Record<ShapeId, ShapeDef> = {
  robot: {
    top: 18, neck: 66,
    screen: true,
    back: (g) => (
      <>
        <path d="M50 18 V9" stroke={`url(#${g})`} strokeWidth="3" strokeLinecap="round" />
        <circle cx="50" cy="8" r="4" fill="var(--nx-accent)" className="nx-antenna" />
        <rect x="11" y="38" width="8" height="16" rx="4" fill="var(--nx-accent-2)" />
        <rect x="81" y="38" width="8" height="16" rx="4" fill="var(--nx-accent-2)" />
        <rect x="35" y="74" width="30" height="12" rx="6" fill="var(--nx-surface-2)" stroke={`url(#${g})`} strokeWidth="2.5" />
        <circle cx="29" cy="79" r="3.5" fill="var(--nx-accent-2)" />
        <circle cx="71" cy="79" r="3.5" fill="var(--nx-accent-2)" />
        <rect x="18" y="18" width="64" height="56" rx="22" fill="var(--nx-surface-2)" stroke={`url(#${g})`} strokeWidth="3" />
      </>
    ),
  },
  flame: {
    top: 14, neck: 74,
    ink: "#5a1c02",
    faceDy: 8,
    back: () => (
      <g className="nx-flicker">
        <path d="M50 2 C60 18 82 24 82 52 C82 76 67 90 50 90 C33 90 18 76 18 54 C18 36 32 32 34 16 C40 26 46 22 50 2 Z" fill="url(#nx-fire)" />
        <path d="M50 30 C56 40 68 44 68 60 C68 74 60 82 50 82 C40 82 32 74 32 62 C32 50 42 48 44 38 C47 44 49 40 50 30 Z" fill="#fde68a" opacity="0.75" />
      </g>
    ),
  },
  slime: {
    top: 22,
    ink: "#0d2b33",
    faceDy: 6,
    back: () => (
      <>
        <path d="M14 82 C6 82 8 64 18 54 C20 32 34 20 50 20 C66 20 80 32 82 54 C92 64 94 82 86 82 Z" fill="var(--nx-accent-2)" opacity="0.9" />
        <path d="M14 82 C6 82 8 64 18 54 C20 32 34 20 50 20 C66 20 80 32 82 54 C92 64 94 82 86 82 Z" fill="url(#nx-shine)" />
        <ellipse cx="34" cy="34" rx="7" ry="4" fill="#fff" opacity="0.45" transform="rotate(-25 34 34)" />
      </>
    ),
  },
  cloud: {
    top: 16,
    ink: "#334155",
    faceDy: 2,
    back: () => (
      <g fill="#e2e8f0">
        <circle cx="30" cy="48" r="18" />
        <circle cx="50" cy="36" r="22" />
        <circle cx="70" cy="48" r="18" />
        <circle cx="42" cy="60" r="18" />
        <circle cx="60" cy="60" r="18" />
        <ellipse cx="44" cy="30" rx="8" ry="4" fill="#fff" opacity="0.8" />
      </g>
    ),
  },
  cube: {
    top: 24, neck: 72,
    screen: true,
    back: (g) => (
      <>
        <path d="M18 24 L30 12 H86 L74 24 Z" fill="var(--nx-accent)" opacity="0.55" />
        <path d="M74 24 L86 12 V68 L74 80 Z" fill="var(--nx-accent-2)" opacity="0.7" />
        <rect x="18" y="24" width="56" height="56" rx="6" fill="var(--nx-surface-2)" stroke={`url(#${g})`} strokeWidth="3" />
      </>
    ),
  },
  ball: {
    top: 20, neck: 70,
    ink: "#f8fafc",
    faceDy: 4,
    back: () => (
      <>
        <circle cx="50" cy="54" r="34" fill="#1e3a5f" />
        <ellipse cx="38" cy="38" rx="9" ry="5" fill="#fff" opacity="0.18" transform="rotate(-30 38 38)" />
      </>
    ),
  },
  blob: {
    top: 26,
    ink: INK,
    faceDy: 4,
    back: () => (
      <>
        <path d="M20 80 Q12 50 30 32 Q50 16 70 32 Q88 50 80 80 Q50 92 20 80 Z" fill="#fca5a5" />
        <path d="M20 80 Q12 50 30 32 Q50 16 70 32 Q88 50 80 80 Q50 92 20 80 Z" fill="url(#nx-shine)" />
      </>
    ),
  },
  boxbot: {
    top: 16, neck: 70,
    screen: true,
    back: () => (
      <>
        <path d="M50 16 V6" stroke="#94a3b8" strokeWidth="3" />
        <rect x="44" y="2" width="12" height="6" rx="2" fill="#ef4444" className="nx-antenna" />
        <rect x="8" y="40" width="10" height="12" fill="#64748b" />
        <rect x="82" y="40" width="10" height="12" fill="#64748b" />
        <rect x="16" y="16" width="68" height="62" rx="5" fill="#94a3b8" stroke="#475569" strokeWidth="3" />
        {[[22, 22], [78, 22], [22, 72], [78, 72]].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="2" fill="#475569" />
        ))}
        <rect x="30" y="80" width="40" height="10" rx="2" fill="#64748b" />
      </>
    ),
  },
  cat: {
    top: 24, neck: 70,
    ink: INK,
    faceDy: 6,
    back: () => (
      <>
        <path d="M16 40 L20 8 L42 26 Z" fill="var(--nx-accent)" />
        <path d="M84 40 L80 8 L58 26 Z" fill="var(--nx-accent)" />
        <path d="M21 34 L23 16 L35 26 Z" fill="#ffc2dc" />
        <path d="M79 34 L77 16 L65 26 Z" fill="#ffc2dc" />
        <ellipse cx="50" cy="54" rx="36" ry="32" fill="var(--nx-accent)" />
        <ellipse cx="50" cy="66" rx="16" ry="11" fill="#fff" opacity="0.85" />
      </>
    ),
  },
  block: {
    top: 26,
    ink: "#ecfccb",
    faceDy: 6,
    back: () => (
      <>
        <rect x="18" y="26" width="64" height="62" rx="10" fill="#4d7c0f" />
        <rect x="18" y="74" width="64" height="14" rx="6" fill="#3f6212" />
        <circle cx="36" cy="82" r="1.8" fill="#d9f99d" />
        <circle cx="64" cy="82" r="1.8" fill="#d9f99d" />
      </>
    ),
  },
  book: {
    top: 24,
    ink: "#3b2a1a",
    faceDy: 4,
    back: () => (
      <>
        <path d="M8 26 Q30 18 50 28 Q70 18 92 26 V84 Q70 76 50 86 Q30 76 8 84 Z" fill="var(--nx-accent)" />
        <path d="M12 28 Q30 21 48 30 V82 Q30 74 12 80 Z" fill="#fef3c7" />
        <path d="M88 28 Q70 21 52 30 V82 Q70 74 88 80 Z" fill="#fef3c7" />
        <path d="M50 30 V84" stroke="#d6b97a" strokeWidth="2" />
        {[66, 71, 76].map((y) => (
          <path key={y} d={`M18 ${y} Q30 ${y - 4} 44 ${y + 1} M56 ${y + 1} Q70 ${y - 4} 82 ${y}`} stroke="#e5d3a6" strokeWidth="1.5" fill="none" />
        ))}
      </>
    ),
  },
  sun: {
    top: 18, neck: 66,
    ink: "#5b3a00",
    faceDy: 6,
    back: () => (
      <>
        <g className="nx-spin-slow" style={{ transformOrigin: "50px 50px" }}>
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d="M50 2 L55 16 L45 16 Z" fill="#fbbf24" transform={`rotate(${i * 30} 50 50)`} />
          ))}
        </g>
        <circle cx="50" cy="50" r="32" fill="#fde047" />
        <circle cx="50" cy="50" r="32" fill="url(#nx-shine)" />
      </>
    ),
  },
  crystal: {
    top: 12,
    ink: "#0c2a4a",
    faceDy: 4,
    back: () => (
      <>
        <path d="M50 4 L84 26 L84 70 L50 94 L16 70 L16 26 Z" fill="#bae6fd" />
        <path d="M50 4 L84 26 L50 40 L16 26 Z" fill="#e0f2fe" />
        <path d="M84 26 L84 70 L50 94 L50 40 Z" fill="#7dd3fc" opacity="0.7" />
        <path d="M30 18 L34 14" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  ghost: {
    top: 16,
    ink: "#2b2140",
    faceDy: 2,
    back: () => (
      <>
        <path d="M18 88 V48 Q18 16 50 16 Q82 16 82 48 V88 L72 80 L62 88 L50 80 L38 88 L28 80 Z" fill="#f8fafc" />
        <path d="M22 66 Q14 70 18 76" stroke="#e2e8f0" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M78 66 Q86 70 82 76" stroke="#e2e8f0" strokeWidth="5" fill="none" strokeLinecap="round" />
      </>
    ),
  },
  jelly: {
    top: 26, neck: 74,
    ink: INK,
    faceDy: 8,
    back: () => (
      <>
        <path d="M14 82 Q16 26 50 24 Q84 26 86 82 Z" fill="#f9a8d4" opacity="0.95" />
        <path d="M10 82 Q14 92 22 86 Q30 94 38 86 Q46 94 54 86 Q62 94 70 86 Q78 94 86 86 Q92 88 90 82 Z" fill="#fbcfe8" />
        <ellipse cx="34" cy="40" rx="6" ry="10" fill="#fff" opacity="0.4" />
      </>
    ),
  },
  orb: {
    top: 20,
    ink: "#4a3300",
    faceDy: 6,
    back: () => (
      <>
        <path d="M24 52 Q4 40 6 22 Q18 34 30 40 Z" fill="#fff" opacity="0.9" className="nx-flap-l" />
        <path d="M76 52 Q96 40 94 22 Q82 34 70 40 Z" fill="#fff" opacity="0.9" className="nx-flap-r" />
        <circle cx="50" cy="52" r="32" fill="#fde68a" />
        <circle cx="50" cy="52" r="32" fill="url(#nx-glow)" />
      </>
    ),
  },
  mochi: {
    top: 32, neck: 74,
    ink: INK,
    faceDy: 10,
    back: () => (
      <>
        <path d="M12 80 Q8 40 46 30 Q90 26 88 76 Q86 92 50 90 Q14 92 12 80 Z" fill="#ddd6fe" />
        <path d="M12 80 Q8 40 46 30 Q90 26 88 76 Q86 92 50 90 Q14 92 12 80 Z" fill="url(#nx-shine)" />
      </>
    ),
  },
  bunny: {
    top: 30, neck: 74,
    ink: "#1a0b2e",
    faceDy: 8,
    back: () => (
      <>
        <circle cx="50" cy="56" r="44" fill="url(#nx-aura)" className="nx-aura" />
        <path d="M30 34 Q18 4 28 2 Q40 4 40 30 Z" fill="#c4b5fd" />
        <path d="M70 34 Q82 4 72 2 Q60 4 60 30 Z" fill="#c4b5fd" />
        <path d="M30 30 Q24 10 29 8 Q34 10 36 28 Z" fill="#f0abfc" opacity="0.6" />
        <ellipse cx="50" cy="58" rx="34" ry="30" fill="#c4b5fd" />
      </>
    ),
  },
  crt: {
    screen: true,
    screenInk: "#4ade80",
    screenBg: "#04140a",
    top: 16,
    neck: 74,
    back: () => (
      <>
        <path d="M40 78 H60 L65 88 H35 Z" fill="#a8a29e" />
        <rect x="27" y="86" width="46" height="6" rx="3" fill="#78716c" />
        <rect x="12" y="16" width="76" height="64" rx="10" fill="#d6d3c4" stroke="#a8a29e" strokeWidth="2.5" />
        <path d="M60 20 H80 M60 23 H80" stroke="#a8a29e" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="80" cy="72" r="2.6" fill="#78716c" />
        <circle cx="71" cy="72" r="2.6" fill="#78716c" />
        <circle cx="20" cy="72" r="1.8" fill="#22c55e" className="nx-pulse" />
      </>
    ),
    front: () => (
      <g stroke="#4ade80" strokeWidth="0.8" opacity="0.12">
        {[32, 36, 40, 44, 48, 52, 56, 60].map((y) => (
          <path key={y} d={`M28 ${y} H72`} />
        ))}
      </g>
    ),
  },
  owl: {
    ink: "#2d1f12",
    faceDy: 2,
    top: 22,
    back: () => (
      <>
        <path d="M24 32 L19 10 L39 23 Z" fill="#6b4f33" />
        <path d="M76 32 L81 10 L61 23 Z" fill="#6b4f33" />
        <ellipse cx="50" cy="56" rx="33" ry="35" fill="#8b6a48" />
        <path d="M18 50 Q8 72 25 88 Q22 68 27 52 Z" fill="#6b4f33" className="nx-flap-l" />
        <path d="M82 50 Q92 72 75 88 Q78 68 73 52 Z" fill="#6b4f33" className="nx-flap-r" />
        <ellipse cx="50" cy="72" rx="19" ry="16" fill="#d9c29a" />
        <path d="M42 68 l3 3 l3 -3 M52 68 l3 3 l3 -3 M47 76 l3 3 l3 -3" stroke="#b39770" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <circle cx="40" cy="46" r="11.5" fill="#f1e3c6" />
        <circle cx="60" cy="46" r="11.5" fill="#f1e3c6" />
        <path d="M46.5 50 H53.5 L50 55 Z" fill="#f59e0b" />
        <path d="M40 90 l-3 4 M44 90 v4 M56 90 v4 M60 90 l3 4" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" />
      </>
    ),
    front: () => (
      <g>
        <circle cx="84" cy="70" r="8" fill="#e0f2fe" fillOpacity="0.35" stroke="#4b3621" strokeWidth="2.5" />
        <path d="M78 76 L70 86" stroke="#4b3621" strokeWidth="3.5" strokeLinecap="round" />
      </g>
    ),
  },
  cactus: {
    ink: "#14381f",
    faceDy: 4,
    top: 20,
    neck: 70,
    back: () => (
      <>
        <path d="M28 60 H19 Q12 60 12 52 V38 Q12 33 16 33 Q20 33 20 38 V50 H28 Z" fill="#4ade80" />
        <path d="M72 52 H80 V30 Q80 25 84 25 Q88 25 88 30 V50 Q88 60 80 60 H72 Z" fill="#4ade80" />
        <rect x="27" y="18" width="46" height="62" rx="23" fill="#4ade80" />
        <rect x="27" y="18" width="46" height="62" rx="23" fill="url(#nx-shine)" />
        <g stroke="#ecfccb" strokeWidth="1.4" strokeLinecap="round">
          <path d="M27 36 l-4 -1 M27 66 l-4 1 M73 40 l4 -1 M73 68 l4 1 M12 44 l-4 0 M88 36 l4 0 M40 22 l-1 -4 M62 23 l1 -4" />
        </g>
        <g transform="translate(62 18)">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="0" cy="-5" rx="3" ry="5" fill="#f472b6" transform={`rotate(${a})`} />
          ))}
          <circle r="2.6" fill="#fde047" />
        </g>
        <path d="M29 80 H71 L66 95 H34 Z" fill="#c2703d" />
        <rect x="25" y="76" width="50" height="8" rx="3" fill="#d9844b" />
      </>
    ),
  },
  knight: {
    ink: "#2a1d0e",
    faceDy: 2,
    top: 14,
    neck: 76,
    back: () => (
      <>
        <path d="M64 14 L88 20 L78 27 L90 35 L79 41 L90 51 L79 55 L86 66 L70 68 Z" fill="var(--nx-accent)" />
        <path d="M34 84 Q40 72 35 65 L19 65 Q9 63 12 54 L22 35 Q29 17 49 12 L52 3 L60 11 Q79 17 79 44 Q79 64 69 72 L67 84 Z" fill="#f5ecd7" stroke="#b8a27a" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="17" cy="58" r="1.8" fill="#8a7550" />
        <rect x="28" y="80" width="46" height="6" rx="3" fill="#e7dcc0" stroke="#b8a27a" strokeWidth="1.5" />
        <rect x="22" y="85" width="58" height="8" rx="3" fill="#e7dcc0" stroke="#b8a27a" strokeWidth="1.5" />
      </>
    ),
  },
  bishop: {
    ink: "#e2e8f0",
    faceDy: 2,
    top: 8,
    neck: 74,
    back: () => (
      <>
        <g stroke="var(--nx-accent)" strokeWidth="2.5" strokeLinecap="round" className="nx-speed">
          <path d="M4 38 H18 M1 50 H20 M6 62 H20" />
        </g>
        <circle cx="50" cy="5" r="4.5" fill="#475569" />
        <path d="M50 8 Q74 26 72 48 Q70 66 50 68 Q30 66 28 48 Q26 26 50 8 Z" fill="#334155" stroke="#1e293b" strokeWidth="2" />
        <path d="M62 20 L52 33" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
        <path d="M50 8 Q74 26 72 48 Q70 66 50 68 Q30 66 28 48 Q26 26 50 8 Z" fill="url(#nx-shine)" />
        <rect x="30" y="66" width="40" height="6" rx="3" fill="var(--nx-accent)" />
        <path d="M36 72 H64 L70 86 H30 Z" fill="#334155" />
        <rect x="22" y="85" width="56" height="8" rx="3" fill="#475569" />
      </>
    ),
  },
  king: {
    ink: "#2a1d0e",
    faceDy: 4,
    top: 24,
    neck: 76,
    back: () => (
      <>
        <rect x="46" y="0" width="8" height="24" rx="2" fill="#fbbf24" stroke="#b45309" strokeWidth="1.2" />
        <rect x="39" y="6" width="22" height="8" rx="2" fill="#fbbf24" stroke="#b45309" strokeWidth="1.2" />
        <rect x="22" y="22" width="56" height="50" rx="20" fill="#fdf4dc" stroke="#d4a017" strokeWidth="2.5" />
        <path d="M27 31 Q50 23 73 31" stroke="#d4a017" strokeWidth="2" fill="none" />
        <rect x="27" y="70" width="46" height="6" rx="3" fill="#fbbf24" />
        <path d="M34 76 H66 L72 87 H28 Z" fill="#fdf4dc" stroke="#d4a017" strokeWidth="1.5" />
        <rect x="20" y="86" width="60" height="7" rx="3" fill="#fdf4dc" stroke="#d4a017" strokeWidth="1.5" />
      </>
    ),
  },
  rook: {
    ink: "#fde8c8",
    faceDy: 4,
    top: 12,
    neck: 76,
    back: () => (
      <>
        <path d="M20 10 H33 V20 H43 V10 H57 V20 H67 V10 H80 V32 L72 38 V72 L80 78 V86 H20 V78 L28 72 V38 L20 32 Z" fill="#7c5a3a" stroke="#4b3621" strokeWidth="2" strokeLinejoin="round" />
        <path d="M28 38 H72 M30 74 H70 M40 78 V86 M60 78 V86" stroke="#4b3621" strokeWidth="1.5" opacity="0.7" />
        <rect x="14" y="85" width="72" height="8" rx="3" fill="#5c412a" />
      </>
    ),
  },
  pawn: {
    ink: "#14381f",
    faceDy: 0,
    top: 18,
    neck: 72,
    back: () => (
      <>
        <g className="nx-antenna">
          <path d="M40 22 L31 6 M60 22 L69 6" stroke="#4ade80" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="31" cy="5" r="4" fill="#f472b6" />
          <circle cx="69" cy="5" r="4" fill="#f472b6" />
        </g>
        <circle cx="50" cy="44" r="26" fill="#86efac" />
        <circle cx="50" cy="44" r="26" fill="url(#nx-shine)" />
        <ellipse cx="50" cy="72" rx="20" ry="5" fill="#4ade80" />
        <path d="M36 74 H64 L72 87 H28 Z" fill="#86efac" />
        <rect x="20" y="86" width="60" height="7" rx="3" fill="#4ade80" />
      </>
    ),
  },
  glitchcube: {
    screen: true,
    screenInk: "#f0abfc",
    top: 24,
    neck: 72,
    back: (g) => (
      <>
        <rect x="14" y="22" width="56" height="56" rx="6" fill="#ff00e5" opacity="0.5" className="nx-glitch-a" />
        <rect x="22" y="26" width="56" height="56" rx="6" fill="#00e5ff" opacity="0.5" className="nx-glitch-b" />
        <rect x="18" y="24" width="56" height="56" rx="6" fill="var(--nx-surface-2)" stroke={`url(#${g})`} strokeWidth="3" />
        <g className="nx-twinkle">
          <rect x="80" y="18" width="5" height="5" fill="#00e5ff" />
          <rect x="8" y="70" width="4" height="4" fill="#ff00e5" />
          <rect x="86" y="80" width="3" height="3" fill="#fde047" />
        </g>
      </>
    ),
  },
  moth: {
    ink: "#e0e7ff",
    faceDy: 6,
    top: 24,
    back: () => (
      <>
        <g className="nx-flap-l">
          <path d="M44 42 Q12 4 4 32 Q2 56 40 58 Z" fill="#c7d2fe" opacity="0.92" />
          <path d="M44 60 Q14 64 16 84 Q30 94 46 72 Z" fill="#a5b4fc" opacity="0.92" />
          <circle cx="20" cy="34" r="5" fill="#6366f1" opacity="0.55" />
        </g>
        <g className="nx-flap-r">
          <path d="M56 42 Q88 4 96 32 Q98 56 60 58 Z" fill="#c7d2fe" opacity="0.92" />
          <path d="M56 60 Q86 64 84 84 Q70 94 54 72 Z" fill="#a5b4fc" opacity="0.92" />
          <circle cx="80" cy="34" r="5" fill="#6366f1" opacity="0.55" />
        </g>
        <path d="M44 28 Q38 10 28 6 M56 28 Q62 10 72 6" stroke="#c7d2fe" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M33 10 l-4 2 M37 16 l-4 1 M67 10 l4 2 M63 16 l4 1" stroke="#c7d2fe" strokeWidth="1.4" strokeLinecap="round" />
        <ellipse cx="50" cy="58" rx="22" ry="32" fill="#312e81" />
        <ellipse cx="50" cy="34" rx="17" ry="9" fill="#e0e7ff" opacity="0.9" />
        <path d="M38 76 Q50 82 62 76 M40 83 Q50 88 60 83" stroke="#4338ca" strokeWidth="1.5" fill="none" />
      </>
    ),
  },
  hat: {
    ink: "#fef9c3",
    faceDy: 6,
    top: 4,
    back: () => (
      <>
        <ellipse cx="50" cy="83" rx="44" ry="10" fill="#312e81" />
        <path d="M18 81 Q30 50 40 20 Q46 2 58 5 Q67 9 62 15 Q56 12 54 22 Q66 50 82 81 Z" fill="#4338ca" />
        <path d="M18 81 Q30 50 40 20 Q46 2 58 5 Q67 9 62 15 Q56 12 54 22 Q66 50 82 81 Z" fill="url(#nx-shine)" />
        <path d="M21 72 Q50 80 79 72 L81 79 Q50 87 19 79 Z" fill="#fbbf24" />
        <g fill="#fde047">
          <path d="M47 18 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2 Z" />
          <path d="M31 62 l1 2.5 2.5 1 -2.5 1 -1 2.5 -1 -2.5 -2.5 -1 2.5 -1 Z" />
          <path d="M70 60 l1 2.5 2.5 1 -2.5 1 -1 2.5 -1 -2.5 -2.5 -1 2.5 -1 Z" />
        </g>
      </>
    ),
  },
  duck: {
    ink: "#3b2a00",
    faceDy: 2,
    top: 18,
    neck: 70,
    back: () => (
      <>
        <path d="M86 62 Q98 50 94 68 Z" fill="#facc15" />
        <ellipse cx="54" cy="72" rx="36" ry="20" fill="#facc15" />
        <path d="M60 66 Q72 58 82 68 Q72 76 60 72 Z" fill="#eab308" />
        <circle cx="48" cy="44" r="25" fill="#fde047" />
        <circle cx="48" cy="44" r="25" fill="url(#nx-shine)" />
        <ellipse cx="50" cy="57" rx="10" ry="4.5" fill="#fb923c" />
        <path d="M12 94 q6 -4 12 0 t12 0 M64 94 q6 -4 12 0 t12 0" stroke="#7dd3fc" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
      </>
    ),
  },
  planet: {
    ink: "#1e1b4b",
    faceDy: 4,
    top: 20,
    back: () => (
      <>
        <path d="M4 56 A46 12 0 0 1 96 56" stroke="#f9a8d4" strokeWidth="5" fill="none" />
        <circle cx="50" cy="52" r="31" fill="#a78bfa" />
        <circle cx="50" cy="52" r="31" fill="url(#nx-shine)" />
        <circle cx="30" cy="40" r="4" fill="#8b5cf6" />
        <circle cx="70" cy="68" r="5" fill="#8b5cf6" />
        <circle cx="66" cy="32" r="2.5" fill="#8b5cf6" />
        <circle cx="90" cy="20" r="5" fill="#e2e8f0" />
      </>
    ),
    front: () => <path d="M4 56 A46 12 0 0 0 96 56" stroke="#f9a8d4" strokeWidth="5" fill="none" />,
  },
  chick: {
    ink: "#4a1d00",
    faceDy: 4,
    top: 26,
    neck: 72,
    back: () => (
      <>
        <path d="M44 28 Q36 10 46 3 Q48 14 53 5 Q62 12 57 28 Z" fill="url(#nx-fire)" className="nx-flicker" />
        <path d="M20 56 Q6 60 10 72 Q16 66 24 68 Z" fill="#f97316" className="nx-flap-l" />
        <path d="M80 56 Q94 60 90 72 Q84 66 76 68 Z" fill="#f97316" className="nx-flap-r" />
        <circle cx="50" cy="58" r="32" fill="#fb923c" />
        <circle cx="50" cy="58" r="32" fill="url(#nx-shine)" />
        <ellipse cx="50" cy="74" rx="18" ry="12" fill="#fed7aa" />
        <path d="M46 53 H54 L50 58 Z" fill="#facc15" />
        <path d="M42 89 l-3 5 M46 89 v5 M54 89 v5 M58 89 l3 5" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" />
      </>
    ),
  },
  octopus: {
    ink: "#042f2e",
    faceDy: -2,
    top: 14,
    back: () => (
      <>
        <g stroke="#2dd4bf" strokeWidth="7" fill="none" strokeLinecap="round">
          <path d="M24 54 Q12 70 20 82 Q26 90 16 92" />
          <path d="M36 58 Q30 76 38 84 Q42 90 34 94" />
          <path d="M50 60 Q48 78 54 86 Q58 92 50 95" />
          <path d="M64 58 Q70 76 62 84 Q58 90 66 94" />
          <path d="M76 54 Q88 70 80 82 Q74 90 84 92" />
        </g>
        <path d="M18 58 Q16 14 50 14 Q84 14 82 58 Q50 66 18 58 Z" fill="#2dd4bf" />
        <path d="M18 58 Q16 14 50 14 Q84 14 82 58 Q50 66 18 58 Z" fill="url(#nx-shine)" />
        <circle cx="30" cy="26" r="3" fill="#14b8a6" />
        <circle cx="70" cy="24" r="4" fill="#14b8a6" />
        <circle cx="62" cy="16" r="2" fill="#14b8a6" />
      </>
    ),
  },
  chest: {
    ink: "#fde68a",
    faceDy: -6,
    top: 18,
    back: () => (
      <>
        <rect x="14" y="44" width="72" height="46" rx="6" fill="#92400e" />
        <path d="M14 46 Q14 18 50 18 Q86 18 86 46 Z" fill="#b45309" />
        <path d="M18 46 H82 V54 H18 Z" fill="#1c0a00" />
        <path d="M22 46 l4 5 l4 -5 M34 46 l4 5 l4 -5 M58 46 l4 5 l4 -5 M70 46 l4 5 l4 -5 M26 54 l4 -4 l4 4 M66 54 l4 -4 l4 4" fill="#f8fafc" />
        <circle cx="44" cy="51" r="2.5" fill="#fbbf24" />
        <circle cx="57" cy="52" r="2" fill="#fbbf24" />
        <rect x="22" y="20" width="6" height="70" fill="#fbbf24" opacity="0.85" />
        <rect x="72" y="20" width="6" height="70" fill="#fbbf24" opacity="0.85" />
        <rect x="43" y="62" width="14" height="14" rx="3" fill="#fbbf24" />
        <circle cx="50" cy="68" r="2.2" fill="#1c0a00" />
      </>
    ),
  },
};

// ---------------- Face ----------------

const EYE_L = 40;
const EYE_R = 60;
const EYE_Y = 44;

function EyePair({ type, state, ink }: { type: Eyes; state: MascotState; ink: string }) {
  const t: Eyes = state === "thinking" && ["round", "aside", "down", "square"].includes(type) ? "up" : type;
  const c = ink;
  const both = (render: (x: number) => ReactNode) => (
    <>
      {render(EYE_L)}
      {render(EYE_R)}
    </>
  );
  switch (t) {
    case "happy":
      return both((x) => <path key={x} d={`M${x - 5} ${EYE_Y + 2} Q${x} ${EYE_Y - 5} ${x + 5} ${EYE_Y + 2}`} stroke={c} strokeWidth="3" fill="none" strokeLinecap="round" />);
    case "closed":
      return both((x) => <path key={x} d={`M${x - 5} ${EYE_Y} Q${x} ${EYE_Y + 4} ${x + 5} ${EYE_Y}`} stroke={c} strokeWidth="3" fill="none" strokeLinecap="round" />);
    case "smug":
      return both((x) => (
        <g key={x}>
          <path d={`M${x - 5} ${EYE_Y + 1} Q${x} ${EYE_Y + 5} ${x + 5} ${EYE_Y + 1}`} stroke={c} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d={`M${x - 5} ${EYE_Y - 2} H${x + 5}`} stroke={c} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
        </g>
      ));
    case "flat":
      return both((x) => <rect key={x} x={x - 5} y={EYE_Y - 1} width="10" height="3" rx="1.5" fill={c} />);
    case "half":
      return both((x) => <path key={x} d={`M${x - 4.5} ${EYE_Y - 1} H${x + 4.5} A4.5 4.5 0 0 1 ${x - 4.5} ${EYE_Y - 1} Z`} fill={c} />);
    case "square":
      return both((x) => <rect key={x} className="nx-blink" x={x - 4} y={EYE_Y - 4} width="8" height="8" rx="1" fill={c} />);
    case "hollow":
      return both((x) => (
        <g key={x}>
          <circle cx={x} cy={EYE_Y} r="5.5" fill={c} />
          <circle cx={x} cy={EYE_Y} r="1.6" fill="#f0abfc" className="nx-pulse" />
        </g>
      ));
    case "sparkle":
      return both((x) => (
        <path key={x} className="nx-twinkle" d={`M${x} ${EYE_Y - 6} L${x + 1.8} ${EYE_Y - 1.8} L${x + 6} ${EYE_Y} L${x + 1.8} ${EYE_Y + 1.8} L${x} ${EYE_Y + 6} L${x - 1.8} ${EYE_Y + 1.8} L${x - 6} ${EYE_Y} L${x - 1.8} ${EYE_Y - 1.8} Z`} fill={c} />
      ));
    default: {
      const dx = t === "aside" ? 3 : 0;
      const dy = t === "down" ? 3 : t === "up" ? -3 : 0;
      const ry = t === "down" ? 4 : t === "wide" ? 6 : 5;
      return both((x) => (
        <g key={x} className="nx-blink">
          <ellipse cx={x + dx} cy={EYE_Y + dy} rx="4.2" ry={ry + 0.8} fill={c} />
          <circle cx={x + dx + 1.4} cy={EYE_Y + dy - 2} r="1.4" fill="#fff" opacity="0.9" />
          <circle cx={x + dx - 1.3} cy={EYE_Y + dy + 2} r="0.7" fill="#fff" opacity="0.6" />
        </g>
      ));
    }
  }
}

function MouthShape({ type, state, ink }: { type: Mouth; state: MascotState; ink: string }) {
  const c = ink;
  const y = 55;
  if (state === "talking") return <ellipse className="nx-talk" cx="50" cy={y} rx="3.5" ry="2.5" fill={c} />;
  if (state === "thinking") return <path d={`M47 ${y} H53`} stroke={c} strokeWidth="2.5" strokeLinecap="round" />;
  switch (type) {
    case "big":
      return <path d={`M44 ${y - 2} Q50 ${y + 7} 56 ${y - 2} Z`} fill={c} />;
    case "grin":
      return <path d={`M43 ${y - 2} Q50 ${y + 5} 57 ${y - 2}`} stroke={c} strokeWidth="2.5" fill="none" strokeLinecap="round" />;
    case "pout":
      return <path d={`M46 ${y + 1} Q48 ${y - 2} 50 ${y + 1} Q52 ${y - 2} 54 ${y + 1}`} stroke={c} strokeWidth="2.2" fill="none" strokeLinecap="round" />;
    case "flat":
      return <path d={`M46 ${y} H54`} stroke={c} strokeWidth="2.5" strokeLinecap="round" />;
    case "o":
      return <circle cx="50" cy={y} r="2" fill={c} />;
    case "smirk":
      return <path d={`M45 ${y} Q51 ${y + 2} 55 ${y - 3}`} stroke={c} strokeWidth="2.5" fill="none" strokeLinecap="round" />;
    case "cat":
      return <path d={`M44.5 ${y - 1} Q47 ${y + 2.5} 50 ${y - 1} Q53 ${y + 2.5} 55.5 ${y - 1}`} stroke={c} strokeWidth="2.2" fill="none" strokeLinecap="round" />;
    case "frown":
      return <path d={`M45 ${y + 2} Q50 ${y - 3} 55 ${y + 2}`} stroke={c} strokeWidth="2.5" fill="none" strokeLinecap="round" />;
    case "bigO":
      return <ellipse cx="50" cy={y + 1} rx="3" ry="3.8" fill={c} />;
    case "sweet":
      return <path d={`M42 ${y - 2} Q50 ${y + 6} 58 ${y - 2}`} stroke={c} strokeWidth="2" fill="none" strokeLinecap="round" />;
    default:
      return <path d={`M45 ${y - 1} Q50 ${y + 3.5} 55 ${y - 1}`} stroke={c} strokeWidth="2.5" fill="none" strokeLinecap="round" />;
  }
}

function BrowShapes({ type, ink }: { type: Brows; ink: string }) {
  if (type === "angry")
    return (
      <>
        <path d="M34 35 L45 38.5" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M66 35 L55 38.5" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
      </>
    );
  if (type === "worried")
    return (
      <>
        <path d="M35 38.5 L45 35.5" stroke={ink} strokeWidth="2" strokeLinecap="round" />
        <path d="M65 38.5 L55 35.5" stroke={ink} strokeWidth="2" strokeLinecap="round" />
      </>
    );
  if (type === "raised") return <path d="M55 34 Q60 31 65 34" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />;
  return null;
}

/** Accessories drawn on top. Coordinates assume the face area around (50, 48). */
function Extras({ set, ink }: { set: Set<Extra>; ink: string }) {
  return (
    <>
      {set.has("blush") && (
        <>
          <ellipse cx="31" cy="52" rx="4.5" ry="2.4" fill="#ff7eb6" opacity="0.55" />
          <ellipse cx="69" cy="52" rx="4.5" ry="2.4" fill="#ff7eb6" opacity="0.55" />
        </>
      )}
      {set.has("whiskers") && (
        <g stroke={ink} strokeWidth="1.3" strokeLinecap="round" opacity="0.6">
          <path d="M28 54 H16 M28 57 L17 61 M72 54 H84 M72 57 L83 61" />
        </g>
      )}
      {set.has("mic") && (
        <g transform="rotate(-25 16 70)">
          <rect x="13" y="68" width="6" height="18" rx="2.5" fill="#1f2937" />
          <circle cx="16" cy="64" r="6" fill="#6b7280" stroke="#1f2937" strokeWidth="1.5" />
          <path d="M12 62 H20 M12 65 H20" stroke="#374151" strokeWidth="1" />
        </g>
      )}
      {set.has("shades") && (
        <>
          <rect x="31" y="38" width="15" height="10" rx="4" fill="#0a0a0a" />
          <rect x="54" y="38" width="15" height="10" rx="4" fill="#0a0a0a" />
          <path d="M46 42 H54" stroke="#0a0a0a" strokeWidth="2" />
          <path d="M33 40.5 l4 0 M56 40.5 l4 0" stroke="#fff" strokeWidth="1.2" opacity="0.6" strokeLinecap="round" />
        </>
      )}
      {set.has("patch") && (
        <>
          <path d="M24 32 L76 52" stroke="#0a0a0a" strokeWidth="1.5" />
          <ellipse cx="60" cy="44" rx="7" ry="6.5" fill="#0a0a0a" />
        </>
      )}
      {set.has("glasses") && (
        <>
          <circle cx={EYE_L} cy={EYE_Y} r="7.5" fill="none" stroke={ink} strokeWidth="1.6" opacity="0.85" />
          <circle cx={EYE_R} cy={EYE_Y} r="7.5" fill="none" stroke={ink} strokeWidth="1.6" opacity="0.85" />
          <path d="M47.5 44 H52.5" stroke={ink} strokeWidth="1.6" opacity="0.85" />
        </>
      )}
      {set.has("sweat") && <path d="M80 26 Q76 33 80 35 Q84 33 80 26 Z" fill="#7dd3fc" opacity="0.95" />}
      {set.has("steam") && (
        <g stroke="var(--nx-muted)" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.85" className="nx-steam">
          <path d="M86 18 q3 -3 0 -6 q-3 -3 0 -6" />
          <path d="M93 23 q3 -3 0 -6 q-3 -3 0 -6" />
        </g>
      )}
      {set.has("stitches") && (
        <g stroke="#6d28d9" strokeWidth="1.5" strokeLinecap="round">
          <path d="M70 62 L78 66 M72 60 L71 66 M75 61 L74 67" />
        </g>
      )}
      {set.has("ahoge") && <path d="M50 30 Q44 14 54 10 Q60 14 52 20" stroke="#a78bfa" strokeWidth="3" fill="none" strokeLinecap="round" />}
      {set.has("fedora") && (
        <>
          <ellipse cx="50" cy="26" rx="34" ry="5" fill="#2a2420" />
          <path d="M30 26 Q31 8 50 9 Q69 8 70 26 Z" fill="#3a302a" />
          <rect x="31" y="20" width="38" height="4" fill="#7c2d12" />
        </>
      )}
      {set.has("tricorn") && (
        <>
          <path d="M14 30 Q50 6 86 30 Q70 22 50 24 Q30 22 14 30 Z" fill="#111827" stroke="#fbbf24" strokeWidth="1.5" />
          <path d="M26 26 Q50 0 74 26 Q50 18 26 26 Z" fill="#1f2937" stroke="#fbbf24" strokeWidth="1.5" />
          <circle cx="50" cy="16" r="3" fill="#f8fafc" />
        </>
      )}
      {set.has("beret") && (
        <>
          <ellipse cx="44" cy="22" rx="24" ry="8" fill="#7c3aed" transform="rotate(-10 44 22)" />
          <path d="M64 18 Q82 2 92 8 Q80 10 68 22" fill="#fbbf24" />
        </>
      )}
      {set.has("helmet") && (
        <>
          <path d="M14 34 Q14 8 50 8 Q86 8 86 34 Z" fill="#365314" />
          <rect x="10" y="32" width="80" height="6" rx="3" fill="#3f6212" />
        </>
      )}
      {set.has("crown") && (
        <g transform="rotate(-10 50 16)">
          <path d="M34 26 L36 10 L43 18 L50 6 L57 18 L64 10 L66 26 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="50" cy="20" r="2" fill="#e11d48" />
        </g>
      )}
      {set.has("halo") && <ellipse cx="50" cy="12" rx="16" ry="4" fill="none" stroke="#fde047" strokeWidth="3" className="nx-pulse" />}
      {set.has("sparkles") && (
        <g fill="#fde047" className="nx-twinkle">
          <path d="M8 22 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z" />
          <path d="M92 62 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2 Z" />
          <path d="M12 72 l1 2.5 2.5 1 -2.5 1 -1 2.5 -1 -2.5 -2.5 -1 2.5 -1 Z" />
        </g>
      )}
    </>
  );
}

// ---------------- Accessories (picked by you, or the theme outfit) ----------------

const HAT_EXTRAS: Extra[] = ["fedora", "tricorn", "beret", "helmet", "crown", "halo"];
const EYE_EXTRAS: Extra[] = ["shades", "glasses", "patch"];
const TOP_ACCESSORIES: AccessoryId[] = ["flower", "bow", "beanie", "partyHat", "fedora", "wizardHat", "crown", "santaHat", "pumpkin"];
const EYE_ACCESSORIES: AccessoryId[] = ["shades", "glasses", "visor"];

/** Hats and things worn on the head. Drawn as if the head top is at y = 24. */
function TopAccessory({ id }: { id: AccessoryId }) {
  switch (id) {
    case "flower":
      return (
        <g transform="translate(33 27)">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="0" cy="-4.5" rx="3" ry="4.5" fill="#f9a8d4" stroke="#ec4899" strokeWidth="0.6" transform={`rotate(${a})`} />
          ))}
          <circle r="2.6" fill="#fde047" />
        </g>
      );
    case "bow":
      return (
        <g transform="translate(64 25)">
          <path d="M0 0 L-11 -7 L-11 7 Z M0 0 L11 -7 L11 7 Z" fill="#f43f5e" stroke="#be123c" strokeWidth="1" strokeLinejoin="round" />
          <circle r="3" fill="#be123c" />
        </g>
      );
    case "beanie":
      return (
        <>
          <path d="M27 28 Q27 6 50 6 Q73 6 73 28 Z" fill="var(--nx-accent)" />
          <rect x="24" y="24" width="52" height="8" rx="4" fill="var(--nx-accent-2)" />
          <circle cx="50" cy="5" r="5" fill="#f8fafc" />
        </>
      );
    case "partyHat":
      return (
        <g transform="rotate(12 52 14)">
          <path d="M40 27 L52 -6 L64 27 Z" fill="#f472b6" />
          <path d="M44 16 L60 16 M42 22 L62 22 M47 8 L57 8" stroke="#fde047" strokeWidth="2.5" />
          <circle cx="52" cy="-7" r="4" fill="#fde047" />
        </g>
      );
    case "fedora":
      return (
        <>
          <ellipse cx="50" cy="27" rx="30" ry="5" fill="#2a2420" />
          <path d="M33 27 Q34 10 50 11 Q66 10 67 27 Z" fill="#3a302a" />
          <rect x="34" y="21" width="32" height="4" fill="#7c2d12" />
        </>
      );
    case "wizardHat":
      return (
        <>
          <path d="M30 27 Q44 14 48 -10 Q60 2 70 27 Z" fill="#6d28d9" />
          <ellipse cx="50" cy="27" rx="26" ry="5" fill="#5b21b6" />
          <path d="M50 6 l1 2.5 2.5 1 -2.5 1 -1 2.5 -1 -2.5 -2.5 -1 2.5 -1 Z M42 18 l0.8 2 2 0.8 -2 0.8 -0.8 2 -0.8 -2 -2 -0.8 2 -0.8 Z" fill="#fde047" />
        </>
      );
    case "santaHat":
      return (
        <g transform="rotate(-10 50 18)">
          <path d="M30 27 Q36 4 58 6 Q74 8 78 24 L70 22 Q64 12 56 14 Q50 18 70 27 Z" fill="#dc2626" />
          <rect x="27" y="23" width="46" height="8" rx="4" fill="#f8fafc" />
          <circle cx="76" cy="24" r="5" fill="#f8fafc" />
        </g>
      );
    case "pumpkin":
      return (
        <g transform="translate(66 22)">
          <ellipse rx="10" ry="8" fill="#f97316" />
          <path d="M-4 -7 Q-6 0 -4 7 M4 -7 Q6 0 4 7" stroke="#c2410c" strokeWidth="1.2" fill="none" />
          <path d="M0 -8 q1 -4 4 -5" stroke="#15803d" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M-5 -1 l2 -2 l2 2 Z M1 -1 l2 -2 l2 2 Z M-4 3 q4 3 8 0" fill="#431407" stroke="#431407" strokeWidth="0.8" />
        </g>
      );
    case "crown":
      return (
        <g transform="rotate(-8 50 18)">
          <path d="M35 28 L37 12 L44 20 L50 8 L56 20 L63 12 L65 28 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="50" cy="22" r="2" fill="#e11d48" />
        </g>
      );
    default:
      return null;
  }
}

/** Things worn over the eyes, in face coordinates (eyes at y = 44). */
function EyeAccessory({ id }: { id: AccessoryId }) {
  if (id === "shades")
    return (
      <>
        <rect x="31" y="38" width="15" height="10" rx="4" fill="#0a0a0a" stroke="#cbd5e1" strokeWidth="1.2" />
        <rect x="54" y="38" width="15" height="10" rx="4" fill="#0a0a0a" stroke="#cbd5e1" strokeWidth="1.2" />
        <path d="M46 42 H54" stroke="#0a0a0a" strokeWidth="2" />
        <path d="M33 40.5 l4 0 M56 40.5 l4 0" stroke="#fff" strokeWidth="1.2" opacity="0.6" strokeLinecap="round" />
      </>
    );
  if (id === "glasses")
    return (
      <g fill="none" stroke="#1f2937" strokeWidth="1.8">
        <circle cx={EYE_L} cy={EYE_Y} r="7.5" fill="#fff" fillOpacity="0.15" />
        <circle cx={EYE_R} cy={EYE_Y} r="7.5" fill="#fff" fillOpacity="0.15" />
        <path d="M47.5 44 H52.5" />
      </g>
    );
  if (id === "visor")
    return (
      <>
        <rect x="27" y="37" width="46" height="13" rx="6.5" fill="#22d3ee" opacity="0.75" />
        <rect x="27" y="37" width="46" height="13" rx="6.5" fill="none" stroke="#f0abfc" strokeWidth="1.5" className="nx-pulse" />
        <path d="M31 41 H48" stroke="#fff" strokeWidth="1.4" opacity="0.7" strokeLinecap="round" />
      </>
    );
  return null;
}

function Headphones() {
  return (
    <>
      <path d="M23 50 Q23 16 50 16 Q77 16 77 50" stroke="#1f2937" strokeWidth="4" fill="none" />
      <rect x="16" y="40" width="11" height="17" rx="5" fill="var(--nx-accent)" stroke="#1f2937" strokeWidth="2" />
      <rect x="73" y="40" width="11" height="17" rx="5" fill="var(--nx-accent)" stroke="#1f2937" strokeWidth="2" />
    </>
  );
}

function Scarf({ y }: { y: number }) {
  return (
    <g transform={`translate(0 ${y - 64})`}>
      <path d="M28 62 Q50 72 72 62 L73 69 Q50 79 27 69 Z" fill="#ef4444" />
      <path d="M58 70 L64 86 L55 86 L52 72 Z" fill="#dc2626" />
      <path d="M33 66 l2 4 M41 68 l2 4 M49 69 l2 4" stroke="#fecaca" strokeWidth="1.3" />
    </g>
  );
}

/** Picks the accessory to draw: your choice, or the theme's outfit when it is "auto". */
function resolveAccessory(choice: AccessoryId | undefined, theme: string, extras: Set<Extra>, season: Season): AccessoryId {
  const auto = season ? SEASON_OUTFITS[season] : (THEME_OUTFITS[theme as keyof typeof THEME_OUTFITS] ?? "none");
  const picked = !choice || choice === "auto" ? auto : choice;
  // Don't stack a second hat or pair of glasses on characters that already wear one.
  if (TOP_ACCESSORIES.includes(picked) && HAT_EXTRAS.some((e) => extras.has(e))) return choice && choice !== "auto" ? picked : "none";
  if (EYE_ACCESSORIES.includes(picked) && EYE_EXTRAS.some((e) => extras.has(e))) return choice && choice !== "auto" ? picked : "none";
  return picked;
}

/** Little extra symbols for reactions (tear, zzz, "!"). */
function MoodMarks({ mood }: { mood: MascotMood }) {
  if (mood === "sad") return <path className="nx-tear" d="M33 50 Q30 56 33 58 Q36 56 33 50 Z" fill="#7dd3fc" />;
  if (mood === "sleepy")
    return (
      <g fill="var(--nx-muted)" fontFamily="sans-serif" fontWeight="700" className="nx-zzz">
        <text x="76" y="22" fontSize="10">z</text>
        <text x="84" y="13" fontSize="13">z</text>
        <text x="93" y="3" fontSize="16">Z</text>
      </g>
    );
  if (mood === "surprised")
    return (
      <text x="80" y="20" fontSize="20" fontWeight="900" fill="#fbbf24" fontFamily="sans-serif" className="nx-pop">
        !
      </text>
    );
  if (mood === "happy")
    return (
      <g fill="#fde047" className="nx-twinkle">
        <path d="M84 14 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6 Z" />
        <path d="M12 30 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2 Z" />
      </g>
    );
  return null;
}

const MOOD_FACE: Record<Exclude<MascotMood, null>, { eyes: Eyes; mouth: Mouth }> = {
  happy: { eyes: "happy", mouth: "big" },
  sad: { eyes: "down", mouth: "frown" },
  surprised: { eyes: "wide", mouth: "bigO" },
  sleepy: { eyes: "closed", mouth: "o" },
};

// ---------------- Shared gradients ----------------

/**
 * Gradients shared by every character. Render once (App does this).
 * It's a 0x0 SVG instead of display:none, because hidden defs break url(#…) references.
 */
export function MascotDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="nx-fire" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#f97316" />
          <stop offset="0.6" stopColor="#fb923c" />
          <stop offset="1" stopColor="#fde047" />
        </linearGradient>
        <radialGradient id="nx-shine" cx="35%" cy="30%" r="70%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="nx-glow" cx="50%" cy="40%" r="60%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#f59e0b" stopOpacity="0.15" />
        </radialGradient>
        <radialGradient id="nx-gold" cx="50%" cy="50%" r="50%">
          <stop offset="0.5" stopColor="#fde047" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fde047" stopOpacity="0" />
        </radialGradient>
        {/* Arcade theme: turns any character into chunky pixel art (4x4 blocks) */}
        <filter id="nx-pixel" x="-10" y="-10" width="120" height="120" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse">
          <feFlood x="-9" y="-9" width="2" height="2" floodColor="#000" />
          <feComposite x="-10" y="-10" width="4" height="4" />
          <feTile result="tiles" />
          <feComposite in="SourceGraphic" in2="tiles" operator="in" />
          <feMorphology operator="dilate" radius="1" />
        </filter>
        <radialGradient id="nx-aura" cx="50%" cy="50%" r="50%">
          <stop offset="0.55" stopColor="#4c1d95" stopOpacity="0.55" />
          <stop offset="1" stopColor="#4c1d95" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

// ---------------- Component ----------------

export function Mascot({
  personality = "nexus",
  state = "idle",
  mood = null,
  bounceKey = 0,
  className,
  animated = true,
  entrance = false,
  plain: plainProp = false,
  custom,
  pixelable = false,
}: {
  personality?: PersonalityId;
  state?: MascotState;
  /** Temporary reaction (after a reply, on errors, when idle…) */
  mood?: MascotMood;
  /** Change this number to make the character hop once */
  bounceKey?: number;
  className?: string;
  /** Floating/blinking animation. Turn off for many small copies. */
  animated?: boolean;
  /** Play the character's entrance animation when it appears */
  entrance?: boolean;
  /** Ignore accessories, colors and pixel mode (e.g. builder option previews) */
  plain?: boolean;
  /** Draw this home-made character instead (the builder's live preview) */
  custom?: CustomCharacter;
  /** Big copies can turn into pixel art in the Arcade theme (tiny ones would lose detail) */
  pixelable?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const look = useMascotLook();
  const plain = plainProp || !!custom;
  const ch = custom ? characterFor("mine", custom) : characterFor(personality, look.custom);
  const shape = SHAPES[ch.shape] ?? SHAPES.robot;
  const extras = new Set(ch.extras ?? []);
  const grad = `nx-m-${uid}`;
  const ink = shape.screen ? (shape.screenInk ?? "var(--nx-accent)") : (shape.ink ?? INK);
  const dy = shape.faceDy ?? 0;
  // A reaction replaces the usual face, except while thinking or talking.
  const moodFace = mood && state === "idle" ? MOOD_FACE[mood] : null;
  const eyes = moodFace?.eyes ?? ch.eyes;
  const mouth = moodFace?.mouth ?? ch.mouth;
  const brows = moodFace ? (mood === "sad" ? "worried" : "none") : (ch.brows ?? "none");

  const personalLook = plain ? undefined : look.looks[personality];
  const accessory = plain ? "none" : resolveAccessory(personalLook?.accessory, look.theme, extras, look.season);
  const legend = !plain && look.legends.includes(personality);
  const hue = plain ? 0 : (personalLook?.hue ?? 0) + (personality === "mine" ? (look.custom?.hue ?? 0) : 0);
  const pixel = pixelable && !plain && look.pixel && look.theme === "arcade";
  const topShift = shape.top - 24;

  return (
    <svg
      viewBox="0 0 100 100"
      className={cn("size-8 overflow-visible", !animated && "nx-still", className)}
      role="img"
      aria-label="Orbit helper character"
    >
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--nx-accent)" />
          <stop offset="1" stopColor="var(--nx-accent-2)" />
        </linearGradient>
      </defs>

      <ellipse cx="50" cy="97" rx="20" ry="3" fill="var(--nx-accent)" opacity="0.18" className="nx-shadow" />

      <g filter={pixel ? "url(#nx-pixel)" : undefined}>
        <g className={entrance ? `nx-enter nx-enter-${entranceOf(ch.shape)}` : undefined}>
          <g key={bounceKey} className={cn("nx-bob", bounceKey > 0 && "nx-hop")} style={hue ? { filter: `hue-rotate(${hue}deg)` } : undefined}>
            {(accessory === "aura" || legend) && <circle cx="50" cy="54" r="48" fill="url(#nx-gold)" className="nx-aura" />}
            <g className={cn("nx-body", legend && "nx-legend")}>{shape.back(grad)}</g>
            {shape.screen && (
              <>
                <rect x="26" y={28 + dy} width="48" height="36" rx="14" fill={shape.screenBg ?? "var(--nx-code-bg)"} />
                <rect x="26" y={28 + dy} width="48" height="36" rx="14" fill={`url(#${grad})`} opacity="0.07" />
              </>
            )}
            <g transform={`translate(0 ${dy})`}>
              <g className={state === "idle" && !mood ? "nx-look" : undefined}>
                <BrowShapes type={brows} ink={ink} />
                <EyePair type={eyes} state={state} ink={ink} />
              </g>
              <MouthShape type={mouth} state={state} ink={ink} />
              <Extras set={extras} ink={ink} />
              {EYE_ACCESSORIES.includes(accessory) && <EyeAccessory id={accessory} />}
              {accessory === "headphones" && <Headphones />}
              <MoodMarks mood={state === "idle" ? mood : null} />
            </g>
            {shape.front?.(grad)}
            {accessory === "scarf" && <Scarf y={shape.neck ?? 66 + dy} />}
            {legend && (
              <g fill="#fde047" className="nx-twinkle">
                <path d="M10 30 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z" />
                <path d="M90 58 l1.2 3 3 1.2 -3 1.2 -1.2 3 -1.2 -3 -3 -1.2 3 -1.2 Z" />
                <path d="M84 12 l1 2.5 2.5 1 -2.5 1 -1 2.5 -1 -2.5 -2.5 -1 2.5 -1 Z" />
              </g>
            )}
            {TOP_ACCESSORIES.includes(accessory) && (
              <g transform={`translate(0 ${topShift})`}>
                <TopAccessory id={accessory} />
              </g>
            )}
          </g>
        </g>
      </g>

      {state === "thinking" && (
        <g fill="var(--nx-muted)">
          <circle className="nx-dot nx-dot-1" cx="86" cy="30" r="3" />
          <circle className="nx-dot nx-dot-2" cx="93" cy="20" r="3.5" />
          <circle className="nx-dot nx-dot-3" cx="99" cy="9" r="4" />
        </g>
      )}
    </svg>
  );
}
