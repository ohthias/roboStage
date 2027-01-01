import { scoreEntries } from "@/features/labtest/lib/execution-score";
import type { FllMissionDefinition } from "@/features/labtest/lib/fll";
import { fllMissionPoints, missionsForTest } from "@/features/labtest/lib/fll-analysis";
import type { FieldDefinition, TestEntry, TestRecord } from "@/features/labtest/types";
import type { TestField, TestNumbers } from "./test-chart";

const TOTAL_KEY = "total";

const number = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** `scores`: placar de cada execução pela regra única do LabTest (`scoreEntries`). */
export function testNumbers(test: TestRecord, fields: FieldDefinition[], entries: TestEntry[], seasonMissions: FllMissionDefinition[] | null = null): TestNumbers {
  const scores = scoreEntries(test, fields, entries, seasonMissions);
  const numeric = fields.filter((f) => f.type === "number" || f.type === "duration");
  const missions = seasonMissions?.length && entries.some((e) => e.fllAnswers) ? missionsForTest(seasonMissions, (test.config as { missions?: unknown }).missions, entries) : [];
  const rows = entries.map((e) => ({
    n: e.executionNumber,
    values: {
      ...Object.fromEntries(numeric.map((f) => [f.fieldKey, number(e.values.find((v) => v.fieldKey === f.fieldKey)?.value)])),
      ...Object.fromEntries(missions.map((m) => [m.id, fllMissionPoints(m, e)])),
      ...(scores.get(e.id) == null ? {} : { [TOTAL_KEY]: scores.get(e.id)! }),
    } as Record<string, number | null>,
  }));
  const list: TestField[] = [
    ...(rows.some((r) => r.values[TOTAL_KEY] != null) ? [{ key: TOTAL_KEY, label: "Pontuação", unit: "pts", goal: null }] : []),
    ...missions.map((m) => ({ key: m.id, label: `${m.id} ${m.name}`, unit: "pts", goal: null })),
    ...numeric.filter((f) => f.fieldKey !== TOTAL_KEY && !missions.some((m) => m.id === f.fieldKey)).map((f) => ({ key: f.fieldKey, label: f.label, unit: f.unit ?? null, goal: f.targetValue ?? null })),
  ];
  return { id: test.id, title: test.name, fields: list.filter((f) => rows.some((r) => r.values[f.key] != null)), rows };
}
