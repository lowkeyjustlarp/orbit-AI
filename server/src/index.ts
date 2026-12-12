import app from "./app.js";
import { config } from "./config.js";

app.listen(config.port, () => {
  console.log(`\n  Orbit AI server running at http://localhost:${config.port}`);
  console.log(`  Default model: ${config.defaultModel}`);
  console.log(`  Allowed CORS origin: ${config.clientOrigin}`);
  console.log(`  Protection: ${config.auth.mode === "off" ? "off (anyone can chat)" : config.auth.mode === "code" ? "access code" : "accounts"}`);
  if (config.auth.mode === "code" && !config.auth.accessCode) console.warn("  WARNING: AUTH_MODE=code but ACCESS_CODE is empty. Nobody can unlock the app.");
  if (!config.auth.sessionSecretIsRandom && config.auth.sessionSecret.length < 32)
    console.warn("  WARNING: SESSION_SECRET is short. Use at least 32 random characters.");
  if (config.auth.mode === "off" && (config.isProduction || config.serveClient))
    console.warn("  WARNING: AUTH_MODE=off. Anyone who can open this site can use your Gemini key. Set AUTH_MODE=code or accounts.");
  if (config.auth.mode !== "off" && config.auth.sessionSecretIsRandom)
    console.warn("  NOTE: SESSION_SECRET is not set, so everyone is logged out when the server restarts.");
  if (config.auth.mode === "accounts")
    console.log(`  Sign-up: ${config.auth.allowSignup ? "open" : "closed"}${config.auth.allowSignup ? (config.mail.enabled ? " (email codes on)" : " (no email check: SMTP not set)") : ""}`);
  if (config.daily.chatPerUser || config.daily.chatTotal)
    console.log(`  Daily limits: ${config.daily.chatPerUser || "∞"} messages per user, ${config.daily.chatTotal || "∞"} total`);
  if (!config.hasApiKey) {
    console.warn("  WARNING: GEMINI_API_KEY is not set. Copy .env.example to .env and add your key.\n");
  }
});
