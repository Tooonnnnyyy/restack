/**
 * [INPUT]: depends on supabase/isCloud from ./supabase, localTable from ./local, row types from ./types
 * [OUTPUT]: provides `entities` — one Base44-SDK-shaped repository per table (list/filter/get/create/bulkCreate/update/
 *           delete/deleteMany) — plus the Repository interface and Query type
 * [POS]: data-access boundary of web/src/data. Pages call entities.X exactly as the Base44 original called
 *        base44.entities.X. Two interchangeable backends sit behind it:
 *        cloud = Postgres via Supabase (row-level security per user), local = IndexedDB on this device.
 *        Local rows get the same column defaults as the SQL schema, so pages cannot tell the difference.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
import { isCloud, supabase } from "./supabase";
import { localTable } from "./local";
import type {
  AcademicTask,
  ActivitySession,
  BreathingSession,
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
  SavedResource,
  TaskFeedback,
  UserProfile,
  XpEvent,
} from "./types";

/* ---------------------------------------------------------------- query --- */
type Operator = { $gte?: unknown; $gt?: unknown; $lte?: unknown; $lt?: unknown; $ne?: unknown; $in?: unknown[] };
export type Query = Record<string, unknown>;
export type ListOptions = { sort?: string; limit?: number };
export type Writable<T> = Partial<Omit<T, "id" | "user_id" | "created_date" | "updated_date">>;

const isOperator = (v: unknown): v is Operator =>
  !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).some((k) => k.startsWith("$"));

const normalizeOptions = (sortOrOptions?: string | ListOptions, limit?: number): ListOptions =>
  typeof sortOrOptions === "string" ? { sort: sortOrOptions, limit } : { ...sortOrOptions, limit: sortOrOptions?.limit ?? limit };

export interface Repository<T extends { id: string }> {
  readonly table: string;
  list(sort?: string, limit?: number): Promise<T[]>;
  filter(query: Query, sortOrOptions?: string | ListOptions, limit?: number): Promise<T[]>;
  get(id: string): Promise<T>;
  create(data: Writable<T>): Promise<T>;
  bulkCreate(rows: Writable<T>[]): Promise<T[]>;
  update(id: string, data: Writable<T>): Promise<T>;
  delete(id: string): Promise<void>;
  deleteMany(query: Query): Promise<void>;
}

/* ---------------------------------------------------------------- cloud --- */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Builder = any;

