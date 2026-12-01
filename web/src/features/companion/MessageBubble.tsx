/**
 * [INPUT]: depends on Sparkles, User from lucide-react; cn from @/lib/utils; CompanionUiMessage from ./types
 * [OUTPUT]: provides MessageBubble({ message })
 * [POS]: single chat bubble renderer of web/src/features/companion, ported 1:1 from te() in companion-DLinXCfV.js.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { Sparkles, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CompanionUiMessage } from "./types";

export interface MessageBubbleProps {
  message: CompanionUiMessage;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === "user";
  return (
    <div className={cn("flex gap-2.5", isUser && "flex-row-reverse")}>
      <span
        className={cn(
          "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full",
          isUser ? "bg-primary text-primary-foreground" : "bg-lavender-tint text-accent-foreground",
        )}
      >
        {isUser ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
      </span>
      <div
        className={cn(
          "max-w-[86%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
          isUser ? "bg-primary text-primary-foreground" : "border border-border bg-card text-primary shadow-soft",
        )}
      >
        {message.spoken && (
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide opacity-70">Dictated</span>
        )}
        <p className="whitespace-pre-wrap">{message.content}</p>
      </div>
    </div>
  );
}
