import type { ReactNode } from "react";
import { BookMarked, Lightbulb, Ruler, Target, TriangleAlert } from "lucide-react";
import { cn } from "@/components/stage/lib";

/**
 * Ficha técnica de um perigo: nome oficial, pontos (ou ausência deles), vista,
 * dimensões, critério de sucesso, exemplo de falha, hipótese, desafio e página.
 */
export function HazardCard({
  name,
  points,
  pointsNote,
  view,
  dimensions,
  success,
  failure,
  hypothesis,
  challenge,
  pages,
}: {
  name: string;
  points: string;
  pointsNote?: string;
  view?: ReactNode;
  dimensions: string[];
  success: string;
  failure: string;
  hypothesis: string;
  challenge: string;
  pages: string;
}) {
  const zero = points === "0";
  return (
    <aside aria-label={`Ficha do perigo: ${name}`} className="not-prose my-8 overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100">
      <div className="grid gap-0 md:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="p-5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-base-content/50">Ficha do perigo</p>
          <p className="mt-1 text-xl font-black tracking-tight">{name}</p>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <Item icon={<Ruler size={14} />} label="Dimensões">
              <ul className="space-y-0.5">{dimensions.map((d) => <li key={d}>{d}</li>)}</ul>
            </Item>
            <Item icon={<Target size={14} />} label="Critério de sucesso">{success}</Item>
            <Item icon={<TriangleAlert size={14} />} label="Exemplo de falha">{failure}</Item>
            <Item icon={<Lightbulb size={14} />} label="Hipótese de engenharia">{hypothesis}</Item>
            <Item icon={<Target size={14} />} label="Desafio">{challenge}</Item>
            <Item icon={<BookMarked size={14} />} label="Referência">{pages}</Item>
          </dl>
        </div>
        <div className="flex flex-col justify-between gap-4 border-t border-base-300 bg-base-200/40 p-5 md:border-l md:border-t-0">
          <div>
            <p className={cn("stage-display text-5xl", zero ? "text-base-content/50" : "text-primary")}>{points}</p>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-base-content/60">pontos</p>
            {pointsNote && <p className="mt-2 text-xs leading-5 text-base-content/70">{pointsNote}</p>}
          </div>
          {view && <div className="text-[#1b150f]">{view}</div>}
        </div>
      </div>
    </aside>
  );
}

function Item({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-base-content/55">
        <span aria-hidden>{icon}</span> {label}
      </dt>
      <dd className="mt-1 leading-6 text-base-content/80">{children}</dd>
    </div>
  );
}

/** Pergunta do "Ajudando Sam" com resposta revelável (funciona sem JavaScript). */
export function RevealAnswer({ children, label = "Ver resposta" }: { children: ReactNode; label?: string }) {
  return (
    <details className="group mt-2 rounded-tl-lg rounded-br-lg border border-base-300 bg-base-100 px-3 py-2">
      <summary className="cursor-pointer text-sm font-bold text-primary marker:content-none">
        <span className="group-open:hidden">{label}</span>
        <span className="hidden group-open:inline">Ocultar resposta</span>
      </summary>
      <div className="mt-2 text-sm leading-6 text-base-content/80">{children}</div>
    </details>
  );
}
