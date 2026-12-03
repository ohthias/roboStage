"use client";

import { ToolEmpty, cn } from "@/components/stage";
import { int, timeIn } from "@/features/quickscout/lib/format";
import type { QsAlliance, QsMatch } from "@/features/quickscout/lib/types";
import { useHub } from "../competition/context";
import { AllianceMark, OfficialBadge, SectionLabel, TeamLink } from "../shared/Bits";

/** Alianças e chaveamento dos playoffs — só dados oficiais, sem inferir vencedores. */
export function PlayoffsSection() {
  const { bundle, openTeam, team, goto } = useHub();
  const playoffs = bundle.matches.filter((m) => m.level === "playoff");
  const winners = bundle.awards.filter((a) => /winning alliance/i.test(a.name));
  const finalists = bundle.awards.filter((a) => /finalist alliance/i.test(a.name));

  const allianceOf = (teams: number[]): QsAlliance | undefined => bundle.alliances.find((a) => [a.captain, ...a.picks].some((n) => n && teams.includes(n)));

  const series = new Map<number, QsMatch[]>();
  for (const m of playoffs) series.set(m.series, [...(series.get(m.series) ?? []), m]);

  if (!bundle.alliances.length && !playoffs.length) {
    return <ToolEmpty title="Playoffs ainda não disponíveis" description="Capitães, alianças e chaveamento aparecem quando a FIRST publicar a seleção de alianças." />;
  }

  return (
    <div className="space-y-6">
      <section>
        <SectionLabel action={<OfficialBadge />}>Alianças</SectionLabel>
        {bundle.alliances.length ? (
          <div className="overflow-x-auto rounded-lg border border-base-300">
            <table className="w-full text-sm">
              <thead className="bg-base-200/70 text-xs text-base-content/60">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Aliança</th>
                  <th className="px-3 py-2 text-left font-semibold">Capitã</th>
                  <th className="px-3 py-2 text-left font-semibold">Escolhidas</th>
                  <th className="px-3 py-2 text-left font-semibold">Reserva</th>
                </tr>
              </thead>
              <tbody>
                {bundle.alliances.map((a) => (
                  <tr key={a.number} className={cn("border-t border-base-300", [a.captain, ...a.picks].includes(team) && "bg-primary/10")}>
                    <td className="px-3 py-2 font-mono font-bold">{a.number}</td>
                    <td className="px-3 py-2">{a.captain ? <TeamLink number={a.captain} onOpen={openTeam} /> : "—"}</td>
                    <td className="px-3 py-2">
                      <span className="flex flex-wrap gap-2">
                        {a.picks.map((p) => (
                          <TeamLink key={p} number={p} onOpen={openTeam} />
                        ))}
                      </span>
                    </td>
                    <td className="px-3 py-2">{a.backup ? <TeamLink number={a.backup} onOpen={openTeam} /> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-base-content/60">A FIRST ainda não publicou a seleção de alianças.</p>
        )}
      </section>

      {(winners.length > 0 || finalists.length > 0) && (
        <section>
          <SectionLabel action={<OfficialBadge />}>Resultado final</SectionLabel>
          <ul className="space-y-1 text-sm">
            {winners.map((a, i) => (
              <li key={`w${i}`}>
                🏆 {a.name}: {a.team ? <TeamLink number={a.team} onOpen={openTeam} /> : "—"}
              </li>
            ))}
            {finalists.map((a, i) => (
              <li key={`f${i}`}>
                {a.name}: {a.team ? <TeamLink number={a.team} onOpen={openTeam} /> : "—"}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <SectionLabel>Chaveamento e resultados</SectionLabel>
        {playoffs.length ? (
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[...series.entries()].map(([s, ms]) => {
              const first = ms[0];
              const redA = allianceOf(first.red.teams.map((t) => t.team));
              const blueA = allianceOf(first.blue.teams.map((t) => t.team));
              return (
                <li key={s} className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-3">
                  <p className="font-mono text-xs font-bold text-base-content/60">Série {s || "—"}</p>
                  {ms.map((m) => (
                    <button key={m.key} type="button" onClick={() => goto("partidas", { match: m.key })} className="mt-1 w-full rounded p-1 text-left hover:bg-base-200">
                      <span className="flex items-center justify-between text-xs text-base-content/55">
                        {m.key} · {timeIn(m.actualUtc ?? m.scheduledUtc, bundle.event.timezone)}
                        {!m.played && <span>a jogar</span>}
                      </span>
                      {(["red", "blue"] as const).map((side) => {
                        const al = side === "red" ? redA : blueA;
                        return (
                          <span key={side} className={cn("flex items-center gap-2 text-sm", m.winner === side && "font-black")}>
                            <AllianceMark side={side} label={false} />
                            <span className="flex-1 truncate">
                              {al ? `A${al.number} · ` : ""}
                              <span className="font-mono">{m[side].teams.map((t) => t.team).join(" + ")}</span>
                            </span>
                            <span className="font-mono tabular-nums">{m.played ? int(m[side].score.total) : ""}</span>
                          </span>
                        );
                      })}
                    </button>
                  ))}
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="text-sm text-base-content/60">As partidas de playoff ainda não foram publicadas.</p>
        )}
        <p className="mt-2 text-xs text-base-content/55">O QuickScout não indica vencedores por inferência: o resultado final aparece só quando a FIRST publica premiações e placares oficiais.</p>
      </section>
    </div>
  );
}
