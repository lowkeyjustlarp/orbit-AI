// Shared types for the Orbit AI frontend.
// The request/response shapes match server/src/routes/chat.ts.

export type ModeId = "general" | "developer" | "study" | "creative" | "research" | "custom";
export type Role = "user" | "assistant";

export interface Usage {
  promptTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface ErrorInfo {
  code: string;
  message: string;
}

export type MessageStatus = "streaming" | "done" | "stopped" | "error";

/** A file attached to a message. The file data lives in IndexedDB (see lib/attachments.ts). */
export interface AttachmentMeta {
  id: string;
  name: string;
  /** What we send to Gemini: an image type, application/pdf, or text/plain for text/code files */
  mimeType: string;
  kind: "image" | "pdf" | "text";
  size: number;
  /** Small JPEG preview for images (data URL), kept in localStorage */
  thumb?: string;
}

export interface WebSource {
  title: string;
  uri: string;
}

export interface Grounding {
  sources: WebSource[];
  queries: string[];
  /** Google's required "Search suggestions" widget */
  searchSuggestionsHtml?: string;
}

export interface Message {
  id: string;
  role: Role;
  content: string;
  createdAt: number;
  status?: MessageStatus;
  error?: ErrorInfo;
  model?: string;
  usage?: Usage;
  mode?: ModeId;
  attachments?: AttachmentMeta[];
  /** Web search was on for this message */
  webSearch?: boolean;
  grounding?: Grounding;
  /** Suggested next questions (assistant messages) */
  followups?: string[];
  /** Which personality wrote this reply */
  personality?: PersonalityId;
  /** Duet replies: the two characters who answered together */
  duet?: [PersonalityId, PersonalityId];
  /** Pictures made with /image (data in IndexedDB, like attachments) */
  images?: AttachmentMeta[];
  /** The character's sticker reaction under a reply */
  sticker?: StickerId;
  /**
   * Branches: when you edit a message or regenerate a reply, the old version is kept here.
   * Each tail is that message plus everything after it. The visible messages are the active tail.
   */
  branchSet?: { tails: Message[][]; active: number };
}

export type StickerId = "heart" | "sparkle" | "thumbs" | "laugh" | "fire" | "wow" | "hug" | "party";

export interface SavedPrompt {
  id: string;
  title: string;
  text: string;
}

export type UiLanguage = "en" | "id";

export interface Conversation {
  id: string;
  title: string;
  mode: ModeId;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  folderId?: string | null;
  /** True once the user renamed it, so auto-titles don't overwrite their choice */
  titleLocked?: boolean;
  /** A text adventure game chat */
  adventure?: boolean;
}

export interface Folder {
  id: string;
  name: string;
  createdAt: number;
}

/** A saved set of Custom-mode instructions */
export interface Persona {
  id: string;
  name: string;
  emoji: string;
  instructions: string;
}

export type ThemeId =
  | "navy"
  | "abyss"
  | "graphite"
  | "hacker"
  | "sakura"
  | "synthwave"
  | "cyberpunk"
  | "noir"
  | "arcade"
  | "aurora"
  | "lofi"
  | "paper"
  | "vapor";
/** "auto" = use the theme's own accent colors */
export type AccentId = "auto" | "cyan" | "blue" | "violet" | "emerald" | "amber" | "rose";
export type FontSizeId = "sm" | "md" | "lg";
/** "theme" = each theme's own font */
export type FontFamilyId = "theme" | "mono";
export type LayoutId = "bubbles" | "flat";
export type StyleId = "balanced" | "concise" | "detailed" | "casual" | "professional" | "socratic";
export type LanguageId = "auto" | "en" | "id";
export type PersonalityId =
  | "nexus"
  | "hype"
  | "chill"
  | "sensei"
  | "sarcastic"
  | "hacker"
  | "detective"
  | "pirate"
  | "bard"
  | "robot"
  | "cat"
  | "sergeant"
  | "storyteller"
  | "tsundere"
  | "deredere"
  | "kuudere"
  | "dandere"
  | "himedere"
  | "kamidere"
  | "bakadere"
  | "yandere"
  | "commentator"
  | "blitz"
  | "grandmaster"
  | "oldschool"
  | "alien"
  | "glitch"
  | "nyx"
  | "xyzzy"
  | "duck"
  | "cosmo"
  | "ember"
  | "inky"
  | "mimic"
  | "mine";

// ---------- Helper characters (drawn by components/Mascot.tsx) ----------
export type MascotShapeId =
  | "robot" | "flame" | "slime" | "cloud" | "cube" | "crt" | "owl" | "ball" | "blob" | "boxbot" | "cat" | "block"
  | "book" | "sun" | "crystal" | "ghost" | "jelly" | "orb" | "mochi" | "bunny"
  | "knight" | "bishop" | "king" | "rook" | "pawn" | "glitchcube" | "moth" | "hat" | "cactus" | "duck" | "planet" | "chick" | "octopus" | "chest";
export type MascotEyes = "round" | "happy" | "flat" | "half" | "aside" | "down" | "sparkle" | "square" | "smug" | "closed" | "up" | "hollow" | "wide";
export type MascotMouth = "smile" | "big" | "pout" | "flat" | "o" | "smirk" | "cat" | "grin" | "sweet" | "frown" | "bigO";
export type AccessoryId = "auto" | "none" | "flower" | "bow" | "shades" | "headphones" | "scarf" | "beanie" | "partyHat" | "wizardHat" | "crown" | "aura" | "fedora" | "visor" | "glasses" | "santaHat" | "pumpkin";

/** Per-character look chosen by the user */
export interface CharacterLook {
  accessory?: AccessoryId;
  /** Color shift in degrees (0 = original colors) */
  hue?: number;
}

/** A character the user designed themselves (Create your own) */
export interface CustomCharacter {
  name: string;
  shape: MascotShapeId;
  eyes: MascotEyes;
  mouth: MascotMouth;
  hue: number;
  description: string;
}

/** How the AI is drawn next to its replies */
export type AvatarStyle = "character" | "theme";

export interface Settings {
  /** Bumped when the settings format changes, so old saves can be upgraded. */
  version: number;
  /** null = use the server's default model */
  model: string | null;
  theme: ThemeId;
  accent: AccentId;
  fontSize: FontSizeId;
  fontFamily: FontFamilyId;
  layout: LayoutId;
  /** Animated theme backgrounds (matrix rain, petals, embers...). */
  effects: boolean;
  /** Cinematic 3D: each theme's own moving 3D scene behind floating glass panels. */
  cinematic: boolean;
  /** Orbi the mascot character, or the theme's icon */
  avatar: AvatarStyle;
  /** Chat as if talking directly to the helper character */
  immersive: boolean;
  /** Per-character accessory and color */
  looks: Partial<Record<PersonalityId, CharacterLook>>;
  customCharacter: CustomCharacter | null;
  /** Duet mode partner (null = off) */
  duetWith: PersonalityId | null;
  /** Remember small facts about the user */
  memoryEnabled: boolean;
  memory: string[];
  /** Floating, draggable character in the corner */
  companion: boolean;
  /** Little "speech" blips while a character types (needs sounds on) */
  voiceBlips: boolean;
  /** Draw characters as pixel art in the Arcade theme */
  pixelArt: boolean;
  /** Secret characters unlocked by easter eggs */
  unlockedCharacters: PersonalityId[];
  /** Christmas, New Year and Halloween surprises */
  seasonal: boolean;
  /** Characters sometimes react to replies with a sticker */
  stickers: boolean;
  /** Your saved prompts (prompt library) */
  prompts: SavedPrompt[];
  /** Language of the app's buttons and menus */
  uiLanguage: UiLanguage;
  /** Retro sound effects */
  sounds: boolean;
  /** Smooth "typing" reveal while replies stream */
  typewriter: boolean;
  /** Ask Gemini for 3 follow-up suggestions after each reply */
  followups: boolean;
  /** Let Gemini name new chats */
  autoTitle: boolean;
  /** Web search toggle in the composer */
  webSearch: boolean;
  personas: Persona[];
  activePersonaId: string;
  /** Secret themes unlocked by easter eggs */
  unlockedThemes: ThemeId[];
  /** @deprecated kept for old saves; personas replace it */
  customInstructions: string;
  defaultMode: ModeId;
  chatStyle: StyleId;
  personality: PersonalityId;
  responseLanguage: LanguageId;
}

export interface ServerLimits {
  maxMessageChars: number;
  maxMessages: number;
  maxTotalChars: number;
  maxCustomInstructionChars: number;
  maxAttachmentsPerMessage: number;
  maxAttachmentBytes: number;
  maxTextAttachmentBytes: number;
  maxRequestAttachmentBytes: number;
}

export interface ServerConfig {
  defaultModel: string;
  allowedModels: string[];
  limits: ServerLimits;
  /** Can the server make pictures (/image)? */
  imageEnabled?: boolean;
}

export interface HealthInfo {
  status: "ok";
  apiKeyConfigured: boolean;
}

/** An attachment as sent to the server (base64 data) */
export interface OutgoingAttachment {
  name: string;
  mimeType: string;
  data: string;
}

/** Body sent to POST /api/chat */
export interface ChatRequestBody {
  messages: { role: Role; content: string; attachments?: OutgoingAttachment[] }[];
  webSearch: boolean;
  mode: ModeId;
  style: StyleId;
  personality: PersonalityId;
  roleplay: boolean;
  adventure?: boolean;
  customPersonality?: { name: string; description: string };
  duetWith?: PersonalityId;
  userNotes?: string[];
  localTime?: string;
  language: LanguageId;
  model?: string;
  customInstructions?: string;
}

/** One line of the NDJSON stream returned by POST /api/chat */
export type StreamEvent =
  | { type: "delta"; text: string }
  | { type: "done"; model: string; usage?: Usage; finishReason?: string; grounding?: Grounding }
  | { type: "error"; code: string; message: string };
