import { useEffect, useRef } from "react";
import { toPng } from "html-to-image";
import type { Message } from "../types";
import { getPersonality } from "../lib/appearance";
import { Markdown } from "./Markdown";
import { Mascot, MascotDefs } from "./Mascot";

interface Props {
  /** The reply to save, plus the question before it */
  message: Message;
  question: string;
  onDone: (ok: boolean) => void;
}

const MAX_REPLY = 1400;

/**
 * Draws a reply as a pretty card (character, question, answer) off screen,
 * turns it into a PNG and downloads it. Nothing is uploaded anywhere.
 */
export function ShareCard({ message, question, onDone }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const info = getPersonality(message.personality);
  const reply = message.content.length > MAX_REPLY ? `${message.content.slice(0, MAX_REPLY).trimEnd()}…` : message.content;

  useEffect(() => {
    let cancelled = false;
    const node = ref.current;
    if (!node) return;
    // Wait a frame so fonts and the character are drawn.
    const t = setTimeout(async () => {
      try {
        const bg = getComputedStyle(document.documentElement).getPropertyValue("--nx-bg").trim() || "#0b1020";
        const url = await toPng(node, { pixelRatio: 2, backgroundColor: bg, cacheBust: true, filter: (n) => !(n instanceof HTMLButtonElement) });
        if (cancelled) return;
        const a = document.createElement("a");
        a.href = url;
        a.download = `nexus-${info.helper.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${new Date().toISOString().slice(0, 10)}.png`;
        a.click();
        onDone(true);
      } catch {
        if (!cancelled) onDone(false);
      }
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={{ position: "fixed", left: -10000, top: 0, pointerEvents: "none" }} aria-hidden="true">
      <div ref={ref} className="w-[560px] bg-bg p-6 text-fg" data-testid="share-card">
        <MascotDefs />
        <div className="rounded-3xl border border-line bg-surface p-5 shadow-xl">
          {question && (
            <div className="mb-4 flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md border border-accent/20 bg-accent/10 px-4 py-2 text-sm break-words whitespace-pre-wrap">
                {question.length > 300 ? `${question.slice(0, 300)}…` : question}
              </div>
            </div>
          )}
          <div className="flex gap-3">
            <Mascot personality={message.personality ?? "nexus"} animated={false} className="size-12 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="mb-1 text-xs font-semibold text-accent">
                {info.helper} <span className="font-normal text-muted">· {info.label}</span>
              </p>
              <div className="text-sm">
                <Markdown content={reply} />
              </div>
            </div>
          </div>
        </div>
        <p className="mt-3 text-center text-[11px] tracking-widest text-subtle uppercase">made with Orbit AI</p>
      </div>
    </div>
  );
}
