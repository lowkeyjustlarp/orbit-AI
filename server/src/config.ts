// Loads and validates server configuration from environment variables.
// The .env file is read here (Node >= 20.12 has process.loadEnvFile built in).

try {
  process.loadEnvFile(".env");
} catch {
  // No .env file: fall back to real environment variables (normal in production).
}

// On Vercel only /tmp is writable (and it is temporary).
const dataDir = process.env.VERCEL ? "/tmp/orbit-data" : "data";

function readInt(name: string, fallback: number): number {
  const raw = process.env[name];
  const value = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

const apiKey = (process.env.GEMINI_API_KEY ?? "").trim();
const defaultModel = (process.env.GEMINI_MODEL ?? "gemini-3.8-flash").trim();
const assistModel = (process.env.GEMINI_ASSIST_MODEL ?? "").trim() || defaultModel;
const imageModel = (process.env.GEMINI_IMAGE_MODEL ?? "gemini-3.1-flash-lite-image").trim();

const allowedModels = Array.from(
  new Set(
    [defaultModel, ...(process.env.GEMINI_ALLOWED_MODELS ?? "").split(",")]
      .map((m) => m.trim())
      .filter(Boolean),
  ),
);

import { randomBytes } from "node:crypto";

function readNonNegative(name: string, fallback: number): number {
  const raw = process.env[name];
  const value = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

const accessCode = (process.env.ACCESS_CODE ?? "").trim();
const rawAuthMode = (process.env.AUTH_MODE ?? "").trim().toLowerCase();
/** off = anyone can chat, code = one shared access code, accounts = username + password */
if (rawAuthMode && !["off", "code", "accounts"].includes(rawAuthMode)) {
  // Fail closed: a typo must never silently turn protection off.
  console.error(`[orbit] AUTH_MODE="${rawAuthMode}" is not valid. Use off, code or accounts. Refusing to start.`);
  process.exit(1);
}
const authMode: "off" | "code" | "accounts" =
  rawAuthMode === "accounts" ? "accounts" : rawAuthMode === "code" || (!rawAuthMode && accessCode) ? "code" : "off";
const sessionSecretFromEnv = (process.env.SESSION_SECRET ?? "").trim();

export const config = {
  apiKey,
  /** True when a real-looking key is present (never expose the key itself). */
  hasApiKey: apiKey.length > 0 && apiKey !== "your_api_key_here",
  defaultModel,
  /** Model for small helper tasks (chat titles, follow-up suggestions). */
  assistModel,
  allowedModels,
  /** Model for "/image" picture generation. Set GEMINI_IMAGE_ENABLED=false to turn it off. */
  imageModel,
  imageEnabled: process.env.GEMINI_IMAGE_ENABLED !== "false",
  /** Only for automated tests against a fake Gemini server. Leave empty in real use. */
  geminiBaseUrl: (process.env.GEMINI_BASE_URL ?? "").trim() || undefined,
  port: readInt("PORT", 8787),
  clientOrigin: (process.env.CLIENT_ORIGIN ?? "http://localhost:5173").trim(),
  rateLimitPerMinute: readInt("RATE_LIMIT_PER_MINUTE", 30),
  serveClient: process.env.SERVE_CLIENT === "true",
  /** Set when running behind a hosting proxy (Render, Railway, Nginx) so rate limiting sees real client IPs. */
  trustProxy: process.env.TRUST_PROXY === "true",
  isProduction: process.env.NODE_ENV === "production",

  /** Who may use the AI (see the README section "Protecting your API key"). */
  auth: {
    mode: authMode,
    accessCode,
    /** Accounts mode: can people create their own account from the login screen? */
    allowSignup: process.env.ALLOW_SIGNUP === "true",
    /** Optional invite code people must type to sign up */
    signupCode: (process.env.SIGNUP_CODE ?? "").trim(),
    /** Signs login cookies. If empty, a random one is made at startup (everyone is logged out on restart). */
    sessionSecret: sessionSecretFromEnv || randomBytes(32).toString("hex"),
    sessionSecretIsRandom: !sessionSecretFromEnv,
    sessionDays: readInt("SESSION_DAYS", 30),
    usersFile: (process.env.USERS_FILE ?? `${dataDir}/users.json`).trim(),
    /** Only these email domains may sign up, e.g. "gmail.com,school.sch.id" (empty = any) */
    allowedEmailDomains: (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
      .split(",")
      .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
      .filter(Boolean),
  },

  /** Email (SMTP) for sign-up codes and password resets. Optional. */
  mail: {
    host: (process.env.SMTP_HOST ?? "").trim(),
    port: readInt("SMTP_PORT", 465),
    user: (process.env.SMTP_USER ?? "").trim(),
    pass: (process.env.SMTP_PASS ?? "").trim(),
    from: (process.env.MAIL_FROM ?? process.env.SMTP_USER ?? "").trim(),
    /** Only for automated tests: "fake-send" emails without a real SMTP server */
    testMode: process.env.SMTP_HOST === "test",
    get enabled(): boolean {
      return !!this.host && (this.testMode || !!this.from);
    },
  },

  /** Daily limits (0 = no limit). Per account, or per IP address when there are no accounts. */
  daily: {
    chatPerUser: readNonNegative("DAILY_CHAT_LIMIT", 0),
    imagePerUser: readNonNegative("DAILY_IMAGE_LIMIT", 0),
    /** All users together: protects your budget even if many people use the app */
    chatTotal: readNonNegative("DAILY_TOTAL_LIMIT", 0),
    imageTotal: readNonNegative("DAILY_TOTAL_IMAGE_LIMIT", 0),
    quotaFile: (process.env.QUOTA_FILE ?? `${dataDir}/quota.json`).trim(),
  },

  /** Request limits. The client mirrors these values (see GET /api/config). */
  limits: {
    maxMessageChars: 12_000,
    maxMessages: 60,
    maxTotalChars: 120_000,
    maxCustomInstructionChars: 4_000,
    /** Attachments (images, PDFs, text files) */
    maxAttachmentsPerMessage: 4,
    maxAttachmentBytes: 7 * 1024 * 1024,
    maxTextAttachmentBytes: 1024 * 1024,
    maxRequestAttachmentBytes: 18 * 1024 * 1024,
    maxImagePromptChars: 2_000,
  },
} as const;
