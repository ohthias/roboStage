"use client";

import { useState } from "react";
import { CheckCircle2, Cpu, Eye, GitBranch, Cog, XCircle } from "lucide-react";
import { Button } from "@robostage/stageui/core/Button";
import { cn } from "@robostage/stageui/lib";
import { LabFrame } from "@/features/leagues/obr/bug/shared/components/ui";
import { ToolRadio } from "@/components/kit";

const CYCLE = [
  { k: "Sensores", text: "Refletância, cor, distância, encoders…", icon: Eye },
  { k: "Percepção", text: "Leituras viram informação: “linha à direita”, “nada sob os sensores”.", icon: Cpu },
  { k: "Decisão", text: "O comportamento é escolhido pelo programa, não por uma pessoa.", icon: GitBranch },
  { k: "Ação", text: "Os motores agem; o robô verifica se funcionou.", icon: Cog },
];

/** Linha do tempo de leituras (qualitativa): 5 sensores, ■ = preto. */
const READINGS = [
  { t: "t1", s: "□□■□□", note: "linha no centro" },
  { t: "t2", s: "□□■■□", note: "linha um pouco à direita" },
  { t: "t3", s: "□□□□□", note: "nenhum sensor vê preto" },
  { t: "t4", s: "□□□□□", note: "continua sem linha" },
];

const OPTIONS = [
  { id: "a", label: "Sim, sempre é um gap", ok: false },
  { id: "b", label: "Pode ser uma lacuna, perda de linha ou outra situação", ok: true },
  { id: "c", label: "O robô deve sempre parar imediatamente", ok: false },
];

const FEEDBACK =
  "O padrão atual pode ser ambíguo. Use o histórico de leituras e o contexto para distinguir uma lacuna de uma perda acidental. Não existe uma decisão universal para todos os casos.";

export function AutonomyLab() {
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const opt = OPTIONS.find((o) => o.id === choice);

  return (
    <LabFrame
      title="O que aconteceu?"
      objective="Observe o cenário e escolha uma hipótese. O robô percebe uma faixa preta, depois todos os sensores deixam de detectá-la. Isso sempre significa um gap?"
      onReset={() => {
        setStep(0);
        setChoice(null);
        setChecked(false);
      }}
      legend="Leituras qualitativas e ilustrativas. Nesta página você escolhe para aprender; numa rodada real, quem decide é o robô."
      status={
        checked && opt ? (
          <p className="flex items-start gap-2 text-sm" role="status">
            {opt.ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" aria-hidden /> : <XCircle size={18} className="mt-0.5 shrink-0 text-error" aria-hidden />}
            <span>
              <strong>{opt.ok ? "Boa hipótese. " : "Ainda não. "}</strong>
              {FEEDBACK}
            </span>
          </p>
        ) : (
          <p className="text-sm text-base-content/65">Primeiro observe as leituras; depois escolha e confirme.</p>
        )
      }
      controls={
        <fieldset disabled={checked} className="space-y-2">
          <legend className="text-sm font-semibold">Hipótese</legend>
          {OPTIONS.map((o) => (
            <label
              key={o.id}
              className={cn(
                "flex cursor-pointer items-start gap-2 rounded-tl-lg rounded-br-lg border p-2.5 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary",
                choice === o.id ? "border-base-content bg-base-200" : "border-base-300",
                checked && o.ok && "border-success bg-success/10",
              )}
            >
              <ToolRadio name="bug-autonomia" size="xs" className="mt-0.5" checked={choice === o.id} onChange={() => setChoice(o.id)} />
              {o.label}
            </label>
          ))}
          <div className="pt-1">
            {!checked ? (
              <Button tone="primary" size="sm" disabled={!choice} onClick={() => setChecked(true)}>
                Confirmar
              </Button>
            ) : (
              <Button tone="outline" size="sm" onClick={() => { setChecked(false); setChoice(null); }}>
                Tentar novamente
              </Button>
            )}
          </div>
        </fieldset>
      }
    >
      <ol className="grid gap-2 sm:grid-cols-4" aria-label="Ciclo de decisão autônoma">
        {CYCLE.map((c, i) => {
          const Icon = c.icon;
          return (
            <li key={c.k}>
              <button
                type="button"
                onClick={() => setStep(i)}
                aria-current={step === i ? "step" : undefined}
                className={cn(
                  "h-full w-full rounded-tl-xl rounded-br-xl border p-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                  step === i ? "border-primary bg-primary/10" : "border-base-300 hover:border-base-content/30",
                )}
              >
                <span className="flex items-center gap-2 font-black">
                  <Icon size={15} aria-hidden /> {i + 1}. {c.k}
                </span>
                {step === i && <span className="mt-1 block text-xs leading-5 text-base-content/70">{c.text}</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <table className="mt-5 w-full text-left text-sm">
        <caption className="mb-2 text-left font-mono text-[10px] uppercase tracking-[0.14em] text-base-content/60">Histórico de leituras (■ preto · □ branco)</caption>
        <tbody>
          {READINGS.map((r) => (
            <tr key={r.t} className="border-t border-dashed border-base-300">
              <th scope="row" className="py-1.5 pr-3 font-mono text-xs text-base-content/60">{r.t}</th>
              <td className="pr-3 font-mono tracking-[0.2em]" aria-label={r.note}>{r.s}</td>
              <td className="text-base-content/70">{r.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </LabFrame>
  );
}
