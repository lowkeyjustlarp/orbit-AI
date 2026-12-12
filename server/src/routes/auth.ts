import { Router, type Response } from "express";
import { z } from "zod";
import { config } from "../config.js";
import {
  EMAIL_PATTERN,
  bumpSessionVersion,
  checkAccessCode,
  clearLoginFailures,
  lockMinutes,
  recordLoginFailure,
  checkSignupCode,
  clearSessionCookie,
  createUser,
  findUser,
  isVerified,
  issueCode,
  markVerified,
  passwordProblem,
  setPassword,
  setSessionCookie,
  useCode,
  verifyUser,
} from "../lib/auth.js";
import { sendCodeEmail } from "../lib/mail.js";
import { usageFor } from "../lib/quota.js";

export const authRouter = Router();

const codeSchema = z.object({ code: z.string().min(1).max(200) });
const loginSchema = z.object({ username: z.string().min(1).max(254), password: z.string().min(1).max(200) });
const signupSchema = z.object({ email: z.string().trim().min(3).max(254), password: z.string().min(1).max(200), inviteCode: z.string().max(200).optional() });
const emailSchema = z.object({ email: z.string().trim().min(3).max(254) });
const verifySchema = emailSchema.extend({ code: z.string().trim().min(4).max(10) });
const resetSchema = verifySchema.extend({ password: z.string().min(1).max(200) });

const badRequest = { error: { code: "BAD_REQUEST", message: "Invalid request." } };
const fail = (res: Response, status: number, code: string, message: string) => res.status(status).json({ error: { code, message } });

/** Sign-up needs a confirmed email only when the server can send emails. */
const verifyEmails = () => config.mail.enabled;

function emailAllowed(email: string): boolean {
  const domains = config.auth.allowedEmailDomains;
  if (domains.length === 0) return true;
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  return domains.includes(domain);
}

/** GET /api/auth/me - is protection on, and who am I? */
authRouter.get("/auth/me", (req, res) => {
  res.json({
    mode: config.auth.mode,
    user: req.session?.user ?? null,
    signupAllowed: config.auth.mode === "accounts" && config.auth.allowSignup,
    inviteRequired: config.auth.mode === "accounts" && config.auth.allowSignup && !!config.auth.signupCode,
    /** Can the server email codes (sign-up confirmation, forgot password)? */
    emailEnabled: config.auth.mode === "accounts" && config.mail.enabled,
    usage: usageFor(req),
  });
});

/** POST /api/auth/unlock { code } - access code mode */
authRouter.post("/auth/unlock", (req, res) => {
  if (config.auth.mode !== "code") return void res.status(400).json(badRequest);
  const parsed = codeSchema.safeParse(req.body);
  if (!parsed.success || !checkAccessCode(parsed.data.code)) return void fail(res, 401, "WRONG_CODE", "That access code isn't right.");
  setSessionCookie(res, "guest");
  res.json({ user: "guest" });
});

/** POST /api/auth/login { username (or email), password } - accounts mode */
authRouter.post("/auth/login", (req, res) => {
  if (config.auth.mode !== "accounts") return void res.status(400).json(badRequest);
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return void res.status(400).json(badRequest);
  const locked = lockMinutes(parsed.data.username);
  if (locked) return void fail(res, 429, "LOCKED", `Too many wrong passwords for this account. Try again in ${locked} min.`);
  const user = verifyUser(parsed.data.username, parsed.data.password);
  // Same message for a wrong name or password, so accounts can't be discovered.
  if (!user) {
    recordLoginFailure(parsed.data.username);
    return void fail(res, 401, "WRONG_LOGIN", "Wrong email/username or password.");
  }
  clearLoginFailures(parsed.data.username);
  if (!isVerified(user)) {
    // Right password but the email isn't confirmed yet: send a fresh code.
    if (verifyEmails()) void sendCodeEmail(user, issueCode(user, "verify"), "verify");
    return void fail(res, 403, "NOT_VERIFIED", "Please confirm your email first. We just sent you a new code.");
  }
  setSessionCookie(res, user);
  res.json({ user });
});

