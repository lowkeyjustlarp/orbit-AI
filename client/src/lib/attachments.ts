import type { AttachmentMeta } from "../types";
import { createId } from "./utils";

// Attachments are stored in IndexedDB, not localStorage: images and PDFs are far
// too big for localStorage's ~5 MB. Like localStorage, IndexedDB is NOT encrypted.

const DB_NAME = "nexus-ai";
const STORE = "attachments";

interface StoredFile {
  id: string;
  mimeType: string;
  /** base64 without the data: prefix */
  data: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const req = run(t.objectStore(STORE));
        t.oncomplete = () => resolve(req ? req.result : undefined);
        t.onerror = () => reject(t.error);
      }),
  );
}

export const attachmentStore = {
  put: (file: StoredFile) => tx("readwrite", (s) => s.put(file)),
  get: (id: string) => tx<StoredFile>("readonly", (s) => s.get(id)) as Promise<StoredFile | undefined>,
  async remove(ids: string[]) {
    if (ids.length === 0) return;
    await tx("readwrite", (s) => {
      for (const id of ids) s.delete(id);
    });
  },
  clear: () => tx("readwrite", (s) => s.clear()),
};

// ---------- Reading files picked by the user ----------

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp", "image/heic", "image/heif"];
const TEXT_EXTENSIONS = [
  "txt", "md", "markdown", "csv", "tsv", "json", "xml", "yml", "yaml", "toml", "ini", "log", "html", "htm", "css", "scss",
  "js", "jsx", "ts", "tsx", "mjs", "cjs", "py", "java", "kt", "c", "h", "cpp", "hpp", "cs", "go", "rs", "rb", "php", "swift",
  "sql", "sh", "bash", "ps1", "bat", "lua", "dart", "vue", "svelte", "r", "m", "gd",
];

export const ACCEPT_ATTRIBUTE = ["image/*", "application/pdf", ...TEXT_EXTENSIONS.map((e) => `.${e}`)].join(",");

export interface ProcessedFile {
  meta: AttachmentMeta;
  data: string;
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

const stripPrefix = (dataUrl: string) => dataUrl.slice(dataUrl.indexOf(",") + 1);

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** Draws an image onto a canvas, scaled down so its longest side is at most `max`. */
async function drawScaled(file: Blob, max: number): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

/**
 * Validates and prepares a file for sending. Images are resized (max 2048 px)
 * and converted when needed, which keeps requests small and fast.
 */
export async function processFile(file: File, limits: { maxAttachmentBytes: number; maxTextAttachmentBytes: number }): Promise<ProcessedFile> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const id = createId();

  if (IMAGE_TYPES.includes(file.type) || file.type.startsWith("image/")) {
    let mimeType = file.type;
    let data: string;
    const canReuse = ["image/png", "image/jpeg", "image/webp"].includes(file.type) && file.size <= 1.5 * 1024 * 1024;
    let canvas: HTMLCanvasElement | null = null;
    try {
      canvas = await drawScaled(file, 2048);
    } catch {
      // HEIC etc. can't be decoded by most browsers: send as-is (Gemini supports HEIC).
    }
    if (canReuse || !canvas) {
      data = stripPrefix(await readAsDataUrl(file));
    } else {
      mimeType = "image/jpeg";
      data = stripPrefix(canvas.toDataURL("image/jpeg", 0.88));
    }
    let thumb: string | undefined;
    try {
      thumb = (await drawScaled(file, 240)).toDataURL("image/jpeg", 0.7);
    } catch {
      thumb = undefined;
    }
    const size = Math.floor((data.length * 3) / 4);
    if (size > limits.maxAttachmentBytes) throw new Error(`"${file.name}" is too large even after compressing.`);
    return { meta: { id, name: file.name, mimeType, kind: "image", size, thumb }, data };
  }

  if (file.type === "application/pdf" || ext === "pdf") {
    if (file.size > limits.maxAttachmentBytes) throw new Error(`"${file.name}" is too large (max ${Math.round(limits.maxAttachmentBytes / 1024 / 1024)} MB).`);
    const data = stripPrefix(await readAsDataUrl(file));
    return { meta: { id, name: file.name, mimeType: "application/pdf", kind: "pdf", size: file.size }, data };
  }

  if (file.type.startsWith("text/") || TEXT_EXTENSIONS.includes(ext) || file.type === "application/json") {
    if (file.size > limits.maxTextAttachmentBytes) throw new Error(`"${file.name}" is too large (max ${Math.round(limits.maxTextAttachmentBytes / 1024)} KB for text files).`);
    const text = await file.text();
    return { meta: { id, name: file.name, mimeType: "text/plain", kind: "text", size: file.size }, data: utf8ToBase64(text) };
  }

  throw new Error(`"${file.name}" isn't supported. Use images, PDFs, or text/code files.`);
}
