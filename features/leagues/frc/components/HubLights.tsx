import { cn } from "@robostage/stageui/lib";
import { ALLIANCES, ALLIANCE_LABEL, type Alliance } from "../lib/games";

const ON: Record<Alliance, string> = {
  red: "border-primary bg-primary text-primary-content",
  blue: "border-secondary bg-secondary text-secondary-content",
};

/** Qual aliança tem o alvo ativo agora. Cor e texto dizem a mesma coisa. */
export function HubLights({ name, active, className }: { name: string; active: Alliance[] | null; className?: string }) {
  return (
    <ul className={cn("grid grid-cols-2 gap-3", className)} aria-label={`${name} ativo`}>
      {ALLIANCES.map((a) => {
        const on = active?.includes(a) ?? false;
        return (
          <li
            key={a}
            className={cn(
              "rounded-tl-xl rounded-br-xl border-2 px-4 py-3 text-center transition-colors",
              on ? ON[a] : "border-base-300 bg-base-100 text-base-content/75",
            )}
          >
            <span className="block text-sm font-bold">{ALLIANCE_LABEL[a]}</span>
            <span className="block text-lg font-black">{active === null ? "Falta dizer" : on ? `${name} ativo` : `${name} inativo`}</span>
          </li>
        );
      })}
    </ul>
  );
}
