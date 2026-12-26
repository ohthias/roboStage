"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { ToolEmpty, cn } from "@robostage/stageui";
import { num } from "@/features/quickscout/lib/format";
import { fold } from "@/features/quickscout/lib/search";
import { useHub } from "../competition/context";
import { ToolCheckbox } from "@/components/kit";

/** Equipes do evento: busca, painel rápido e seleção para comparar. */
export function TeamsSection() {
  const { bundle, analytics, team, openTeam, compare, toggleCompare } = useHub();
  const [q, setQ] = useState("");
  const idx = useMemo(() => new Map((analytics?.teams ?? []).map((t) => [t.team, t])), [analytics]);
  const rank = useMemo(() => new Map(bundle.rankings.map((r) => [r.team, r.rank])), [bundle.rankings]);
  const term = fold(q);
  const list = bundle.teams.filter((t) => !term || String(t.number).startsWith(term) || fold(t.name).includes(term) || fold(t.city).includes(term));

  if (!bundle.teams.length) return <ToolEmpty title="Equipes ainda não publicadas" description="A lista oficial aparece quando a FIRST divulgar as inscrições do evento." />;

  return (
    <div className="space-y-3">
      <label className="flex h-11 items-center gap-2 rounded-lg border border-base-300 px-3 focus-within:border-primary sm:max-w-md">
        <Search aria-hidden className="size-4 text-base-content/50" />
        <span className="sr-only">Pesquisar equipe</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Número, nome ou cidade" className="h-full min-w-0 flex-1 bg-transparent outline-none" />
      </label>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((t) => {
          const a = idx.get(t.number);
          const r = rank.get(t.number);
          return (
            <li key={t.number} className={cn("flex items-stretch rounded-tl-xl rounded-br-xl border bg-base-100", t.number === team ? "border-primary" : "border-base-300")}>
              <button type="button" onClick={() => openTeam(t.number)} className="min-w-0 flex-1 px-3 py-2.5 text-left hover:bg-base-200/60">
                <span className="flex items-baseline gap-2">
                  <span className="font-mono text-lg font-black tabular-nums">{t.number}</span>
                  {r && r > 0 && <span className="text-xs text-base-content/55">{r}º</span>}
                </span>
                <span className="block truncate text-sm font-semibold">{t.name}</span>
                <span className="block truncate text-xs text-base-content/55">
                  {[t.city, t.stateProv].filter(Boolean).join(", ")}
                  {a?.opr ? ` · OPR ${num(a.opr.value)}` : ""}
                </span>
              </button>
              <label className="grid w-12 shrink-0 cursor-pointer place-items-center border-l border-base-300" title="Comparar">
                <span className="sr-only">Comparar equipe {t.number}</span>
                <ToolCheckbox checked={compare.includes(t.number)} onChange={() => toggleCompare(t.number)} disabled={!compare.includes(t.number) && compare.length >= 4} />
              </label>
            </li>
          );
        })}
      </ul>
      {!list.length && <ToolEmpty title="Nenhuma equipe encontrada" />}
    </div>
  );
}
