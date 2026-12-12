import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";

// Extra protection for the server and the web page:
// - Security headers (Content Security Policy, HSTS, no framing, limited browser features)
// - CSRF protection: API calls must be JSON and come from the app's own address

/** The app page: only loads code from itself (plus the Python runtime from jsDelivr). */
const APP_CSP = [
  "default-src 'self'",
  // Pyodide (Run Python) is loaded from jsDelivr and needs WebAssembly.
  "script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net",
  "worker-src 'self' blob:",
  "connect-src 'self' https://cdn.jsdelivr.net",
  // Pictures in replies and Google search suggestions come from many sites.
  "img-src 'self' data: blob: https:",
  // React and the themes set inline styles.
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "media-src 'self' data: blob:",
  // Only our own sandbox page may be framed (code preview).
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
].join("; ");

/** The code-preview sandbox: runs any code, but it's locked in an iframe with no access to the app. */
const SANDBOX_CSP = "default-src * data: blob: 'unsafe-inline' 'unsafe-eval'; frame-ancestors 'self'";

export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  // Microphone is only for voice input; nothing else gets device access.
  res.setHeader("Permissions-Policy", "microphone=(self), camera=(), geolocation=(), payment=(), usb=(), interest-cohort=()");
  if (config.isProduction || config.trustProxy) res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");

  if (req.path === "/sandbox.html") {
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Content-Security-Policy", SANDBOX_CSP);
  } else if (req.path.startsWith("/api")) {
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    res.setHeader("Cache-Control", "no-store");
  } else {
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Content-Security-Policy", APP_CSP);
  }
  next();
}

function allowedOrigin(req: Request, origin: string): boolean {
  if (origin === config.clientOrigin) return true;
  // Same address as the server itself (single-server deployment with SERVE_CLIENT).
  const host = req.get("host");
  try {
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Blocks cross-site requests (CSRF): other websites can't make your browser
 * log in, chat or spend your quota. Every POST must be JSON, and if the browser
 * says where the request came from, it must be this app.
 */
export function csrfGuard(req: Request, res: Response, next: NextFunction) {
  if (req.method !== "POST") {
    next();
    return;
  }
  const origin = req.get("origin");
  if (origin && !allowedOrigin(req, origin)) {
    res.status(403).json({ error: { code: "FORBIDDEN", message: "Requests from other websites are not allowed." } });
    return;
  }
  const site = req.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "same-site" && site !== "none" && !(origin && allowedOrigin(req, origin))) {
    res.status(403).json({ error: { code: "FORBIDDEN", message: "Requests from other websites are not allowed." } });
    return;
  }
  if (!req.is("application/json")) {
    res.status(415).json({ error: { code: "BAD_REQUEST", message: "Requests must be JSON." } });
    return;
  }
  next();
}
