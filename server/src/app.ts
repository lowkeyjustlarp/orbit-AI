import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { chatRouter } from "./routes/chat.js";
import { metaRouter } from "./routes/meta.js";
import { assistRouter } from "./routes/assist.js";
import { imageRouter } from "./routes/image.js";
import { authRouter } from "./routes/auth.js";
import { loadSession, requireAuth } from "./lib/auth.js";
import { dailyLimit } from "./lib/quota.js";
import { csrfGuard, securityHeaders } from "./lib/security.js";

/** The Express app (no port). index.ts runs it locally; api/index.ts runs it on Vercel. */
const app = express();
app.disable("x-powered-by");
if (config.trustProxy) app.set("trust proxy", 1);

// Only the configured frontend may call this API from a browser.
app.use(cors({ origin: config.clientOrigin, methods: ["GET", "POST"], credentials: true }));

// Reject very large bodies early (validation enforces finer limits).
// Chat requests may carry images/PDFs, so they get a bigger limit.
app.use("/api/chat", express.json({ limit: "26mb" }));
app.use(express.json({ limit: "1mb" }));

// Security headers (CSP, HSTS, no framing) and cross-site request protection.
app.use(securityHeaders);
app.use("/api", csrfGuard);

const chatLimiter = rateLimit({
  windowMs: 60_000,
  limit: config.rateLimitPerMinute,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { code: "RATE_LIMITED", message: "Too many requests. Please wait a moment and try again." } },
});

// Titles and follow-up suggestions get their own, separate limit.
const assistLimiter = rateLimit({
  windowMs: 60_000,
  limit: config.rateLimitPerMinute * 2,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { code: "RATE_LIMITED", message: "Too many requests." } },
});

// Pictures are slower and cost more, so they get a smaller limit.
const imageLimiter = rateLimit({
  windowMs: 60_000,
  limit: Math.max(3, Math.floor(config.rateLimitPerMinute / 3)),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { code: "RATE_LIMITED", message: "Too many pictures at once. Please wait a moment." } },
});

// Login tries are limited hard, so codes and passwords can't be guessed quickly.
const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: { code: "RATE_LIMITED", message: "Too many tries. Please wait 15 minutes." } },
});

app.use(loadSession);
app.use("/api", metaRouter);
app.use(["/api/auth/unlock", "/api/auth/login", "/api/auth/signup", "/api/auth/verify", "/api/auth/reset"], authLimiter);
// Sending emails is limited separately (successful requests count too, so inboxes can't be spammed).
const emailLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 6,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { code: "RATE_LIMITED", message: "Too many emails. Please wait a while." } },
});
app.use(["/api/auth/signup", "/api/auth/resend", "/api/auth/forgot"], emailLimiter);
app.use("/api", authRouter);

// Everything that calls Gemini needs a login (when protection is on) and counts toward daily limits.
app.use(["/api/chat", "/api/assist", "/api/image"], requireAuth);
app.use("/api/image", imageLimiter, dailyLimit("image"));
app.use("/api/chat", chatLimiter, dailyLimit("chat"));
app.use("/api/assist", assistLimiter);
app.use("/api", chatRouter);
app.use("/api", assistRouter);
app.use("/api", imageRouter);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: { code: "BAD_REQUEST", message: "Unknown API endpoint." } });
});

// Optional: serve the built React app from ../client/dist (production).
if (config.serveClient) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = path.resolve(here, "../../client/dist");
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(clientDist, "index.html")));
  } else {
    console.warn(`[nexus] SERVE_CLIENT=true but ${clientDist} was not found. Run "npm run build" in client/ first.`);
  }
}

// Final error handler: never leak stack traces.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const isJsonError = err instanceof SyntaxError || (err as { type?: string })?.type === "entity.too.large";
  if (isJsonError) {
    res.status(400).json({ error: { code: "BAD_REQUEST", message: "Request body is invalid or too large." } });
    return;
  }
  console.error("[nexus] Unhandled error:", err instanceof Error ? err.message : err);
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Internal server error." } });
});

// Refuse unsafe setups in production instead of quietly running them.
if (config.isProduction && config.auth.mode !== "off" && config.auth.sessionSecretIsRandom) {
  console.error("[orbit] SESSION_SECRET must be set in production (a long random value). Refusing to start.");
  process.exit(1);
}

export default app;
