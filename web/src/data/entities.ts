/**
 * [INPUT]: depends on supabase from ./supabase and row types from ./types
 * [OUTPUT]: provides `entities`, a Base44-SDK-shaped repository (list/filter/get/create/bulkCreate/update/delete/deleteMany) per table
 * [POS]: data-access boundary of web/src/data. Ported PULSE pages call entities.X exactly as they called base44.entities.X,
 *        so page code stays faithful to the Base44 original while Postgres + RLS enforce per-user access.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { supabase } from "./supabase";
import type {
  AcademicTask,
  ActivitySession,
  CalendarConnection,
  CalendarEvent,
  CompanionConversation,
  CompanionMessage,
  DeviceToken,
  EnergyActivity,
  EnergyCheckIn,
  EnergyPrediction,
  HealthSample,
  Recommendation,
  RestDay,
  TaskFeedback,
  UserProfile,
  XpEvent,
} from "./types";

/* ---------------------------------------------------------------- query --- */
type Operator = { $gte?: unknown; $gt?: unknown; $lte?: unknown; $lt?: unknown; $ne?: unknown; $in?: unknown[] };
export type Query = Record<string, unknown | Operator>;
export type ListOptions = { sort?: string; limit?: number };
type Writable<T> = Partial<Omit<T, "id" | "user_id" | "created_date" | "updated_date">>;

const isOperator = (v: unknown): v is Operator =>
  !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).some((k) => k.startsWith("$"));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyQuery(builder: any, query: Query) {
  let b = builder;
  for (const [field, value] of Object.entries(query)) {
    if (isOperator(value)) {
      if (value.$gte !== undefined) b = b.gte(field, value.$gte);
      if (value.$gt !== undefined) b = b.gt(field, value.$gt);
      if (value.$lte !== undefined) b = b.lte(field, value.$lte);
      if (value.$lt !== undefined) b = b.lt(field, value.$lt);
      if (value.$ne !== undefined) b = value.$ne === null ? b.not(field, "is", null) : b.neq(field, value.$ne);
      if (value.$in !== undefined) b = b.in(field, value.$in);
    } else if (value === null) {
      b = b.is(field, null);
    } else {
      b = b.eq(field, value);
    }
  }
  return b;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyListOptions(builder: any, { sort, limit }: ListOptions) {
  let b = builder;
  if (sort) {
    const desc = sort.startsWith("-");
    b = b.order(desc ? sort.slice(1) : sort, { ascending: !desc });
  }
  if (limit) b = b.limit(limit);
  return b;
}

function unwrap<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data as T;
}

/* --------------------------------------------------------------- entity --- */
export class Entity<T extends { id: string }> {
  constructor(readonly table: string) {}

  /** list("-created_date", 50) — Base44 signature. */
  async list(sort?: string, limit?: number): Promise<T[]> {
    return unwrap(await applyListOptions(supabase.from(this.table).select("*"), { sort, limit }));
  }

  /** filter(query, "-recorded_at", 20) or filter(query, { sort, limit }) — both Base44 forms. */
  async filter(query: Query, sortOrOptions?: string | ListOptions, limit?: number): Promise<T[]> {
    const options = typeof sortOrOptions === "string" ? { sort: sortOrOptions, limit } : { ...sortOrOptions };
    return unwrap(await applyListOptions(applyQuery(supabase.from(this.table).select("*"), query), options));
  }

  async get(id: string): Promise<T> {
    return unwrap(await supabase.from(this.table).select("*").eq("id", id).single());
  }

  async create(data: Writable<T>): Promise<T> {
    return unwrap(await supabase.from(this.table).insert(data as never).select("*").single());
  }

  async bulkCreate(rows: Writable<T>[]): Promise<T[]> {
    if (!rows.length) return [];
    return unwrap(await supabase.from(this.table).insert(rows as never).select("*"));
  }

  async update(id: string, data: Writable<T>): Promise<T> {
    return unwrap(await supabase.from(this.table).update(data as never).eq("id", id).select("*").single());
  }

  async delete(id: string): Promise<void> {
    unwrap(await supabase.from(this.table).delete().eq("id", id));
  }

  async deleteMany(query: Query): Promise<void> {
    if (!Object.keys(query).length) throw new Error(`deleteMany on ${this.table} needs a filter`);
    unwrap(await applyQuery(supabase.from(this.table).delete(), query));
  }
}

/* ------------------------------------------------------------- registry --- */
export const entities = {
  UserProfile: new Entity<UserProfile>("user_profiles"),
  CalendarEvent: new Entity<CalendarEvent>("calendar_events"),
  AcademicTask: new Entity<AcademicTask>("academic_tasks"),
  EnergyCheckIn: new Entity<EnergyCheckIn>("energy_check_ins"),
  EnergyPrediction: new Entity<EnergyPrediction>("energy_predictions"),
  TaskFeedback: new Entity<TaskFeedback>("task_feedback"),
  CompanionConversation: new Entity<CompanionConversation>("companion_conversations"),
  CompanionMessage: new Entity<CompanionMessage>("companion_messages"),
  Recommendation: new Entity<Recommendation>("recommendations"),
  EnergyActivity: new Entity<EnergyActivity>("energy_activities"),
  ActivitySession: new Entity<ActivitySession>("activity_sessions"),
  XpEvent: new Entity<XpEvent>("xp_events"),
  RestDay: new Entity<RestDay>("rest_days"),
  HealthSample: new Entity<HealthSample>("health_samples"),
  CalendarConnection: new Entity<CalendarConnection>("calendar_connections"),
  DeviceToken: new Entity<DeviceToken>("device_tokens"),
};

export type Entities = typeof entities;
