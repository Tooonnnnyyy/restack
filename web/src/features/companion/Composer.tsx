/**
 * [INPUT]: depends on React hooks; Mic, Send, Square, Volume2, VolumeX from lucide-react;
 *          Button from @/components/ui/button; Textarea from @/components/ui/textarea; cn from @/lib/utils; VoiceControls from ./types
 * [OUTPUT]: provides Composer({ value, onChange, onSend, busy, voice, speakEnabled, onToggleSpeak })
 * [POS]: chat composer with voice dictation preview and spoken-reply toggle of web/src/features/companion,
 *        ported 1:1 from ne() in companion-DLinXCfV.js.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useRef, useState } from "react";
import { Mic, Send, Square, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { VoiceControls } from "./types";

export interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: (text: string, spoken?: boolean) => void;
  busy: boolean;
  voice: VoiceControls;
  speakEnabled: boolean;
  onToggleSpeak: () => void;
}

export function Composer({ value, onChange, onSend, busy, voice, speakEnabled, onToggleSpeak }: ComposerProps) {
  const [draft, setDraft] = useState("");
  const lastTranscriptRef = useRef("");

  useEffect(() => {
    if (!voice.listening && voice.transcript && voice.transcript !== lastTranscriptRef.current) {
      lastTranscriptRef.current = voice.transcript;
      setDraft(voice.transcript);
    }
  }, [voice.listening, voice.transcript]);

  const clearDraft = () => {
    setDraft("");
    lastTranscriptRef.current = "";
    voice.reset();
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-3 shadow-soft">
      {draft && (
        <div className="mb-3 rounded-xl border border-lavender/40 bg-lavender-tint/50 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-foreground">
            Transcription preview — edit before sending
          </p>
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            className="mt-2 resize-none bg-card"
            aria-label="Transcribed message"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={() => {
                const trimmed = draft.trim();
                clearDraft();
                if (trimmed) onSend(trimmed, true);
              }}
              className="rounded-lg bg-primary text-primary-foreground"
            >
              Send this
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                clearDraft();
                voice.start();
              }}
              className="rounded-lg"
            >
              <Mic className="mr-1.5 h-3.5 w-3.5" /> Record again
            </Button>
            <Button size="sm" variant="ghost" onClick={clearDraft} className="rounded-lg">
              Cancel
            </Button>
          </div>
        </div>
      )}
      <div className="flex items-end gap-2">
        <Button
          type="button"
          size="icon"
          onClick={voice.listening ? voice.stop : voice.start}
          disabled={!voice.recognitionSupported}
          aria-label={voice.listening ? "Stop recording" : "Record a message"}
          aria-pressed={voice.listening}
          className={cn(
            "h-11 w-11 shrink-0 rounded-full",
            voice.listening
              ? "animate-pulse bg-rose-500 text-white hover:bg-rose-600"
              : "bg-lavender-tint text-accent-foreground hover:bg-lavender/25",
          )}
        >
          {voice.listening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </Button>
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSend(value);
            }
          }}
          rows={1}
          placeholder={voice.listening ? "Listening…" : "Ask about your day, or describe a task…"}
          aria-label="Message PULSE Companion"
          className="min-h-[44px] flex-1 resize-none rounded-xl"
        />
        <Button
          type="button"
          size="icon"
          onClick={() => onSend(value)}
          disabled={busy || !value.trim()}
          aria-label="Send message"
          className="h-11 w-11 shrink-0 rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span>
          {voice.error
            ? voice.error
            : voice.recognitionSupported
              ? voice.listening
                ? "Recording — tap stop when you're done."
                : "Tap the mic to dictate. Speech stays in your browser."
              : "Voice input isn't available in this browser — text chat works fully."}
        </span>
        {voice.ttsSupported && (
          <button
            type="button"
            onClick={onToggleSpeak}
            className="inline-flex items-center gap-1.5 font-medium hover:text-primary"
          >
            {speakEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {speakEnabled ? "Spoken replies on" : "Spoken replies off"}
          </button>
        )}
      </div>
    </div>
  );
}
