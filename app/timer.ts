export const phases = ["focus", "short", "long"] as const;
export type Phase = (typeof phases)[number];
export type Durations = Record<Phase, number>;
export type CustomPreset = { id: string; label: string; durations: Durations };

export const phaseLabels: Record<Phase, string> = {
  focus: "Focus",
  short: "Short Break",
  long: "Long Break",
};

export const presets = {
  pomodoro: { label: "Pomodoro (25/5)", durations: { focus: 25, short: 5, long: 15 } },
  deep: { label: "Deep Focus (50/10)", durations: { focus: 50, short: 10, long: 20 } },
  quick: { label: "Quick Focus (15/3)", durations: { focus: 15, short: 3, long: 10 } },
} satisfies Record<string, { label: string; durations: Durations }>;

export type Session = {
  id: string;
  phase: Phase;
  minutes: number;
  finishedAt: number;
};

export type Timer = {
  id: string | null;
  phase: Phase;
  duration: number;
  remaining: number;
  endsAt: number | null;
};

export type Dashboard = {
  timer: Timer;
  preset: string;
  customPresets: CustomPreset[];
  goal: number;
  dark: boolean;
  soundEnabled: boolean;
  volume: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  longBreakEvery: number;
  cycleFocusCount: number;
  sessions: Session[];
  sessionsResetAt: number;
  pendingFocusIds: string[];
  chimedCompletionId: string | null;
};

export type DashboardPreferences = Partial<Pick<Dashboard,
  "goal" | "longBreakEvery" | "autoStartBreaks" | "autoStartFocus" | "soundEnabled" | "volume"
>>;

const minute = 60_000;
export const maxDurationMinutes = 90;
export const maxPresetNameLength = 40;
export const guestStorageKey = "focus-loop:v1:guest";

