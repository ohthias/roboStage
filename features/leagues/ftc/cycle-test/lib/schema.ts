/**
 * Cycle Test — validação de tudo que vem do localStorage ou de um arquivo
 * importado. Só dados: textos são cortados, números presos a limites e
 * registros inválidos são descartados um a um, sem derrubar o resto.
 */
import { z } from "zod";

import type { Attempt, CycleConfig, CyclePrefs, CycleSession, LiveSession } from "../types";
import { DEFAULT_CONFIG, DEFAULT_PREFS, FAILURE_CATEGORIES, LIMITS } from "./presets";

export const FILE_KIND = "robostage/ftc-cycle-test";
export const FILE_VERSION = 1;
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_SESSIONS = 300;
export const MAX_ATTEMPTS = 2000;
const MAX_MS = 24 * 60 * 60_000;

const text = (max: number) => z.string().catch("").transform((s) => s.slice(0, max));
const ms = z.coerce
  .number()
  .refine((n) => Number.isFinite(n) && n >= 0 && n <= MAX_MS)
  .transform((n) => Math.round(n));
const idSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const isoDate = z.string().refine((s) => !Number.isNaN(Date.parse(s)));

function limitedArray<T extends z.ZodTypeAny>(item: T, max: number) {
  return z
    .array(z.unknown())
    .catch([])
    .transform((xs) =>
      xs.slice(0, max).flatMap((x) => {
        const r = item.safeParse(x);
        return r.success ? [r.data as z.output<T>] : [];
      }),
    );
}

const clampNum = (min: number, max: number, fallback: number) =>
  z.coerce
    .number()
    .catch(fallback)
    .transform((n) => (Number.isFinite(n) ? Math.round(Math.min(max, Math.max(min, n))) : fallback));

export const configSchema: z.ZodType<CycleConfig, unknown> = z
  .object({
    name: text(LIMITS.textMax),
    type: z.enum(["full-cycle", "intake", "outtake", "drive", "mechanism", "driver", "custom"]).catch(DEFAULT_CONFIG.type),
    mode: z.enum(["free", "time", "reps"]).catch(DEFAULT_CONFIG.mode),
    durationMs: clampNum(LIMITS.minDurationMs, LIMITS.maxDurationMs, DEFAULT_CONFIG.durationMs),
    repetitions: clampNum(LIMITS.minReps, LIMITS.maxReps, DEFAULT_CONFIG.repetitions),
    targetMs: z
      .union([z.null(), clampNum(LIMITS.minTargetMs, LIMITS.maxTargetMs, 0)])
      .catch(null)
      .transform((v) => (v ? v : null)),
    pilot: text(LIMITS.textMax),
    robotVersion: text(LIMITS.textMax),
    notes: text(LIMITS.notesMax),
  })
  .partial()
  .catch({})
  .transform((c) => ({ ...DEFAULT_CONFIG, ...Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined)) }) as CycleConfig);

const attemptSchema: z.ZodType<Attempt, unknown> = z
  .object({
    id: idSchema,
    durationMs: ms,
    status: z.enum(["success", "failure", "incomplete"]),
    startMs: ms,
    endMs: ms,
    reason: z.string().trim().min(1).max(LIMITS.textMax).optional().catch(undefined),
    note: z.string().max(LIMITS.notesMax).optional().catch(undefined),
  })
  .transform((a) => {
    const out: Attempt = { id: a.id, durationMs: a.durationMs, status: a.status, startMs: a.startMs, endMs: Math.max(a.endMs, a.startMs) };
    if (a.reason && a.status !== "success") out.reason = a.reason;
    if (a.note) out.note = a.note;
    return out;
  });

/** Ids repetidos (arquivo editado à mão) quebrariam as listas: ficam só os primeiros. */
function uniqueAttempts(list: Attempt[]): Attempt[] {
  const seen = new Set<string>();
  return list.filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)));
}

export const sessionSchema: z.ZodType<CycleSession, unknown> = z
  .object({
    id: idSchema,
    version: z.literal(1).catch(1),
    name: z.string().trim().min(1).catch("Teste sem nome").transform((s) => s.slice(0, LIMITS.textMax)),
    config: configSchema,
    attempts: limitedArray(attemptSchema, MAX_ATTEMPTS).transform(uniqueAttempts),
    activeMs: ms,
    startedAt: isoDate,
    endedAt: isoDate,
    endReason: z.enum(["manual", "time", "reps"]).catch("manual"),
  })
  .refine((s) => s.attempts.length > 0)
  .transform((s) => ({ ...s, activeMs: Math.max(s.activeMs, s.attempts[s.attempts.length - 1].endMs) }) as CycleSession);

export const historySchema = limitedArray(sessionSchema, MAX_SESSIONS);

export const liveSchema: z.ZodType<LiveSession, unknown> = z
  .object({
    status: z.enum(["running", "paused"]),
    id: idSchema,
    name: text(LIMITS.textMax),
    config: configSchema,
    attempts: limitedArray(attemptSchema, MAX_ATTEMPTS).transform(uniqueAttempts),
    clock: z.object({ activeBase: ms, attemptStart: ms }),
    startedAt: isoDate,
  })
  .transform(
    (l) =>
      ({
        ...l,
        clock: { activeBase: l.clock.activeBase, segmentStart: null, attemptStart: Math.min(l.clock.attemptStart, l.clock.activeBase) },
      }) as LiveSession,
  );

export const prefsSchema: z.ZodType<CyclePrefs, unknown> = z
  .object({
    sound: z.boolean().catch(DEFAULT_PREFS.sound),
    wakeLock: z.boolean().catch(DEFAULT_PREFS.wakeLock),
    customReasons: limitedArray(z.string().trim().min(1).max(60), 30).transform((xs) =>
      [...new Set(xs)].filter((x) => !FAILURE_CATEGORIES.some((c) => c.id === x || c.label === x)),
    ),
    settingsOpen: z.boolean().catch(DEFAULT_PREFS.settingsOpen),
  })
  .partial()
  .catch({})
  .transform((p) => ({ ...DEFAULT_PREFS, ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) }) as CyclePrefs);

const exportFileSchema = z.object({
  kind: z.literal(FILE_KIND),
  version: z.number().int().min(1).max(FILE_VERSION),
  sessions: z.array(z.unknown()).max(MAX_SESSIONS),
});

export type ImportResult = { ok: true; sessions: CycleSession[]; skipped: number } | { ok: false; error: string };

/** Lê o texto de um arquivo exportado pelo Cycle Test. */
export function parseImport(raw: string): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: "O arquivo não é um JSON válido." };
  }
  const file = exportFileSchema.safeParse(data);
  if (!file.success) return { ok: false, error: "Este arquivo não foi exportado pelo Cycle Test (ou é de uma versão mais nova)." };
  const sessions: CycleSession[] = [];
  let skipped = 0;
  for (const item of file.data.sessions) {
    const r = sessionSchema.safeParse(item);
    if (r.success) sessions.push(r.data);
    else skipped++;
  }
  if (!sessions.length) return { ok: false, error: "Nenhuma sessão válida encontrada no arquivo." };
  return { ok: true, sessions, skipped };
}
