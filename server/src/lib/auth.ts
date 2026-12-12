import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";

// Login for Orbit AI, with no extra packages:
// - A signed cookie ("nexus_session") remembers who you are. It is HttpOnly, so page
//   scripts can't read it, and SameSite=Lax, so other sites can't use it.
// - Passwords are stored only as scrypt hashes in data/users.json (never in plain text).

/** "__Host-" cookies can only be set over HTTPS for this exact site (no subdomains). */
export const SESSION_COOKIE = config.isProduction || config.trustProxy ? "__Host-orbit_session" : "orbit_session";

export interface Session {
  /** "guest" (access code) or the account's username */
  user: string;
  exp: number;
  /** Session version: changing the password or "log out everywhere" bumps it */
  v?: number;
}

declare module "express-serve-static-core" {
  interface Request {
    session?: Session;
  }
}

// ---------- Signed session tokens ----------

function sign(data: string): string {
  return createHmac("sha256", config.auth.sessionSecret).update(data).digest("base64url");
}

export function createSessionToken(user: string): string {
  const v = user === "guest" ? 0 : (findUser(user)?.sessionVersion ?? 0);
  const payload = Buffer.from(JSON.stringify({ user, exp: Date.now() + config.auth.sessionDays * 86_400_000, v })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: string | undefined): Session | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Session;
    if (typeof session.user !== "string" || typeof session.exp !== "number" || session.exp < Date.now()) return null;
    // An account that was removed can't keep using an old cookie.
    if (config.auth.mode === "accounts") {
      const user = findUser(session.user);
      if (!user || !isVerified(session.user)) return null;
      // Logged out everywhere, or the password changed since this cookie was made.
      if ((session.v ?? 0) !== (user.sessionVersion ?? 0)) return null;
    }
    if (config.auth.mode === "code" && session.user !== "guest") return null;
    return session;
  } catch {
    return null;
  }
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  // Over HTTPS in production, the cookie is never sent over plain HTTP.
  secure: config.isProduction || config.trustProxy,
  path: "/",
});

export function setSessionCookie(res: Response, user: string) {
  res.cookie(SESSION_COOKIE, createSessionToken(user), { ...cookieOptions(), maxAge: config.auth.sessionDays * 86_400_000 });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}

/** Reads the cookie (if any) and puts the session on req.session. */
export function loadSession(req: Request, _res: Response, next: NextFunction) {
  req.session = readSessionToken(readCookie(req, SESSION_COOKIE)) ?? undefined;
  next();
}

/** Blocks AI requests until the user has unlocked / logged in (when protection is on). */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (config.auth.mode === "off" || req.session) {
    next();
    return;
  }
  res.status(401).json({ error: { code: "AUTH_REQUIRED", message: "Please log in first." } });
}

// ---------- Access code ----------

/** Compares in constant time so the code can't be guessed by timing. */
export function checkAccessCode(given: string): boolean {
  if (!config.auth.accessCode) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(config.auth.accessCode).digest();
  return timingSafeEqual(a, b);
}

export function checkSignupCode(given: string | undefined): boolean {
  if (!config.auth.signupCode) return true;
  const a = createHash("sha256").update(given ?? "").digest();
  const b = createHash("sha256").update(config.auth.signupCode).digest();
  return timingSafeEqual(a, b);
}

// ---------- Accounts ----------

interface StoredUser {
  salt: string;
  hash: string;
  createdAt: string;
  /** Accounts made with an email: false until the emailed code is entered */
  verified?: boolean;
  /** Bumped to sign out every device */
  sessionVersion?: number;
}

interface UsersFile {
  users: Record<string, StoredUser>;
}

export const USERNAME_PATTERN = /^[a-z0-9_.-]{3,24}$/;

function usersPath() {
  return path.resolve(config.auth.usersFile);
}

let cache: UsersFile | null = null;