export function localDay(timestamp: number) {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export function initialDashboard(): Dashboard {
  return {
    timer: { id: null, phase: "focus", duration: 25 * minute, remaining: 25 * minute, endsAt: null },
    preset: "pomodoro",
    customPresets: [],
    goal: 4,
    dark: false,
    soundEnabled: true,
    volume: 40,
    autoStartBreaks: false,
    autoStartFocus: false,
    longBreakEvery: 4,
    cycleFocusCount: 0,
    sessions: [],
    sessionsResetAt: 0,
    pendingFocusIds: [],
    chimedCompletionId: null,
  };
}

export const builtInPresets = Object.entries(presets).map(([id, preset]) => ({ id, ...preset }));

export function getDurations(dashboard: Dashboard) {
  return builtInPresets.find(({ id }) => id === dashboard.preset)?.durations
    ?? dashboard.customPresets.find(({ id }) => id === dashboard.preset)?.durations
    ?? presets.pomodoro.durations;
}

export function newTimer(dashboard: Dashboard, phase: Phase): Timer {
  const duration = getDurations(dashboard)[phase] * minute;
  return { id: null, phase, duration, remaining: duration, endsAt: null };
}

export function timeLeft(timer: Timer, now: number) {
  return timer.endsAt === null ? timer.remaining : Math.max(0, Math.min(timer.duration, timer.endsAt - now));
}

export function formatTime(milliseconds: number) {
  const seconds = Math.ceil(milliseconds / 1_000);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function isInProgress(timer: Timer) {
  return timer.endsAt !== null || timer.remaining < timer.duration;
}

export function refreshIdleTimer(dashboard: Dashboard) {
  return isInProgress(dashboard.timer) ? dashboard : { ...dashboard, timer: newTimer(dashboard, dashboard.timer.phase) };
}

export function newId() {
  const random = crypto.getRandomValues(new Uint32Array(4));
  return Array.from(random, (part) => part.toString(16).padStart(8, "0")).join("");
}

export function toggleTimer(timer: Timer, now: number): Timer {
  if (timer.endsAt !== null) return { ...timer, endsAt: null, remaining: timeLeft(timer, now) };
  return { ...timer, id: timer.id ?? newId(), endsAt: now + timer.remaining };
}

function advancePhase(dashboard: Dashboard, now: number, finishedAt: number | null, allowAutoStart: boolean): Dashboard {
  const { phase, duration, id } = dashboard.timer;
  const sessionId = id ?? `${phase}-${finishedAt}`;
  const completed = finishedAt !== null && !dashboard.sessions.some((session) => session.id === sessionId);
  const sessions = completed
    ? [{ id: sessionId, phase, minutes: duration / minute, finishedAt }, ...dashboard.sessions]
    : dashboard.sessions;

  let cycleFocusCount = dashboard.cycleFocusCount;
  if (phase === "long") cycleFocusCount = 0;
  if (phase === "focus" && completed) cycleFocusCount = Math.min(10, cycleFocusCount + 1);

  const nextPhase: Phase = phase !== "focus" ? "focus" : cycleFocusCount >= dashboard.longBreakEvery ? "long" : "short";
  const autoStart = allowAutoStart && completed && (nextPhase === "focus" ? dashboard.autoStartFocus : dashboard.autoStartBreaks);
  const timer = newTimer(dashboard, nextPhase);
  return { ...dashboard, cycleFocusCount, sessions, timer: autoStart ? toggleTimer(timer, now) : timer };
}

export function skipPhase(dashboard: Dashboard, now: number) {
  return advancePhase(dashboard, now, null, false);
}

export function resetSessionCounters(dashboard: Dashboard, now: number) {
  return { ...dashboard, sessionsResetAt: now, cycleFocusCount: 0 };
}

export function settleTimer(dashboard: Dashboard, now: number, allowAutoStart = true) {
  const { endsAt } = dashboard.timer;
  return endsAt !== null && endsAt <= now ? advancePhase(dashboard, now, endsAt, allowAutoStart) : dashboard;
}

export function labelInUse(dashboard: Dashboard, label: string, id?: string) {
  const normalized = label.toLowerCase();
  return [...builtInPresets, ...dashboard.customPresets].some((preset) => preset.id !== id && preset.label.toLowerCase() === normalized);
}

type StoredRecord = Record<string, unknown>;

function record(value: unknown): StoredRecord | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as StoredRecord : undefined;
}

function integerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function timestamp(value: unknown): value is number {
  return integerInRange(value, 1, 8_640_000_000_000_000);
}

function validPhase(value: unknown): value is Phase {
  return phases.some((phase) => phase === value);
}

function readDurations(value: unknown): Durations | undefined {
  const obj = record(value);
  if (!obj) return;
  const { focus, short, long } = obj;
  if (integerInRange(focus, 1, maxDurationMinutes) && integerInRange(short, 1, maxDurationMinutes) && integerInRange(long, 1, maxDurationMinutes)) {
    return { focus, short, long };
  }
}

export function readSessions(value: unknown): Session[] {
  if (!Array.isArray(value)) return [];
  const unique = new Map<string, Session>();
  for (const candidate of value) {
    const session = record(candidate);
    if (!session) continue;
    const { id, phase, minutes, finishedAt } = session;
    if (typeof id !== "string" || !id || id === "example-break" || id === "example-focus") continue;
    if (!unique.has(id) && validPhase(phase) && integerInRange(minutes, 1, maxDurationMinutes) && timestamp(finishedAt)) {
      unique.set(id, { id, phase, minutes, finishedAt });
    }
  }
  return Array.from(unique.values());
}

function readPresets(dashboard: Dashboard, stored: StoredRecord, legacy: boolean) {
  if (legacy) {
    const durations = readDurations(stored.custom);
    if (durations && (stored.preset === "custom" || phases.some((phase) => durations[phase] !== presets.pomodoro.durations[phase]))) {
      dashboard.customPresets.push({ id: "custom", label: "Custom", durations });
    }
    return;
  }

  if (!Array.isArray(stored.customPresets)) return;
  for (const candidate of stored.customPresets) {
    const preset = record(candidate);
    if (!preset || typeof preset.id !== "string" || typeof preset.label !== "string") continue;
    const { id } = preset;
    const label = preset.label.trim();
    const durations = readDurations(preset.durations);
    if (!id || !label || label.length > maxPresetNameLength || !durations || labelInUse(dashboard, label)) continue;
    if (id === "create-preset" || [...builtInPresets, ...dashboard.customPresets].some((entry) => entry.id === id)) continue;
    dashboard.customPresets.push({ id, label, durations });
  }
}

function readTimer(stored: unknown, dashboard: Dashboard, legacy: boolean): Timer {
  const timer = record(stored);
  if (!timer || !validPhase(timer.phase)) return newTimer(dashboard, "focus");
  const fresh = newTimer(dashboard, timer.phase);
  const { remaining, endsAt, id } = timer;
  const duration = legacy ? fresh.duration : timer.duration;

  // Previously a fresh dashboard started a sample countdown immediately.
  if (legacy && timer.phase === "focus" && dashboard.preset === "pomodoro" && remaining === 1_477_000 && timestamp(endsAt)) return fresh;
  if (!integerInRange(duration, minute, maxDurationMinutes * minute) || duration % minute !== 0) return fresh;
  if (!integerInRange(remaining, 1, duration) || (endsAt !== null && !timestamp(endsAt))) return fresh;

  const runId = typeof id === "string" && id ? id : endsAt === null ? null : `${timer.phase}-${endsAt}`;
  return { id: runId, phase: timer.phase, duration, remaining, endsAt };
}

function recoverDashboard(stored: StoredRecord, legacy: boolean): Dashboard {
  const dashboard = initialDashboard();
  readPresets(dashboard, stored, legacy);
  if ([...builtInPresets, ...dashboard.customPresets].some(({ id }) => id === stored.preset)) dashboard.preset = stored.preset as string;
  if (integerInRange(stored.goal, 1, 20)) dashboard.goal = stored.goal;
  if (typeof stored.dark === "boolean") dashboard.dark = stored.dark;
  if (typeof stored.soundEnabled === "boolean") dashboard.soundEnabled = stored.soundEnabled;
  if (integerInRange(stored.volume, 0, 100)) dashboard.volume = stored.volume;
  if (typeof stored.autoStartBreaks === "boolean") dashboard.autoStartBreaks = stored.autoStartBreaks;
  if (typeof stored.autoStartFocus === "boolean") dashboard.autoStartFocus = stored.autoStartFocus;
  if (integerInRange(stored.longBreakEvery, 1, 10)) dashboard.longBreakEvery = stored.longBreakEvery;
  if (integerInRange(stored.cycleFocusCount, 0, 10)) dashboard.cycleFocusCount = stored.cycleFocusCount;
  if (typeof stored.chimedCompletionId === "string") dashboard.chimedCompletionId = stored.chimedCompletionId;
  dashboard.sessions = readSessions(stored.sessions);
  if (timestamp(stored.sessionsResetAt)) dashboard.sessionsResetAt = stored.sessionsResetAt;
  if (Array.isArray(stored.pendingFocusIds)) {
    const focusIds = new Set(dashboard.sessions.filter((session) => session.phase === "focus").map((session) => session.id));
    dashboard.pendingFocusIds = [...new Set(stored.pendingFocusIds.filter((id): id is string => typeof id === "string" && focusIds.has(id)))];
  }
  dashboard.timer = readTimer(stored.timer, dashboard, legacy);

  if (legacy) {
    for (const session of dashboard.sessions) {
      if (session.phase === "long") break;
      if (session.phase === "focus") dashboard.cycleFocusCount = Math.min(10, dashboard.cycleFocusCount + 1);
    }
  }
  return dashboard;
}

function readStored(key: string): StoredRecord | undefined {
  const raw = localStorage.getItem(key);
  if (!raw) return;
  try {
    return record(JSON.parse(raw));
  } catch {
    return undefined;
  }
}

export function readDashboard(storageKey = guestStorageKey) {
  const stored = readStored(storageKey);
  if (stored) return recoverDashboard(stored, false);
  if (storageKey !== guestStorageKey) return null;
  const previous = readStored("pomodoro-focus:v2");
  if (previous) return recoverDashboard(previous, false);
  const legacy = readStored("pomodoro-focus:v1");
  return legacy ? recoverDashboard(legacy, true) : null;
}

export function saveDashboard(dashboard: Dashboard, storageKey = guestStorageKey) {
  localStorage.setItem(storageKey, JSON.stringify(dashboard));
}
