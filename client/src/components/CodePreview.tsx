import { useEffect, useMemo, useState } from "react";
import { Download, RotateCw, X } from "lucide-react";
import { buildPreviewDocument, type PreviewRequest } from "../lib/codeRunner";
import { IconButton } from "./ui/IconButton";
import { cn } from "../lib/utils";
import { tr } from "../lib/i18n";

interface LogLine {
  type: string;
  text: string;
}

/**
 * Side panel that runs HTML/CSS/JS from a reply. The iframe is sandboxed with
 * only "allow-scripts": no same-origin access, so the code can't read your chats,
 * cookies or storage, open popups, or navigate this page.
 */
export function CodePreview() {
  const [req, setReq] = useState<PreviewRequest | null>(null);
  const [run, setRun] = useState(0);
  const [logs, setLogs] = useState<LogLine[]>([]);

  useEffect(() => {
    const onPreview = (e: Event) => {
      setReq((e as CustomEvent<PreviewRequest>).detail);
      setLogs([]);
      setRun((r) => r + 1);
    };
    const onMessage = (e: MessageEvent) => {
      const data = e.data as { nxPreview?: boolean; type?: string; text?: string };
      if (data?.nxPreview && typeof data.text === "string") setLogs((l) => [...l.slice(-199), { type: data.type ?? "log", text: data.text!.slice(0, 2000) }]);
    };
    window.addEventListener("nx-preview", onPreview);
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("nx-preview", onPreview);
      window.removeEventListener("message", onMessage);
    };
  }, []);

  const doc = useMemo(() => (req ? buildPreviewDocument(req) : ""), [req]);
  if (!req) return null;

  const download = () => {
    const blob = new Blob([doc], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "nexus-preview.html";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="nx-no-print fixed inset-y-0 right-0 z-40 flex w-full max-w-xl flex-col border-l border-line bg-surface shadow-2xl" role="dialog" aria-label="Code preview">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-3">
        <span className="text-sm font-semibold">{tr("Preview")}</span>
        <span className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[11px] text-muted">{req.language}</span>
        <span className="ml-auto" />
        <IconButton label={tr("Run again")} size="sm" onClick={() => { setLogs([]); setRun((r) => r + 1); }}>
          <RotateCw className="size-4" />
        </IconButton>
        <IconButton label={tr("Download as .html")} size="sm" onClick={download}>
          <Download className="size-4" />
        </IconButton>
        <IconButton label={tr("Close preview")} size="sm" onClick={() => setReq(null)}>
          <X className="size-4" />
        </IconButton>
      </div>
      <iframe key={run} title="Code preview" sandbox="allow-scripts" srcDoc={doc} className="min-h-0 flex-1 bg-white" />
      <div className="h-36 shrink-0 overflow-y-auto border-t border-line bg-[var(--nx-code-bg)] px-3 py-2 font-mono text-xs text-[var(--nx-code-fg)]" data-testid="preview-console">
        <p className="mb-1 opacity-50">Console</p>
        {logs.length === 0 ? (
          <p className="opacity-40">No output yet.</p>
        ) : (
          logs.map((l, i) => (
            <pre key={i} className={cn("whitespace-pre-wrap", l.type === "error" && "text-red-400", l.type === "warn" && "text-amber-300")}>
              {l.text}
            </pre>
          ))
        )}
      </div>
    </div>
  );
}
