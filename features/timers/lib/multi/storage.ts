import { COLORS, DEFAULT_PREFS, makeTimer } from "./engine";
import type { MultiColor, MultiKind, MultiState, MultiTimer, MultiView, SavedPanel, TimerTemplate } from "./types";
import { MAX_TIMERS } from "./types";

/* Persistência só no navegador (localStorage). Tudo validado ao ler. */

const STATE_KEY = "robostage:multitimer:v1";
const PANELS_KEY = "robostage:multitimer:panels:v1";
const MAX_PANELS = 20;

const KINDS: MultiKind[] = ["stopwatch", "countdown", "interval"];
const VIEWS: MultiView[] = ["auto", "compact", "large"];

const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const str = (v: unknown, fallback: string, max = 40) => (typeof v === "string" && v.trim() ? v.slice(0, max) : fallback);

const DAY = 24 * 60 * 60 * 1000;

function readTemplate(raw: unknown): TimerTemplate | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const kind = KINDS.includes(r.kind as MultiKind) ? (r.kind as MultiKind) : null;
  if (!kind) return null;
  const repeat = (r.repeat ?? {}) as Record<string, unknown>;
  const sound = (r.sound ?? {}) as Record<string, unknown>;
  return {
    name: str(r.name, "Timer"),
    color: COLORS.includes(r.color as MultiColor) ? (r.color as MultiColor) : "primary",
    kind,
    durationMs: num(r.durationMs, kind === "stopwatch" ? 0 : 1000, DAY, 60_000),
    repeat: { count: Math.round(num(repeat.count, 0, 99, 1)), restMs: num(repeat.restMs, 0, DAY, 0) },
    sound: { enabled: sound.enabled !== false, warnAtMs: num(sound.warnAtMs, 0, DAY, 0) },
    inGroup: r.inGroup !== false,
  };
}

function readTimer(raw: unknown): MultiTimer | null {
  const tpl = readTemplate(raw);
  if (!tpl) return null;
  const r = raw as Record<string, unknown>;
  const t = makeTimer(tpl, typeof r.id === "string" && r.id ? r.id : undefined);
  const status = r.status === "done" ? "done" : r.status === "paused" || r.status === "running" ? "paused" : "idle";
  return {
    ...t,
    status,
    accumulatedMs: num(r.accumulatedMs, 0, 100 * DAY, 0),
    startedAt: null,
    laps: Array.isArray(r.laps) ? r.laps.filter((x): x is number => typeof x === "number" && Number.isFinite(x)).slice(-99) : [],
    expanded: r.expanded === true,
  };
}

export function loadState(): MultiState | null {
  try {
    const raw = window.localStorage.getItem(STATE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Record<string, unknown>;
    const timers = (Array.isArray(data.timers) ? data.timers : [])
      .map(readTimer)
      .filter((t): t is MultiTimer => !!t)
      .slice(0, MAX_TIMERS);
    // ids repetidos quebrariam as chaves do React
    const seen = new Set<string>();
    const unique = timers.map((t) => {
      if (!seen.has(t.id)) {
        seen.add(t.id);
        return t;
      }
      const copy = makeTimer(t);
      seen.add(copy.id);
      return { ...t, id: copy.id };
    });
    const prefs = (data.prefs ?? {}) as Record<string, unknown>;
    return {
      timers: unique,
      prefs: {
        muted: prefs.muted === true,
        view: VIEWS.includes(prefs.view as MultiView) ? (prefs.view as MultiView) : DEFAULT_PREFS.view,
      },
      seq: Math.round(num(data.seq, 0, 9999, unique.length)),
    };
  } catch {
    return null;
  }
}

export function saveState(state: MultiState) {
  try {
    window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    /* armazenamento cheio ou bloqueado */
  }
}

export function loadPanels(): SavedPanel[] {
  try {
    const raw = window.localStorage.getItem(PANELS_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return [];
    return data
      .map((p): SavedPanel | null => {
        if (!p || typeof p !== "object") return null;
        const r = p as Record<string, unknown>;
        const timers = (Array.isArray(r.timers) ? r.timers : []).map(readTemplate).filter((t): t is TimerTemplate => !!t);
        if (!timers.length || typeof r.id !== "string") return null;
        return { id: r.id, name: str(r.name, "Painel", 60), savedAt: num(r.savedAt, 0, Number.MAX_SAFE_INTEGER, 0), timers };
      })
      .filter((p): p is SavedPanel => !!p)
      .slice(0, MAX_PANELS);
  } catch {
    return [];
  }
}

export function savePanels(panels: SavedPanel[]) {
  try {
    window.localStorage.setItem(PANELS_KEY, JSON.stringify(panels.slice(0, MAX_PANELS)));
  } catch {
    /* ignora */
  }
}
