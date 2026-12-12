import fs from "node:fs";
import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";

// Daily limits. Counts are saved to data/quota.json, so restarting the server
// (or a free host waking up from sleep) doesn't reset them. They reset at midnight UTC.

type Kind = "chat" | "image";

interface QuotaData {
  day: string;
  counts: Record<string, number>;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

let data: QuotaData | null = null;
let saveTimer: NodeJS.Timeout | null = null;

function load(): QuotaData {
  if (!data) {
    try {
      data = JSON.parse(fs.readFileSync(path.resolve(config.daily.quotaFile), "utf8")) as QuotaData;
    } catch {
      data = { day: today(), counts: {} };
    }
  }
  if (data.day !== today()) data = { day: today(), counts: {} };
  return data;
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const file = path.resolve(config.daily.quotaFile);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(load()));
    } catch (err) {
      console.warn("[quota] Could not save counts:", err instanceof Error ? err.message : err);
    }
  }, 1000);
  saveTimer.unref();
}

/** Who a request belongs to: the account, or the IP address without accounts. */
export function whoIs(req: Request): string {
  if (config.auth.mode === "accounts" && req.session) return `user:${req.session.user}`;
  return `ip:${req.ip ?? "unknown"}`;
}

function limitsFor(kind: Kind) {
  return kind === "chat"
    ? { perUser: config.daily.chatPerUser, total: config.daily.chatTotal }
    : { perUser: config.daily.imagePerUser, total: config.daily.imageTotal };
}

export function usageFor(req: Request) {
  const d = load();
  const who = whoIs(req);
  const pick = (kind: Kind) => ({
    used: d.counts[`${kind}:${who}`] ?? 0,
    limit: limitsFor(kind).perUser,
  });
  return { chat: pick("chat"), image: pick("image"), resetsAt: `${today()}T23:59:59Z` };
}

/** Middleware: counts one request and refuses it once today's limit is reached. */
export function dailyLimit(kind: Kind) {
  return (req: Request, res: Response, next: NextFunction) => {
    const { perUser, total } = limitsFor(kind);
    if (!perUser && !total) {
      next();
      return;
    }
    const d = load();
    const userKey = `${kind}:${whoIs(req)}`;
    const totalKey = `${kind}:__total__`;
    const what = kind === "chat" ? "messages" : "pictures";
    if (total && (d.counts[totalKey] ?? 0) >= total) {
      res.status(429).json({ error: { code: "DAILY_LIMIT", message: `This demo has reached its ${what} limit for today. Please come back tomorrow!` } });
      return;
    }
    if (perUser && (d.counts[userKey] ?? 0) >= perUser) {
      res.status(429).json({ error: { code: "DAILY_LIMIT", message: `You've used all ${perUser} ${what} for today. The limit resets at midnight (UTC).` } });
      return;
    }
    d.counts[userKey] = (d.counts[userKey] ?? 0) + 1;
    d.counts[totalKey] = (d.counts[totalKey] ?? 0) + 1;
    scheduleSave();
    next();
  };
}