/** POST /api/auth/signup { email, password, inviteCode? } */
authRouter.post("/auth/signup", async (req, res) => {
  if (config.auth.mode !== "accounts" || !config.auth.allowSignup) return void fail(res, 403, "SIGNUP_CLOSED", "Sign-up is closed. Ask the owner for an account.");
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) return void res.status(400).json(badRequest);
  const email = parsed.data.email.toLowerCase();
  if (!EMAIL_PATTERN.test(email)) return void fail(res, 400, "BAD_REQUEST", "That email address doesn't look right.");
  if (!emailAllowed(email)) return void fail(res, 403, "EMAIL_NOT_ALLOWED", `Sign-up is only open for: ${config.auth.allowedEmailDomains.map((d) => "@" + d).join(", ")}`);
  if (!checkSignupCode(parsed.data.inviteCode)) return void fail(res, 401, "WRONG_CODE", "That invite code isn't right.");

  const needsVerify = verifyEmails();
  const result = createUser(email, parsed.data.password, { verified: needsVerify ? false : undefined });
  if (!result.ok) return void fail(res, 400, "BAD_REQUEST", result.message);

  if (needsVerify) {
    const sent = await sendCodeEmail(email, issueCode(email, "verify"), "verify");
    if (!sent) return void fail(res, 502, "EMAIL_FAILED", "Couldn't send the confirmation email. Please try again later.");
    return void res.json({ needsVerify: true, email });
  }
  setSessionCookie(res, email);
  res.json({ user: email });
});

/** POST /api/auth/verify { email, code } - confirms the email and logs in */
authRouter.post("/auth/verify", (req, res) => {
  const parsed = verifySchema.safeParse(req.body);
  if (!parsed.success) return void res.status(400).json(badRequest);
  const email = parsed.data.email.toLowerCase();
  if (!findUser(email) || !useCode(email, "verify", parsed.data.code)) return void fail(res, 401, "WRONG_CODE", "That code isn't right or has expired.");
  markVerified(email);
  setSessionCookie(res, email);
  res.json({ user: email });
});

/** POST /api/auth/resend { email } - sends a new confirmation code */
authRouter.post("/auth/resend", async (req, res) => {
  const parsed = emailSchema.safeParse(req.body);
  if (!parsed.success) return void res.status(400).json(badRequest);
  const email = parsed.data.email.toLowerCase();
  if (verifyEmails() && findUser(email) && !isVerified(email)) await sendCodeEmail(email, issueCode(email, "verify"), "verify");
  // Always the same answer, so this can't be used to find out who has an account.
  res.json({ ok: true });
});

/** POST /api/auth/forgot { email } - emails a password reset code */
authRouter.post("/auth/forgot", async (req, res) => {
  if (!verifyEmails()) return void fail(res, 400, "EMAIL_DISABLED", "Password reset by email isn't set up on this server. Ask the owner.");
  const parsed = emailSchema.safeParse(req.body);
  if (!parsed.success) return void res.status(400).json(badRequest);
  const email = parsed.data.email.toLowerCase();
  if (findUser(email)) await sendCodeEmail(email, issueCode(email, "reset"), "reset");
  res.json({ ok: true });
});

/** POST /api/auth/reset { email, code, password } - sets a new password and logs in */
authRouter.post("/auth/reset", (req, res) => {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) return void res.status(400).json(badRequest);
  const email = parsed.data.email.toLowerCase();
  // Check the new password before using up the code.
  const weak = passwordProblem(parsed.data.password, email);
  if (weak) return void fail(res, 400, "BAD_REQUEST", weak);
  if (!findUser(email) || !useCode(email, "reset", parsed.data.code)) return void fail(res, 401, "WRONG_CODE", "That code isn't right or has expired.");
  const result = setPassword(email, parsed.data.password);
  if (!result.ok) return void fail(res, 400, "BAD_REQUEST", result.message);
  markVerified(email); // getting the code proves they own the inbox
  setSessionCookie(res, email);
  res.json({ user: email });
});

/** POST /api/auth/logout-all - signs this account out on every device */
authRouter.post("/auth/logout-all", (req, res) => {
  if (config.auth.mode !== "accounts" || !req.session) return void fail(res, 401, "AUTH_REQUIRED", "Please log in first.");
  bumpSessionVersion(req.session.user);
  clearSessionCookie(res);
  res.json({ ok: true });
});

/** POST /api/auth/logout */
authRouter.post("/auth/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});
