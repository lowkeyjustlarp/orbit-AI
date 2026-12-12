import { memo, useRef, useState, type ComponentPropsWithoutRef, type ReactElement } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Check, Copy, Eye, Play, Square } from "lucide-react";
import { copyToClipboard } from "../lib/utils";
import { PREVIEW_LANGUAGES, PYTHON_LANGUAGES, openPreview, runPython, type PythonOutput } from "../lib/codeRunner";
import { tr } from "../lib/i18n";

// react-markdown does NOT render raw HTML by default, which keeps
// model output from injecting scripts into the page.

function CodeBlock(props: ComponentPropsWithoutRef<"pre">) {
  const ref = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  const child = props.children as ReactElement<{ className?: string }> | undefined;
  const language = /language-([\w+#-]+)/.exec(child?.props?.className ?? "")?.[1] ?? "text";

  const copy = async () => {
    const text = ref.current?.textContent ?? "";
    if (await copyToClipboard(text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const lang = language.toLowerCase();
  const canPreview = PREVIEW_LANGUAGES.includes(lang);
  const canRun = PYTHON_LANGUAGES.includes(lang);
  const [output, setOutput] = useState<PythonOutput[] | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const running = output !== null && !output.some((o) => o.type === "done");

  const run = () => {
    if (running) {
      stopRef.current?.();
      return;
    }
    setOutput([]);
    window.dispatchEvent(new CustomEvent("nx-code-run"));
    stopRef.current = runPython(ref.current?.textContent ?? "", (o) => setOutput((prev) => [...(prev ?? []).filter((p) => p.type !== "status"), o]));
  };

  const btn = "flex items-center gap-1.5 rounded-md px-2 py-1 text-xs opacity-70 transition hover:bg-white/10 hover:opacity-100";

  return (
    <div className="group/code my-4 overflow-hidden rounded-xl border border-line bg-[var(--nx-code-bg)] shadow-sm">
      <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-4 py-1.5 text-[var(--nx-code-fg)]">
        <span className="font-mono text-xs tracking-wide opacity-60">{language}</span>
        <span className="flex items-center gap-1">
        {canPreview && (
          <button type="button" className={btn} onClick={() => openPreview({ code: ref.current?.textContent ?? "", language: lang })} title="Run this code in a safe preview panel">
            <Eye className="size-3.5" /> {tr("Preview")}
          </button>
        )}
        {canRun && (
          <button type="button" className={btn} onClick={run} title="Run this Python code in your browser">
            {running ? <Square className="size-3.5" /> : <Play className="size-3.5" />} {running ? "Stop" : "Run"}
          </button>
        )}
        <button
          type="button"
          onClick={copy}
          className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs opacity-70 transition hover:bg-white/10 hover:opacity-100"
        >
          {copied ? <Check className="size-3.5 text-accent" /> : <Copy className="size-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
        </span>
      </div>
      <pre ref={ref} className="overflow-x-auto p-4">
        {props.children}
      </pre>
      {output && (
        <div className="border-t border-white/10 bg-black/30 px-4 py-2 font-mono text-xs text-[var(--nx-code-fg)]" data-testid="python-output">
          <div className="mb-1 flex items-center justify-between opacity-60">
            <span>Output</span>
            {!running && (
              <button type="button" onClick={() => setOutput(null)} className="hover:opacity-100">
                clear
              </button>
            )}
          </div>
          {output.length === 0 && <p className="opacity-60">Starting…</p>}
          {output
            .filter((o) => o.type !== "done")
            .map((o, i) => (
              <pre key={i} className={o.type === "stderr" ? "whitespace-pre-wrap text-red-400" : o.type === "status" ? "whitespace-pre-wrap opacity-60" : "whitespace-pre-wrap"}>
                {o.type === "result" ? `→ ${o.text}` : o.text}
              </pre>
            ))}
          {!running && output.length > 0 && !output.some((o) => o.type === "stdout" || o.type === "result" || o.type === "stderr") && <p className="opacity-60">(no output)</p>}
        </div>
      )}
    </div>
  );
}

const components: Components = {
  pre: CodeBlock,
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
};

export const Markdown = memo(function Markdown({ content }: { content: string }) {
  return (
    <div className="nx-prose">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[[rehypeHighlight, { detect: true }]]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
});
