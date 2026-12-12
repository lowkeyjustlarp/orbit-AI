// Vercel Function: every /api/* request is sent here (see vercel.json rewrites).
import type { IncomingMessage, ServerResponse } from "node:http";
import app from "../src/app.js";

export default function handler(req: IncomingMessage, res: ServerResponse) {
  // After the rewrite, Vercel may hand us "/api?path=chat" instead of "/api/chat".
  // Put the original path back so Express routes it normally.
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname === "/api" && url.searchParams.has("path")) {
    const sub = url.searchParams.get("path") ?? "";
    url.searchParams.delete("path");
    req.url = `/api/${sub}${url.search}`;
  }
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
