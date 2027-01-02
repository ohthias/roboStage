"use client";

import { useId, useState } from "react";
import { Check, RotateCcw, Send } from "lucide-react";
import { ToolButton, cn } from "@robostage/stageui";
import { ToolSelectBox } from "@/components/kit";
import { BoardView, INITIAL_ROWS, type BoardRow } from "./LiveBoard";

/* ------------------------------------------------------------------ */
/*  Um evento do ShowLive em três papéis, para mexer: a mesa preenche e  */
/*  envia, a organização aprova, o telão reordena. Segue as regras do    */
/*  app: nota pendente não aparece para o público e, na FLL, vale a      */
/*  melhor nota da equipe. Equipes e pontos são de exemplo.              */
/* ------------------------------------------------------------------ */

const PARTS = [
  { label: "Missões 1 a 4", points: 120 },
  { label: "Missões 5 a 8", points: 130 },
  { label: "Missões 9 a 12", points: 110 },
  { label: "Precisão", points: 90 },
];

export function ShowliveDemo({ stacked = false }: { stacked?: boolean }) {
  const id = useId();
  const [rows, setRows] = useState<BoardRow[]>(INITIAL_ROWS);
  const [team, setTeam] = useState(INITIAL_ROWS[4].team);
  const [done, setDone] = useState([true, true, false, false]);
  const [pending, setPending] = useState<{ team: string; score: number } | null>(null);
  const [message, setMessage] = useState("");
  const total = PARTS.reduce((s, p, i) => s + (done[i] ? p.points : 0), 0);
  const changed = rows !== INITIAL_ROWS || !!pending;

  const approve = () => {
    if (!pending) return;
    const { team: name, score } = pending;
    const best = rows.find((r) => r.team === name)!.score;
    setPending(null);
    if (score <= best) return setMessage(`${name} fez ${score}, mas a melhor nota dela, ${best}, continua valendo.`);
    const next = rows.map((r) => (r.team === name ? { ...r, score, delta: score - best, tick: r.tick + 1 } : r));
    const place = [...next].sort((a, b) => b.score - a.score).findIndex((r) => r.team === name) + 1;
    setRows(next);
    setMessage(`${name} foi para o ${place}º lugar, com ${score} pontos.`);
  };

  const label = "mb-3 flex items-center gap-2.5 text-lg font-black";
  const num = "grid size-7 shrink-0 place-items-center rounded-tl-md rounded-br-md bg-base-content text-sm text-base-100";

  return (
    <div className={cn("grid gap-x-10 gap-y-8 [&>*]:min-w-0", !stacked && "lg:grid-cols-[1fr_1.25fr]")}>
      <div className="space-y-6">
        <section aria-labelledby={`${id}-mesa`}>
          <h3 id={`${id}-mesa`} className={label}>
            <span aria-hidden className={num}>1</span>A mesa envia a nota
          </h3>
          <div className="rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-4">
            <label htmlFor={`${id}-team`} className="mb-1 block text-sm font-semibold">
              Equipe
            </label>
            <ToolSelectBox id={`${id}-team`} className="h-11 text-base" value={team} onChange={(e) => setTeam(e.target.value)}>
              {INITIAL_ROWS.map((r) => (
                <option key={r.team}>{r.team}</option>
              ))}
            </ToolSelectBox>
            <div role="group" aria-label="Súmula" className="mt-3 grid grid-cols-2 gap-2">
              {PARTS.map((p, i) => (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={done[i]}
                  onClick={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))}
                  className={cn(
                    "flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-tl-lg rounded-br-lg border px-3 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    done[i] ? "border-base-content bg-base-content text-base-100" : "border-base-300 hover:border-base-content/50",
                  )}
                >
                  {p.label}
                  <span className="tabular-nums">+{p.points}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <p aria-live="polite">
                <span className="stage-display text-3xl tabular-nums">{total}</span> <span className="text-sm text-base-content/75">pontos</span>
              </p>
              <ToolButton
                variant="primary"
                className="h-11"
                icon={<Send />}
                disabled={!!pending || total === 0}
                onClick={() => {
                  setPending({ team, score: total });
                  setMessage("");
                }}
              >
                Enviar nota
              </ToolButton>
            </div>
          </div>
        </section>

        <section aria-labelledby={`${id}-org`}>
          <h3 id={`${id}-org`} className={label}>
            <span aria-hidden className={num}>2</span>A organização aprova
          </h3>
          <div aria-live="polite" className={cn("flex min-h-[4.75rem] flex-wrap items-center justify-between gap-3 rounded-tl-2xl rounded-br-2xl border p-4", pending ? "border-base-content bg-accent/20" : "border-dashed border-base-content/30")}>
            {pending ? (
              <>
                <p className="text-sm leading-5">
                  <strong className="block text-base">
                    {pending.team}: {pending.score}
                  </strong>
                  O público ainda não vê esta nota.
                </p>
                <ToolButton variant="primary" className="h-11" icon={<Check />} onClick={approve}>
                  Aprovar
                </ToolButton>
              </>
            ) : (
              <p className="text-sm text-base-content/75">Nenhuma nota esperando.</p>
            )}
          </div>
        </section>
      </div>

      <section aria-labelledby={`${id}-telao`}>
        <h3 id={`${id}-telao`} className={label}>
          <span aria-hidden className={num}>3</span>O telão atualiza
        </h3>
        <BoardView rows={rows} round={2} />
        <div className="mt-6 flex min-h-11 flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="flex-1 basis-56 text-sm leading-5 text-base-content/80">
            {message}
          </p>
          {changed && (
            <ToolButton
              className="h-11"
              icon={<RotateCcw />}
              onClick={() => {
                setRows(INITIAL_ROWS);
                setPending(null);
                setMessage("");
              }}
            >
              Recomeçar
            </ToolButton>
          )}
        </div>
      </section>
    </div>
  );
}
