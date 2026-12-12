import { Router } from "express";
import { config } from "../config.js";
import { imageRequestSchema } from "../lib/validation.js";
import { generateImage } from "../lib/gemini.js";
import { toPublicError } from "../lib/errors.js";

export const imageRouter = Router();

/**
 * POST /api/image
 * Body: { prompt: string, aspectRatio?: "1:1" | "16:9" | "9:16" | "4:3" | "3:4" }
 * Response: { image: { mimeType, data (base64) }, text? }
 */
imageRouter.post("/image", async (req, res) => {
  if (!config.hasApiKey) {
    res.status(500).json({ error: { code: "MISSING_API_KEY", message: "The server has no Gemini API key." } });
    return;
  }
  if (!config.imageEnabled) {
    res.status(403).json({ error: { code: "IMAGE_DISABLED", message: "Image generation is turned off on this server." } });
    return;
  }
  const parsed = imageRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: "BAD_REQUEST", message: parsed.error.issues[0]?.message ?? "Invalid request." } });
    return;
  }
  try {
    const result = await generateImage(parsed.data);
    if (!result) {
      res.status(422).json({ error: { code: "NO_IMAGE", message: "Gemini didn't return a picture for that prompt. Try describing it differently." } });
      return;
    }
    res.json({ image: { mimeType: result.mimeType, data: result.data }, text: result.text });
  } catch (err) {
    const publicError = toPublicError(err);
    console.error(`[image] ${publicError.code}`);
    res.status(publicError.status).json({ error: { code: publicError.code, message: publicError.message } });
  }
});
