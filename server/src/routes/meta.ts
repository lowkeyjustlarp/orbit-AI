import { Router } from "express";
import { config } from "../config.js";

export const metaRouter = Router();

/** GET /api/health - is the server running and configured? */
metaRouter.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    apiKeyConfigured: config.hasApiKey,
    time: new Date().toISOString(),
  });
});

/** GET /api/config - public, non-secret settings the frontend needs. */
metaRouter.get("/config", (_req, res) => {
  res.json({
    defaultModel: config.defaultModel,
    allowedModels: config.allowedModels,
    imageEnabled: config.imageEnabled,
    limits: config.limits,
  });
});
