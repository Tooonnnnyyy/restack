/**
 * [INPUT]: none
 * [OUTPUT]: provides the TypeScript shape of every PULSE table row
 * [POS]: type contract of web/src/data. Mirrors supabase/migrations one-to-one; a column added there is added here.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */

export interface BaseRecord {
  id: string;
  user_id: string;
  created_date: string;
  updated_date: string;
}

export type Chronotype = "morning_lark" | "neutral" | "night_owl";
export type Demand = "low" | "medium" | "high";
export type Priority = "low" | "medium" | "high";
export type TaskStatus = "todo" | "in_progress" | "done";
export type DayWindow = "morning" | "midday" | "afternoon" | "evening";

export interface UserProfile extends BaseRecord {
  display_name: string | null;
  university: string | null;
  program: string | null;
  year_of_study: string | null;
  chronotype: Chronotype;
  baseline_energy: number;
  wake_time: string;
  sleep_time: string;
  morning_energy: number | null;
  afternoon_energy: number | null;
  evening_energy: number | null;
  study_periods: string[];
  scheduling_mode: string | null;
  reminder_morning: boolean;
  reminder_midday: boolean;
  reminder_afternoon: boolean;
  reminder_evening: boolean;
  demo_calendar_connected: boolean | null;
  is_demo: boolean;
  timezone: string | null;
  plan: "free" | "pro";
  pro_since: string | null;
  pro_until: string | null;
  trial_used: boolean;
}

export type CalendarSource = "sample" | "manual" | "google" | "ics" | "apple" | "pulse" | "demo";

export interface CalendarEvent extends BaseRecord {
  title: string;
  event_type: string;
  location: string | null;
  start_time: string;
  end_time: string;
  source: CalendarSource | null;
  notes: string | null;
  all_day: boolean;
  external_id: string | null;
  connection_id: string | null;
  task_id: string | null;
}

export interface AcademicTask extends BaseRecord {
  title: string;
  course: string | null;
  course_name: string | null;
  assessment_type: string | null;
  description: string | null;
  cognitive_demand: Demand;
  duration_minutes: number;
  deadline: string | null;
  status: TaskStatus;
  priority: Priority;
  parent_task_id: string | null;
  ai_assisted: boolean;
  started_at: string | null;
  completed_at: string | null;
  scheduled_start: string | null;
  scheduled_end: string | null;
  category: string | null;
}

export interface EnergyCheckIn extends BaseRecord {
  energy_rating: number | null;
  focus_rating: number | null;
  energy_level: number | null;
  reason: string | null;
  recorded_at: string;
  source: string | null;
}

export interface EnergyPrediction extends BaseRecord {
  hour: number;
  predicted_energy: number;
  prediction_date: string;
  confidence: number | null;
  source: string | null;
}

export interface TaskFeedback extends BaseRecord {
  task_id: string | null;
  task_title: string | null;
  course: string | null;
  completed: boolean | null;
  estimated_minutes: number | null;
  minutes_spent: number | null;
  energy_before: number | null;
  energy_after: number | null;
  focus_before: number | null;
  focus_after: number | null;
  focus_rating: number | null;
  difficulty_rating: number | null;
  difficulty_felt: "easier" | "as_expected" | "harder" | null;
  notes: string | null;
  recorded_at: string;
}

export interface CompanionConversation extends BaseRecord {
  title: string | null;
  last_message_at: string | null;
  message_count: number;
}

export interface CompanionMessage extends BaseRecord {
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  kind: "text" | "task_draft" | "checkin_draft";
  payload_json: string | null;
}

export interface Recommendation extends BaseRecord {
  task_id: string | null;
  task_title: string | null;
  match_score: number | null;
  recommended_at: string;
  available_minutes: number | null;
  task_duration_minutes: number | null;
  energy_level: number | null;
  explanation: string | null;
}

export interface EnergyActivity extends BaseRecord {
  activity_id: string | null;
  activity_name: string;
  minutes: number | null;
  is_custom: boolean;
  description: string | null;
}

export interface ActivitySession extends BaseRecord {
  activity_id: string | null;
  activity_name: string | null;
  started_at: string;
  completed_at: string | null;
  minutes_elapsed: number | null;
  energy_before: number | null;
  energy_after: number | null;
  focus_before: number | null;
  focus_after: number | null;
  status: string | null;
  category: string | null;
  duration_minutes: number | null;
}

export interface XpEvent extends BaseRecord {
  action: string;
  source_id: string | null;
  xp: number;
  note: string | null;
  minutes: number | null;
  day: string;
  day_window: string | null;
}

export interface RestDay extends BaseRecord {
  day: string;
}

export type HealthMetric =
  | "heart_rate"
  | "resting_heart_rate"
  | "hrv_sdnn"
  | "sleep_minutes"
  | "steps"
  | "active_energy"
  | "respiratory_rate"
  | "exercise_minutes";

export interface HealthSample extends BaseRecord {
  metric: HealthMetric;
  value: number;
  unit: string;
  start_at: string;
  end_at: string | null;
  source: string;
  device: string | null;
}

export interface CalendarConnection extends BaseRecord {
  provider: "google" | "ics" | "apple";
  label: string;
  ics_url: string | null;
  last_synced_at: string | null;
  last_error: string | null;
  enabled: boolean;
}

export interface DeviceToken extends BaseRecord {
  label: string;
  scope: "health:write" | "calendar:read";
  token_prefix: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

export type BreathingTechnique = "box" | "four_seven_eight" | "physiological_sigh" | "coherent";

export interface BreathingSession extends BaseRecord {
  technique: BreathingTechnique;
  cycles: number;
  seconds: number;
  mood_before: number | null;
  mood_after: number | null;
  heart_rate_before: number | null;
  heart_rate_after: number | null;
  recorded_at: string;
}

export interface SavedResource extends BaseRecord {
  resource_id: string;
  note: string | null;
  saved_at: string;
}
