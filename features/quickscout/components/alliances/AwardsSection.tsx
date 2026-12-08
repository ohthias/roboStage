"use client";

import { ToolEmpty } from "@/components/stage";
import { useHub } from "../competition/context";
import { OfficialBadge, SectionLabel, TeamLink } from "../shared/Bits";

/** Premiações e classificação para eventos posteriores (dados oficiais). */
export function AwardsSection() {
  const { bundle, openTeam, teamName } = useHub();
  const groups = new Map<string, typeof bundle.awards>();
  for (const a of bundle.awards) groups.set(a.name, [...(groups.get(a.name) ?? []), a]);

  return (
    <div className="space-y-6">
      <section>
        <SectionLabel action={<OfficialBadge />}>Premiações</SectionLabel>
        {bundle.awards.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {[...groups.entries()].map(([name, list]) => (
              <li key={name} className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-3">
                <p className="font-bold">{name}</p>
                <ol className="mt-1 space-y-0.5 text-sm">
                  {list
                    .sort((a, b) => (a.series ?? 0) - (b.series ?? 0))
                    .map((a, i) => (
                      <li key={i} className="flex items-baseline gap-2">
                        {list.length > 1 && <span className="w-6 text-xs text-base-content/50">{a.series ?? i + 1}º</span>}
                        {a.team ? <TeamLink number={a.team} name={a.teamName ?? teamName(a.team)} onOpen={openTeam} /> : <span>{a.person ?? "—"}</span>}
                      </li>
                    ))}
                </ol>
              </li>
            ))}
          </ul>
        ) : (
          <ToolEmpty title="Premiações ainda não disponibilizadas" description="Elas aparecem aqui quando a FIRST publicar os resultados oficiais da cerimônia." />
        )}
      </section>

      <section>
        <SectionLabel action={<OfficialBadge />}>Classificação para eventos posteriores</SectionLabel>
        {bundle.advancement?.slots.length ? (
          <>
            {bundle.advancement.advancesTo && <p className="mb-2 text-sm">Classificadas para <b className="font-mono">{bundle.advancement.advancesTo}</b>:</p>}
            <ol className="space-y-1 text-sm">
              {bundle.advancement.slots.map((s, i) => (
                <li key={i} className="flex flex-wrap items-baseline gap-2">
                  <span className="w-6 font-mono text-xs text-base-content/50">{s.slot ?? i + 1}</span>
                  {s.team ? <TeamLink number={s.team} name={teamName(s.team)} onOpen={openTeam} /> : <span className="text-base-content/50">vaga não preenchida</span>}
                  {s.criteria && <span className="text-xs text-base-content/60">· {s.criteria}</span>}
                  {s.status && <span className="text-xs text-base-content/50">({s.status})</span>}
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="text-sm text-base-content/60">Sem informação oficial de classificação para este evento.</p>
        )}
      </section>
    </div>
  );
}
