"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, Terminal, XCircle } from "lucide-react";
import { Button } from "@robostage/stageui/core/Button";
import { cn } from "@robostage/stageui/lib";
import { DEBUG_CASES } from "@/features/leagues/obr/bug/seguidor-de-linha/lib/content";
import { LabFrame } from "@/features/leagues/obr/bug/shared/components/ui";
import { ToolRadio, ToolSelectBox } from "@/components/kit";

/** Ordem das alternativas fixa por caso (sem aleatoriedade: SSR = cliente). */
const ORDER = [
  [1, 0, 2],
  [0, 2, 1],
  [2, 1, 0],
  [1, 2, 0],
  [0, 1, 2],
];

type Attempt = { id: number; caseTitle: string; hypothesis: string; ok: boolean };

function serialLine([e, l, r]: [number, number, number]) {
  if (!Number.isFinite(e)) return "⟲ reinício da placa…";
  return `Erro: ${e.toFixed(1)} | Motor E: ${l} | Motor D: ${r}`;
}

export function DebugLab() {
  const [caseIdx, setCaseIdx] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [log, setLog] = useState<Attempt[]>([]);
  const c = DEBUG_CASES[caseIdx];
  const options = useMemo(() => {
    const all = [c.correct, ...c.wrong];
    return ORDER[caseIdx % ORDER.length].map((i) => all[i]);
  }, [c, caseIdx]);
  const ok = choice === c.correct;

  const select = (i: number) => {
    setCaseIdx(i);
    setChoice(null);
    setChecked(false);
  };

  return (
    <LabFrame
      title="Ajudando Sam"
      objective="Escolha um problema e indique qual hipótese deve ser investigada primeiro."
      onReset={() => {
        select(0);
        setLog([]);
      }}
      legend="O Monitor Serial é simulado, com valores ilustrativos para cada caso. O registro de tentativas fica só nesta aba."
      status={
        checked && choice ? (
          <div className="flex items-start gap-2 text-sm" role="status">
            {ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" aria-hidden /> : <XCircle size={18} className="mt-0.5 shrink-0 text-error" aria-hidden />}
            <div>
              <p className="font-semibold">
                {ok ? "Boa hipótese inicial. Agora planeje um teste para confirmá-la." : "Essa alteração pode esconder a causa do problema. Investigue primeiro os sinais e a montagem."}
              </p>
              {ok && <p className="mt-1 text-base-content/70">{c.hint}</p>}
            </div>
          </div>
        ) : (
          <p className="text-sm text-base-content/65">Leia o Monitor Serial antes de escolher.</p>
        )
      }
      controls={
        <div className="space-y-4">
          <label className="block text-sm font-semibold">
            Selecionar problema
            <ToolSelectBox className="mt-2 w-full" value={caseIdx} onChange={(e) => select(Number(e.target.value))}>
              {DEBUG_CASES.map((d, i) => (
                <option key={d.id} value={i}>
                  {d.title}
                </option>
              ))}
            </ToolSelectBox>
          </label>
          <fieldset disabled={checked}>
            <legend className="text-sm font-semibold">Escolher hipótese</legend>
            <div className="mt-2 space-y-2">
              {options.map((o) => (
                <label
                  key={o}
                  className={cn(
                    "flex cursor-pointer items-start gap-2 rounded-tl-lg rounded-br-lg border p-2.5 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary",
                    choice === o ? "border-base-content bg-base-200" : "border-base-300 hover:border-base-content/40",
                  )}
                >
                  <ToolRadio name="bug-debug" size="xs" className="mt-0.5" checked={choice === o} onChange={() => setChoice(o)} />
                  <span>{o}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            {!checked ? (
              <Button
                tone="primary"
                size="sm"
                disabled={!choice}
                onClick={() => {
                  setChecked(true);
                  setLog((l) => [{ id: Date.now(), caseTitle: c.title, hypothesis: choice ?? "", ok: choice === c.correct }, ...l].slice(0, 12));
                }}
              >
                Verificar resposta
              </Button>
            ) : (
              <Button tone="outline" size="sm" iconLeft={<RotateCcw size={14} />} onClick={() => { setChoice(null); setChecked(false); }}>
                Tentar novamente
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="overflow-hidden rounded-xl border border-base-content/10 bg-[#16130f] text-[#d7f5c4]">
          <p className="flex items-center gap-2 border-b border-white/10 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-white/60">
            <Terminal size={13} aria-hidden /> Monitor Serial (simulado) · 9600 baud
          </p>
          <pre tabIndex={0} className="overflow-x-auto px-3 py-3 font-mono text-[12px] leading-6" aria-label={`Leituras do caso: ${c.serialNote}`}>
            {c.serial.map(serialLine).join("\n")}
          </pre>
          <p className="border-t border-white/10 px-3 py-2 text-xs text-white/70">{c.serialNote}</p>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-base-content/60">Registro de tentativas</p>
          {log.length === 0 ? (
            <p className="mt-1 text-sm text-base-content/55">Nenhuma tentativa ainda.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {log.map((a) => (
                <li key={a.id} className="flex items-start gap-2">
                  {a.ok ? <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-success" aria-label="acertou" /> : <XCircle size={15} className="mt-0.5 shrink-0 text-error" aria-label="errou" />}
                  <span>
                    <span className="font-semibold">{a.caseTitle}</span> <span className="text-base-content/65">→ {a.hypothesis}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </LabFrame>
  );
}
