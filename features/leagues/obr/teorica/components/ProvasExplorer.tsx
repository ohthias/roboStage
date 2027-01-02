"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";

import { ButtonLink, DocCard, EmptyState, PillChoice, Reveal } from "@robostage/stageui";
import {
  ACERVO,
  NIVEIS,
  TEORICA_LINKS,
  nivelById,
  tituloProva,
  type NivelId,
  type ProvaArquivo,
} from "../lib/teorica";
import { NewTabNote } from "@/components/kit/TextLink";

type Filtro = NivelId | "todos";

/** Série da capa; sem ela, a numeração atual só vale de 2017 em diante. */
function meta(p: ProvaArquivo, tipo: "prova" | "gabarito", ano: number) {
  const serie = p.serie ?? (ano >= 2017 ? nivelById(p.nivel).publico.replace(" do Ensino Fundamental", " · EF") : undefined);
  return [
    tipo === "gabarito" ? "Gabarito final · prova com respostas" : "Prova em branco",
    p.questoes && `${p.questoes} questões`,
    serie,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Provas anteriores agrupadas por ano, com filtro de nível e de ano. */
export default function ProvasExplorer({ initialNivel }: { initialNivel?: NivelId }) {
  const [nivel, setNivel] = useState<Filtro>(initialNivel ?? "todos");
  const [ano, setAno] = useState<number | "todos">("todos");

  const anos = useMemo(
    () =>
      ACERVO.map(({ ano: a, provas }) => ({
        ano: a,
        provas: provas.filter((p) => nivel === "todos" || p.nivel === nivel),
      })).filter((a) => a.provas.length && (ano === "todos" || a.ano === ano)),
    [nivel, ano],
  );

  const total = anos.reduce((s, a) => s + a.provas.length, 0);

  return (
    <div>
      <div className="stage-paper grid gap-5 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-5 sm:p-6 lg:grid-cols-[auto_1fr] lg:items-start">
        <p className="stage-label pt-2 text-base-content/55">Nível</p>
        <PillChoice<Filtro>
          label="Filtrar por nível"
          value={nivel}
          onChange={setNivel}
          tone="secondary"
          options={[{ value: "todos", label: "Todos" }, ...NIVEIS.map((n) => ({ value: n.id as Filtro, label: `Nível ${n.id}` }))]}
        />
        <p className="stage-label pt-2 text-base-content/55">Ano</p>
        <PillChoice<number | "todos">
          label="Filtrar por ano"
          value={ano}
          onChange={setAno}
          tone="ink"
          size="sm"
          options={[{ value: "todos", label: "Todos" }, ...ACERVO.map((a) => ({ value: a.ano, label: String(a.ano) }))]}
        />
      </div>

      <p className="mt-6 font-mono text-xs text-base-content/50" aria-live="polite">
        {total} {total === 1 ? "prova encontrada" : "provas encontradas"}
        {nivel !== "todos" && ` · Nível ${nivel} (${nivelById(nivel).publico})`}
      </p>

      {anos.length === 0 ? (
        <EmptyState
          className="mt-6"
          title="Nada por aqui ainda"
          description="Essa combinação não está no nosso acervo. O site da OBR tem todas as provas desde 2007."
          action={
            <ButtonLink href={TEORICA_LINKS.documentos} target="_blank" rel="noopener noreferrer" iconRight={<ArrowUpRight size={16} />}>
              Abrir Documentos e Manuais
            <NewTabNote /></ButtonLink>
          }
        />
      ) : (
        <div className="mt-8 space-y-12">
          {anos.map(({ ano: a, provas }, i) => (
            <Reveal as="section" key={a} delay={Math.min(i, 3) * 60}>
              <div className="flex items-end gap-4 border-b-2 border-base-content pb-3">
                <h3 className="stage-display text-4xl tabular-nums sm:text-5xl">{a}</h3>
                <span className="mb-1.5 font-mono text-xs text-base-content/50">
                  {provas.length} {provas.length === 1 ? "prova" : "provas"}
                </span>
                {a < 2017 && (
                  <span className="mb-1.5 ml-auto hidden max-w-xs text-right text-[11px] leading-4 text-base-content/45 sm:block">
                    Antes de 2017 os níveis cobriam outras séries; veja a série em cada prova.
                  </span>
                )}
              </div>
              <ul className="mt-5 grid gap-3 md:grid-cols-2">
                {provas.flatMap((p) =>
                  (["prova", "gabarito"] as const)
                    .filter((tipo) => p[tipo])
                    .map((tipo) => (
                      <li key={`${p.nivel}-${p.fase ?? 0}-${tipo}`} className="min-w-0">
                        <DocCard
                          title={`${tituloProva(p)} · ${tipo === "prova" ? "Prova" : "Gabarito"}`}
                          meta={meta(p, tipo, a)}
                          href={p[tipo]!}
                          isNew={a === ACERVO[0].ano}
                        />
                      </li>
                    )),
                )}
              </ul>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
