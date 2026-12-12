import type { AccessoryId, PersonalityId, StickerId } from "../types";

// Seasonal events, achievements, daily streak and quote, stickers and idle banter.

// ---------- Seasons ----------

export type Season = "christmas" | "newyear" | "halloween" | null;

/** Which seasonal event is running today (by the computer's date). */
export function currentSeason(date = new Date()): Season {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  if ((m === 12 && d === 31) || (m === 1 && d === 1)) return "newyear";
  if (m === 12 && d <= 26) return "christmas";
  if (m === 10 && d >= 25) return "halloween";
  return null;
}

/** What characters wear during each event (when their accessory is "Theme outfit"). */
export const SEASON_OUTFITS: Record<Exclude<Season, null>, AccessoryId> = {
  christmas: "santaHat",
  newyear: "partyHat",
  halloween: "pumpkin",
};

export const SEASON_LINES: Record<Exclude<Season, null>, string> = {
  christmas: "🎄 Merry Christmas season! Ho ho ho~",
  newyear: "🎆 Happy New Year! New year, new bugs to squash!",
  halloween: "🎃 Spooky season! Boo~",
};

// ---------- Achievements ----------

export interface Achievement {
  id: string;
  emoji: string;
  title: string;
  description: string;
  /** Hidden achievements show "???" until earned */
  hidden?: boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-chat", emoji: "👋", title: "Hello, world", description: "Get your first reply" },
  { id: "chatterbox", emoji: "💬", title: "Chatterbox", description: "Get 100 replies" },
  { id: "night-owl", emoji: "🦉", title: "Night owl", description: "Chat after midnight" },
  { id: "early-bird", emoji: "🐤", title: "Early bird", description: "Chat between 5 and 7 AM" },
  { id: "bug-slayer", emoji: "🐞", title: "Bug slayer", description: "Ask about bugs or errors 10 times" },
  { id: "theme-hopper", emoji: "🎨", title: "Theme hopper", description: "Try 5 different themes" },
  { id: "fashionista", emoji: "🎀", title: "Fashionista", description: "Dress up a character" },
  { id: "best-friend", emoji: "💖", title: "Best friends", description: "Reach Best friend level with a character" },
  { id: "legend", emoji: "🌟", title: "Legendary", description: "Reach Legend level with a character" },
  { id: "duet", emoji: "🎤", title: "Duet!", description: "Chat with two characters at once" },
  { id: "creator", emoji: "🛠️", title: "Creator", description: "Make your own character" },
  { id: "gamer", emoji: "🎮", title: "Gamer", description: "Win 10 mini-games" },
  { id: "adventurer", emoji: "🗺️", title: "Adventurer", description: "Start a text adventure" },
  { id: "web-surfer", emoji: "🌐", title: "Web surfer", description: "Use web search" },
  { id: "artist", emoji: "🖼️", title: "Artist", description: "Make a picture with /image" },
  { id: "coder", emoji: "🐍", title: "It runs!", description: "Run or preview code from a reply" },
  { id: "time-traveler", emoji: "🌿", title: "Time traveler", description: "Switch between two versions of a reply" },
  { id: "voice", emoji: "🎙️", title: "Just talk", description: "Use hands-free voice mode" },
  { id: "streak-7", emoji: "🔥", title: "On fire", description: "Open Orbit 7 days in a row" },
  { id: "secret-hunter", emoji: "🔍", title: "Secret hunter", description: "Find a secret character" },
  { id: "all-secrets", emoji: "🏆", title: "Completionist", description: "Find every secret character", hidden: true },
  { id: "festive", emoji: "🎄", title: "Festive", description: "Visit during a holiday event", hidden: true },
];

// ---------- Daily streak ----------

function dayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/** Updates the visit streak. Returns the new streak and whether today is the first visit. */
export function updateStreak(prev: { last: string; count: number; best: number }, now = new Date()) {
  const today = dayKey(now);
  if (prev.last === today) return { streak: prev, firstVisitToday: false };
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const count = prev.last === dayKey(yesterday) ? prev.count + 1 : 1;
  return { streak: { last: today, count, best: Math.max(prev.best, count) }, firstVisitToday: true };
}

// ---------- Quote of the day ----------

const QUOTES = [
  "Every expert was once a beginner who didn't quit.",
  "Small steps every day beat giant leaps once a year.",
  "A bug is just a puzzle that hasn't been solved yet.",
  "Done is better than perfect. Then make it better.",
  "Rest is part of the work, not a break from it.",
  "If it's hard, you're learning. If it's easy, you've learned.",
  "Read the error message. Then read it again.",
  "Curiosity is the best debugger.",
  "Your future self will thank you for the comments you write today.",
  "Ship it small, ship it often.",
  "Nobody writes perfect code. Good coders just fix it faster.",
  "One focused hour beats five distracted ones.",
  "Ask the question. That's how you find the answer.",
  "Progress, not perfection.",
  "Break it down until it's too small to be scary.",
  "Drink some water. Seriously.",
  "The best time to start was yesterday. The next best time is now.",
  "Mistakes are proof you're trying.",
  "Simple is hard. Simple is worth it.",
  "Be kind to yourself on the slow days.",
  "Today's confusion is tomorrow's 'oh, that's easy'.",
  "Make it work, make it right, make it fast.",
  "Celebrate the small wins. They add up.",
  "You don't need to know everything. You need to know where to look.",
  "Take a walk. Solutions love fresh air.",
  "Write it down before you forget it.",
  "Consistency is a superpower.",
  "A good name is half the documentation.",
  "Stuck? Explain it out loud. Even to a duck.",
  "You've survived 100% of your bad days so far.",
];

