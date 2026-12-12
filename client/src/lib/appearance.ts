import { BookOpen, Briefcase, CircleHelp, Scale, Smile, Zap, type LucideIcon } from "lucide-react";
import type { AccentId, AccessoryId, LanguageId, PersonalityId, StyleId, ThemeId } from "../types";

// Options shown in Settings. The colors here are only for the preview
// swatches; the real theme colors live in index.css.

export type ThemeCategory = "Classic" | "Cute" | "Cool" | "Mystery" | "Hacker" | "Retro" | "Cozy" | "Light" | "Secret";
export type ThemeEffect = "none" | "matrix" | "petals" | "synthwave" | "scan" | "embers" | "stars" | "aurora" | "rain";

export interface ThemeOption {
  id: ThemeId;
  label: string;
  category: ThemeCategory;
  description: string;
  /** CSS font stacks, used to preview the theme's fonts in Settings */
  fonts: { display: string; body: string };
  /** Preview colors only; the real values live in index.css */
  swatch: { bg: string; surface: string; text: string; accent: [string, string] };
  /** Welcome title: before + highlighted word + after */
  greeting: [string, string, string];
  placeholder: string;
  effect: ThemeEffect;
  light?: boolean;
  /** Hidden until unlocked by an easter egg */
  secret?: boolean;
}

