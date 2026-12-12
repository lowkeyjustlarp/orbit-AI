import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, X } from "lucide-react";
import type { LanguageId, Message, PersonalityId } from "../types";
import { getPersonality } from "../lib/appearance";
import { getSpeechRecognition, speechLang, tts, type SpeechRecognitionLike } from "../lib/speech";
import { Mascot } from "./Mascot";
import { tr } from "../lib/i18n";

interface Props {
  personality: PersonalityId;
  language: LanguageId;
  lastAssistant?: Message;
  isStreaming: boolean;
  onSend: (text: string) => void;
  onClose: () => void;
}

type Phase = "listening" | "thinking" | "speaking" | "paused";

/**
 * Hands-free voice chat: you talk, Orbit sends it, reads the reply aloud,
 * then listens again. Uses the browser's speech features (Chrome/Edge).
 */
export function VoiceMode({ personality, language, lastAssistant, isStreaming, onSend, onClose }: Props) {
  const info = getPersonality(personality);
  const Recognition = getSpeechRecognition();
  const [phase, setPhase] = useState<Phase>("paused");
  const [heard, setHeard] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const phaseRef = useRef<Phase>("paused");
  phaseRef.current = phase;
  const waitingFor = useRef<string | null>(null);
  const closed = useRef(false);

  const listen = useCallback(() => {
    if (!Recognition || closed.current) return;
    tts.stop();
    const rec = new Recognition();
    recRef.current = rec;
    rec.lang = speechLang(language);
    rec.continuous = false;
    rec.interimResults = true;
    let finalText = "";
    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const r = event.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      setHeard((finalText + interim).trim());
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") setError("Microphone access was blocked. Allow it in the browser's address bar.");
      else if (e.error !== "no-speech" && e.error !== "aborted") setError(`Voice error: ${e.error}`);
    };
    rec.onend = () => {
      if (closed.current || phaseRef.current !== "listening") return;
      const text = finalText.trim();
      if (text) {
        setPhase("thinking");
        waitingFor.current = "pending";
        onSend(text);
      } else {
        setPhase("paused");
      }
    };
    setError(null);
    setHeard("");
    setPhase("listening");
    try {
      rec.start();
    } catch {
      setPhase("paused");
    }
  }, [Recognition, language, onSend]);

  // Start listening right away.
  useEffect(() => {
    closed.current = false;
    listen();
    return () => {
      closed.current = true;
      recRef.current?.stop();
      tts.stop();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Remember which reply we're waiting for, then read it when it finishes.
  useEffect(() => {
    if (phase !== "thinking" || !lastAssistant) return;
    if (waitingFor.current === "pending" && lastAssistant.status === "streaming") waitingFor.current = lastAssistant.id;
    if (waitingFor.current === lastAssistant.id && lastAssistant.status !== "streaming" && !isStreaming) {
      waitingFor.current = null;
      if (lastAssistant.status === "done" && lastAssistant.content) {
        setPhase("speaking");
        tts.speak(lastAssistant.content, speechLang(language, lastAssistant.content), () => {
          if (!closed.current && phaseRef.current === "speaking") listen();
        });
      } else {
        setError(lastAssistant.error?.message ?? "No reply this time.");
        setPhase("paused");
      }
    }
  }, [lastAssistant, isStreaming, phase, language, listen]);

  const label =
    phase === "listening" ? "Listening… just talk" : phase === "thinking" ? `${info.helper} is thinking…` : phase === "speaking" ? `${info.helper} is talking` : "Paused";

  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-bg/95 p-6 backdrop-blur-xl" role="dialog" aria-label="Voice mode">
      <button type="button" onClick={onClose} className="absolute top-4 right-4 rounded-full p-2 text-muted hover:bg-surface-2 hover:text-fg" aria-label={tr("Exit voice mode")}>
        <X className="size-6" />
      </button>
      {!Recognition ? (
        <p className="max-w-sm text-center text-muted">Voice mode needs speech recognition, which works in Chrome and Edge. Try opening Orbit there.</p>
      ) : (
        <>
          <div className={phase === "listening" ? "rounded-full ring-8 ring-accent/20 transition" : "rounded-full ring-0 transition"}>
            <Mascot personality={personality} state={phase === "thinking" ? "thinking" : phase === "speaking" ? "talking" : "idle"} mood={phase === "listening" ? "happy" : null} className="size-40" pixelable />
          </div>
          <p className="mt-6 text-lg font-semibold">{label}</p>
          <p className="mt-2 min-h-12 max-w-lg text-center text-muted">{heard}</p>
          {error && <p className="mt-2 max-w-md text-center text-sm text-danger">{error}</p>}
          <button
            type="button"
            onClick={() => {
              if (phase === "listening") {
                setPhase("paused");
                recRef.current?.stop();
              } else if (phase === "speaking") {
                tts.stop();
                listen();
              } else if (phase === "paused") listen();
            }}
            disabled={phase === "thinking"}
            className="mt-6 flex size-16 items-center justify-center rounded-full bg-accent text-on-accent shadow-lg transition hover:brightness-110 disabled:opacity-40"
            aria-label={phase === "listening" ? "Pause listening" : "Start listening"}
          >
            {phase === "listening" ? <MicOff className="size-7" /> : <Mic className="size-7" />}
          </button>
          <p className="mt-3 text-xs text-subtle">{phase === "speaking" ? "Tap to interrupt and talk" : "Tap the mic to pause or talk again"}</p>
        </>
      )}
    </div>
  );
}
