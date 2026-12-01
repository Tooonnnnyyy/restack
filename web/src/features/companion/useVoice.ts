/**
 * [INPUT]: depends on React hooks and browser Web Speech API (SpeechRecognition / speechSynthesis)
 * [OUTPUT]: provides useVoice() -> VoiceControls
 * [POS]: browser voice I/O hook of web/src/features/companion, ported 1:1 from G() in companion-DLinXCfV.js;
 *        used by routes/companion.tsx and passed into Composer.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { VoiceControls } from "./types";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface SpeechWindow extends Window {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

export function useVoice(): VoiceControls {
  const [recognitionSupported, setRecognitionSupported] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const activeRef = useRef(false);

  useEffect(() => {
    setTtsSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    const win = typeof window !== "undefined" ? (window as SpeechWindow) : null;
    const Recognition = win ? (win.SpeechRecognition || win.webkitSpeechRecognition || null) : null;
    if (!Recognition) return;

    const recognition = new Recognition();
    recognition.lang = navigator.language || "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      let combined = "";
      for (let i = 0; i < event.results.length; i += 1) {
        combined += event.results[i][0].transcript;
      }
      setTranscript(combined.trim());
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setError("Microphone access was blocked. You can type your message instead.");
      } else if (event.error !== "aborted" && event.error !== "no-speech") {
        setError("Voice input stopped unexpectedly. Type your message instead.");
      }
      activeRef.current = false;
      setListening(false);
    };
    recognition.onend = () => {
      activeRef.current = false;
      setListening(false);
    };

    recognitionRef.current = recognition;
    setRecognitionSupported(true);

    return () => {
      try {
        recognition.abort();
      } catch {
        // Ignore teardown errors when recognition was never started.
      }
    };
  }, []);

  const start = useCallback(() => {
    const recognition = recognitionRef.current;
    if (recognition && !activeRef.current) {
      setError("");
      setTranscript("");
      try {
        recognition.start();
        activeRef.current = true;
        setListening(true);
      } catch {
        setError("Voice input couldn't start. You can type your message instead.");
      }
    }
  }, []);

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if recognition already ended.
    }
  }, []);

  const reset = useCallback(() => setTranscript(""), []);

  const speak = useCallback((text: string) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.02;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  return {
    recognitionSupported,
    ttsSupported,
    listening,
    transcript,
    error,
    speaking,
    start,
    stop,
    reset,
    speak,
    stopSpeaking,
  };
}
