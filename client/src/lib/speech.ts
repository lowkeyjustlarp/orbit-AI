import type { LanguageId } from "../types";

// Voice features use the browser's built-in Web Speech APIs (free, no API key).
// Speech recognition works in Chrome and Edge; Firefox does not support it.
// Note: Chrome sends recorded audio to Google's servers to turn it into text.

/** Minimal typing for the (still prefixed) SpeechRecognition API. */
export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function getSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const INDONESIAN_WORDS = /\b(yang|dan|untuk|dengan|tidak|ini|itu|adalah|kamu|aku|bisa|juga|dari|akan|atau|karena|saya|apa|kalau|sudah)\b/gi;

/** Picks a speech language from the setting, or guesses from the text. */
export function speechLang(setting: LanguageId, text = ""): string {
  if (setting === "id") return "id-ID";
  if (setting === "en") return "en-US";
  const words = text.split(/\s+/).length || 1;
  const matches = text.match(INDONESIAN_WORDS)?.length ?? 0;
  if (matches / words > 0.06) return "id-ID";
  return navigator.language || "en-US";
}

/** Turns Markdown into plain sentences that sound natural when read aloud. */
function toSpeakable(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " (code block) ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/[*_~>|#]/g, "")
    .replace(/\n{2,}/g, ". ")
    .replace(/\s+/g, " ")
    .trim();
}

export const tts = {
  supported: () => "speechSynthesis" in window,
  speak(text: string, lang: string, onEnd: () => void) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(toSpeakable(text));
    utterance.lang = lang;
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()));
    if (voice) utterance.voice = voice;
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
    window.speechSynthesis.speak(utterance);
  },
  stop() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  },
};
