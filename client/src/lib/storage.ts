import type { Conversation, Folder, Persona, Settings, ThemeId } from "../types";

const THEME_IDS: ThemeId[] = ["navy", "abyss", "graphite", "hacker", "sakura", "synthwave", "cyberpunk", "noir", "arcade", "aurora", "lofi", "paper", "vapor"];

// localStorage helpers. NOTE: localStorage is NOT encrypted. Anyone with access
// to this browser profile can read these conversations. Don't store secrets in chats.

const KEYS = {
  conversations: "nexus.conversations.v1",
  activeId: "nexus.activeConversation.v1",
  settings: "nexus.settings.v1",
  onboarded: "nexus.onboarded.v1",
  sidebarCollapsed: "nexus.sidebarCollapsed.v1",
  folders: "nexus.folders.v1",
  friendship: "nexus.friendship.v1",
  companionPos: "nexus.companionPos.v1",
  secrets: "nexus.secrets.v1",
  achievements: "nexus.achievements.v1",
  stats: "nexus.stats.v1",
  streak: "nexus.streak.v1",
} as const;

const SETTINGS_VERSION = 4;

export const DEFAULT_PERSONA: Persona = { id: "default", name: "My assistant", emoji: "🤖", instructions: "" };

export const DEFAULT_SETTINGS: Settings = {
  version: SETTINGS_VERSION,
  model: null,
  theme: "navy",
  accent: "auto",
  fontSize: "md",
  fontFamily: "theme",
  layout: "bubbles",
  effects: true,
  cinematic: true,
  avatar: "character",
  immersive: true,
  looks: {},
  customCharacter: null,
  duetWith: null,
  memoryEnabled: true,
  memory: [],
  companion: true,
  voiceBlips: true,
  pixelArt: true,
  unlockedCharacters: [],
  seasonal: true,
  stickers: true,
  prompts: [
    { id: "p-explain", title: "Explain like I'm 5", text: "Explain this like I'm 5 years old: " },
    { id: "p-review", title: "Review my code", text: "Review this code for bugs, readability and performance. Be specific:\n\n" },
    { id: "p-summary", title: "Summarize", text: "Summarize this in 5 bullet points:\n\n" },
  ],
  uiLanguage: "en",
  sounds: false,
  typewriter: true,
  followups: true,
  autoTitle: true,
  webSearch: false,
  personas: [DEFAULT_PERSONA],
  activePersonaId: "default",
  unlockedThemes: [],
  customInstructions: "",
  defaultMode: "general",
  chatStyle: "balanced",
  personality: "nexus",
  responseLanguage: "auto",
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Returns false if the browser refused to save (for example, storage is full). */
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export interface SecretProgress {
  pokes: number;
  themes: string[];
  rpsStreak: number;
}

export const storage = {
  loadConversations(): Conversation[] {
    const data = read<Conversation[]>(KEYS.conversations, []);
    if (!Array.isArray(data)) return [];
    // Any message that was mid-stream when the page closed is marked as stopped.
    return data.map((c) => ({
      ...c,
      messages: c.messages.map((m) => (m.status === "streaming" ? { ...m, status: "stopped" as const } : m)),
    }));
  },
  saveConversations: (list: Conversation[]) => write(KEYS.conversations, list),

  loadActiveId: () => read<string | null>(KEYS.activeId, null),
  saveActiveId: (id: string | null) => write(KEYS.activeId, id),

  loadSettings(): Settings {
    const saved = read<Record<string, unknown>>(KEYS.settings, {});
    // Upgrade settings saved by older versions of Orbit AI.
    const version = (saved.version as number) || 1;
    if (version < 2) {
      if (saved.theme === "terminal") saved.theme = "hacker";
      if (saved.fontFamily === "sans") saved.fontFamily = "theme";
      saved.accent = "auto"; // let each theme show its own colors
    }
    if (version < 3) {
      // Old single "custom instructions" become the first persona.
      const old = typeof saved.customInstructions === "string" ? saved.customInstructions : "";
      saved.personas = [{ ...DEFAULT_PERSONA, instructions: old }];
      saved.activePersonaId = DEFAULT_PERSONA.id;
    }
    if (saved.layout === "cinematic") {
      // Cinematic used to be a message layout; it is now its own switch.
      saved.layout = "bubbles";
      saved.cinematic = true;
    }
    saved.version = SETTINGS_VERSION;
    const merged = { ...DEFAULT_SETTINGS, ...saved } as Settings;
    if (!THEME_IDS.includes(merged.theme)) merged.theme = "navy";
    if (merged.layout !== "flat") merged.layout = "bubbles";
    if (typeof merged.cinematic !== "boolean") merged.cinematic = true;
    if (!Array.isArray(merged.personas) || merged.personas.length === 0) merged.personas = [DEFAULT_PERSONA];
    if (!Array.isArray(merged.memory)) merged.memory = [];
    if (!Array.isArray(merged.prompts)) merged.prompts = [];
    if (merged.uiLanguage !== "id") merged.uiLanguage = "en";
    if (!Array.isArray(merged.unlockedCharacters)) merged.unlockedCharacters = [];
    if (!merged.looks || typeof merged.looks !== "object") merged.looks = {};
    if (merged.personality === "mine" && !merged.customCharacter) merged.personality = "nexus";
    if (merged.duetWith === merged.personality) merged.duetWith = null;
    if (!merged.personas.some((p) => p.id === merged.activePersonaId)) merged.activePersonaId = merged.personas[0].id;
    return merged;
  },
  saveSettings: (s: Settings) => write(KEYS.settings, s),

  isOnboarded: () => read<boolean>(KEYS.onboarded, false),
  setOnboarded: () => write(KEYS.onboarded, true),

  loadSidebarCollapsed: () => read<boolean>(KEYS.sidebarCollapsed, false),
  saveSidebarCollapsed: (v: boolean) => write(KEYS.sidebarCollapsed, v),

  loadFolders: () => {
    const list = read<Folder[]>(KEYS.folders, []);
    return Array.isArray(list) ? list : [];
  },
  saveFolders: (list: Folder[]) => write(KEYS.folders, list),

  /** How many replies you've had from each character (friendship levels). */
  loadFriendship: () => read<Record<string, number>>(KEYS.friendship, {}),
  saveFriendship: (data: Record<string, number>) => write(KEYS.friendship, data),

  /** Progress toward secret characters. */
  loadSecrets: () => ({ pokes: 0, themes: [] as string[], rpsStreak: 0, ...read<Partial<SecretProgress>>(KEYS.secrets, {}) }),
  saveSecrets: (data: SecretProgress) => write(KEYS.secrets, data),

  /** Achievement id -> when it was earned */
  loadAchievements: () => read<Record<string, number>>(KEYS.achievements, {}),
  saveAchievements: (data: Record<string, number>) => write(KEYS.achievements, data),
  /** Counters for achievements (bugs mentioned, games won…) */
  loadStats: () => read<Record<string, number>>(KEYS.stats, {}),
  saveStats: (data: Record<string, number>) => write(KEYS.stats, data),
  /** Daily visit streak */
  loadStreak: () => read<{ last: string; count: number; best: number }>(KEYS.streak, { last: "", count: 0, best: 0 }),
  saveStreak: (data: { last: string; count: number; best: number }) => write(KEYS.streak, data),

  loadCompanionPos: () => read<{ x: number; y: number } | null>(KEYS.companionPos, null),
  saveCompanionPos: (pos: { x: number; y: number }) => write(KEYS.companionPos, pos),

  /** Approximate bytes used by Orbit AI data. */
  usageBytes(): number {
    let total = 0;
    try {
      for (const key of Object.values(KEYS)) total += (localStorage.getItem(key) ?? "").length * 2;
    } catch {
      return 0;
    }
    return total;
  },
};
