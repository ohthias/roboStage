"use client";

/**
 * Simulador de alianças: potenciais parceiros (ranking explicável com pesos
 * ajustáveis), seleção simulada e confrontos. Estatística sobre placares
 * oficiais — não atribui mecanismos nem compatibilidade física aos robôs.
 */
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Info } from "lucide-react";
import { Chip, InlineAlert, SkeletonBlock, ToolEmpty, cn } from "@robostage/stageui";
import { adapterFor } from "@/features/quickscout/lib/adapters";
import { CRITERIA, PRESETS, rankPartners, simulateMatchup, simulateSelection, type Weights } from "@/features/quickscout/lib/calculations/partners";
import { num } from "@/features/quickscout/lib/format";
import { useHub } from "../competition/context";
import { DerivedBadge, OfficialBadge, ReliabilityTag, SectionLabel, TeamLink } from "../shared/Bits";
import { TeamPickerList } from "../competition/TeamPicker";
import { ToolCheckbox, ToolRange, ToolSelectBox } from "@/components/kit";

export function AlliancesSection() {
  const { bundle, analytics, analyticsLoading, team, setTeam, openTeam, teamName } = useHub();
  const params = useSearchParams();
  const focusPartner = Number(params.get("partner")) || undefined;
  const [preset, setPreset] = useState("equilibrado");
  const [weights, setWeights] = useState<Weights>(PRESETS[0].weights);
  const [hideSelected, setHideSelected] = useState(true);
  const [minMatches, setMinMatches] = useState(3);
  const adapter = adapterFor(bundle.event.season);

  const ranked = analytics ? rankPartners(team, analytics, weights, { alliances: bundle.alliances, minMatches }) : [];
  const visible = ranked.filter((r) => !hideSelected || !r.selected);
  const eligible = bundle.rankings.filter((r) => r.rank > 0).length;
  const allianceCount = adapter.allianceCount(eligible);
  const sim = analytics && bundle.rankings.length && !bundle.alliances.length && allianceCount ? simulateSelection(bundle.rankings, analytics, weights, { alliances: allianceCount, picks: adapter.picksPerAlliance }) : [];
  const alliances = bundle.alliances.length
    ? bundle.alliances.map((a) => ({ seed: a.number, members: [a.captain, ...a.picks].filter((x): x is number => !!x), official: true }))
    : sim.map((s) => ({ seed: s.seed, members: [s.captain, ...s.picks], official: false }));
  const [red, setRed] = useState(1);
  const [blue, setBlue] = useState(2);
  const matchup = analytics && alliances.length >= 2 ? simulateMatchup(alliances.find((a) => a.seed === red)?.members ?? [], alliances.find((a) => a.seed === blue)?.members ?? [], analytics, analytics.teamsPerAlliance) : null;

  if (analyticsLoading && !analytics) return <SkeletonBlock className="h-80 w-full" />;
  if (!analytics || !analytics.teams.length) return <ToolEmpty title="Simulador disponível após as primeiras partidas" description="As recomendações usam os placares oficiais. Volte quando houver resultados publicados." />;

  const mine = analytics.teams.find((t) => t.team === team);

  return (
    <div className="space-y-6">
      <InlineAlert type="info" title="Recomendações estatísticas">
        Baseadas apenas nos placares oficiais. Não descrevem mecanismos nem compatibilidade dos robôs e não substituem a observação das equipes no evento.
      </InlineAlert>

      {!team ? (
        <section className="max-w-xl">
          <SectionLabel>Escolha sua equipe para ver parceiros</SectionLabel>
          <TeamPickerList onPick={(n, name) => setTeam(n, name)} />
        </section>
      ) : (
        <section className="space-y-3">
          <SectionLabel action={<DerivedBadge short />}>Potenciais parceiros da equipe {team}</SectionLabel>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Presets de pesos">
            {PRESETS.map((p) => (
              <Chip
                key={p.key}
                active={preset === p.key}
                tone="secondary"
                onClick={() => {
                  setPreset(p.key);
                  setWeights(p.weights);
                }}
              >
                {p.label}
              </Chip>
            ))}
            <Chip active={preset === "personalizado"} tone="secondary" onClick={() => setPreset("personalizado")}>
              Personalizado
            </Chip>
          </div>
          {preset === "personalizado" && (
            <div className="grid gap-3 rounded-lg border border-base-300 bg-base-100 p-3 sm:grid-cols-2 lg:grid-cols-5">
              {CRITERIA.map((c) => (
                <label key={c.key} className="text-sm">
                  <span className="flex justify-between">
                    {c.label}
                    <span className="font-mono">{weights[c.key]}</span>
                  </span>
                  <ToolRange min={0} max={5} step={1} value={weights[c.key]} onChange={(e) => setWeights((w) => ({ ...w, [c.key]: Number(e.target.value) }))} className="mt-1 w-full" />
                </label>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-2">
              <ToolCheckbox size="xs" checked={hideSelected} onChange={(e) => setHideSelected(e.target.checked)} />
              Ocultar equipes já selecionadas oficialmente
            </label>
            <label className="flex items-center gap-2">
              Mínimo de partidas
              <ToolSelectBox value={minMatches} onChange={(e) => setMinMatches(Number(e.target.value))} className="h-7 text-xs w-16">
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </ToolSelectBox>
            </label>
            {mine?.opr && <span className="text-xs text-base-content/60">OPR da sua equipe: {num(mine.opr.value)}</span>}
          </div>

          <ol className="space-y-2">
            {visible.slice(0, 12).map((r, i) => (
              <li key={r.team} className={cn("rounded-tl-xl rounded-br-xl border bg-base-100 p-3", r.team === focusPartner ? "border-secondary ring-2 ring-secondary/30" : "border-base-300")}>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-mono text-sm font-black text-base-content/50">#{i + 1}</span>
                  <TeamLink number={r.team} name={teamName(r.team)} onOpen={openTeam} className="text-base" />
                  {r.selected && <span className="rounded-sm bg-base-content px-1.5 text-[10px] font-bold uppercase text-base-100">Aliança {r.selected.alliance} · {r.selected.role}</span>}
                  <span className="ml-auto font-mono text-sm">
                    nota <b>{Math.round(r.score * 100)}</b>
                    {r.joint !== undefined && <span className="text-base-content/60"> · juntas ~{num(r.joint, 0)} pts</span>}
                  </span>
                </div>
                <ul className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
                  {r.reasons.slice(0, 3).map((x) => (
                    <li key={x.criterion} className="rounded-sm bg-secondary/10 px-1.5 py-0.5 text-secondary">
                      {x.text}
                    </li>
                  ))}
                  {r.missing.length > 0 && <li className="text-base-content/50">sem dado: {r.missing.map((k) => CRITERIA.find((c) => c.key === k)?.label).join(", ")}</li>}
                </ul>
                <p className="mt-1">
                  <ReliabilityTag value={r.reliability} matches={analytics.teams.find((t) => t.team === r.team)?.matches ?? 0} />
                </p>
              </li>
            ))}
          </ol>
          {!visible.length && <ToolEmpty title="Nenhuma equipe atende aos filtros" />}
          <p className="flex items-start gap-1.5 text-xs text-base-content/55">
            <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />A nota é a média ponderada dos percentis de cada critério dentro do evento (0–100). Critério sem dado não entra na conta.
          </p>
        </section>
      )}

      <section className="space-y-2">
        <SectionLabel action={bundle.alliances.length ? <OfficialBadge /> : <DerivedBadge short />}>
          {bundle.alliances.length ? "Alianças formadas (oficial)" : `Seleção simulada · ${allianceCount} alianças`}
        </SectionLabel>
        {!bundle.alliances.length && (
          <p className="text-xs text-base-content/60">
            Simulação: capitães pelo ranking oficial atual; cada capitão escolhe o melhor parceiro livre pelos pesos acima. A seleção real depende de convites e recusas.
          </p>
        )}
        {alliances.length ? (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {alliances.map((a) => (
              <li key={a.seed} className={cn("rounded-lg border p-3", a.members.includes(team ?? -1) ? "border-primary" : "border-base-300")}>
                <p className="font-mono text-xs font-bold text-base-content/60">Aliança {a.seed}</p>
                <ul className="mt-1 space-y-0.5">
                  {a.members.map((n, i) => (
                    <li key={n} className="flex items-baseline gap-2 text-sm">
                      <span className="w-14 text-[10px] uppercase text-base-content/50">{i === 0 ? "capitã" : `escolha ${i}`}</span>
                      <TeamLink number={n} onOpen={openTeam} />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-base-content/60">Sem ranking suficiente para simular.</p>
        )}
      </section>

      {alliances.length >= 2 && (
        <section className="space-y-2">
          <SectionLabel action={<DerivedBadge short />}>Simular confronto</SectionLabel>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <ToolSelectBox aria-label="Aliança vermelha" value={red} onChange={(e) => setRed(Number(e.target.value))} className="w-36 border-error/60">
              {alliances.map((a) => (
                <option key={a.seed} value={a.seed}>
                  Aliança {a.seed}
                </option>
              ))}
            </ToolSelectBox>
            <span className="font-bold">×</span>
            <ToolSelectBox aria-label="Aliança azul" value={blue} onChange={(e) => setBlue(Number(e.target.value))} className="w-36 border-info/60">
              {alliances.map((a) => (
                <option key={a.seed} value={a.seed}>
                  Aliança {a.seed}
                </option>
              ))}
            </ToolSelectBox>
          </div>
          {matchup?.projection ? (
            <div className="grid max-w-md grid-cols-2 gap-2">
              <div className="rounded-lg border border-error/50 p-3">
                <p className="text-xs font-bold uppercase text-error">Vermelha · {matchup.red.join(" + ")}</p>
                <p className="font-mono text-2xl font-black">~{num(matchup.projection.red, 0)}</p>
                <p className="text-xs">{Math.round(matchup.projection.redWinProb * 100)}% de chance estimada</p>
              </div>
              <div className="rounded-lg border border-info/50 p-3">
                <p className="text-xs font-bold uppercase text-info">Azul · {matchup.blue.join(" + ")}</p>
                <p className="font-mono text-2xl font-black">~{num(matchup.projection.blue, 0)}</p>
                <p className="text-xs">{Math.round((1 - matchup.projection.redWinProb) * 100)}% de chance estimada</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-base-content/60">Dados insuficientes para projetar este confronto (cada equipe precisa de 3+ partidas).</p>
          )}
        </section>
      )}
    </div>
  );
}
