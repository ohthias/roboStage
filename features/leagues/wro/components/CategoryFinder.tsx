"use client";

import { useState } from "react";
import { PillChoice } from "@robostage/stageui";
import { Bot, Lightbulb, Volleyball, Warehouse, type LucideIcon } from "lucide-react";

import { TextLink } from "@/components/kit/TextLink";
import { cn } from "@robostage/stageui/lib";
import { CATEGORIES, SEASON, birthYears, teamEligibility, type CategoryId } from "../lib/season";

const ICONS: Record<CategoryId, LucideIcon> = {
  robomission: Bot,
  "future-innovators": Lightbulb,
  robosports: Volleyball,
  "future-engineers": Warehouse,
};

const ALL_GROUPS = CATEGORIES.flatMap((c) => c.groups);
const OLDEST = SEASON.year - Math.max(...ALL_GROUPS.map((g) => g.max));
const NEWEST = SEASON.year - Math.min(...ALL_GROUPS.map((g) => g.min));
const YEARS = Array.from({ length: NEWEST - OLDEST + 1 }, (_, i) => NEWEST - i);

const selectClass =
  "h-11 w-full rounded-tl-lg rounded-br-lg border border-base-content/40 bg-base-100 px-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** As quatro categorias. Com os anos de nascimento, mostra em quais a equipe cabe. */
export function CategoryFinder() {
  const [size, setSize] = useState<2 | 3>(2);
  const [births, setBirths] = useState<(number | null)[]>([null, null, null]);

  const team = births.slice(0, size).filter((b): b is number => b !== null);
  const complete = team.length === size;
  const fits = teamEligibility(team);
  const groupsOf = (id: CategoryId) => fits.find((f) => f.category.id === id)?.groups ?? [];

  return (
    <div>
      <fieldset className="stage-paper rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-5 sm:p-6">
        <legend className="sr-only">Descubra a categoria da equipe</legend>
        <div className="flex flex-col gap-5 md:flex-row md:items-end">
          <div>
            <p className="mb-2 font-bold">Quantas pessoas na equipe?</p>
            <PillChoice
              label="Quantas pessoas na equipe"
              tone="secondary"
              value={size}
              onChange={(n) => setSize(n)}
              options={[
                { value: 2, label: "2" },
                { value: 3, label: "3" },
              ]}
            />
          </div>
          <div className="grid min-w-0 flex-1 gap-3 min-[480px]:grid-cols-2 sm:grid-cols-3">
            {Array.from({ length: size }, (_, i) => (
              <label key={i} className="min-w-0">
                <span className="mb-1.5 block text-sm font-bold">Ano de nascimento {i + 1}</span>
                <select
                  className={selectClass}
                  value={births[i] ?? ""}
                  onChange={(e) => setBirths((b) => b.map((x, j) => (j === i ? Number(e.target.value) || null : x)))}
                >
                  <option value="">Escolher</option>
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>
        <p role="status" className="mt-4 leading-7">
          {!complete
            ? "Preencha os anos para ver onde a equipe cabe em 2027. Conta a idade completada no ano, não a do dia."
            : fits.length
              ? `A equipe cabe em ${fits.length} ${fits.length === 1 ? "categoria" : "categorias"}: ${fits.map((f) => `${f.category.name} (${f.groups.map((g) => g.name).join(" ou ")})`).join(", ")}.`
              : "Nenhuma faixa aceita todos juntos. Tente formar a equipe com idades mais próximas."}
        </p>
      </fieldset>

      <ul className="mt-6 grid gap-6 md:grid-cols-2">
        {CATEGORIES.map((c) => {
          const Icon = ICONS[c.id];
          const mine = groupsOf(c.id);
          const out = complete && mine.length === 0;
          return (
            <li
              key={c.id}
              id={c.id}
              className={cn(
                "stage-paper flex scroll-mt-28 flex-col rounded-tl-3xl rounded-br-3xl border bg-base-100 p-6 transition-[border-color,box-shadow] sm:p-7",
                complete && !out ? "border-info shadow-[6px_6px_0_0_var(--color-info)]" : "border-base-300",
              )}
            >
              <div className="flex items-start gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-tl-xl rounded-br-xl bg-info text-info-content">
                  <Icon size={24} aria-hidden />
                </span>
                <div className="min-w-0">
                  <h3 className="text-2xl font-black tracking-tight">{c.name}</h3>
                  <p className="text-sm font-semibold text-base-content/75">
                    {out ? "Fora da idade da equipe" : c.rules2027 ? "Regras de 2027 publicadas" : "Regras de 2027 ainda não publicadas"}
                  </p>
                </div>
              </div>
              <p className="mt-4 leading-7 text-base-content/85">{c.summary}</p>

              <ul className="mt-4 flex flex-wrap gap-2" aria-label="Faixas">
                {c.groups.map((g) => {
                  const y = birthYears(g);
                  return (
                    <li
                      key={g.id}
                      className={cn(
                        "rounded-tl-lg rounded-br-lg border px-3 py-1.5 text-sm",
                        mine.some((m) => m.id === g.id) && complete ? "border-info bg-info/15" : "border-base-300",
                      )}
                    >
                      <strong>{g.name}</strong> · {g.min} a {g.max} anos
                      <span className="block text-base-content/75">
                        nascidos de {y.from} a {y.to}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <dl className="mt-5 flex-1 space-y-3 text-sm leading-6">
                {[
                  ["No dia", c.day],
                  ["Limites", c.limits],
                  ["No Brasil", `${c.brazil}.`],
                  ["Comece agora", c.startNow],
                ].map(([dt, dd]) => (
                  <div key={dt} className="grid gap-x-3 sm:grid-cols-[7rem_1fr]">
                    <dt className="font-bold">{dt}</dt>
                    <dd className="text-base-content/80">{dd}</dd>
                  </div>
                ))}
              </dl>
              <TextLink href={c.tool.href} variant="action" className="mt-5 self-start">
                {c.tool.label}
              </TextLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
