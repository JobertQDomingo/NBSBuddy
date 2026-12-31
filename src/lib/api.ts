// Typed wrappers over the Rust commands (src-tauri/src/lib.rs). Shapes mirror the
// Rust structs' JSON, so field names stay snake_case.
import { invoke } from "@tauri-apps/api/core";

export class ApiError extends Error {
  /** "auth" (sign in again), "offline" (ZeroTier), "nbs" (NBS refused), "input" (fix the form), "update" (GitHub check or install) */
  constructor(public kind: string, message: string) {
    super(message);
  }
}

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(cmd, args);
  } catch (e) {
    const err = e as { kind?: string; message?: string };
    throw new ApiError(err?.kind ?? "nbs", err?.message ?? String(e));
  }
}

export type Me = {
  employee_id: number;
  employee_name: string;
  first_name: string;
  display_name: string;
  employee_code: string;
  position: string;
  department: string;
};

export type Profile = {
  employee_name: string;
  first_name: string;
  last_name: string;
  nickname: string;
  employee_code: string;
  position: string;
  department: string;
  division: string;
  team: string;
  branch: string;
  work_location: string;
  pay_group: string;
  employment_type: string;
  date_hired: string;
  employment_tenure: string;
  immediate_superior_employee: string;
  work_email_address: string;
};

export type Tone = "" | "danger" | "attention" | "success" | "muted";
export type Verdict = "" | "Done" | "Waiting" | "Due today" | "Needs action" | "Holiday";

export type Filing = {
  status: string;
  deletable: boolean;
  time_in: string;
  time_out: string;
  hours: string;
  reason: string;
  shift: string;
  customer: string;
};

export type Row = {
  date: string;
  label: string;
  today: boolean;
  /** A weekday that isn't marked as a holiday. */
  workday: boolean;
  verdict: Verdict;
  tone: Tone;
  ob_time: string;
  shift: string;
  hours: string;
  note: string;
  reasons: string;
  reasons_tip: string;
  status_tip: string;
  ob: Filing | null;
  cs: Filing | null;
  /** "Vacation Leave (half day) · For Approval"; empty when there's no leave. Read-only. */
  leave: string;
};

export type RailDay = {
  date: string;
  day: number;
  kind: "done" | "wait" | "due" | "act" | "holiday" | "up";
  today: boolean;
  struck: boolean;
  cutoff: boolean;
  tip: string;
};

export type Strip = { tone: Tone; headline: string; detail: string; cutoff: string; progress: string };
export type PeriodView = { label: string; today: string; rows: Row[]; strip: Strip; rail: RailDay[] };
/** keys: what the Shift search matches, lowercase ("7:30am", "17:30", "night", the name's words). */
export type ShiftOption = { id: number; name: string; time_in: string; time_out: string; keys: string[] };

export type FileRequest = {
  date: string;
  shift_id: number;
  shift_name: string;
  time_in: string;
  time_out: string;
  ob_reason: string;
  cs_reason: string;
  customer: string;
};
export type KindOutcome = { state: "created" | "skipped" | "failed"; message: string };
export type FileOutcome = { ob: KindOutcome; cs: KindOutcome };

export const api = {
  serverReachable: () => call<boolean>("server_reachable"),
  restoreSession: () => call<Me | null>("restore_session"),
  login: (username: string, password: string, remember: boolean) => call<Me>("login", { username, password, remember }),
  logout: () => call<void>("logout"),
  profile: () => call<Profile>("profile"),
  loadPeriod: (year: number, month: number, half: number) =>
    call<PeriodView>("load_period", { year, month, half, holidays: holidays.get() }),
  shiftsFor: (date: string) => call<ShiftOption[]>("shifts_for", { date }),
  customers: () => call<string[]>("customers"),
  fileDay: (request: FileRequest) => call<FileOutcome>("file_day", { request }),
  deleteFilings: (date: string, kinds: string[]) => call<string[]>("delete_filings", { date, kinds }),
  checkUpdate: () => call<string | null>("check_update"),
  installUpdate: () => call<void>("install_update"),
};

/** Per-PC conveniences (onboarding seen, last username, filing defaults). Never required. */
export const local = {
  get(key: string, fallback = ""): string {
    try {
      return localStorage.getItem(`nbsbuddy.${key}`) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(`nbsbuddy.${key}`, value);
    } catch {
      /* private mode / blocked storage: fine */
    }
  },
};

/** Days marked as holidays on this PC: ISO date -> name ("" without one). NBS never sees them. */
export const holidays = {
  get(): Record<string, string> {
    try {
      return JSON.parse(local.get("holidays", "{}"));
    } catch {
      return {};
    }
  },
  /** null removes the mark. */
  set(date: string, name: string | null) {
    const all = holidays.get();
    if (name === null) delete all[date];
    else all[date] = name;
    local.set("holidays", JSON.stringify(all));
  },
};

/** Install updates when NBSBuddy starts (Settings). On unless the user turned it off. */
export const autoUpdate = {
  get: () => local.get("autoUpdate") !== "0",
  set: (on: boolean) => local.set("autoUpdate", on ? "1" : "0"),
};

/** What a new filing starts with until Settings changes it. */
export const DEFAULTS = { obReason: "Work from home", csReason: "WFH", customer: "315 CORPORATE OFFICE" };
export type Defaults = typeof DEFAULTS;

/** This PC's filing defaults; a blank or missing one falls back to the built-in value. */
export const defaults = {
  get: (): Defaults => ({
    obReason: local.get("obReason").trim() || DEFAULTS.obReason,
    csReason: local.get("csReason").trim() || DEFAULTS.csReason,
    customer: local.get("customer").trim() || DEFAULTS.customer,
  }),
  set(d: Defaults) {
    for (const [key, value] of Object.entries(d)) local.set(key, value.trim());
  },
};