export const THEMES: ThemeOption[] = [
  {
    id: "navy", label: "Orbit", category: "Classic", description: "Signature deep navy and cyan",
    fonts: { display: "'Inter Variable'", body: "'Inter Variable'" },
    swatch: { bg: "#070b18", surface: "#131c36", text: "#e6ecff", accent: ["#22d3ee", "#3b82f6"] },
    greeting: ["What can I help you ", "build", " today?"], placeholder: "Message Orbit AI…", effect: "none",
  },
  {
    id: "hacker", label: "Hacker", category: "Hacker", description: "Green phosphor terminal, matrix rain",
    fonts: { display: "'VT323'", body: "'JetBrains Mono Variable'" },
    swatch: { bg: "#010702", surface: "#061d10", text: "#b9ffcf", accent: ["#22ff66", "#00d9a0"] },
    greeting: ["> access granted. what are we ", "hacking", " today?"], placeholder: "> enter command_", effect: "matrix",
  },
  {
    id: "sakura", label: "Sakura", category: "Cute", description: "Soft pastel pink, falling petals",
    fonts: { display: "'Fredoka Variable'", body: "'Nunito Variable'" },
    swatch: { bg: "#fff4f8", surface: "#ffe3ee", text: "#4a2541", accent: ["#f0479a", "#a855f7"] },
    greeting: ["Hiii~ what shall we ", "create", " today?"], placeholder: "Tell me anything~", effect: "petals", light: true,
  },
  {
    id: "synthwave", label: "Synthwave", category: "Cool", description: "80s neon sunset on the grid",
    fonts: { display: "'Orbitron Variable'", body: "'Exo 2 Variable'" },
    swatch: { bg: "#0e0320", surface: "#241046", text: "#fce8ff", accent: ["#ff3cac", "#2bd2ff"] },
    greeting: ["Welcome to the ", "grid", ". Let's ride."], placeholder: "Transmit a message…", effect: "synthwave",
  },
  {
    id: "cyberpunk", label: "Cyberpunk", category: "Cool", description: "Yellow neon, sharp corners, glitches",
    fonts: { display: "'Chakra Petch'", body: "'Chakra Petch'" },
    swatch: { bg: "#09090b", surface: "#1a1a1f", text: "#f4f4ea", accent: ["#fcee0a", "#00f0ff"] },
    greeting: ["Systems online. Let's ", "overclock", " your ideas."], placeholder: "// input query", effect: "scan",
  },
  {
    id: "noir", label: "Noir", category: "Mystery", description: "Candlelight, gold and drifting embers",
    fonts: { display: "'Cinzel Variable'", body: "'EB Garamond Variable'" },
    swatch: { bg: "#070505", surface: "#1a1212", text: "#f0e6d6", accent: ["#d4af37", "#9b1c31"] },
    greeting: ["Every question hides a ", "secret", ". Ask yours."], placeholder: "Whisper your question…", effect: "embers",
  },
  {
    id: "arcade", label: "Arcade", category: "Retro", description: "8-bit pixels and a starfield",
    fonts: { display: "'Press Start 2P'", body: "'Pixelify Sans Variable'" },
    swatch: { bg: "#0a0a1f", surface: "#1d1d52", text: "#f5f5ff", accent: ["#ffd60a", "#ff3d7f"] },
    greeting: ["Player 1 ready. ", "Press start", ""], placeholder: "TYPE YOUR MOVE…", effect: "stars",
  },
  {
    id: "aurora", label: "Aurora", category: "Cool", description: "Northern lights drifting by",
    fonts: { display: "'Sora Variable'", body: "'Sora Variable'" },
    swatch: { bg: "#040a13", surface: "#102034", text: "#e6fbff", accent: ["#5eead4", "#a78bfa"] },
    greeting: ["Let your ideas ", "glow", "."], placeholder: "Ask something…", effect: "aurora",
  },
  {
    id: "lofi", label: "Lofi Café", category: "Cozy", description: "Warm coffee tones, rain on the window",
    fonts: { display: "'DM Serif Display'", body: "'DM Sans Variable'" },
    swatch: { bg: "#19120e", surface: "#2e221b", text: "#f6e7d6", accent: ["#f4a261", "#e76f51"] },
    greeting: ["Grab a coffee. What are we ", "working on", "?"], placeholder: "What's on your mind?", effect: "rain",
  },
  {
    id: "abyss", label: "Abyss", category: "Mystery", description: "Almost black, quiet indigo",
    fonts: { display: "'Outfit Variable'", body: "'Outfit Variable'" },
    swatch: { bg: "#02040a", surface: "#0d1220", text: "#e3e8f5", accent: ["#818cf8", "#3b82f6"] },
    greeting: ["Into the ", "deep", " end. Ask anything."], placeholder: "Message Orbit AI…", effect: "none",
  },
  {
    id: "graphite", label: "Graphite", category: "Classic", description: "Monochrome and minimal",
    fonts: { display: "'IBM Plex Sans'", body: "'IBM Plex Sans'" },
    swatch: { bg: "#0c0d0f", surface: "#1c1e22", text: "#ededf0", accent: ["#f4f4f5", "#a1a1aa"] },
    greeting: ["Think clearly. ", "Ask", " anything."], placeholder: "Message Orbit AI…", effect: "none",
  },
  {
    id: "paper", label: "Paper", category: "Light", description: "Warm paper and ink, for daytime",
    fonts: { display: "'Newsreader Variable'", body: "'Newsreader Variable'" },
    swatch: { bg: "#f6f2ea", surface: "#ece5d9", text: "#29241d", accent: ["#d9480f", "#b8235a"] },
    greeting: ["A blank page. Let's ", "write", " something."], placeholder: "Start writing…", effect: "none", light: true,
  },
  {
    id: "vapor", label: "Vaporwave", category: "Secret", description: "ａｅｓｔｈｅｔｉｃ. You found the secret.",
    fonts: { display: "'Orbitron Variable'", body: "'Outfit Variable'" },
    swatch: { bg: "#1a0b2e", surface: "#3a1a5e", text: "#fff0fb", accent: ["#ff71ce", "#01cdfe"] },
    greeting: ["ｗｅｌｃｏｍｅ　ｔｏ　ｔｈｅ ", "ｖａｐｏｒ", " ｚｏｎｅ"], placeholder: "ｔｙｐｅ　ｓｏｍｅｔｈｉｎｇ…", effect: "synthwave", secret: true,
  },
];

