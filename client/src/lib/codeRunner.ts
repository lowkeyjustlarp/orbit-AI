// Running code from replies:
// - HTML / CSS / JavaScript: shown in a sandboxed preview panel (an <iframe> that can
//   run scripts but cannot touch this app, your chats or your storage).
// - Python: runs in your browser with Pyodide (Python compiled to WebAssembly), inside a
//   Web Worker. The first run downloads Pyodide (~10 MB) from the jsDelivr CDN.

export const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";

export const PREVIEW_LANGUAGES = ["html", "xml", "css", "js", "javascript"];
export const PYTHON_LANGUAGES = ["python", "py"];

// ---------- Preview ----------

export interface PreviewRequest {
  code: string;
  language: string;
}

/** Opens the preview panel (App listens for this event). */
export function openPreview(req: PreviewRequest) {
  window.dispatchEvent(new CustomEvent<PreviewRequest>("nx-preview", { detail: req }));
}

/** Small script added to every preview so console output and errors show up in the panel. */
const CONSOLE_BRIDGE = `<script>
(function(){
  function send(type, args){ try { parent.postMessage({ nxPreview: true, type: type, text: Array.prototype.map.call(args, function(a){ try { return typeof a === "object" ? JSON.stringify(a) : String(a); } catch(e) { return String(a); } }).join(" ") }, "*"); } catch(e) {} }
  ["log","info","warn","error"].forEach(function(t){ var o = console[t]; console[t] = function(){ send(t, arguments); o.apply(console, arguments); }; });
  window.addEventListener("error", function(e){ send("error", [e.message + (e.lineno ? " (line " + e.lineno + ")" : "")]); });
})();
<\/script>`;

const CSS_DEMO = `<h1>Heading 1</h1><h2>Heading 2</h2><p>A paragraph with <a href="#">a link</a> and <strong>bold text</strong>.</p>
<button>Button</button> <input placeholder="Input"> <ul><li>List item</li><li>List item</li></ul>
<div class="box card container">.box .card .container</div>`;

/** Builds the full HTML page shown in the preview iframe. */
export function buildPreviewDocument({ code, language }: PreviewRequest): string {
  const lang = language.toLowerCase();
  if (lang === "css") return `<!doctype html><html><head><meta charset="utf-8">${CONSOLE_BRIDGE}<style>${code}</style></head><body>${CSS_DEMO}</body></html>`;
  if (lang === "js" || lang === "javascript") {
    return `<!doctype html><html><head><meta charset="utf-8">${CONSOLE_BRIDGE}<style>body{font-family:system-ui,sans-serif;padding:12px}</style></head><body><script>${code.replace(/<\/script>/gi, "<\\/script>")}<\/script></body></html>`;
  }
  // HTML: put the bridge first inside <head> (or at the top if there is no head).
  if (/<head[^>]*>/i.test(code)) return code.replace(/<head([^>]*)>/i, `<head$1>${CONSOLE_BRIDGE}`);
  if (/<html[^>]*>/i.test(code)) return code.replace(/<html([^>]*)>/i, `<html$1><head>${CONSOLE_BRIDGE}</head>`);
  return `<!doctype html><html><head><meta charset="utf-8">${CONSOLE_BRIDGE}</head><body>${code}</body></html>`;
}

// ---------- Python ----------

const WORKER_SOURCE = `
let pyodideReady = null;
self.onmessage = async (event) => {
  const { id, code, indexURL } = event.data;
  const out = (type, text) => self.postMessage({ id, type, text });
  try {
    if (!pyodideReady) {
      out("status", "Loading Python (first run downloads ~10 MB)…");
      importScripts(indexURL + "pyodide.js");
      pyodideReady = loadPyodide({ indexURL });
    }
    const pyodide = await pyodideReady;
    pyodide.setStdout({ batched: (s) => out("stdout", s) });
    pyodide.setStderr({ batched: (s) => out("stderr", s) });
    pyodide.setStdin({ stdin: () => { throw new Error("input() isn't supported here. Put the values directly in the code."); } });
    out("status", "Running…");
    await pyodide.loadPackagesFromImports(code);
    const result = await pyodide.runPythonAsync(code);
    if (result !== undefined && result !== null) out("result", String(result));
    out("done", "");
  } catch (err) {
    out("stderr", String(err && err.message ? err.message : err));
    out("done", "");
  }
};`;

let worker: Worker | null = null;
let nextId = 1;

export interface PythonOutput {
  type: "status" | "stdout" | "stderr" | "result" | "done";
  text: string;
}

/** Runs Python code. Calls onOutput for each line; stops after `timeoutMs`. */
export function runPython(code: string, onOutput: (o: PythonOutput) => void, timeoutMs = 30_000): () => void {
  if (!worker) worker = new Worker(URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "text/javascript" })));
  const id = nextId++;
  const w = worker;
  let finished = false;
  const finish = () => {
    finished = true;
    clearTimeout(timer);
    w.removeEventListener("message", listener);
  };
  const listener = (event: MessageEvent<{ id: number } & PythonOutput>) => {
    if (event.data.id !== id) return;
    onOutput({ type: event.data.type, text: event.data.text });
    if (event.data.type === "done") finish();
    // The time limit counts from when the code starts, not while Python downloads.
    if (event.data.type === "status" && event.data.text.startsWith("Running")) {
      clearTimeout(timer);
      timer = setTimeout(stopForTime, timeoutMs);
    }
  };
  w.addEventListener("message", listener);
  const stopForTime = () => {
    if (finished) return;
    // Infinite loop or very slow code: throw the worker away (it reloads next time).
    w.terminate();
    if (worker === w) worker = null;
    finish();
    onOutput({ type: "stderr", text: `Stopped after ${timeoutMs / 1000} seconds.` });
    onOutput({ type: "done", text: "" });
  };
  // Allow up to 2 minutes for the first download.
  let timer = setTimeout(stopForTime, 120_000);
  w.postMessage({ id, code, indexURL: PYODIDE_URL });
  return () => {
    if (finished) return;
    w.terminate();
    if (worker === w) worker = null;
    finish();
    onOutput({ type: "stderr", text: "Stopped." });
    onOutput({ type: "done", text: "" });
  };
}
