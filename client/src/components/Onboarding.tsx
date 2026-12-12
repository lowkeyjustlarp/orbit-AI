import { useState } from "react";
import { ArrowRight, CheckCircle2, KeyRound, Lock, XCircle } from "lucide-react";
import type { ModeId, ThemeId } from "../types";
import { THEMES } from "../lib/appearance";
import { MODES } from "../lib/modes";
import { cn } from "../lib/utils";
import { LogoMark } from "./Logo";
import type { ServerStatus } from "./Sidebar";

interface Props {
  serverStatus: ServerStatus;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  onFinish: (defaultMode: ModeId) => void;
}

const STEPS = 4;

export function Onboarding({ serverStatus, theme, onThemeChange, onFinish }: Props) {
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState<ModeId>("general");

  return (
    <div className="nx-backdrop fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto p-4">
      <div className="nx-glass animate-fade-up relative w-full max-w-lg rounded-2xl border border-line p-6 shadow-2xl sm:p-8">
        {step === 0 && (
          <div className="text-center">
            <div className="relative mx-auto mb-6 w-fit">
              <div className="absolute inset-0 rounded-full bg-accent/25 blur-2xl" />
              <LogoMark className="relative size-16" />
            </div>
            <h1 className="nx-display text-2xl font-semibold">
              <span className="nx-display-scale">
                Welcome to <span className="nx-gradient-text">Orbit AI</span>
              </span>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              One assistant, six specialized modes. Powered by Google Gemini, running through your own private server so your API key never touches
              the browser.
            </p>
          </div>
        )}

        {step === 1 && (
          <div>
            <h2 className="nx-display text-lg font-semibold">
              <span className="nx-display-scale">Pick your vibe</span>
            </h2>
            <p className="mt-1 text-sm text-muted">Every theme changes colors, fonts and the animated background. Try a few!</p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onThemeChange(t.id)}
                  className={cn(
                    "overflow-hidden rounded-xl border text-left transition-all",
                    theme === t.id ? "border-accent ring-2 ring-accent/40" : "border-line hover:border-accent/40",
                  )}
                >
                  <div className="flex h-10 items-center px-2.5" style={{ background: t.swatch.bg, color: t.swatch.text }}>
                    <span style={{ fontFamily: t.fonts.display, fontSize: t.id === "arcade" ? 9 : t.id === "hacker" ? 20 : 15 }}>Aa</span>
                    <span className="ml-auto h-2 w-6 rounded-full" style={{ background: `linear-gradient(90deg, ${t.swatch.accent[0]}, ${t.swatch.accent[1]})` }} />
                  </div>
                  <p className="truncate bg-surface px-2.5 py-1.5 text-xs text-fg">{t.label}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="text-lg font-semibold">Pick your starting mode</h2>
            <p className="mt-1 text-sm text-muted">You can switch any time from the sidebar or the message box.</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              {MODES.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors",
                      mode === m.id ? "border-accent/50 bg-accent/10" : "border-line hover:bg-surface-2",
                    )}
                  >
                    <Icon className={cn("size-5", mode === m.id ? "text-accent" : "text-muted")} />
                    <p className="mt-2 text-sm font-medium">{m.label}</p>
                    <p className="mt-0.5 text-xs leading-snug text-subtle">{m.tagline}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Quick system check</h2>
            <div className="space-y-2.5">
              <StatusRow ok={serverStatus !== "offline" && serverStatus !== "checking"} pending={serverStatus === "checking"} label="Backend server reachable" />
              <StatusRow ok={serverStatus === "online"} pending={serverStatus === "checking"} label="Gemini API key configured on the server" />
            </div>
            {serverStatus === "offline" && (
              <p className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-xs leading-relaxed text-muted">
                Start the backend: open a terminal in the <code className="text-fg">server</code> folder and run <code className="text-fg">npm run dev</code>.
              </p>
            )}
            {serverStatus === "no-key" && (
              <p className="flex gap-2 rounded-lg border border-warn/30 bg-warn/10 p-3 text-xs leading-relaxed text-muted">
                <KeyRound className="size-4 shrink-0 text-warn" />
                Add your key to <code className="text-fg">server/.env</code> as <code className="text-fg">GEMINI_API_KEY=...</code>, then restart the server.
              </p>
            )}
            <p className="flex gap-2 text-xs leading-relaxed text-subtle">
              <Lock className="size-4 shrink-0" />
              Chats are saved only in this browser (localStorage, not encrypted). Don't paste passwords or secrets.
            </p>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between">
          <div className="flex gap-1.5">
            {Array.from({ length: STEPS }).map((_, i) => (
              <span key={i} className={cn("h-1.5 rounded-full transition-all", i === step ? "w-6 bg-accent" : "w-1.5 bg-line")} />
            ))}
          </div>
          <div className="flex gap-2">
            {step > 0 && (
              <button type="button" onClick={() => setStep(step - 1)} className="rounded-lg px-4 py-2 text-sm text-muted hover:text-fg">
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => (step < STEPS - 1 ? setStep(step + 1) : onFinish(mode))}
              className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-accent to-accent-2 px-5 py-2 text-sm font-medium text-on-accent hover:brightness-110"
            >
              {step < STEPS - 1 ? "Continue" : "Start chatting"}
              <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusRow({ ok, pending, label }: { ok: boolean; pending: boolean; label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-line bg-bg/40 px-3 py-2.5 text-sm">
      {pending ? (
        <span className="size-4 animate-spin rounded-full border-2 border-subtle border-t-accent" />
      ) : ok ? (
        <CheckCircle2 className="size-4 text-emerald-400" />
      ) : (
        <XCircle className="size-4 text-danger" />
      )}
      {label}
    </div>
  );
}
