/**
 * [INPUT]: depends on React hooks; Link from @tanstack/react-router; LoaderCircle, Sun from lucide-react; toast from sonner;
 *          PageHeader from @/components/layout/PageHeader; Button from @/components/ui/button; entities from @/data/entities;
 *          addDaysKey, awardXp, todayKey from @/features/gamification/xp;
 *          asArray, checkInEnergy5, clamp from @/features/pulse/model;
 *          freeWindowsFromNow, rankTasks from @/features/pulse/recommendation;
 *          useDashboardData from @/hooks/useDashboardData; formatTime from @/lib/format;
 *          companion modules from @/features/companion/*
 * [OUTPUT]: provides CompanionPage
 * [POS]: /companion route of web/src/routes, ported 1:1 from companion-DLinXCfV.js with on-device brain.ts replacing server fn K.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LoaderCircle, Sun } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { entities } from "@/data/entities";
import { companionReply } from "@/features/companion/brain";
import { Composer } from "@/features/companion/Composer";
import { ContextSidebar } from "@/features/companion/ContextSidebar";
import { CheckInDraftCard, TaskDraftCard } from "@/features/companion/DraftCards";
import { MessageBubble } from "@/features/companion/MessageBubble";
import type { CompanionMessagePayload, CompanionUiMessage } from "@/features/companion/types";
import { useVoice } from "@/features/companion/useVoice";
import { WelcomeCard } from "@/features/companion/WelcomeCard";
import { addDaysKey, awardXp, todayKey } from "@/features/gamification/xp";
import { asArray, checkInEnergy5, clamp } from "@/features/pulse/model";
import { freeWindowsFromNow, rankTasks } from "@/features/pulse/recommendation";
import { useDashboardData } from "@/hooks/useDashboardData";
import { formatTime } from "@/lib/format";

function parsePayload(raw: string | null | undefined): CompanionMessagePayload | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CompanionMessagePayload;
  } catch {
    return null;
  }
}

export function CompanionPage() {
  const dashboard = useDashboardData();
  const voice = useVoice();
  const [messages, setMessages] = useState<CompanionUiMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [savingMessageId, setSavingMessageId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [speakEnabled, setSpeakEnabled] = useState(false);
  const [now] = useState(() => new Date());
  const endRef = useRef<HTMLDivElement | null>(null);

  const windows = useMemo(() => freeWindowsFromNow(dashboard.events, { now }), [dashboard.events, now]);
  const currentEnergy = checkInEnergy5(dashboard.checkIn) ?? 3;
  const currentFocus =
    typeof dashboard.checkIn?.focus_rating === "number"
      ? clamp(Math.round(dashboard.checkIn.focus_rating), 1, 5)
      : currentEnergy;
  const topMatch =
    useMemo(
      () =>
        rankTasks(dashboard.tasks, {
          energy: currentEnergy * 2,
          windows: windows.slice(0, 1),
          predictions: dashboard.predictions,
          now,
        })[0] ?? null,
      [dashboard.tasks, currentEnergy, windows, dashboard.predictions, now],
    );
  const nextWindow = windows[0] ?? null;

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const latest = asArray(await entities.CompanionConversation.list("-last_message_at", 1))[0];
        if (!latest) return;
        if (active) setConversationId(latest.id);
        const rows = asArray(
          await entities.CompanionMessage.filter({ conversation_id: latest.id }, { sort: "created_date", limit: 60 }),
        );
        if (active) {
          setMessages(
            rows.map((row) => ({
              id: row.id,
              role: row.role,
              content: row.content,
              kind: row.kind || "text",
              payload: parsePayload(row.payload_json),
            })),
          );
        }
      } catch (error) {
        console.error(error);
      } finally {
        if (active) setLoadingHistory(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  const updateMessagePayload = async (messageId: string, nextPayload: CompanionMessagePayload) => {
    setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, payload: nextPayload } : m)));
    try {
      await entities.CompanionMessage.update(messageId, { payload_json: JSON.stringify(nextPayload) });
    } catch (error) {
      console.error(error);
    }
  };

  const sendMessage = async (rawText: string, spoken = false) => {
    const text = String(rawText ?? "").trim();
    if (!text || sending) return;

    setSending(true);
    setErrorMessage("");
    try {
      let convId = conversationId;
      if (!convId) {
        const created = await entities.CompanionConversation.create({
          title: text.slice(0, 60),
          last_message_at: new Date().toISOString(),
          message_count: 1,
        });
        convId = created.id;
        setConversationId(convId);
      }

      const userRow = await entities.CompanionMessage.create({
        conversation_id: convId,
        role: "user",
        content: text,
        kind: "text",
      });
      setMessages((prev) => [
        ...prev,
        { id: userRow.id, role: "user", content: text, kind: "text", payload: null, spoken },
      ]);

      const today = todayKey();
      const response = await companionReply({
        data: {
          message: text,
          today,
          tomorrow: addDaysKey(today, 1),
          nowIso: new Date().toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Toronto",
          windows: windows.slice(0, 4).map((w) => ({
            label: `${formatTime(w.start)}–${formatTime(w.end)}${w.until ? ` before ${w.until}` : ""}`,
            minutes: w.minutes,
          })),
          tasks: dashboard.tasks,
          events: dashboard.events,
          checkIn: dashboard.checkIn,
          predictions: dashboard.predictions,
          freeWindows: windows,
        },
      });

      const kind = response.task ? "task_draft" : response.checkIn ? "checkin_draft" : "text";
      const payload: CompanionMessagePayload = {
        task: response.task,
        subtasks: response.subtasks ?? [],
        checkIn: response.checkIn,
        missing: response.missing ?? [],
        targetTaskId: response.targetTaskId ?? "",
        saved: false,
        dismissed: false,
      };

      const assistantRow = await entities.CompanionMessage.create({
        conversation_id: convId,
        role: "assistant",
        content: response.reply,
        kind,
        payload_json: JSON.stringify(payload),
      });
      setMessages((prev) => [
        ...prev,
        { id: assistantRow.id, role: "assistant", content: response.reply, kind, payload },
      ]);

      await entities.CompanionConversation.update(convId, {
        last_message_at: new Date().toISOString(),
        message_count: messages.length + 2,
      });

      if (speakEnabled) voice.speak(response.reply);
    } catch (error) {
      console.error(error);
      setErrorMessage("I couldn't reach the assistant just now. Your message is still here — try again in a moment.");
    } finally {
      setSending(false);
    }
  };

  const confirmTask = async (message: CompanionUiMessage) => {
    if (!message.payload?.task) return;
    setSavingMessageId(message.id);
    try {
      const { task, subtasks = [], targetTaskId } = message.payload;
      const existingTarget =
        targetTaskId && subtasks.length > 0 ? dashboard.tasks.find((t) => t.id === targetTaskId) : null;
      const parentId = existingTarget
        ? existingTarget.id
        : (await entities.AcademicTask.create({ ...task, status: "todo" })).id;

      if (subtasks.length) {
        await entities.AcademicTask.bulkCreate(
          subtasks.map((step) => ({
            ...step,
            course: task.course ?? null,
            course_name: task.course_name ?? null,
            deadline: task.deadline,
            priority: task.priority,
            status: "todo" as const,
            parent_task_id: parentId,
            ai_assisted: true,
          })),
        );
      }

      await updateMessagePayload(message.id, { ...message.payload, saved: true });
      await dashboard.refresh();
      toast.success(subtasks.length ? `Task saved with ${subtasks.length} steps` : "Task saved");
    } finally {
      setSavingMessageId(null);
    }
  };

  const confirmCheckIn = async (message: CompanionUiMessage) => {
    if (!message.payload?.checkIn) return;
    setSavingMessageId(message.id);
    try {
      const created = await entities.EnergyCheckIn.create(message.payload.checkIn);
      await awardXp("checkin", { sourceId: created?.id });
      await updateMessagePayload(message.id, { ...message.payload, saved: true });
      await dashboard.refresh();
      toast.success("Check-in saved — your timeline and recommendations updated");
    } finally {
      setSavingMessageId(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="PULSE Companion"
        subtitle="Talk or type. Every answer uses your real tasks, calendar and energy — nothing is invented."
        action={
          <Button asChild variant="outline" className="rounded-xl">
            <Link to="/boost">
              <Sun className="mr-1.5 h-4 w-4" /> Boost my energy
            </Link>
          </Button>
        }
      />
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="rounded-2xl border border-border bg-card shadow-soft lg:col-span-2">
          <div className="max-h-[54vh] space-y-3 overflow-y-auto p-4">
            {loadingHistory && (
              <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <LoaderCircle className="h-4 w-4 animate-spin" /> Loading your conversation…
              </p>
            )}
            {!loadingHistory && messages.length === 0 && <WelcomeCard onPick={(prompt) => sendMessage(prompt)} />}
            {messages.map((message) => (
              <div key={message.id} className="space-y-1">
                <MessageBubble message={message} />
                {message.kind === "task_draft" && message.payload?.task && !message.payload.dismissed && (
                  <div className="ml-11">
                    <TaskDraftCard
                      task={message.payload.task}
                      subtasks={message.payload.subtasks ?? []}
                      saved={message.payload.saved}
                      busy={savingMessageId === message.id}
                      onConfirm={() => confirmTask(message)}
                      onCancel={() => updateMessagePayload(message.id, { ...message.payload!, dismissed: true })}
                    />
                  </div>
                )}
                {message.kind === "checkin_draft" && message.payload?.checkIn && !message.payload.dismissed && (
                  <div className="ml-11">
                    <CheckInDraftCard
                      checkIn={message.payload.checkIn}
                      saved={message.payload.saved}
                      busy={savingMessageId === message.id}
                      onConfirm={() => confirmCheckIn(message)}
                      onCancel={() => updateMessagePayload(message.id, { ...message.payload!, dismissed: true })}
                    />
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <p className="flex items-center gap-2 pl-11 text-xs text-muted-foreground">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> PULSE is reading that…
              </p>
            )}
            <div ref={endRef} />
          </div>
          {errorMessage && <p className="border-t border-border px-4 py-2 text-xs text-rose-600">{errorMessage}</p>}
          <div className="border-t border-border p-3">
            <Composer
              value={input}
              onChange={setInput}
              onSend={(text, spoken) => {
                setInput("");
                sendMessage(text, spoken);
              }}
              busy={sending}
              voice={voice}
              speakEnabled={speakEnabled}
              onToggleSpeak={() => {
                setSpeakEnabled((prev) => !prev);
                voice.stopSpeaking();
              }}
            />
            <p className="mt-2 text-[10px] leading-snug text-muted-foreground">
              Speech recognition and spoken replies run in your browser — no audio is recorded or stored. Replies are
              generated by PULSE's AI service, which uses integration credits per message.
            </p>
          </div>
        </section>
        <ContextSidebar
          checkIn={dashboard.checkIn}
          currentEnergy={currentEnergy}
          currentFocus={currentFocus}
          nextWindow={nextWindow}
          topMatch={topMatch}
        />
      </div>
    </div>
  );
}