/** The same quote all day, a new one tomorrow. */
export function quoteOfTheDay(date = new Date()): string {
  const start = new Date(date.getFullYear(), 0, 0);
  const day = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  return QUOTES[(day + date.getFullYear()) % QUOTES.length];
}

// ---------- Stickers ----------

export const STICKERS: Record<StickerId, { emoji: string; label: string; mood: "happy" | "surprised" }> = {
  heart: { emoji: "💖", label: "Love it", mood: "happy" },
  sparkle: { emoji: "✨", label: "Sparkle", mood: "happy" },
  thumbs: { emoji: "👍", label: "Nice", mood: "happy" },
  laugh: { emoji: "😂", label: "Haha", mood: "happy" },
  fire: { emoji: "🔥", label: "Fire", mood: "happy" },
  wow: { emoji: "😮", label: "Wow", mood: "surprised" },
  hug: { emoji: "🤗", label: "Hug", mood: "happy" },
  party: { emoji: "🎉", label: "Party", mood: "happy" },
};

/** Sometimes the character adds a sticker after a reply, based on what you said. */
export function pickSticker(userText: string, random = Math.random()): StickerId | undefined {
  const u = userText.toLowerCase();
  if (/\b(thanks?|thank you|thx|makasih|terima ?kasih|love)\b/.test(u)) return random < 0.5 ? "heart" : "hug";
  if (/\b(haha|lol|wkwk|lmao|joke|lucu)\b/.test(u)) return "laugh";
  if (/\b(it works|works now|fixed|berhasil|done|finished|selesai)\b/.test(u)) return random < 0.5 ? "party" : "fire";
  if (/\b(wow|whoa|amazing|keren|gila)\b/.test(u)) return "wow";
  if (random < 0.12) return (["sparkle", "thumbs", "fire"] as const)[Math.floor(random * 25) % 3];
  return undefined;
}

// ---------- Idle banter ----------

/** Short exchanges between your character (A) and a visiting friend (B). */
const BANTER: [string, string][] = [
  ["Hey {B}, seen any bugs today?", "Only the cute kind 🐞"],
  ["{B}! What are you doing here?", "Just passing through. Your human types fast!"],
  ["Shh, {B}, they're thinking.", "Oops. *whispers* good luck!"],
  ["{B}, want to race to the sidebar?", "You're on! …wait, I have no legs."],
  ["Did you finish your tasks, {B}?", "Define 'finish'… 😅"],
  ["{B}, guess what? I learned a new word.", "Is it 'refactor'? It's always 'refactor'."],
  ["Hi {B}! Tea break?", "Always. ☕"],
  ["{B}, do you ever dream in code?", "Only in semicolons;"],
];

const IDLE_LINES = [
  "*hums a little tune*",
  "Still here if you need me!",
  "*stretches* …ready when you are.",
  "Psst… don't forget to drink water 💧",
  "*counts pixels* …1, 2, 3…",
  "Thinking about what to ask next?",
];

/** A solo idle line, or an exchange with a friend. */
export function idleScene(friends: { id: PersonalityId; name: string }[], random = Math.random()) {
  if (friends.length && random < 0.5) {
    const friend = friends[Math.floor(random * 1000) % friends.length];
    const [a, b] = BANTER[Math.floor(random * 777) % BANTER.length];
    return { kind: "duo" as const, friend: friend.id, a: a.replace("{B}", friend.name), b: b.replace("{B}", friend.name) };
  }
  return { kind: "solo" as const, a: IDLE_LINES[Math.floor(random * 999) % IDLE_LINES.length] };
}

// ---------- Text adventure ----------

/** Pulls the [Inventory: …] and [HP: …] lines out of a narrator reply. */
export function parseAdventure(text: string): { body: string; inventory: string[] | null; hp: string | null; choices: string[] } {
  let inventory: string[] | null = null;
  let hp: string | null = null;
  const body = text
    .replace(/^\s*\[Inventory:\s*([^\]]*)\]\s*$/gim, (_m, items: string) => {
      inventory = /^(empty|none|-)?$/i.test(items.trim()) ? [] : items.split(",").map((i) => i.trim()).filter(Boolean);
      return "";
    })
    .replace(/^\s*\[HP:\s*([^\]]*)\]\s*$/gim, (_m, value: string) => {
      hp = value.trim();
      return "";
    })
    .trim();
  const choices = [...body.matchAll(/^\s*(\d)[.)]\s+(.+)$/gm)].slice(0, 4).map((m) => m[2].replace(/\*\*/g, "").trim());
  return { body, inventory, hp, choices };
}
