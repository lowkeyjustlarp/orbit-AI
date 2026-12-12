import type { Message } from "../types";
import type { MascotMood } from "../components/Mascot";

// Small helpers that make the characters feel alive: time of day,
// reactions to what was said, and friendship level-ups.

/** e.g. "Thursday 23:41" — sent to the server so characters know the local time. */
export function localTimeString(date = new Date()): string {
  const day = date.toLocaleDateString("en-US", { weekday: "long" });
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${day} ${time}`;
}

/** Midnight to 4 AM. */
export function isLateNight(date = new Date()): boolean {
  return date.getHours() < 4;
}

/** A short line for the welcome bubble, depending on the time. */
export function timeLine(date = new Date()): string | null {
  const h = date.getHours();
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (h < 4) return `It's ${time}… still up? Don't forget to rest, okay? 🌙`;
  if (h < 6) return `Whoa, ${time}! Early bird or no sleep? ☕`;
  if (h < 11) return "Good morning! ☀️";
  if (h >= 22) return `It's getting late (${time}). Let's keep it short and sweet 🌙`;
  return null;
}

/**
 * How the character reacts after a reply, based on what was said:
 * thanks → happy hop, bugs/errors → surprised, a long reply → proud (happy).
 */
export function reactionFor(userText: string, reply: string): { mood: MascotMood; hop: boolean } {
  const u = userText.toLowerCase();
  if (/\b(thanks?|thank you|thx|ty|makasih|terima ?kasih|mantap|keren|nice|awesome|love it)\b/.test(u)) return { mood: "happy", hop: true };
  if (/\b(error|bug|crash|broken|exception|failed|gagal|rusak)\b/.test(u)) return { mood: "surprised", hop: false };
  if (reply.length > 1500) return { mood: "happy", hop: true };
  return { mood: "happy", hop: false };
}

/** Text of the user message right before a given assistant reply. */
export function userTextBefore(messages: Message[], assistantId: string): string {
  const i = messages.findIndex((m) => m.id === assistantId);
  for (let j = i - 1; j >= 0; j--) if (messages[j].role === "user") return messages[j].content;
  return "";
}

/** Splits a duet reply ("**Name:** text" turns) into separate speakers. */
export function parseDuet(text: string, names: [string, string]): { speaker: 0 | 1; text: string }[] | null {
  const pattern = /^\s*\*\*([^*\n]{1,40}?):\*\*\s*/gm;
  const marks: { index: number; end: number; name: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text))) marks.push({ index: m.index, end: pattern.lastIndex, name: m[1].trim() });
  if (marks.length === 0) return null;
  const lower = names.map((n) => n.toLowerCase());
  const turns: { speaker: 0 | 1; text: string }[] = [];
  const intro = text.slice(0, marks[0].index).trim();
  if (intro) turns.push({ speaker: 0, text: intro });
  marks.forEach((mark, i) => {
    const body = text.slice(mark.end, marks[i + 1]?.index ?? text.length).trim();
    const who = lower.indexOf(mark.name.toLowerCase());
    const speaker: 0 | 1 = who === 1 ? 1 : who === 0 ? 0 : ((turns[turns.length - 1]?.speaker ?? 1) === 0 ? 1 : 0);
    if (body) turns.push({ speaker, text: body });
  });
  return turns;
}
