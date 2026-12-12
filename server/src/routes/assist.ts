import { Router } from "express";
import { config } from "../config.js";
import { assistRequestSchema } from "../lib/validation.js";
import { runAssist } from "../lib/gemini.js";
import { toPublicError } from "../lib/errors.js";

export const assistRouter = Router();

/**
 * POST /api/assist
 * Body: { task: "title" | "followups", messages: {role, content}[], language? }
 * Response: { title } or { followups: string[] }
 * Used for automatic chat titles and suggested follow-up questions.
 */
assistRouter.post("/assist", async (req, res) => {
  if (!config.hasApiKey) {
    res.status(500).json({ error: { code: "MISSING_API_KEY", message: "The server has no Gemini API key." } });
    return;
  }
  const parsed = assistRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "BAD_REQUEST", message: parsed.error.issues[0]?.message ?? "Invalid request." } });
    return;
  }
  try {
    res.json(await runAssist(parsed.data));
  } catch (err) {
    const publicError = toPublicError(err);
    console.error(`[assist] ${publicError.code}`);
    res.status(publicError.status).json({ error: { code: publicError.code, message: publicError.message } });
  }
});
