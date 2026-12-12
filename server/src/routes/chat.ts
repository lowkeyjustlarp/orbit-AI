import { Router, type Request, type Response } from "express";
import { config } from "../config.js";
import { chatRequestSchema } from "../lib/validation.js";
import { streamChat } from "../lib/gemini.js";
import { toPublicError } from "../lib/errors.js";

export const chatRouter = Router();

/**
 * POST /api/chat
 * Body: { messages: {role, content, attachments?}[], mode, personality?, style?, language?, webSearch?, model?, customInstructions? }
 *
 * Response: newline-delimited JSON (one JSON object per line):
 *   {"type":"delta","text":"..."}       (many)
 *   {"type":"done","model":"...","usage":{...},"grounding":{sources,queries,searchSuggestionsHtml}}
 *   {"type":"error","code":"...","message":"..."}   (if it fails mid-stream)
 * Errors that happen before streaming starts are returned as normal JSON
 * with an HTTP error status: { error: { code, message } }.
 */
chatRouter.post("/chat", async (req: Request, res: Response) => {
  if (!config.hasApiKey) {
    res.status(500).json({
      error: { code: "MISSING_API_KEY", message: "The server has no Gemini API key. Add GEMINI_API_KEY to server/.env and restart." },
    });
    return;
  }

  const parsed = chatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid request.";
    res.status(400).json({ error: { code: "BAD_REQUEST", message } });
    return;
  }

  // Abort the Gemini request if the user presses Stop or closes the tab.
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableFinished) controller.abort();
  });

  let started = false;
  try {
    for await (const event of streamChat(parsed.data, controller.signal)) {
      if (!started) {
        res.status(200);
        res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("X-Accel-Buffering", "no");
        res.flushHeaders();
        started = true;
      }
      res.write(JSON.stringify(event) + "\n");
    }
    res.end();
  } catch (err) {
    if (controller.signal.aborted) {
      // Client stopped the request; nothing more to send.
      if (!res.writableEnded) res.end();
      return;
    }
    const publicError = toPublicError(err);
    // Log only the error type/status, never the conversation contents.
    console.error(`[chat] ${publicError.code}:`, err instanceof Error ? err.message.slice(0, 300) : "unknown error");

    if (!started) {
      res.status(publicError.status).json({ error: { code: publicError.code, message: publicError.message } });
    } else {
      res.write(JSON.stringify({ type: "error", code: publicError.code, message: publicError.message }) + "\n");
      res.end();
    }
  }
});
