import { useEffect, useRef, useState } from "react";
import { Play, Square } from "lucide-react";
import type { ChatRequestBody, LanguageId, StyleId } from "../types";
import { ChatError, streamChat } from "../lib/api";
import { Modal } from "./ui/Modal";
import { Markdown } from "./Markdown";
import { tr } from "../lib/i18n";

interface Props {
  open: boolean;
  onClose: () => void;
  models: string[];
  defaultModel: string;
  style: StyleId;
  language: LanguageId;
}

interface Side {
  model: string;
  text: string;
  status: "idle" | "running" | "done" | "error";
  ms?: number;
  tokens?: number;
  error?: string;
}

/** Sends one question to two models at the same time and shows the answers side by side. */
export function CompareModal({ open, onClose, models, defaultModel, style, language }: Props) {
  const [prompt, setPrompt] = useState("");
  const [sides, setSides] = useState<Side[]>(() => [
    { model: defaultModel, text: "", status: "idle" },
    { model: models.find((m) => m !== defaultModel) ?? defaultModel, text: "", status: "idle" },
  ]);
  const controllers = useRef<AbortController[]>([]);
  const running = sides.some((s) => s.status === "running");

  useEffect(() => {
    if (!open) controllers.current.forEach((c) => c.abort());
  }, [open]);

  const patch = (i: number, p: Partial<Side>) => setSides((list) => list.map((s, j) => (j === i ? { ...s, ...p } : s)));

  const run = () => {
    const text = prompt.trim();
    if (!text) return;
    controllers.current.forEach((c) => c.abort());
    controllers.current = sides.map((side, i) => {
      const controller = new AbortController();
      const started = performance.now();
      patch(i, { text: "", status: "running", error: undefined, ms: undefined, tokens: undefined });
      const body: ChatRequestBody = {
        messages: [{ role: "user", content: text }],
        mode: "general",
        style,
        personality: "nexus",
        roleplay: false,
        language,
        webSearch: false,
        model: side.model,
      };
      streamChat(body, controller.signal, (delta) => setSides((list) => list.map((s, j) => (j === i ? { ...s, text: s.text + delta } : s))))
        .then((r) => patch(i, { status: "done", ms: Math.round(performance.now() - started), tokens: r.usage?.totalTokens }))
        .catch((err) => {
          if (controller.signal.aborted) patch(i, { status: "done" });
          else patch(i, { status: "error", error: err instanceof ChatError ? err.message : "Something went wrong." });
        });
      return controller;
    });
  };

  return (
    <Modal open={open} onClose={onClose} title={tr("Compare models")} size="lg">
      <div className="space-y-3 p-4">
        {models.length < 2 && (
          <p className="rounded-lg border border-line bg-surface-2/60 px-3 py-2 text-xs text-muted">
            Only one model is allowed on the server. Add more to <code>GEMINI_ALLOWED_MODELS</code> in <code>server/.env</code> to compare different models (you can still compare the same model twice).
          </p>
        )}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (running) controllers.current.forEach((c) => c.abort());
            else run();
          }}
        >
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask both models the same thing…"
            maxLength={4000}
            className="min-w-0 flex-1 rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent"
          />
          <button type="submit" className="text-on-accent flex items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-medium">
            {running ? <Square className="size-4" /> : <Play className="size-4" />} {running ? "Stop" : "Compare"}
          </button>
        </form>
        <div className="grid gap-3 md:grid-cols-2">
          {sides.map((side, i) => (
            <div key={i} className="flex min-h-48 flex-col rounded-xl border border-line bg-bg/40">
              <div className="flex items-center gap-2 border-b border-line px-3 py-2">
                <select
                  value={side.model}
                  disabled={running}
                  onChange={(e) => patch(i, { model: e.target.value })}
                  aria-label={`Model ${i + 1}`}
                  className="min-w-0 flex-1 rounded-md border border-line bg-surface-2 px-2 py-1 font-mono text-xs"
                >
                  {models.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
                <span className="text-[11px] text-subtle tabular-nums">
                  {side.status === "running" ? "…" : side.ms ? `${(side.ms / 1000).toFixed(1)}s${side.tokens ? ` · ${side.tokens} tok` : ""}` : ""}
                </span>
              </div>
              <div className="max-h-[45dvh] flex-1 overflow-y-auto px-3 py-2 text-sm" data-testid={`compare-${i}`}>
                {side.error ? <p className="text-danger">{side.error}</p> : side.text ? <Markdown content={side.text} /> : <p className="text-subtle">{side.status === "running" ? "Thinking…" : "The answer appears here."}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
