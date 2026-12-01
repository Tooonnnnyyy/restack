/**
 * [INPUT]: depends on AcademicTask, CalendarEvent, CompanionMessage, Demand, EnergyCheckIn, Priority from @/data/types;
 *          PredictionRow from @/features/pulse/model; FreeWindow from @/features/pulse/recommendation
 * [OUTPUT]: provides TaskDraft, SubtaskDraft, CheckInDraft, CompanionMessagePayload, CompanionUiMessage,
 *           CompanionWindowSummary, CompanionBrainInput, CompanionBrainRequest, CompanionBrainResponse, VoiceControls
 * [POS]: shared type contract of web/src/features/companion, ported from companion-DLinXCfV.js; imported by brain.ts,
 *        parsers.ts, useVoice.ts, UI components and routes/companion.tsx.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import type {
  AcademicTask,
  CalendarEvent,
  CompanionMessage,
  Demand,
  EnergyCheckIn,
  Priority,
} from "@/data/types";
import type { PredictionRow } from "@/features/pulse/model";
import type { FreeWindow } from "@/features/pulse/recommendation";

export interface TaskDraft {
  title: string;
  course?: string | null;
  course_name?: string | null;
  assessment_type?: string | null;
  description?: string | null;
  cognitive_demand: Demand;
  duration_minutes: number;
  deadline: string;
  priority: Priority;
  category?: string | null;
}

export interface SubtaskDraft {
  title: string;
  duration_minutes: number;
  cognitive_demand?: Demand;
  description?: string | null;
}

export interface CheckInDraft {
  energy_rating: number;
  focus_rating: number;
  reason: string;
  recorded_at?: string;
  source?: string;
}

export interface CompanionMessagePayload {
  task?: TaskDraft;
  subtasks?: SubtaskDraft[];
  checkIn?: CheckInDraft;
  missing?: string[];
  targetTaskId?: string;
  saved: boolean;
  dismissed: boolean;
}

export interface CompanionUiMessage {
  id: string;
  role: CompanionMessage["role"];
  content: string;
  kind: CompanionMessage["kind"];
  payload: CompanionMessagePayload | null;
  spoken?: boolean;
}

export interface CompanionWindowSummary {
  label: string;
  minutes: number;
}

export interface CompanionBrainInput {
  message: string;
  today: string;
  tomorrow: string;
  nowIso: string;
  timezone: string;
  windows: CompanionWindowSummary[];
  tasks?: AcademicTask[];
  events?: CalendarEvent[];
  checkIn?: EnergyCheckIn | null;
  predictions?: PredictionRow[];
  freeWindows?: FreeWindow[];
}

export interface CompanionBrainRequest {
  data: CompanionBrainInput;
}

export interface CompanionBrainResponse {
  reply: string;
  task?: TaskDraft;
  subtasks?: SubtaskDraft[];
  checkIn?: CheckInDraft;
  missing?: string[];
  targetTaskId?: string;
}

export interface VoiceControls {
  recognitionSupported: boolean;
  ttsSupported: boolean;
  listening: boolean;
  transcript: string;
  error: string;
  speaking: boolean;
  start: () => void;
  stop: () => void;
  reset: () => void;
  speak: (text: string) => void;
  stopSpeaking: () => void;
}