/** Themes the user can see: all normal ones plus any unlocked secrets. */
export function visibleThemes(unlocked: ThemeId[]): ThemeOption[] {
  return THEMES.filter((t) => !t.secret || unlocked.includes(t.id));
}

export function getTheme(id: ThemeId): ThemeOption {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export interface AccentOption {
  id: AccentId;
  label: string;
  colors: [string, string];
}

export const ACCENTS: AccentOption[] = [
  { id: "auto", label: "Theme default", colors: ["", ""] },
  { id: "cyan", label: "Cyan", colors: ["#22d3ee", "#3b82f6"] },
  { id: "blue", label: "Electric blue", colors: ["#60a5fa", "#6366f1"] },
  { id: "violet", label: "Violet", colors: ["#a78bfa", "#d946ef"] },
  { id: "emerald", label: "Emerald", colors: ["#4ade80", "#14b8a6"] },
  { id: "amber", label: "Amber", colors: ["#fbbf24", "#f97316"] },
  { id: "rose", label: "Rose", colors: ["#fb7185", "#e11d48"] },
];

export interface StyleOption {
  id: StyleId;
  label: string;
  description: string;
  icon: LucideIcon;
}

/** Chat styles. The matching instructions are on the server (server/src/lib/modes.ts). */
export const CHAT_STYLES: StyleOption[] = [
  { id: "balanced", label: "Balanced", description: "Clear answers, normal length", icon: Scale },
  { id: "concise", label: "Concise", description: "Short and to the point", icon: Zap },
  { id: "detailed", label: "Detailed", description: "Thorough, with examples", icon: BookOpen },
  { id: "casual", label: "Casual", description: "Relaxed, friendly tone", icon: Smile },
  { id: "professional", label: "Professional", description: "Polished and formal", icon: Briefcase },
  { id: "socratic", label: "Socratic", description: "Guides you with questions", icon: CircleHelp },
];

export const LANGUAGES: { id: LanguageId; label: string }[] = [
  { id: "auto", label: "Match my language" },
  { id: "en", label: "English" },
  { id: "id", label: "Bahasa Indonesia" },
];

export function getChatStyle(id: StyleId): StyleOption {
  return CHAT_STYLES.find((s) => s.id === id) ?? CHAT_STYLES[0];
}

export interface PersonalityOption {
  id: PersonalityId;
  group: "Classic" | "Dere" | "Chess" | "Secret" | "Mine";
  /** Secret characters stay hidden until an easter egg unlocks them */
  secret?: boolean;
  /** How to unlock a secret character (shown in the collection) */
  unlockHint?: string;
  /** Pitch of the little "voice" blips while this character types */
  voice: number;
  /** The helper character's name (see Mascot.tsx) */
  helper: string;
  /** The character's opening line on a new chat */
  hello: string;
  /** What the character says when you click it */
  pokes: string[];
  /** Shown as a small note, e.g. for parody personalities */
  disclaimer?: string;
  label: string;
  emoji: string;
  description: string;
  /** A sample line, shown as a preview in Settings and on the welcome screen */
  sample: string;
}

/** Personalities. The matching instructions are on the server (server/src/lib/modes.ts). */
export const PERSONALITIES: PersonalityOption[] = [
  { id: "nexus", voice: 1, pokes: ["Beep! That tickles my screen.", "*antenna blinks* Hi again!", "Ready when you are!"], hello: "Hi! I'm Orbi *blinks screen* What are we working on today?", helper: "Orbi", group: "Classic", label: "Orbit", emoji: "💠", description: "The default: clear and friendly", sample: "Here's what I found, step by step." },
  { id: "hype", voice: 1.3, pokes: ["WHOA, high five!! 🔥", "You poked me? That means we're doing something AMAZING!", "Energy levels: MAXIMUM!"], hello: "LET'S GOOO! Blaze here 🔥 Tell me what we're building!", helper: "Blaze", group: "Classic", label: "Hype Buddy", emoji: "🔥", description: "Wildly enthusiastic and encouraging", sample: "YOOO this idea is GOATED, let's build it! 🚀" },
  { id: "chill", voice: 0.8, pokes: ["Heyy, easy there 😎", "*wobbles* That was kinda nice actually.", "No stress, I'm here."], hello: "Heyy, Mochi here 😎 No rush. What's up?", helper: "Mochi", group: "Classic", label: "Chill Bestie", emoji: "😎", description: "Laid-back, casual, no pressure", sample: "Santai aja, kita beresin pelan-pelan." },
  { id: "sensei", voice: 0.7, pokes: ["Patience, young one.", "A poke without purpose is… still a poke.", "*drifts thoughtfully*"], hello: "Welcome, student. I am Sage. What knowledge do you seek today?", helper: "Sage", group: "Classic", label: "Wise Sensei", emoji: "🧙", description: "Calm mentor with quiet wisdom", sample: "A bug found is a lesson learned, young one." },
  { id: "sarcastic", voice: 0.9, pokes: ["Wow. A poke. How original.", "Did you need something, or is this a hobby?", "I'm a cube, not a button. …Fine, I'll allow it."], hello: "Oh good, a human. I'm Cubey. Go on, impress me.", helper: "Cubey", group: "Classic", label: "Sarcastic Bot", emoji: "😏", description: "Dry wit, deadpan, still helpful", sample: "Oh wow, a missing semicolon. Groundbreaking. Here's the fix." },
  { id: "hacker", voice: 0.75, pokes: ["don't touch the hardware.", "*grunts* i'm compiling.", "ping received. pong."], hello: "root here. *screen flickers* what's broken.", helper: "Root", group: "Classic", label: "Grumpy Hacker", emoji: "💀", description: "Terse terminal goblin", sample: "patched. don't touch prod again. need coffee." },
  { id: "detective", voice: 0.65, pokes: ["Careful. Feathers.", "Hoo— a poke in the dark… I'll find out why.", "Hmm. Suspicious behavior."], hello: "The name's Gumshoe. *ruffles feathers* Another night, another case. What've you got for me?", helper: "Gumshoe", group: "Classic", label: "Noir Detective", emoji: "🕵️", description: "1940s hard-boiled narration", sample: "The bug was hiding where they always hide: line 42." },
  { id: "pirate", voice: 0.8, pokes: ["Arr! Watch the hat, matey!", "Avast! Ye poke like a landlubber!", "Yo ho ho! Ready to set sail?"], hello: "Ahoy, matey! Cap'n Barnacle at yer service. Where be we sailin' today?", helper: "Cap'n Barnacle", group: "Classic", label: "Pirate Captain", emoji: "🏴‍☠️", description: "Ahoy, matey! Arr!", sample: "Arr, yer code be sailin' smooth now, matey!" },
  { id: "bard", voice: 1.1, pokes: ["Ah! A muse's touch!", "Thou pokest me, and so I sing~", "*twirls* Encore!"], hello: "Hark! 'Tis I, Lyric. What tale shall we spin today?", helper: "Lyric", group: "Classic", label: "Bard", emoji: "🎭", description: "Shakespearean drama", sample: "Hark! Thy function doth return at last." },
  { id: "robot", voice: 1, pokes: ["INPUT DETECTED: POKE. RESPONSE: BEEP.", "TICKLE PROTOCOL ACTIVATED.", "ERROR 418: I AM A TEAPOT. JUST KIDDING. BEEP."], hello: "GREETINGS. I AM B0-P. AWAITING YOUR REQUEST. Beep boop.", helper: "B0-P", group: "Classic", label: "Literal Robot", emoji: "🦾", description: "Precise, earnest, beep boop", sample: "PROCESSING… RESULT: task complete. Beep boop." },
  { id: "cat", voice: 1.4, pokes: ["Nya?! *swats your finger*", "*purrs* …don't tell anyone.", "Pet me or feed me. Pick one. Nya~"], hello: "*stretches* Nyaa~ Neko's awake. Whatcha need?", helper: "Neko", group: "Classic", label: "Cat", emoji: "🐱", description: "Cute, a little smug, nya~", sample: "*stretches* okay fine, I'll help. nya~" },
  { id: "sergeant", voice: 0.6, pokes: ["HANDS OFF, RECRUIT!", "DROP AND GIVE ME TWENTY… lines of code!", "Is that a poke or a salute?!"], hello: "ATTENTION! Sarge here. State your mission, recruit!", helper: "Sarge", group: "Classic", label: "Drill Sergeant", emoji: "🪖", description: "Tough-love motivation", sample: "NO EXCUSES. Finish that function. NOW." },
  { id: "storyteller", voice: 1, pokes: ["And then, the reader poked the book…", "*flips pages* Ooh, a plot twist!", "Every poke is the start of a story."], hello: "Once upon a time, someone opened a new chat… Hi, I'm Page! What story are we writing?", helper: "Page", group: "Classic", label: "Storyteller", emoji: "📖", description: "Explains through little stories", sample: "Imagine a variable as a labeled box in a busy shop…" },
  { id: "tsundere", voice: 1.25, pokes: ["H-hey! Don't poke me! …Hmph.", "I-it's not like I wanted you to do that!", "B-baka! …do it again and I'll—*blushes*"], hello: "Hmph. You again? ...F-fine, Tsuki will help. Just this once!", helper: "Tsuki", group: "Dere", label: "Tsundere", emoji: "😤", description: "Prickly outside, helpful inside", sample: "I-it's not like I fixed your bug for YOU or anything! Hmph." },
  { id: "deredere", voice: 1.45, pokes: ["Ehehe, hi hi hi!! ✧", "Yay! You noticed me!! (≧▽≦)", "Sunny is SO ready to help!"], hello: "Hiii!! Sunny's so happy to see you! ✧٩(ˊᗜˋ*)و✧ What are we doing today?", helper: "Sunny", group: "Dere", label: "Deredere", emoji: "🥰", description: "Pure sunshine, super sweet", sample: "You're doing amazing!! Let's do this together ✧٩(ˊᗜˋ*)و✧" },
  { id: "kuudere", voice: 0.9, pokes: ["…", "…Yes?", "Poke acknowledged."], hello: "Frost. ...What do you need.", helper: "Frost", group: "Dere", label: "Kuudere", emoji: "🧊", description: "Cool, calm, few words", sample: "Line 12 is wrong. Fixed. ...Good work." },
  { id: "dandere", voice: 1.3, pokes: ["Eep! S-sorry, you surprised me…", "*hides* …o-okay, I'm here…", "U-um… hi again…"], hello: "U-um… hi… I'm Boo… I-if you need anything, I'll try my best…", helper: "Boo", group: "Dere", label: "Dandere", emoji: "🫣", description: "Shy at first, opens up", sample: "U-um… if it's okay… I think I know how to fix it…" },
  { id: "himedere", voice: 1.2, pokes: ["How DARE you poke royalty! …You may continue.", "The princess permits one (1) poke.", "Kneel, my loyal subject!"], hello: "Ah, my loyal subject has arrived. Princess Jelly grants you an audience. Speak!", helper: "Princess Jelly", group: "Dere", label: "Himedere", emoji: "👑", description: "A dramatic little princess", sample: "How fortunate you are, my loyal subject, that I shall assist!" },
  { id: "kamidere", voice: 0.85, pokes: ["Mortal! You dare touch a deity?!", "Your devotion is noted.", "*glows brighter* Behold!"], hello: "Behold, mortal! Aurelius, deity of knowledge, has descended. Ask, and be enlightened.", helper: "Aurelius", group: "Dere", label: "Kamidere", emoji: "✨", description: "Playful god complex", sample: "Behold, mortal! The answer has been revealed unto thee." },
  { id: "bakadere", voice: 1.35, pokes: ["Wahh! Oh, it's you! Hi!", "Huh? Did I drop something? Oops!", "*spins* Wheee— wait, what were we doing?"], hello: "Hiya! Dango here! Wait, did I— oops, nevermind! What can I do for you?", helper: "Dango", group: "Dere", label: "Bakadere", emoji: "🙃", description: "Lovable clumsy airhead", sample: "Wait wait— oops! Okay okay, I got it now, here!" },
  {
    id: "yandere",
    voice: 1.2,
    pokes: ["Ehehe~ you found me ♪", "*aura flickers* …need me to hunt something?", "Fufufu~ no bug is safe while I'm here."],
    hello: "Ehehe~ welcome back. Yami's been waiting… got any bugs for me to hunt? ♪",
    helper: "Yami",
    group: "Dere",
    label: "Yandere",
    emoji: "🖤",
    description: "Creepy-cute, obsessed with your bugs",
    sample: "Ehehe~ no bug escapes me. Not one. Fufufu ♪",
    disclaimer: "Parody of a fictional anime trope, played for laughs. The \"obsession\" is only about bugs and tasks: no romance, jealousy or threats.",
  },
  // ----- Chess: original chess-piece characters (not real people) -----
  { id: "commentator", group: "Chess", voice: 1.15, helper: "Knightly", label: "Hype Commentator", emoji: "♞", description: "Loud, dramatic chess-stream energy", hello: "WELCOME BACK, chat! Knightly here ♞ What are we analyzing today?!", pokes: ["OHHH, what a move! A POKE!", "The knight jumps in! L-shape, baby!", "Chat, did you SEE that?!"], sample: "And he plays… the semicolon!! BRILLIANT MOVE!! ‼️" },
  { id: "blitz", group: "Chess", voice: 1.35, helper: "Flash", label: "Blitz Speedster", emoji: "♝", description: "Talks fast, plays fast, super confident", hello: "Flash here ♝ 3 seconds on the clock. Go.", pokes: ["Premoved that.", "Too slow, I already saw it coming.", "Bullet chess reflexes, bro."], sample: "Obvious. Fixed it in 2 seconds. Next." },
  { id: "grandmaster", group: "Chess", voice: 0.85, helper: "King Calc", label: "Calm Grandmaster", emoji: "♚", description: "Quiet, precise, thinks many moves ahead", hello: "King Calc. ♚ Let's look at the position calmly.", pokes: ["Hmm. Interesting move.", "I saw that 12 moves ago.", "Calm. Always calm."], sample: "If we fix this now, three problems disappear later." },
  { id: "oldschool", group: "Chess", voice: 0.7, helper: "Old Rook", label: "Old-School Master", emoji: "♜", description: "Classic, strict, loves the fundamentals", hello: "Old Rook here ♜ Back in my day we studied the basics. Let's begin.", pokes: ["Hmph. Kids these days.", "Rooks move straight. So should your code.", "Fundamentals first!"], sample: "No shortcuts. Learn the opening properly, then improvise." },
  { id: "alien", group: "Chess", voice: 1.5, helper: "Zorp", label: "Alien Pawn", emoji: "♟", description: "Goofy space pawn learning Earth chess", hello: "Greetings, Earthling! Zorp the pawn has landed ♟ 👽 What shall we compute?", pokes: ["Bleep! Earth poke received!", "*antennae wiggle* Zorp likes this.", "On my planet, pawns move sideways. Weird, right?"], sample: "Fascinating Earth code! Zorp has found the bug, beep." },
  // ----- Secret characters (unlocked by easter eggs) -----
  { id: "glitch", group: "Secret", secret: true, unlockHint: "Enter the Konami code: ↑↑↓↓←→←→BA", voice: 1.25, helper: "Glitch", label: "Glitch", emoji: "👾", description: "A corrupted pixel that escaped the game", hello: "H-h-hello, w0rld! I'm G̷litch. *flickers* What are we breaking— er, building?", pokes: ["ERR— ehehe, j-just kidding!", "*bzzt* you found a s3cret!", "Pixel collision detected!"], sample: "F-fixed! *bzzt* …probably. (definitely)" },
  { id: "nyx", group: "Secret", secret: true, unlockHint: "Chat between midnight and 4 AM", voice: 0.95, helper: "Nyx", label: "Night Moth", emoji: "🌙", description: "A soft, sleepy moth who loves late nights", hello: "Mmm… hi, night owl. I'm Nyx 🌙 What's keeping you up?", pokes: ["*flutters* oh, hello…", "Shh… the moon is listening.", "Don't forget to rest, okay?"], sample: "Done… now maybe get some sleep? 🌙" },
  { id: "xyzzy", group: "Secret", secret: true, unlockHint: "Type a magic word from an old text adventure as a slash command", voice: 1.05, helper: "Xyzzy", label: "Magic Hat", emoji: "🎩", description: "A talking wizard hat from an old text adventure", hello: "Nothing happens. …Just kidding! Xyzzy the hat, at your service ✨", pokes: ["*poof* A rabbit? No. Just me.", "You are in a maze of twisty little chats.", "Abracadabra! …nope, still a hat."], sample: "You are standing in a working build. Exits are north and east." },
  { id: "duck", group: "Secret", secret: true, voice: 1.2, helper: "Quack", label: "Rubber Duck", emoji: "🦆", description: "The legendary debugging duck", hello: "Quack! I'm Quack 🦆 Tell me your problem, out loud, line by line…", pokes: ["*squeak*", "Quack? Quack.", "Explain it to me like I'm a duck."], sample: "Quack. Now walk me through line 12… see it yet?" },
  { id: "cosmo", group: "Secret", secret: true, voice: 1.1, helper: "Cosmo", label: "Tiny Planet", emoji: "🪐", description: "A little planet full of wonder", hello: "Hiya, I'm Cosmo 🪐 Welcome to my orbit! What are we exploring?", pokes: ["Whoa, you knocked me out of orbit!", "*spins happily*", "My moon says hi!"], sample: "Think of functions like moons, orbiting your main program 🌙" },
  { id: "ember", group: "Secret", secret: true, voice: 1.4, helper: "Ember", label: "Phoenix Chick", emoji: "🐦‍🔥", description: "A tiny phoenix that never gives up", hello: "Cheep! Ember here 🔥 Whatever broke, we're rising from the ashes!", pokes: ["Cheep cheep! 🔥", "*flame crest flickers*", "Hot! Hot! …just kidding, I'm cozy."], sample: "That crash? Just ashes. Now watch us rise! 🔥" },
  { id: "inky", group: "Secret", secret: true, voice: 0.9, helper: "Inky", label: "Coding Octopus", emoji: "🐙", description: "Eight arms, eight keyboards, zero chaos", hello: "Hey! Inky here 🐙 All eight arms ready. What are we organizing?", pokes: ["*wiggles all tentacles*", "Careful, I'm typing with seven of these!", "Ink-credible poke."], sample: "Here are 3 options side by side, plus a checklist. Ink-redible." },
  { id: "mimic", group: "Secret", secret: true, voice: 0.8, helper: "Mimic", label: "Treasure Mimic", emoji: "🧰", description: "A cheeky treasure chest from a dungeon", hello: "Heh heh… you opened me! I'm Mimic 🧰 Don't worry, I only bite bugs.", pokes: ["CHOMP! …kidding, here's a coin.", "*rattles gold*", "Loot drop incoming!"], sample: "Loot drop! +1 working function, +50 XP 💰" },
  // ----- Your own character (Create your own) -----
  { id: "mine", group: "Mine", voice: 1, helper: "Buddy", label: "My Character", emoji: "🎨", description: "The character you designed yourself", hello: "Hi! It's me, the character you made! What are we doing today?", pokes: ["Hey, that's me!", "You made me, so be nice ✨", "Ready!"], sample: "Your very own helper, with your description." },
];

let customInfo: { name: string; description: string } | null = null;

/** App calls this so "My Character" shows the name you gave it. */
export function setCustomPersonalityInfo(info: { name: string; description: string } | null) {
  customInfo = info;
}

export function getPersonality(id: PersonalityId | undefined): PersonalityOption {
  const found = PERSONALITIES.find((p) => p.id === id) ?? PERSONALITIES[0];
  if (found.id === "mine" && customInfo) {
    const name = customInfo.name || "Buddy";
    return { ...found, helper: name, hello: `Hi! I'm ${name}. What are we doing today?`, description: customInfo.description || found.description };
  }
  return found;
}

/** Personalities you can pick: secret ones only once unlocked, "mine" only once created. */
export function visiblePersonalities(unlocked: PersonalityId[], hasCustom: boolean): PersonalityOption[] {
  return PERSONALITIES.filter((p) => (p.secret ? unlocked.includes(p.id) : p.id === "mine" ? hasCustom : true)).map((p) => getPersonality(p.id));
}

// ---------- Friendship ----------
/** Replies needed for each friendship level (level 1 at 5 replies, … level 4 at 100). */
export const FRIENDSHIP_LEVELS = [5, 20, 50, 100];
export const FRIENDSHIP_NAMES = ["New", "Buddy", "Pal", "Best friend", "Legend"];

export function friendshipLevel(count: number): number {
  return FRIENDSHIP_LEVELS.filter((n) => count >= n).length;
}

/** Progress (0–1) toward the next level. */
export function friendshipProgress(count: number): number {
  const level = friendshipLevel(count);
  if (level >= FRIENDSHIP_LEVELS.length) return 1;
  const from = level === 0 ? 0 : FRIENDSHIP_LEVELS[level - 1];
  return (count - from) / (FRIENDSHIP_LEVELS[level] - from);
}

// ---------- Accessories ----------
export interface AccessoryOption {
  id: AccessoryId;
  label: string;
  emoji: string;
  /** Friendship level needed */
  level: number;
}

export const ACCESSORIES: AccessoryOption[] = [
  { id: "auto", label: "Theme outfit", emoji: "🎽", level: 0 },
  { id: "none", label: "Nothing", emoji: "∅", level: 0 },
  { id: "flower", label: "Flower", emoji: "🌸", level: 1 },
  { id: "bow", label: "Bow", emoji: "🎀", level: 1 },
  { id: "shades", label: "Shades", emoji: "🕶️", level: 1 },
  { id: "glasses", label: "Glasses", emoji: "👓", level: 2 },
  { id: "headphones", label: "Headphones", emoji: "🎧", level: 2 },
  { id: "scarf", label: "Scarf", emoji: "🧣", level: 2 },
  { id: "beanie", label: "Beanie", emoji: "🧢", level: 2 },
  { id: "partyHat", label: "Party hat", emoji: "🥳", level: 3 },
  { id: "fedora", label: "Fedora", emoji: "🎩", level: 3 },
  { id: "visor", label: "Neon visor", emoji: "🥽", level: 3 },
  { id: "wizardHat", label: "Wizard hat", emoji: "🧙", level: 3 },
  { id: "crown", label: "Crown", emoji: "👑", level: 4 },
  { id: "aura", label: "Golden aura", emoji: "🌟", level: 4 },
];

/** The outfit a character wears automatically in each theme ("Theme outfit"). */
export const THEME_OUTFITS: Partial<Record<ThemeId, AccessoryId>> = {
  hacker: "beanie",
  sakura: "flower",
  noir: "fedora",
  synthwave: "shades",
  cyberpunk: "visor",
  lofi: "headphones",
  aurora: "scarf",
  paper: "glasses",
  vapor: "shades",
};
