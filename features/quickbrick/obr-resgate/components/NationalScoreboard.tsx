"use client";

import { useMemo, useState } from "react";
import { ToolInput, ToolScope } from "@robostage/stageui";
import { ToolRange, ToolTextarea } from "@/components/kit";
import { useChangeNotifier } from "@/lib/hooks/useChangeNotifier";
import {
  INTERVIEW_AXES,
  nationalGains,
  nationalResult,
  POSTER_MAX,
  REPORT_AXES,
  REPORT_MAX,
  sanitizeNational,
  type NationalRound,
  type NationalScore,
} from "../lib/national-score";
import { clock } from "../lib/round-plan";

const br = (v: number, digits = 0) => v.toLocaleString("pt-BR", { maximumFractionDigits: digits });
const read = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) ? null : Math.max(0, Number(v)));

/** Nota da Nacional: três rodadas, desafio técnico, pôster e relatório na conta do manual. */
export function NationalScoreboard({ initial, onChange }: { initial: unknown; onChange: (data: NationalScore) => void }) {
  const [s, setS] = useState<NationalScore>(() => sanitizeNational(initial));
  useChangeNotifier(s, onChange);
  const patch = (q: Partial<NationalScore>) => setS((cur) => ({ ...cur, ...q }));
  const r = useMemo(() => nationalResult(s), [s]);
  const gains = useMemo(() => nationalGains(s), [s]);
  const played = s.rounds.some((x) => x.points !== null);
  const setRound = (i: number, q: Partial<NationalRound>) => patch({ rounds: s.rounds.map((x, j) => (j === i ? { ...x, ...q } : x)) as NationalScore["rounds"] });
  const top = Math.max(1, gains[0]?.points ?? 1);

  return (
    <ToolScope className="bg-transparent">
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-10">
          <section>
            <Head title="Arena" page={61} text="Valem as duas maiores rodadas, mais o desafio técnico." />
            <table className="mt-3 w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-base-content/60">
                  <th className="pb-1 font-medium">Rodada</th>
                  <th className="pb-1 font-medium">Pontos</th>
                  <th className="pb-1 font-medium">Tempo (min:s)</th>
                </tr>
              </thead>
              <tbody>
                {s.rounds.map((x, i) => {
                  const out = r.dropped === i;
                  return (
                    <tr key={i} className="border-t border-base-300">
                      <th scope="row" className="py-2 pr-3 text-left font-semibold">
                        {i + 1}ª
                        {out && <span className="ml-2 text-xs font-normal text-base-content/60">descartada</span>}
                      </th>
                      <td className="py-2 pr-3">
                        <ToolInput
                          type="number"
                          inputMode="numeric"
                          min={0}
                          aria-label={`Pontos da ${i + 1}ª rodada`}
                          className={`w-28 ${out ? "line-through opacity-60" : ""}`}
                          value={x.points ?? ""}
                          onChange={(e) => setRound(i, { points: read(e.target.value) })}
                        />
                      </td>
                      <td className="py-2">
                        <TimeField label={`Tempo da ${i + 1}ª rodada`} value={x.seconds} onChange={(seconds) => setRound(i, { seconds })} />
                      </td>
                    </tr>
                  );
                })}
                <tr className="border-t border-base-300">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold">
                    Desafio técnico
                  </th>
                  <td className="py-2" colSpan={2}>
                    <ToolInput type="number" inputMode="numeric" min={0} aria-label="Pontos do desafio técnico" className="w-28" value={s.technical || ""} placeholder="0" onChange={(e) => patch({ technical: read(e.target.value) ?? 0 })} />
                  </td>
                </tr>
              </tbody>
            </table>
            <label className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              Maior nota de arena do nível
              <ToolInput type="number" inputMode="numeric" min={0} className="w-32" value={s.best ?? ""} placeholder={br(r.arena)} onChange={(e) => patch({ best: read(e.target.value) })} />
              <span className="basis-full text-xs leading-relaxed text-base-content/60">É ela que vale 100% para o pôster e o relatório. Em branco, a conta usa a nota da sua equipe.</span>
            </label>
          </section>

          <section>
            <Head title="Relatório de Evolução" page={65} text={`${br(r.report, 1)} de ${REPORT_MAX} pontos. Até 15 páginas, em PDF.`} />
            <ul className="mt-2">
              {REPORT_AXES.map((a) => (
                <Slide key={a.id} label={a.label} hint={a.asks} max={a.max} value={s.report[a.id]} onChange={(v) => patch({ report: { ...s.report, [a.id]: v } })} />
              ))}
            </ul>
          </section>

          <section>
            <Head title="Pôster" page={66} text="Retrato, 90 × 120 cm, com equipe, estrutura, programação e características do projeto." />
            <ul className="mt-2">
              <Slide label="Pontos do pôster" max={POSTER_MAX} value={s.poster} onChange={(poster) => patch({ poster })} />
            </ul>
          </section>

          <section>
            <Head title="Entrevista técnica" page={63} text="De 0 a 10 em cada eixo. Decide os prêmios extras e não entra na nota final: use para treinar as respostas." />
            <ul className="mt-2">
              {INTERVIEW_AXES.map((a) => (
                <Slide key={a.id} label={a.label} max={10} value={s.interview[a.id]} onChange={(v) => patch({ interview: { ...s.interview, [a.id]: v } })} />
              ))}
            </ul>
            <label className="mt-4 block text-sm font-semibold" htmlFor="nota-anotacoes">
              Anotações
            </label>
            <ToolTextarea id="nota-anotacoes" className="mt-1" rows={4} value={s.notes} onChange={(e) => patch({ notes: e.target.value.slice(0, 4000) })} />
          </section>
        </div>

        <aside className="rounded-lg border border-base-300 bg-base-100 p-5 lg:sticky lg:top-4" aria-label="Nota final">
          <p className="text-sm text-base-content/65">Nota final</p>
          <p className="text-5xl font-black tabular-nums tracking-tight" role="status">
            {br(r.final, 1)}
          </p>
          <dl className="mt-4 text-sm">
            <Row label="Arena × 0,8" value={r.arena * 0.8} from={br(r.arena)} />
            <Row label="Pôster × 0,1" value={r.posterNorm * 0.1} from={br(r.posterNorm, 1)} />
            <Row label="Relatório × 0,1" value={r.reportNorm * 0.1} from={br(r.reportNorm, 1)} />
          </dl>
          {r.seconds !== null && <p className="mt-3 text-xs leading-relaxed text-base-content/60">{`Soma dos tempos: ${clock(r.seconds)}. Em empate, vence a menor (p. 67).`}</p>}
          <h2 className="mt-6 text-sm font-bold">Quanto cada parte ainda pode somar</h2>
          {!played ? (
            <p className="mt-1 text-sm leading-relaxed text-base-content/65">Lance uma rodada para comparar. Sem nota de arena, pôster e relatório também ficam em zero.</p>
          ) : gains.length ? (
            <ul className="mt-2 flex flex-col gap-3">
              {gains.map((g) => (
                <li key={g.id} className="text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <span>{g.label}</span>
                    <b className="shrink-0 tabular-nums">+{br(g.points, 1)}</b>
                  </div>
                  <div className="mt-1 h-1.5 bg-base-300/70" aria-hidden>
                    <div className="h-full bg-primary" style={{ width: `${(g.points / top) * 100}%` }} />
                  </div>
                  <span className="text-xs text-base-content/60">{g.missing}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-base-content/65">Pôster e relatório já estão no máximo.</p>
          )}
          <p className="mt-5 text-xs leading-relaxed text-base-content/55">Conta do Manual Nacional 2026, v1.0. A pontuação da partida final entre os 10 melhores soma depois.</p>
        </aside>
      </div>
    </ToolScope>
  );
}

export function Head({ title, page, text }: { title: string; page: number; text: string }) {
  return (
    <header>
      <h2 className="text-lg font-black tracking-tight">{title}</h2>
      <p className="mt-0.5 max-w-prose text-sm leading-relaxed text-base-content/65">
        {text} <span className="whitespace-nowrap text-base-content/50">(p. {page})</span>
      </p>
    </header>
  );
}

function Row({ label, value, from }: { label: string; value: number; from: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-t border-base-300 py-1.5">
      <dt className="text-base-content/70">{label}</dt>
      <dd className="tabular-nums">
        <span className="mr-2 text-xs text-base-content/50">de {from}</span>
        <b>{br(value, 1)}</b>
      </dd>
    </div>
  );
}

function Slide({ label, hint, max, value, onChange }: { label: string; hint?: string; max: number; value: number; onChange: (v: number) => void }) {
  return (
    <li className="grid items-center gap-x-4 gap-y-1 border-t border-base-300 py-2.5 first:border-0 sm:grid-cols-[minmax(0,1fr)_11rem_4rem]">
      <span className="min-w-0 text-sm">
        {label}
        {hint && <span className="block text-xs leading-relaxed text-base-content/60">{hint}</span>}
      </span>
      <ToolRange aria-label={label} min={0} max={max} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="text-right text-sm tabular-nums max-sm:hidden">
        <b>{br(value, 1)}</b>/{max}
      </span>
      <span className="text-xs tabular-nums sm:hidden">
        {br(value, 1)} de {max}
      </span>
    </li>
  );
}

/** aceita "7:32" ou só segundos */
export function TimeField({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <ToolInput
      aria-label={label}
      className="w-24"
      inputMode="numeric"
      placeholder="8:00"
      value={draft ?? (value === null ? "" : clock(value))}
      onFocus={() => setDraft(value === null ? "" : clock(value))}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const m = /^\s*(\d{1,2})[:.h](\d{1,2})\s*$/.exec(draft ?? "");
        const only = /^\s*(\d{1,3})\s*$/.exec(draft ?? "");
        const v = m ? Number(m[1]) * 60 + Number(m[2]) : only ? Number(only[1]) : null;
        onChange(v === null ? null : Math.min(480, v));
        setDraft(null);
      }}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}
