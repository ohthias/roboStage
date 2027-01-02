"use client";

import { computeMissionBreakdown } from "@/features/scoring/lib/scores";
import { SummaryPanel } from "./SummaryPanel";

type Mission = Parameters<typeof computeMissionBreakdown>[0];
type MissionResponses = NonNullable<Parameters<typeof computeMissionBreakdown>[1]>;

/** Resumo da pontuação da FLL. O desenho é o `SummaryPanel`, comum a todos os pontuadores. */

type Props = {
  missions: Mission[];
  responses: { [missionId: string]: MissionResponses };
  total: number;
  onReset: () => void;
};

export default function ScoreSummary({ missions, responses, total, onReset }: Props) {
  const rows = missions
    .filter((m) => m.id !== "GP")
    .map((m) => ({ id: m.id, name: m.name, ...computeMissionBreakdown(m, responses[m.id]) }));
  const scored = rows.filter((r) => r.total > 0).length;

  return (
    <SummaryPanel
      total={total}
      note={
        <>
          Missões pontuadas{" "}
          <span className="font-mono font-bold">
            {scored}/{rows.length}
          </span>
        </>
      }
      rows={rows}
      footer="Soma automática das missões marcadas."
      onReset={onReset}
    />
  );
}
