import type { ChatRequestBody, ErrorInfo, Grounding, HealthInfo, LanguageId, Role, ServerConfig, StreamEvent, Usage } from "../types";

// All requests go to the same origin (/api). In development, Vite proxies
// them to the backend (see vite.config.ts). The API key never reaches the browser.
const API_BASE = "/api";

export class ChatError extends Error implements ErrorInfo {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const BACKEND_DOWN = new ChatError(
  "NETWORK_ERROR",
  "Can't reach the Orbit AI server. Make sure the backend is running (npm run dev in the server folder).",
);

async function readError(res: Response): Promise<ChatError> {
  try {
    const data = await res.json();
    if (data?.error?.code === "AUTH_REQUIRED") window.dispatchEvent(new CustomEvent("nx-auth-required"));
    if (data?.error?.message) return new ChatError(data.error.code ?? "ERROR", data.error.message);
  } catch {
    // Not JSON: usually the dev proxy saying the backend is offline.
  }
  if (res.status === 502 || res.status === 504 || res.status === 500) return BACKEND_DOWN;
  return new ChatError("ERROR", `Request failed (HTTP ${res.status}).`);
}

export async function fetchHealth(): Promise<HealthInfo> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw await readError(res);
  return res.json();
}

export async function fetchServerConfig(): Promise<ServerConfig> {
  const res = await fetch(`${API_BASE}/config`);
  if (!res.ok) throw await readError(res);
  return res.json();
}

export interface StreamResult {
  model?: string;
  usage?: Usage;
  finishReason?: string;
  grounding?: Grounding;
}

/**
 * Sends a chat request and calls onDelta for every chunk of text.
 * Throws ChatError on failure, or an AbortError when `signal` is aborted.
 */
export async function streamChat(
  body: ChatRequestBody,
  signal: AbortSignal,
  onDelta: (text: string) => void,
): Promise<StreamResult> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (signal.aborted) throw err;
    throw BACKEND_DOWN;
  }

  if (!res.ok) throw await readError(res);
  if (!res.body) throw new ChatError("ERROR", "The server returned an empty response.");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const result: StreamResult = {};

  const handleLine = (line: string) => {
    if (!line.trim()) return;
    let event: StreamEvent;
    try {
      event = JSON.parse(line);
    } catch {
      return; // ignore malformed lines
    }
    if (event.type === "delta") onDelta(event.text);
    else if (event.type === "done")
      Object.assign(result, { model: event.model, usage: event.usage, finishReason: event.finishReason, grounding: event.grounding });
    else if (event.type === "error") throw new ChatError(event.code, event.message);
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline: number;
      while ((newline = buffer.indexOf("\n")) >= 0) {
        handleLine(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
      }
    }
    handleLine(buffer + decoder.decode());
  } catch (err) {
    if (signal.aborted || err instanceof ChatError) throw err;
    throw new ChatError("NETWORK_ERROR", "The connection was interrupted while receiving the response.");
  }

  return result;
}

/** Small helper requests: an automatic chat title, 3 follow-up suggestions, or facts to remember. */
export async function fetchAssist(
  task: "title" | "followups" | "memory",
  messages: { role: Role; content: string }[],
  language: LanguageId,
): Promise<{ title?: string; followups?: string[]; facts?: string[] }> {
  try {
    const res = await fetch(`${API_BASE}/assist`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task, messages: messages.map((m) => ({ role: m.role, content: m.content.slice(0, 4000) })), language }),
    });
    if (!res.ok) return {};
    return await res.json();
  } catch {
    return {}; // these are optional extras, so failures are silent
  }
}

/** Asks the server for a picture. Returns base64 image data. */
export async function generateImage(
  prompt: string,
  aspectRatio?: string,
  signal?: AbortSignal,
): Promise<{ image: { mimeType: string; data: string }; text?: string }> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/image`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, ...(aspectRatio ? { aspectRatio } : {}) }),
      signal,
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw BACKEND_DOWN;
  }
  if (!res.ok) throw await readError(res);
  return res.json();
}

// ---------- Login, access code, daily limits ----------

export interface QuotaCount {
  used: number;
  /** 0 = no limit */
  limit: number;
}

export interface AuthInfo {
  /** off = open, code = shared access code, accounts = username + password */
  mode: "off" | "code" | "accounts";
  /** "guest" with an access code, the username with accounts, null when locked */
  user: string | null;
  signupAllowed: boolean;
  inviteRequired: boolean;
  /** The server can email codes (sign-up confirmation and forgot password) */
  emailEnabled?: boolean;
  usage: { chat: QuotaCount; image: QuotaCount; resetsAt: string };
}

export async function fetchAuth(): Promise<AuthInfo> {
  const res = await fetch(`${API_BASE}/auth/me`);
  if (!res.ok) throw await readError(res);
  return res.json();
}

async function postAuth<T = { user: string }>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/auth/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw BACKEND_DOWN;
  }
  if (!res.ok) throw await readError(res);
  return res.json();
}

export const unlockWithCode = (code: string) => postAuth("unlock", { code });
export const logIn = (username: string, password: string) => postAuth("login", { username, password });
/** Sign up with email. Returns needsVerify when a code was emailed. */
export const signUp = (email: string, password: string, inviteCode?: string) =>
  postAuth<{ user?: string; needsVerify?: boolean }>("signup", { email, password, ...(inviteCode ? { inviteCode } : {}) });
export const verifyEmail = (email: string, code: string) => postAuth("verify", { email, code });
export const resendCode = (email: string) => postAuth<{ ok: boolean }>("resend", { email });
export const forgotPassword = (email: string) => postAuth<{ ok: boolean }>("forgot", { email });
export const resetPassword = (email: string, code: string, password: string) => postAuth("reset", { email, code, password });
export async function logOut(everywhere = false): Promise<void> {
  await fetch(`${API_BASE}/auth/${everywhere ? "logout-all" : "logout"}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => undefined);
}