function loadUsers(): UsersFile {
  if (cache) return cache;
  try {
    cache = JSON.parse(fs.readFileSync(usersPath(), "utf8")) as UsersFile;
    if (!cache.users) cache = { users: {} };
  } catch {
    cache = { users: {} };
  }
  return cache;
}

function saveUsers(data: UsersFile) {
  const file = usersPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file);
  cache = data;
}

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString("hex");
}

export function findUser(username: string): StoredUser | undefined {
  return loadUsers().users[username.toLowerCase()];
}

export function listUsers(): string[] {
  return Object.keys(loadUsers().users).sort();
}

export const EMAIL_PATTERN = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;

/** The most common passwords, which attackers always try first. */
const COMMON_PASSWORDS = new Set([
  "12345678", "123456789", "1234567890", "password", "password1", "password123", "qwerty123", "qwertyuiop", "11111111",
  "00000000", "87654321", "iloveyou", "abcd1234", "abc12345", "welcome1", "admin123", "letmein1", "sunshine", "football",
  "baseball", "superman", "princess", "trustno1", "passw0rd", "1q2w3e4r", "zaq12wsx", "asdfghjk", "qwerty12", "monkey123",
  "dragon12", "master12", "computer", "whatever", "starwars", "internet", "michael1", "jennifer", "12341234", "11223344",
  "orbitai1", "orbit123", "nexusai1", "gemini123", "chatgpt1", "katasandi", "rahasia1", "bismillah", "indonesia",
]);

export function passwordProblem(password: string, name = ""): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 200) return "Password is too long.";
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower) || /^(.)\1+$/.test(password)) return "That password is too easy to guess. Try a longer, less common one.";
  const handle = name.toLowerCase().split("@")[0];
  if (handle.length >= 3 && lower.includes(handle)) return "Your password shouldn't contain your name or email.";
  return null;
}

// ---------- Too many wrong passwords: lock that account for a while ----------

const failures = new Map<string, { count: number; first: number; lockedUntil: number }>();
const FAIL_WINDOW = 15 * 60_000;
const MAX_FAILS = 8;

/** Minutes left on a lock, or 0. Works the same for names that don't exist (no hints). */
export function lockMinutes(username: string): number {
  const f = failures.get(username.trim().toLowerCase());
  if (!f || f.lockedUntil < Date.now()) return 0;
  return Math.ceil((f.lockedUntil - Date.now()) / 60_000);
}

export function recordLoginFailure(username: string) {
  const name = username.trim().toLowerCase();
  const now = Date.now();
  const f = failures.get(name);
  if (!f || now - f.first > FAIL_WINDOW) failures.set(name, { count: 1, first: now, lockedUntil: 0 });
  else {
    f.count++;
    if (f.count >= MAX_FAILS) f.lockedUntil = now + FAIL_WINDOW;
  }
  // Keep memory small.
  if (failures.size > 5000) for (const [k, v] of failures) if (now - v.first > FAIL_WINDOW) failures.delete(k);
}

export function clearLoginFailures(username: string) {
  failures.delete(username.trim().toLowerCase());
}

/** Signs this account out on every device (old cookies stop working). */
export function bumpSessionVersion(username: string) {
  const name = username.trim().toLowerCase();
  const data = loadUsers();
  const existing = data.users[name];
  if (!existing) return;
  saveUsers({ users: { ...data.users, [name]: { ...existing, sessionVersion: (existing.sessionVersion ?? 0) + 1 } } });
}

