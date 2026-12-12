import { useState } from "react";
import { ArrowLeft, Check, Copy, KeyRound, Loader2, LogIn, MailCheck, MessageCircle, UserPlus } from "lucide-react";
import { ChatError, forgotPassword, logIn, resendCode, resetPassword, signUp, unlockWithCode, verifyEmail, type AuthInfo } from "../lib/api";
import type { PersonalityId } from "../types";
import { getPersonality } from "../lib/appearance";
import { Logo } from "./Logo";
import { Mascot, type MascotMood } from "./Mascot";
import { cn } from "../lib/utils";
import { ACCESS_CONTACT } from "../lib/contact";

interface Props {
  auth: AuthInfo;
  personality: PersonalityId;
  onDone: () => void;
}

type Step = "login" | "signup" | "verify" | "forgot" | "reset";

/** Shown before the app when the server owner turned on an access code or accounts. */
export function LoginScreen({ auth, personality, onDone }: Props) {
  const helper = getPersonality(personality);
  const [step, setStep] = useState<Step>("login");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [invite, setInvite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [mood, setMood] = useState<MascotMood>(null);
  const [hops, setHops] = useState(0);
  const [copied, setCopied] = useState(false);

  const copyHandle = async () => {
    try {
      await navigator.clipboard.writeText(ACCESS_CONTACT.handle);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const go = (next: Step) => {
    setStep(next);
    setError(null);
    setInfo(null);
    setCode("");
  };

  const success = () => {
    setMood("happy");
    setHops((h) => h + 1);
    setTimeout(onDone, 450);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (auth.mode === "code") {
        await unlockWithCode(code.trim());
        success();
      } else if (step === "login") {
        await logIn(email.trim(), password);
        success();
      } else if (step === "signup") {
        const r = await signUp(email.trim(), password, auth.inviteRequired ? invite.trim() : undefined);
        if (r.needsVerify) {
          go("verify");
          setInfo(`We sent a 6-digit code to ${email.trim()}. Check your inbox (and spam).`);
        } else success();
      } else if (step === "verify") {
        await verifyEmail(email.trim(), code.trim());
        success();
      } else if (step === "forgot") {
        await forgotPassword(email.trim());
        go("reset");
        setInfo(`If ${email.trim()} has an account, a reset code is on its way.`);
      } else if (step === "reset") {
        await resetPassword(email.trim(), code.trim(), password);
        success();
      }
    } catch (err) {
      if (err instanceof ChatError && err.code === "NOT_VERIFIED") {
        go("verify");
        setInfo(err.message);
      } else {
        setError(err instanceof ChatError ? err.message : "Something went wrong. Try again.");
        setMood("sad");
        setTimeout(() => setMood(null), 2500);
      }
    } finally {
      setBusy(false);
    }
  };

  const input = "w-full rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-sm outline-none transition focus:border-accent";
  const greeting =
    auth.mode === "code"
      ? `Hi! I'm ${helper.helper}. This Orbit is private. Got the access code?`
      : step === "login"
        ? `Welcome back! I'm ${helper.helper}. Log in and let's chat.`
        : step === "signup"
          ? "New here? Make an account and I'll be your helper!"
          : step === "verify"
            ? "Almost there! Type the code from your email."
            : step === "forgot"
              ? "Forgot your password? No worries, I'll email you a code."
              : "Type the code from your email and pick a new password.";

  const canSubmit =
    auth.mode === "code"
      ? !!code.trim()
      : step === "login" || step === "signup"
        ? !!email.trim() && !!password
        : step === "verify"
          ? code.trim().length >= 6
          : step === "forgot"
            ? !!email.trim()
            : code.trim().length >= 6 && password.length > 0;

  const buttonLabel =
    auth.mode === "code"
      ? "Unlock"
      : { login: "Log in", signup: "Create account", verify: "Confirm email", forgot: "Send reset code", reset: "Save new password" }[step];
  const ButtonIcon = auth.mode === "code" ? KeyRound : step === "login" ? LogIn : step === "signup" ? UserPlus : MailCheck;

  return (
    <div className="nx-backdrop fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto p-4" data-testid="login-screen">
      <div className="animate-fade-up w-full max-w-sm">
        <div className="mb-4 flex justify-center">
          <Logo />
        </div>
        <div className="rounded-3xl border border-line bg-surface/90 p-6 shadow-2xl backdrop-blur">
          <div className="mb-4 flex flex-col items-center text-center">
            <p className={cn("relative mb-2 rounded-2xl rounded-bl-md border px-3.5 py-2 text-sm", error ? "border-danger/40 bg-danger/10" : "border-accent/25 bg-surface-2/70")} data-testid="login-message">
              {error ?? info ?? greeting}
            </p>
            <Mascot personality={personality} mood={mood} state={busy ? "thinking" : "idle"} bounceKey={hops} className="size-24" />
          </div>

          {auth.mode === "accounts" && auth.signupAllowed && (step === "login" || step === "signup") && (
            <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-surface-2/70 p-1 text-sm">
              {(["login", "signup"] as const).map((t) => (
                <button key={t} type="button" onClick={() => go(t)} className={cn("rounded-lg py-1.5 transition", step === t ? "bg-surface font-medium text-fg shadow" : "text-muted hover:text-fg")}>
                  {t === "login" ? "Log in" : "Sign up"}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={submit} className="space-y-3">
            {auth.mode === "code" ? (
              <input type="password" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Access code" aria-label="Access code" autoFocus autoComplete="current-password" maxLength={200} className={input} />
            ) : (
              <>
                {(step === "login" || step === "signup" || step === "forgot") && (
                  <input
                    type={step === "login" ? "text" : "email"}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={step === "login" ? "Email or username" : "Email"}
                    aria-label="Email"
                    autoFocus
                    autoComplete={step === "login" ? "username" : "email"}
                    maxLength={254}
                    className={input}
                  />
                )}
                {(step === "verify" || step === "reset") && (
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="6-digit code"
                    aria-label="Code from email"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    className={cn(input, "text-center font-mono text-lg tracking-[0.4em]")}
                  />
                )}
                {(step === "login" || step === "signup" || step === "reset") && (
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={step === "login" ? "Password" : step === "reset" ? "New password (8+ characters)" : "Password (8+ characters)"}
                    aria-label="Password"
                    autoComplete={step === "login" ? "current-password" : "new-password"}
                    maxLength={200}
                    className={input}
                  />
                )}
                {step === "signup" && auth.inviteRequired && (
                  <input value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="Invite code" aria-label="Invite code" maxLength={200} className={input} />
                )}
              </>
            )}
            <button
              type="submit"
              disabled={busy || !canSubmit}
              className="text-on-accent flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-2.5 text-sm font-semibold transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ButtonIcon className="size-4" />}
              {buttonLabel}
            </button>
          </form>

          {auth.mode === "code" && ACCESS_CONTACT.handle && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-2/50 px-3 py-2 text-xs" data-testid="access-hint">
              <span className="flex min-w-0 items-center gap-2 text-muted">
                <MessageCircle className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
                <span className="truncate">
                  No code? DM me on {ACCESS_CONTACT.platform}: <span className="font-mono text-fg">{ACCESS_CONTACT.handle}</span>
                </span>
              </span>
              <button
                type="button"
                onClick={copyHandle}
                aria-label={`Copy ${ACCESS_CONTACT.platform} username`}
                className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-muted transition hover:bg-surface hover:text-accent"
              >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          )}

          {auth.mode === "accounts" && (
            <div className="mt-3 flex items-center justify-between text-xs">
              {step === "login" && auth.emailEnabled ? (
                <button type="button" onClick={() => go("forgot")} className="text-muted hover:text-accent">
                  Forgot password?
                </button>
              ) : step !== "login" && step !== "signup" ? (
                <button type="button" onClick={() => go("login")} className="flex items-center gap-1 text-muted hover:text-accent">
                  <ArrowLeft className="size-3" /> Back to log in
                </button>
              ) : (
                <span />
              )}
              {step === "verify" && (
                <button
                  type="button"
                  onClick={async () => {
                    await resendCode(email.trim()).catch(() => undefined);
                    setError(null);
                    setInfo("Sent a new code. Check your inbox (and spam).");
                  }}
                  className="text-muted hover:text-accent"
                >
                  Send a new code
                </button>
              )}
            </div>
          )}

          <p className="mt-4 text-center text-[11px] leading-relaxed text-subtle">
            {auth.mode === "accounts" && !auth.signupAllowed ? "Accounts are created by the owner of this Orbit. " : ""}
            Your chats are saved only in this browser.
          </p>
        </div>
      </div>
    </div>
  );
}
