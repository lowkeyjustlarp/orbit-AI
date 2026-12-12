import type { Conversation, Message, ModeId } from "../types";
import { getMode } from "./modes";

export function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Joins class names, skipping falsy values. */
export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

/** Creates a short title from the first user message. */
export function makeTitle(text: string): string {
  const clean = text.replace(/[#*_`>\[\]]/g, "").replace(/\s+/g, " ").trim();
  if (!clean) return "New chat";
  return clean.length > 48 ? `${clean.slice(0, 48).trimEnd()}…` : clean;
}

const DAY = 24 * 60 * 60 * 1000;

/** Label used to group conversations by date in the sidebar. */
export function dateGroup(timestamp: number, now = Date.now()): string {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const today = startOfToday.getTime();
  if (timestamp >= today) return "Today";
  if (timestamp >= today - DAY) return "Yesterday";
  if (timestamp >= today - 7 * DAY) return "Previous 7 days";
  if (timestamp >= today - 30 * DAY) return "Previous 30 days";
  return "Older";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat().format(n);
}

// ---------- Export ----------

function safeFilename(name: string): string {
  return (name.replace(/[^a-zA-Z0-9 _-]/g, "").trim().replace(/\s+/g, "-") || "conversation").slice(0, 60);
}

export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function conversationToMarkdown(c: Conversation): string {
  const lines = [
    `# ${c.title}`,
    "",
    `- Mode: ${getMode(c.mode).label}`,
    `- Created: ${new Date(c.createdAt).toLocaleString()}`,
    `- Exported from Orbit AI: ${new Date().toLocaleString()}`,
    "",
    "---",
    "",
  ];
  for (const m of c.messages) {
    if (m.status === "error" || !m.content.trim()) continue;
    lines.push(m.role === "user" ? "## You" : "## Orbit AI", "", m.content, "");
  }
  return lines.join("\n");
}

export function conversationToText(c: Conversation): string {
  const lines = [
    c.title,
    `Mode: ${getMode(c.mode).label}`,
    `Created: ${new Date(c.createdAt).toLocaleString()}`,
    "=".repeat(48),
    "",
  ];
  for (const m of c.messages) {
    if (m.status === "error" || !m.content.trim()) continue;
    lines.push(`[${m.role === "user" ? "You" : "Orbit AI"}] ${new Date(m.createdAt).toLocaleString()}`, m.content, "");
  }
  return lines.join("\n");
}

export function exportConversation(c: Conversation, format: "md" | "txt"): void {
  const base = safeFilename(c.title);
  if (format === "md") downloadFile(`${base}.md`, conversationToMarkdown(c), "text/markdown");
  else downloadFile(`${base}.txt`, conversationToText(c), "text/plain");
}

export function exportAllConversations(list: Conversation[]): void {
  const date = new Date().toISOString().slice(0, 10);
  downloadFile(`nexus-ai-conversations-${date}.json`, JSON.stringify(list, null, 2), "application/json");
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers/contexts without the Clipboard API.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

// ---------- Import ----------

const MODE_SET = new Set<ModeId>(["general", "developer", "study", "creative", "research", "custom"]);

/**
 * Reads a Orbit AI backup (.json from "Export all") and returns clean conversations.
 * Anything malformed is skipped instead of breaking the app.
 */
export function parseBackup(text: string): Conversation[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  if (!Array.isArray(data)) throw new Error("This doesn't look like a Orbit AI backup.");

  const result: Conversation[] = [];
  for (const raw of data) {
    if (!raw || typeof raw !== "object") continue;
    const c = raw as Record<string, unknown>;
    if (typeof c.id !== "string" || !Array.isArray(c.messages)) continue;

    const messages: Message[] = [];
    for (const rm of c.messages) {
      if (!rm || typeof rm !== "object") continue;
      const m = rm as Record<string, unknown>;
      if ((m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") continue;
      messages.push({
        id: typeof m.id === "string" ? m.id : createId(),
        role: m.role,
        content: m.content,
        createdAt: typeof m.createdAt === "number" ? m.createdAt : Date.now(),
        status: m.role === "assistant" ? (m.status === "error" ? "error" : m.status === "stopped" || m.status === "streaming" ? "stopped" : "done") : undefined,
        error: m.status === "error" && m.error && typeof m.error === "object" ? (m.error as Message["error"]) : undefined,
        model: typeof m.model === "string" ? m.model : undefined,
        usage: m.usage && typeof m.usage === "object" ? (m.usage as Message["usage"]) : undefined,
      });
    }

    const createdAt = typeof c.createdAt === "number" ? c.createdAt : Date.now();
    result.push({
      id: c.id,
      title: typeof c.title === "string" && c.title.trim() ? c.title.slice(0, 80) : "Imported chat",
      mode: MODE_SET.has(c.mode as ModeId) ? (c.mode as ModeId) : "general",
      messages,
      createdAt,
      updatedAt: typeof c.updatedAt === "number" ? c.updatedAt : createdAt,
      pinned: c.pinned === true,
    });
  }
  if (result.length === 0) throw new Error("No conversations were found in that file.");
  return result;
}