/** Accounts are named by a username (made by the owner) or an email address (sign-up). */
export function createUser(username: string, password: string, options: { verified?: boolean } = {}): { ok: true } | { ok: false; message: string } {
  const name = username.trim().toLowerCase();
  const isEmail = name.includes("@");
  if (isEmail ? !EMAIL_PATTERN.test(name) : !USERNAME_PATTERN.test(name))
    return { ok: false, message: isEmail ? "That email address doesn't look right." : "Username: 3 to 24 letters, numbers, dots, dashes or underscores." };
  const problem = passwordProblem(password, name);
  if (problem) return { ok: false, message: problem };
  const data = loadUsers();
  const existing = data.users[name];
  // An unconfirmed sign-up can be started again (the code goes to the same inbox anyway).
  if (existing && existing.verified !== false) return { ok: false, message: isEmail ? "There's already an account with that email. Try logging in." : "That username is taken." };
  const salt = randomBytes(16).toString("hex");
  const user: StoredUser = { salt, hash: hashPassword(password, salt), createdAt: new Date().toISOString() };
  if (options.verified === false) user.verified = false;
  saveUsers({ users: { ...data.users, [name]: user } });
  return { ok: true };
}

export function setPassword(username: string, password: string): { ok: true } | { ok: false; message: string } {
  const name = username.trim().toLowerCase();
  const data = loadUsers();
  const existing = data.users[name];
  if (!existing) return { ok: false, message: "No account with that email." };
  const problem = passwordProblem(password, name);
  if (problem) return { ok: false, message: problem };
  const salt = randomBytes(16).toString("hex");
  // A new password signs out every other device.
  saveUsers({ users: { ...data.users, [name]: { ...existing, salt, hash: hashPassword(password, salt), sessionVersion: (existing.sessionVersion ?? 0) + 1 } } });
  return { ok: true };
}

export function markVerified(username: string) {
  const name = username.trim().toLowerCase();
  const data = loadUsers();
  const existing = data.users[name];
  if (!existing) return;
  const { verified: _v, ...rest } = existing;
  saveUsers({ users: { ...data.users, [name]: rest } });
}

export function isVerified(username: string): boolean {
  return findUser(username)?.verified !== false;
}

// ---------- One-time email codes (sign-up and password reset) ----------

interface PendingCode {
  hash: string;
  expires: number;
  tries: number;
}

const codes = new Map<string, PendingCode>();
const CODE_MINUTES = 15;

/** Makes a new 6-digit code (replacing any older one) and returns it. */
export function issueCode(email: string, purpose: "verify" | "reset"): string {
  const code = String(randomBytes(4).readUInt32BE() % 1_000_000).padStart(6, "0");
  codes.set(`${purpose}:${email.toLowerCase()}`, {
    hash: createHash("sha256").update(code).digest("hex"),
    expires: Date.now() + CODE_MINUTES * 60_000,
    tries: 0,
  });
  return code;
}

/** Checks a code. Each code allows 5 tries and is used up when it matches. */
export function useCode(email: string, purpose: "verify" | "reset", code: string): boolean {
  const key = `${purpose}:${email.toLowerCase()}`;
  const pending = codes.get(key);
  if (!pending || pending.expires < Date.now() || pending.tries >= 5) {
    codes.delete(key);
    return false;
  }
  pending.tries++;
  const a = Buffer.from(createHash("sha256").update(code.trim()).digest("hex"));
  const b = Buffer.from(pending.hash);
  if (!timingSafeEqual(a, b)) return false;
  codes.delete(key);
  return true;
}

export function removeUser(username: string): boolean {
  const data = loadUsers();
  const name = username.trim().toLowerCase();
  if (!data.users[name]) return false;
  const { [name]: _removed, ...rest } = data.users;
  saveUsers({ users: rest });
  return true;
}

// A fixed fake user, so a wrong username takes as long as a wrong password.
const DUMMY: StoredUser = { salt: "0".repeat(32), hash: "0".repeat(128), createdAt: "" };

export function verifyUser(username: string, password: string): string | null {
  const name = username.trim().toLowerCase();
  const user = findUser(name) ?? DUMMY;
  const actual = Buffer.from(hashPassword(password, user.salt), "hex");
  const expected = Buffer.from(user.hash, "hex");
  const match = actual.length === expected.length && timingSafeEqual(actual, expected);
  return match && user !== DUMMY ? name : null;
}
