import { MODES } from "./modes";
import { CHAT_STYLES, PERSONALITIES, type ThemeOption } from "./appearance";

// Slash commands typed in the message box, like "/theme hacker".
// Anything that isn't a known command is sent to the AI as a normal message.

export interface CommandDef {
  name: string;
  description: string;
  /** Secret commands work but never show up in suggestions */
  hidden?: boolean;
  /** Possible arguments, for autocomplete */
  args?: (themes: ThemeOption[]) => { value: string; label: string }[];
}

export const COMMANDS: CommandDef[] = [
  { name: "new", description: "Start a new chat" },
  {
    name: "theme",
    description: "Switch theme, e.g. /theme hacker",
    args: (themes) => themes.map((t) => ({ value: t.id, label: t.label })),
  },
  {
    name: "personality",
    description: "Change personality, e.g. /personality pirate",
    args: () => PERSONALITIES.filter((p) => !p.secret && p.id !== "mine").map((p) => ({ value: p.id, label: `${p.emoji} ${p.label}` })),
  },
  {
    name: "duet",
    description: "Two characters answer together, e.g. /duet blitz (or /duet off)",
    args: () => [{ value: "off", label: "Turn duet off" }, ...PERSONALITIES.filter((p) => !p.secret && p.id !== "mine").map((p) => ({ value: p.id, label: `${p.emoji} ${p.helper}` }))],
  },
  { name: "characters", description: "Open your character collection" },
  { name: "image", description: "Make a picture, e.g. /image a pixel-art dragon" },
  { name: "voice", description: "Hands-free voice chat" },
  { name: "compare", description: "Ask two models the same question" },
  { name: "adventure", description: "Start a text adventure, e.g. /adventure space pirates" },
  { name: "badges", description: "Your badges and daily streak" },
  { name: "pdf", description: "Save this chat as a PDF" },
  { name: "play", description: "Play a mini-game with your character" },
  { name: "companion", description: "Show or hide the floating character" },
  { name: "style", description: "Change chat style, e.g. /style concise", args: () => CHAT_STYLES.map((s) => ({ value: s.id, label: s.label })) },
  { name: "mode", description: "Change mode, e.g. /mode developer", args: () => MODES.map((m) => ({ value: m.id, label: m.label })) },
  { name: "web", description: "Toggle web search" },
  { name: "sounds", description: "Toggle sound effects" },
  { name: "export", description: "Download this chat as Markdown" },
  { name: "help", description: "Show all commands and shortcuts" },
  { name: "matrix", description: "Enter the matrix" },
  { name: "party", description: "Celebrate" },
  { name: "flip", description: "Do a barrel roll" },
  { name: "sudo", description: "Gain root access" },
  { name: "xyzzy", description: "Nothing happens.", hidden: true },
];

/** Returns the command if the text is one, otherwise null (send as a message). */
const FREE_TEXT = ["image", "adventure"];

export function parseCommand(text: string): { name: string; arg?: string } | null {
  const match = /^\/([a-z]+)(?:\s+([\s\S]+))?$/i.exec(text.trim());
  if (!match) return null;
  const name = match[1].toLowerCase();
  if (!COMMANDS.some((c) => c.name === name)) return null;
  // Free-text commands keep your exact words; the others are case-insensitive.
  const raw = match[2]?.trim();
  return { name, arg: FREE_TEXT.includes(name) ? raw : raw?.toLowerCase() };
}

/** Autocomplete suggestions for what's typed so far. */
export function commandSuggestions(text: string, themes: ThemeOption[]): { insert: string; label: string; description: string }[] {
  if (!text.startsWith("/") || text.includes("\n")) return [];
  const withArg = /^\/([a-z]+)\s+(\S*)$/i.exec(text);
  if (withArg) {
    const def = COMMANDS.find((c) => c.name === withArg[1].toLowerCase());
    if (!def?.args) return [];
    const q = withArg[2].toLowerCase();
    return def
      .args(themes)
      .filter((a) => a.value.startsWith(q) || a.label.toLowerCase().includes(q))
      .map((a) => ({ insert: `/${def.name} ${a.value}`, label: a.label, description: `/${def.name} ${a.value}` }));
  }
  const q = text.slice(1).toLowerCase();
  if (q.includes(" ")) return [];
  return COMMANDS.filter((c) => !c.hidden && c.name.startsWith(q)).map((c) => ({
    insert: c.args ? `/${c.name} ` : `/${c.name}`,
    label: `/${c.name}`,
    description: c.description,
  }));
}
