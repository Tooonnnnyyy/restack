/**
 * [INPUT]: depends on Dialog/Button/Input/Label/Select from @/components/ui/*, EVENT_TYPES from ./timeline,
 *          CalendarEvent from @/data/types
 * [OUTPUT]: provides EventDialog, EventDialogProps, and EventSubmitPayload
 * [POS]: add/edit commitment modal of web/src/features/schedule, ported 1:1 from schedule-DOKhKzRk.js (je);
 *        opened by SchedulePage for creating manual events or editing existing demo calendar events.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { CalendarEvent } from "@/data/types";
import { EVENT_TYPES } from "./timeline";

export interface EventSubmitPayload {
  title: string;
  event_type: string;
  location: string;
  start_time: string;
  end_time: string;
}

export interface EventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: CalendarEvent | null;
  onSubmit: (payload: EventSubmitPayload) => void | Promise<void>;
}

interface EventFormState {
  title: string;
  event_type: string;
  location: string;
  start_time: string;
  end_time: string;
}

const pad2 = (value: number) => String(value).padStart(2, "0");

const toLocalDateTime = (date: Date) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;

const createDefaultForm = (): EventFormState => {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start.getTime() + 36e5);
  return {
    title: "",
    event_type: "class",
    location: "",
    start_time: toLocalDateTime(start),
    end_time: toLocalDateTime(end),
  };
};

export function EventDialog({ open, onOpenChange, event, onSubmit }: EventDialogProps) {
  const [form, setForm] = useState<EventFormState>(createDefaultForm);
  const setField = (key: keyof EventFormState) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  useEffect(() => {
    if (!open) return;
    setForm(
      event
        ? {
            title: event.title || "",
            event_type: event.event_type || "class",
            location: event.location || "",
            start_time: toLocalDateTime(new Date(event.start_time)),
            end_time: toLocalDateTime(new Date(event.end_time)),
          }
        : createDefaultForm(),
    );
  }, [open, event]);

  const handleSave = () => {
    if (!form.title.trim()) return;
    const start = new Date(form.start_time);
    const end = new Date(form.end_time);
    if (end <= start) return;
    onSubmit({
      title: form.title.trim(),
      event_type: form.event_type,
      location: form.location.trim(),
      start_time: start.toISOString(),
      end_time: end.toISOString(),
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[20px] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">{event ? "Edit commitment" : "Add commitment"}</DialogTitle>
          <DialogDescription>
            Classes, club meetings, practice and shifts all shape the time you actually have. Changes stay in PULSE&apos;s
            demo calendar — nothing is sent to Google.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="event-title">What is it?</Label>
            <Input
              id="event-title"
              value={form.title}
              onChange={(e) => setField("title")(e.target.value)}
              placeholder="e.g. Debate club exec meeting"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={form.event_type} onValueChange={setField("event_type")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EVENT_TYPES.map((typeOption) => (
                    <SelectItem key={typeOption.value} value={typeOption.value}>
                      {typeOption.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-location">Where</Label>
              <Input
                id="event-location"
                value={form.location}
                onChange={(e) => setField("location")(e.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="event-start">Starts</Label>
              <Input
                id="event-start"
                type="datetime-local"
                value={form.start_time}
                onChange={(e) => setField("start_time")(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="event-end">Ends</Label>
              <Input
                id="event-end"
                type="datetime-local"
                value={form.end_time}
                onChange={(e) => setField("end_time")(e.target.value)}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} className="bg-primary text-primary-foreground">
            {event ? "Save changes" : "Add to schedule"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
