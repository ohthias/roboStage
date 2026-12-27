"use client";

import { useState } from "react";
import { ArrowRight, ArrowUpRight, X } from "lucide-react";
import Link from "@robostage/stageui/core/StageLink";
import { cn, toneFill, toneText, toneVar } from "@robostage/stageui";
import {
  ECOSYSTEM,
  STAGES,
  STAGE_BY_ID,
  type EcosystemBrand,
  type StageId,
} from "@/features/institutional/lib/every-stage-matters";
import { NewTabNote } from "@/components/kit/TextLink";

const isExternal = (href: string) => /^https?:\/\//.test(href);
const INDEX = Object.fromEntries(STAGES.map((s, i) => [s.id, i])) as Record<StageId, number>;

/*
  Vertentes × etapas. Cada vertente tem uma trilha com as oito etapas:
  ponto cheio = etapa que ela apoia; a linha liga a primeira à última, e os
  pontos vazios no meio são as etapas em que outra vertente assume
  (complementaridade). Escolher uma etapa acende a coluna e as vertentes dela.
*/

function Wordmark({ brand }: { brand: EcosystemBrand }) {
  const { before, mark, after } = brand.wordmark;
  return (
    <span className="stage-display text-3xl sm:text-4xl" translate="no">
      {before}
      <span className={toneText[brand.colorToken]}>{mark}</span>
      {after}
    </span>
  );
}

function Track({ brand, selected }: { brand: EcosystemBrand; selected: StageId | null }) {
  const n = STAGES.length;
  const idx = brand.stages.map((s) => INDEX[s]).sort((a, b) => a - b);
  // Share → Discover dá a volta: em vez de cruzar a trilha toda, as pontas
  // saem pelas bordas (o ciclo continua do outro lado).
  const wrap = idx.includes(0) && idx.includes(n - 1);
  const inner = wrap ? idx.filter((i) => i !== 0 && i !== n - 1) : idx;
  const at = (i: number) => ((i + 0.5) / n) * 100;
  const segments: [number, number][] = [];
  if (wrap) {
    segments.push([0, at(0)], [at(n - 1), 100]);
    if (inner.length) segments.push([at(0), at(inner[inner.length - 1])]);
  } else {
    segments.push([at(inner[0]), at(inner[inner.length - 1])]);
  }
  return (
    <div className="relative grid grid-cols-8" aria-hidden="true">
      {segments.map(([a, b]) => {
        const edge = wrap && (a === 0 || b === 100);
        const color = toneVar[brand.colorToken];
        return (
          <span
            key={`${a}-${b}`}
            className={cn("absolute top-1/2 -translate-y-1/2", edge ? "h-0 border-t-2 border-dashed" : "h-0.5")}
            style={{ left: `${a}%`, width: `${b - a}%`, opacity: 0.55, ...(edge ? { borderColor: color } : { background: color }) }}
          />
        );
      })}
      {STAGES.map((s, i) => {
        const on = brand.stages.includes(s.id);
        const col = selected === s.id;
        return (
          <span key={s.id} className={cn("relative flex h-10 items-center justify-center", col && "bg-base-content/[0.06]")}>
            <span
              className={cn(
                "esm-motion relative flex items-center justify-center rounded-full font-mono font-bold transition-all duration-300",
                on
                  ? cn("size-7 text-[10px]", toneFill[brand.colorToken], col && "scale-125 stage-shadow-sm")
                  : "size-2.5 border border-base-300 bg-base-100",
              )}
            >
              {on ? STAGES[i].number : null}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/** Seção 05 — como cada vertente se encaixa na jornada. */
export function EcosystemConnections() {
  const [selected, setSelected] = useState<StageId | null>(null);
  const matches = selected ? ECOSYSTEM.filter((b) => b.stages.includes(selected)) : ECOSYSTEM;

  return (
    <div>
      {/* filtro por etapa */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Ver as vertentes de uma etapa">
        <span className="stage-kicker mr-2 text-base-content/50">/ Ver por etapa</span>
        {STAGES.map((s) => {
          const on = selected === s.id;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              onClick={() => setSelected(on ? null : s.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-tl-md rounded-br-md border px-2.5 py-1.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                on ? cn(toneFill[s.colorToken], "border-transparent") : "border-base-300 bg-base-100 text-base-content/70 hover:border-base-content/40",
              )}
            >
              <span className="font-mono opacity-90">{s.number}</span>
              {s.name}
            </button>
          );
        })}
        {selected && (
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-bold text-base-content/60 hover:text-primary"
          >
            <X size={14} aria-hidden /> Limpar
          </button>
        )}
      </div>
      <p className="mt-3 min-h-5 text-sm text-base-content/60" aria-live="polite">
        {selected
          ? `${matches.length} ${matches.length === 1 ? "vertente apoia" : "vertentes apoiam"} ${STAGE_BY_ID[selected].name} (${STAGE_BY_ID[selected].translation}).`
          : "Uma vertente pode apoiar várias etapas, e uma etapa pode contar com várias vertentes."}
      </p>

      {/* cabeçalho das colunas (desktop) */}
      <div className="mt-8 hidden grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-10 border-b border-base-300 pb-3 lg:grid" aria-hidden="true">
        <span className="stage-label text-base-content/45">Vertente e propósito</span>
        <div className="grid grid-cols-8">
          {STAGES.map((s) => (
            <span
              key={s.id}
              className={cn(
                "text-center text-[11px] font-bold transition-colors",
                selected === s.id ? toneText[s.colorToken] : "text-base-content/45",
              )}
            >
              {s.name}
            </span>
          ))}
        </div>
      </div>

      <ul className="lg:mt-0">
        {ECOSYSTEM.map((b) => {
          const dim = selected !== null && !b.stages.includes(selected);
          const ext = isExternal(b.href);
          const linkCls =
            "group mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-base-content/80 transition-colors hover:text-primary";
          const linkInner = (
            <>
              Conhecer {b.name === "QUICK" ? "o QuickBrick" : b.name}
              {ext ? (
                <>
                  <ArrowUpRight size={15} aria-hidden />
                  <span className="sr-only">(abre em nova aba)</span>
                </>
              ) : (
                <ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-1" />
              )}
            </>
          );
          return (
            <li
              key={b.id}
              className={cn(
                "esm-motion grid gap-5 border-b border-base-300 py-8 transition-opacity duration-300 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-center lg:gap-10",
                dim && "opacity-35",
              )}
            >
              <div>
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <Wordmark brand={b} />
                  <span className="font-mono text-xs font-bold text-base-content/60">{b.tagline}</span>
                </div>
                <p className="mt-3 max-w-md text-sm leading-6 text-base-content/70">{b.purpose}</p>
                <p className="sr-only">
                  Etapas: {b.stages.map((s) => STAGE_BY_ID[s].name).join(", ")}.
                </p>
                {ext ? (
                  <a href={b.href} target="_blank" rel="noopener noreferrer" className={linkCls}>
                    {linkInner}
                  <NewTabNote /></a>
                ) : (
                  <Link href={b.href} className={linkCls}>
                    {linkInner}
                  </Link>
                )}
              </div>
              <div>
                <Track brand={b} selected={selected} />
                {/* nomes das etapas no celular */}
                <p className="mt-2 text-xs text-base-content/55 lg:hidden" aria-hidden="true">
                  {b.stages
                    .slice()
                    .sort((x, y) => INDEX[x] - INDEX[y])
                    .map((s) => STAGE_BY_ID[s].name)
                    .join(" · ")}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
