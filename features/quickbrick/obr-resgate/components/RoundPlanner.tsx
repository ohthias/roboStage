"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Printer, Trash2 } from "lucide-react";
import { IconButton, Stepper, ToolButton, ToolInput, ToolScope } from "@robostage/stageui";
import { ToolCheckbox, ToolRadio, ToolRange, ToolTextarea } from "@/components/kit";
import { useChangeNotifier } from "@/lib/hooks/useChangeNotifier";
import { CHECKS, clock, MAX_RECOVERY, planIssues, plannedSeconds, sanitizePlan, SEARCHES, SLOTS, TOTAL_SECONDS, type RoundPlan, type SlotId } from "../lib/round-plan";
import { Head } from "./NationalScoreboard";

const PRINT_ID = "obr-plano-rodada";
const SLOT_COLOR: Record<SlotId, string> = { calibracao: "bg-base-content/35", ida: "bg-secondary", sala: "bg-primary", volta: "bg-base-content/75" };
const VICTIM = { viva: "Viva, na área verde", morta: "Morta, na área vermelha" } as const;

/** Plano de Rodada: o que a equipe combina antes, e a ficha que o capitão leva. */
export function RoundPlanner({ title, initial, onChange }: { title: string; initial: unknown; onChange: (data: RoundPlan) => void }) {
  const [p, setP] = useState<RoundPlan>(() => sanitizePlan(initial));
  useChangeNotifier(p, onChange);
  const patch = (q: Partial<RoundPlan>) => setP((cur) => ({ ...cur, ...q }));
  const issues = useMemo(() => planIssues(p), [p]);
  const total = plannedSeconds(p);
  const over = total > TOTAL_SECONDS;
  const base = Math.max(total, TOTAL_SECONDS);
  const setStep = (i: number, text: string) => patch({ recovery: p.recovery.map((s, j) => (j === i ? text : s)) });
  const swap = (list: string[], i: number, j: number) => {
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  };
  const search = SEARCHES.find((s) => s.id === p.search)!;

  return (
    <ToolScope className="bg-transparent">
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-10">
          <section>
            <Head title="Tempo da rodada" page={58} text="São 8 minutos, já com a calibração, e o relógio não para. Reparta o tempo que o robô leva nos treinos." />
            <div className="mt-4 flex h-10 overflow-hidden rounded-md bg-base-300/60" role="img" aria-label={`Plano de ${clock(total)} em ${clock(TOTAL_SECONDS)}`}>
              {SLOTS.map((s) => (
                <div key={s.id} className={`${SLOT_COLOR[s.id]} grid min-w-0 place-items-center overflow-hidden border-r-2 border-base-100 text-xs font-semibold text-white last:border-0`} style={{ width: `${(p.seconds[s.id] / base) * 100}%` }}>
                  {p.seconds[s.id] / base > 0.09 && clock(p.seconds[s.id])}
                </div>
              ))}
            </div>
            <p className={`mt-1.5 text-sm ${over ? "font-semibold text-error" : "text-base-content/65"}`}>{over ? `Passa ${clock(total - TOTAL_SECONDS)} do tempo` : `Sobram ${clock(TOTAL_SECONDS - total)} para falhas e imprevistos`}</p>
            <ul className="mt-3">
              {SLOTS.map((s) => (
                <li key={s.id} className="grid items-center gap-x-4 gap-y-1 py-1.5 sm:grid-cols-[13rem_minmax(0,1fr)_3.5rem]">
                  <span className="flex items-center gap-2 text-sm">
                    <span className={`size-3 rounded-sm ${SLOT_COLOR[s.id]}`} aria-hidden />
                    {s.label}
                  </span>
                  <ToolRange aria-label={s.label} aria-valuetext={clock(p.seconds[s.id])} min={0} max={360} step={10} value={p.seconds[s.id]} onChange={(e) => patch({ seconds: { ...p.seconds, [s.id]: Number(e.target.value) } })} />
                  <span className="text-right text-sm font-semibold tabular-nums max-sm:hidden">{clock(p.seconds[s.id])}</span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <Head title="Depois de uma falha" page={15} text="O capitão só pode fazer o procedimento que avisou ao árbitro. Escreva os passos na ordem, como ele vai falar." />
            <ol className="mt-3 flex flex-col gap-2">
              {p.recovery.map((s, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="w-5 shrink-0 text-right text-sm font-bold tabular-nums text-base-content/60">{i + 1}</span>
                  <ToolInput className="min-w-0 flex-1" aria-label={`Passo ${i + 1}`} value={s} maxLength={160} onChange={(e) => setStep(i, e.target.value)} />
                  <IconButton size="xs" label="Subir passo" icon={<ArrowUp />} disabled={i === 0} onClick={() => patch({ recovery: swap(p.recovery, i, i - 1) })} />
                  <IconButton size="xs" label="Descer passo" icon={<ArrowDown />} disabled={i === p.recovery.length - 1} onClick={() => patch({ recovery: swap(p.recovery, i, i + 1) })} />
                  <IconButton size="xs" label="Tirar passo" icon={<Trash2 />} onClick={() => patch({ recovery: p.recovery.filter((_, j) => j !== i) })} />
                </li>
              ))}
            </ol>
            <ToolButton className="mt-2" size="sm" icon={<Plus />} disabled={p.recovery.length >= MAX_RECOVERY} onClick={() => patch({ recovery: [...p.recovery, ""] })}>
              Novo passo
            </ToolButton>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
              <span>Pedir para avançar ao próximo checkpoint depois de</span>
              <Stepper value={p.skipAfter} min={3} max={9} label="Tentativas antes de avançar" onChange={(skipAfter) => patch({ skipAfter })} />
              <span>tentativas</span>
              <span className="basis-full text-xs text-base-content/60">O manual permite a partir da 3ª (p. 45). A 4ª em diante já não dá pontos por ladrilho (p. 47).</span>
            </div>
          </section>

          <section>
            <Head title="Sala de resgate" page={43} text="Duas vivas na área verde primeiro, depois a morta na vermelha. Cada uma multiplica por 1,3." />
            <ol className="mt-3">
              {p.order.map((v, i) => (
                <li key={i} className="flex items-center gap-3 border-t border-base-300 py-2 text-sm first:border-0">
                  <span className="w-5 text-right font-bold tabular-nums text-base-content/60">{i + 1}</span>
                  <span aria-hidden className={`size-5 rounded-full border border-base-content/30 ${v === "viva" ? "bg-[radial-gradient(circle_at_35%_30%,#fff,#a8adb3)]" : "bg-neutral-900"}`} />
                  <span className="flex-1">{VICTIM[v]}</span>
                  <IconButton size="xs" label="Resgatar antes" icon={<ArrowUp />} disabled={i === 0} onClick={() => patch({ order: swap(p.order, i, i - 1) as RoundPlan["order"] })} />
                  <IconButton size="xs" label="Resgatar depois" icon={<ArrowDown />} disabled={i === 2} onClick={() => patch({ order: swap(p.order, i, i + 1) as RoundPlan["order"] })} />
                </li>
              ))}
            </ol>
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold">Como o robô procura</legend>
              <div className="mt-2 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {SEARCHES.map((s) => (
                  <label key={s.id} className="flex cursor-pointer gap-2 text-sm">
                    <ToolRadio name="busca" className="mt-1" checked={p.search === s.id} onChange={() => patch({ search: s.id })} />
                    <span>
                      <b className="font-semibold">{s.label}</b>
                      <span className="block text-xs leading-relaxed text-base-content/65">{s.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="mt-4 grid items-center gap-x-4 gap-y-1 text-sm sm:grid-cols-[13rem_minmax(0,1fr)_3.5rem]">
              Largar a sala quando faltar
              <ToolRange aria-valuetext={clock(p.leaveAt)} min={0} max={300} step={10} value={p.leaveAt} onChange={(e) => patch({ leaveAt: Number(e.target.value) })} />
              <b className="text-right tabular-nums">{clock(p.leaveAt)}</b>
            </label>
          </section>

          <section>
            <Head title="Antes de entrar" page={57} text="Só o capitão e o co-capitão entram na área oficial, e só o capitão toca no robô." />
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-sm">
                Capitão
                <ToolInput className="mt-1 w-full" value={p.captain} maxLength={80} onChange={(e) => patch({ captain: e.target.value })} />
              </label>
              <label className="text-sm">
                Co-capitão
                <ToolInput className="mt-1 w-full" value={p.cocaptain} maxLength={80} onChange={(e) => patch({ cocaptain: e.target.value })} />
              </label>
            </div>
            <ul className="mt-4">
              {CHECKS.map((c) => (
                <li key={c.id} className="border-t border-base-300 first:border-0">
                  <label className="flex cursor-pointer items-start gap-3 py-2 text-sm">
                    <ToolCheckbox className="mt-0.5" checked={p.checks.includes(c.id)} onChange={(e) => patch({ checks: e.target.checked ? [...p.checks, c.id] : p.checks.filter((x) => x !== c.id) })} />
                    <span className="flex-1">{c.text}</span>
                    {c.page && <span className="shrink-0 text-xs text-base-content/50">p. {c.page}</span>}
                  </label>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-black tracking-tight">Se der errado</h2>
            <ToolTextarea className="mt-2" rows={3} aria-label="Plano B" placeholder="Ex.: se a garra falhar duas vezes, sair da sala e garantir a chegada." value={p.fallback} onChange={(e) => patch({ fallback: e.target.value.slice(0, 600) })} />
          </section>
        </div>

        <aside className="rounded-lg border border-base-300 bg-base-100 p-5 lg:sticky lg:top-4" aria-label="Conferência do plano">
          <h2 className="font-bold">{issues.length ? "O que falta acertar" : "Plano fechado"}</h2>
          {issues.length ? (
            <ul className="mt-2 flex flex-col gap-3 text-sm leading-relaxed">
              {issues.map((i) => (
                <li key={i.id} className={`border-l-2 pl-3 ${i.level === "error" ? "border-error" : "border-warning"}`}>
                  {i.text}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm leading-relaxed text-base-content/65">Está de acordo com o manual e cabe no tempo. Imprima a ficha e ensaie com o relógio correndo.</p>
          )}
          <ToolButton className="mt-5 w-full" variant="primary" icon={<Printer />} onClick={() => window.print()}>
            Imprimir ficha do capitão
          </ToolButton>
        </aside>
      </div>

      <div id={PRINT_ID} className="hidden bg-white text-black print:block" aria-hidden>
        <style>{`@media print { @page { size: A5; margin: 10mm; } body * { visibility: hidden !important; } #${PRINT_ID}, #${PRINT_ID} * { visibility: visible !important; } #${PRINT_ID} { position: absolute; left: 0; top: 0; width: 100%; } }`}</style>
        <h1 className="border-b-2 border-black pb-1 text-xl font-black">{title}</h1>
        <p className="mt-1 text-xs">{`Capitão: ${p.captain || "________________"}   Co-capitão: ${p.cocaptain || "________________"}`}</p>
        <h2 className="mt-3 text-sm font-bold">Se houver Falha de Progresso</h2>
        <ol className="list-decimal pl-5 text-sm">{p.recovery.filter((s) => s.trim()).map((s, i) => <li key={i}>{s}</li>)}</ol>
        <p className="mt-1 text-xs">{`Pedir o próximo checkpoint depois da ${p.skipAfter}ª tentativa.`}</p>
        <h2 className="mt-3 text-sm font-bold">Tempo</h2>
        <table className="w-full text-sm">
          <tbody>
            {SLOTS.map((s, i) => {
              const left = TOTAL_SECONDS - SLOTS.slice(0, i + 1).reduce((n, x) => n + p.seconds[x.id], 0);
              return (
                <tr key={s.id} className="border-b border-black/30">
                  <td className="py-0.5">{s.label}</td>
                  <td className="text-right tabular-nums">{clock(p.seconds[s.id])}</td>
                  <td className="text-right tabular-nums">{left >= 0 ? `relógio em ${clock(left)}` : "sem tempo"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <h2 className="mt-3 text-sm font-bold">Sala de resgate</h2>
        <p className="text-sm">{`${search.label}. Ordem: ${p.order.join(", ")}. Sair quando faltar ${clock(p.leaveAt)}.`}</p>
        {p.fallback && (
          <>
            <h2 className="mt-3 text-sm font-bold">Se der errado</h2>
            <p className="whitespace-pre-line text-sm">{p.fallback}</p>
          </>
        )}
        <h2 className="mt-3 text-sm font-bold">Conferir na mesa</h2>
        <ul className="text-xs">
          {CHECKS.map((c) => (
            <li key={c.id}>{`${p.checks.includes(c.id) ? "☑" : "☐"} ${c.text}`}</li>
          ))}
        </ul>
      </div>
    </ToolScope>
  );
}