function applyQuery(builder: Builder, query: Query): Builder {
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

function applyOptions(builder: Builder, { sort, limit }: ListOptions): Builder {
  let b = builder;
  if (sort) b = b.order(sort.replace(/^-/, ""), { ascending: !sort.startsWith("-") });
  if (limit) b = b.limit(limit);
  return b;
}

function unwrap<T>({ data, error }: { data: T | null; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data as T;
}

class SupabaseRepository<T extends { id: string }> implements Repository<T> {
  constructor(readonly table: string) {}
  private from() {
    return supabase!.from(this.table);
  }
  async list(sort?: string, limit?: number) {
    return unwrap<T[]>(await applyOptions(this.from().select("*"), { sort, limit }));
  }
  async filter(query: Query, sortOrOptions?: string | ListOptions, limit?: number) {
    return unwrap<T[]>(await applyOptions(applyQuery(this.from().select("*"), query), normalizeOptions(sortOrOptions, limit)));
  }
  async get(id: string) {
    return unwrap<T>(await this.from().select("*").eq("id", id).single());
  }
  async create(data: Writable<T>) {
    return unwrap<T>(await this.from().insert(data as never).select("*").single());
  }
  async bulkCreate(rows: Writable<T>[]) {
    if (!rows.length) return [];
    return unwrap<T[]>(await this.from().insert(rows as never).select("*"));
  }
  async update(id: string, data: Writable<T>) {
    return unwrap<T>(await this.from().update(data as never).eq("id", id).select("*").single());
  }
  async delete(id: string) {
    unwrap(await this.from().delete().eq("id", id));
  }
  async deleteMany(query: Query) {
    if (!Object.keys(query).length) throw new Error(`deleteMany on ${this.table} needs a filter`);
    unwrap(await applyQuery(this.from().delete(), query));
  }
}

/* ---------------------------------------------------------------- local --- */
export const LOCAL_USER_ID = "00000000-0000-4000-8000-000000000001";

/** Mirrors the SQL column defaults in supabase/migrations, so local rows look like cloud rows. */
const DEFAULTS: Record<string, () => Record<string, unknown>> = {
  user_profiles: () => ({
    chronotype: "neutral",
    baseline_energy: 6,
    wake_time: "07:30",
    sleep_time: "23:30",
    study_periods: [],
    reminder_morning: true,
    reminder_midday: true,
    reminder_afternoon: true,
    reminder_evening: true,
    is_demo: false,
    plan: "free",
    trial_used: false,
  }),
  calendar_connections: () => ({ enabled: true }),
  calendar_events: () => ({ event_type: "personal", all_day: false }),
  academic_tasks: () => ({ cognitive_demand: "medium", duration_minutes: 30, status: "todo", priority: "medium", ai_assisted: false }),
  energy_check_ins: () => ({ recorded_at: new Date().toISOString() }),
  task_feedback: () => ({ recorded_at: new Date().toISOString() }),
  recommendations: () => ({ recommended_at: new Date().toISOString() }),
  companion_conversations: () => ({ message_count: 0 }),
  companion_messages: () => ({ kind: "text" }),
  energy_activities: () => ({ is_custom: true }),
  activity_sessions: () => ({ started_at: new Date().toISOString() }),
  xp_events: () => {
    const d = new Date();
    return { day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` };
  },
  breathing_sessions: () => ({ recorded_at: new Date().toISOString() }),
  saved_resources: () => ({ saved_at: new Date().toISOString() }),
};

const comparable = (v: unknown) => (v instanceof Date ? v.toISOString() : v);

function matches(row: Record<string, unknown>, query: Query) {
  return Object.entries(query).every(([field, expected]) => {
    const actual = comparable(row[field]) as string | number | null | undefined;
    if (isOperator(expected)) {
      const cmp = (x: unknown) => comparable(x) as string | number;
      if (expected.$gte !== undefined && !(actual != null && actual >= cmp(expected.$gte))) return false;
      if (expected.$gt !== undefined && !(actual != null && actual > cmp(expected.$gt))) return false;
      if (expected.$lte !== undefined && !(actual != null && actual <= cmp(expected.$lte))) return false;
      if (expected.$lt !== undefined && !(actual != null && actual < cmp(expected.$lt))) return false;
      if (expected.$ne !== undefined && actual === (expected.$ne ?? null)) return false;
      if (expected.$in !== undefined && !expected.$in.includes(actual)) return false;
      return true;
    }
    if (expected === null) return actual === null || actual === undefined;
    return actual === expected;
  });
}

function sortRows<T>(rows: T[], sort?: string) {
  if (!sort) return rows;
  const field = sort.replace(/^-/, "");
  const dir = sort.startsWith("-") ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = (a as Record<string, unknown>)[field] as string | number | null;
    const y = (b as Record<string, unknown>)[field] as string | number | null;
    if (x === y) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return x < y ? -dir : dir;
  });
}

class LocalRepository<T extends { id: string }> implements Repository<T> {
  private readonly store;
  constructor(readonly table: string) {
    this.store = localTable<T>(table);
  }
  private stamp(data: Writable<T>): T {
    const now = new Date().toISOString();
    return {
      ...(DEFAULTS[this.table]?.() ?? {}),
      ...data,
      id: crypto.randomUUID(),
      user_id: LOCAL_USER_ID,
      created_date: now,
      updated_date: now,
    } as unknown as T;
  }
  async list(sort?: string, limit?: number) {
    const rows = sortRows(await this.store.all(), sort);
    return limit ? rows.slice(0, limit) : rows;
  }
  async filter(query: Query, sortOrOptions?: string | ListOptions, limit?: number) {
    const { sort, limit: max } = normalizeOptions(sortOrOptions, limit);
    const rows = sortRows((await this.store.all()).filter((r) => matches(r as Record<string, unknown>, query)), sort);
    return max ? rows.slice(0, max) : rows;
  }
  async get(id: string) {
    const row = await this.store.get(id);
    if (!row) throw new Error(`${this.table} ${id} not found`);
    return row;
  }
  async create(data: Writable<T>) {
    const row = this.stamp(data);
    await this.store.putMany([row]);
    return row;
  }
  async bulkCreate(rows: Writable<T>[]) {
    const stamped = rows.map((r) => this.stamp(r));
    await this.store.putMany(stamped);
    return stamped;
  }
  async update(id: string, data: Writable<T>) {
    const row = { ...(await this.get(id)), ...data, updated_date: new Date().toISOString() } as T;
    await this.store.putMany([row]);
    return row;
  }
  async delete(id: string) {
    await this.store.removeMany([id]);
  }
  async deleteMany(query: Query) {
    if (!Object.keys(query).length) throw new Error(`deleteMany on ${this.table} needs a filter`);
    const ids = (await this.store.all()).filter((r) => matches(r as Record<string, unknown>, query)).map((r) => r.id);
    await this.store.removeMany(ids);
  }
}

/* ------------------------------------------------------------- registry --- */
const repo = <T extends { id: string }>(table: string): Repository<T> =>
  isCloud ? new SupabaseRepository<T>(table) : new LocalRepository<T>(table);

export const entities = {
  UserProfile: repo<UserProfile>("user_profiles"),
  CalendarEvent: repo<CalendarEvent>("calendar_events"),
  AcademicTask: repo<AcademicTask>("academic_tasks"),
  EnergyCheckIn: repo<EnergyCheckIn>("energy_check_ins"),
  EnergyPrediction: repo<EnergyPrediction>("energy_predictions"),
  TaskFeedback: repo<TaskFeedback>("task_feedback"),
  CompanionConversation: repo<CompanionConversation>("companion_conversations"),
  CompanionMessage: repo<CompanionMessage>("companion_messages"),
  Recommendation: repo<Recommendation>("recommendations"),
  EnergyActivity: repo<EnergyActivity>("energy_activities"),
  ActivitySession: repo<ActivitySession>("activity_sessions"),
  XpEvent: repo<XpEvent>("xp_events"),
  RestDay: repo<RestDay>("rest_days"),
  HealthSample: repo<HealthSample>("health_samples"),
  CalendarConnection: repo<CalendarConnection>("calendar_connections"),
  DeviceToken: repo<DeviceToken>("device_tokens"),
  BreathingSession: repo<BreathingSession>("breathing_sessions"),
  SavedResource: repo<SavedResource>("saved_resources"),
};

export type Entities = typeof entities;
