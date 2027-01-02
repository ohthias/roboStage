import { Check, X } from "lucide-react";
import { Stepper, cn } from "@robostage/stageui";
import { ScoreOption } from "./RangeInput";

const yesNo =
  "inline-flex h-11 md:h-9 items-center gap-1 rounded-tl-lg rounded-br-lg border px-3.5 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** Sim ou Não. Sem resposta, nenhum dos dois fica marcado. */
export function YesNo({ value, onChange, label }: { value: boolean | undefined; onChange: (v: boolean) => void; label?: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      <button
        type="button"
        role="radio"
        aria-checked={value === false}
        onClick={() => onChange(false)}
        className={cn(
          yesNo,
          value === false
            ? "stage-shadow-sm -translate-y-px border-transparent bg-base-content text-base-100"
            : "border-base-300 bg-base-100 hover:border-base-content/40",
        )}
      >
        <X size={14} strokeWidth={2.5} /> Não
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={value === true}
        onClick={() => onChange(true)}
        className={cn(
          yesNo,
          value === true
            ? "stage-shadow-sm -translate-y-px border-transparent bg-success text-success-content"
            : "border-base-300 bg-base-100 hover:border-success/50 hover:text-success",
        )}
      >
        <Check size={14} strokeWidth={2.5} /> Sim
      </button>
    </div>
  );
}

/** Escolha única entre estados com nome ("Não", "Em parte", "Todo na área"). */
export function ChoiceInput<T extends string | number>({ options, value, onChange, label }: {
  options: readonly { value: T; label: string }[];
  value: T | undefined;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <ScoreOption key={o.value} active={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </ScoreOption>
      ))}
    </div>
  );
}

/** Quantidade. Até 6: um botão por valor, como na FLL. Mais que isso: contador, com +5 e +10 nas contagens altas. */
export function CountInput({ value, max, room = max, buttons = 6, onChange, label }: {
  value: number | undefined;
  max: number;
  /** Até onde dá para ir agora (o resto já está em outra resposta). */
  room?: number;
  /** Até que máximo vale mostrar um botão por valor. */
  buttons?: number;
  onChange: (n: number) => void;
  label: string;
}) {
  if (max <= buttons) {
    return (
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {Array.from({ length: max + 1 }, (_, n) => (
          <ScoreOption key={n} square active={value === n} disabled={n > room} onClick={() => onChange(n)}>
            {n}
          </ScoreOption>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Stepper value={value ?? 0} max={room} onChange={onChange} label={label} />
      {max > 20 &&
        [5, 10].map((n) => (
          <ScoreOption key={n} square plain active={false} disabled={(value ?? 0) >= room} onClick={() => onChange(Math.min(room, (value ?? 0) + n))} label={`Somar ${n}: ${label}`}>
            +{n}
          </ScoreOption>
        ))}
    </div>
  );
}
