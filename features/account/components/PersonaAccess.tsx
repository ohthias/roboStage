import { Check, Minus, SlidersHorizontal } from "lucide-react";
import { cn } from "@robostage/stageui/lib";
import type { PersonaType } from "@/features/stagebook/lib/persona";
import { capabilityLabel as label, personaSummary } from "../lib/capabilities";

/** O que o tipo de conta usa, o que pode ligar e o que fica de fora. */
export function PersonaAccess({ persona, className }: { persona: PersonaType; className?: string }) {
  const { includes, optional, excludes } = personaSummary(persona);
  const rows = [
    ...includes.map((c) => ({ c, Icon: Check, tone: "text-success", text: label(c), sr: "Inclui: " })),
    ...optional.map((c) => ({ c, Icon: SlidersHorizontal, tone: "text-base-content/60", text: `${label(c)}: ligue em Configurações`, sr: "Opcional: " })),
    ...excludes.map((c) => ({ c, Icon: Minus, tone: "text-base-content/40", text: c === "exams.create" ? "Não cria provas, simulados nem questões" : `Não usa ${label(c)} no painel`, sr: "" })),
  ];
  return (
    <ul className={cn("grid gap-x-5 gap-y-1.5 text-xs leading-5 text-base-content/75 sm:grid-cols-2", className)}>
      {rows.map(({ c, Icon, tone, text, sr }) => (
        <li key={c} className="flex items-start gap-2">
          <Icon size={14} className={cn("mt-0.5 shrink-0", tone)} aria-hidden />
          <span>
            {sr && <span className="sr-only">{sr}</span>}
            {text}
          </span>
        </li>
      ))}
    </ul>
  );
}
