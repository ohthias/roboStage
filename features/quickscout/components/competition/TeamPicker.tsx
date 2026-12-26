"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Sheet, cn } from "@robostage/stageui";
import { fold } from "@/features/quickscout/lib/search";
import { useHub } from "./context";
import { ToolButton } from "@robostage/stageui/tool/Tool";

/** Lista filtrável das equipes do evento (número ou nome). */
export function TeamPickerList({ onPick, autoFocus }: { onPick: (n: number, name?: string) => void; autoFocus?: boolean }) {
  const { bundle, team } = useHub();
  const [q, setQ] = useState("");
  const all = useMemo(() => {
    const map = new Map<number, string | undefined>();
    for (const t of bundle.teams) map.set(t.number, t.name);
    for (const r of bundle.rankings) if (!map.has(r.team)) map.set(r.team, r.teamName);
    return [...map.entries()].map(([number, name]) => ({ number, name })).sort((a, b) => a.number - b.number);
  }, [bundle]);
  const term = fold(q);
  const list = term ? all.filter((t) => String(t.number).startsWith(term) || fold(t.name).includes(term)) : all;
  return (
    <div className="space-y-3">
      <label className="flex h-11 items-center gap-2 rounded-lg border border-base-300 px-3 focus-within:border-primary">
        <Search aria-hidden className="size-4 text-base-content/50" />
        <span className="sr-only">Buscar equipe</span>
        <input autoFocus={autoFocus} value={q} onChange={(e) => setQ(e.target.value)} inputMode="search" placeholder="Número ou nome da equipe" className="h-full flex-1 bg-transparent outline-none" />
      </label>
      {all.length === 0 ? (
        <p className="text-sm text-base-content/60">A FIRST ainda não publicou as equipes deste evento.</p>
      ) : (
        <ul className="max-h-[50vh] divide-y divide-base-300 overflow-y-auto rounded-lg border border-base-300">
          {list.slice(0, 120).map((t) => (
            <li key={t.number}>
              <button type="button" onClick={() => onPick(t.number, t.name)} className={cn("flex h-12 w-full items-center gap-3 px-3 text-left hover:bg-base-200", team === t.number && "bg-primary/10")}>
                <span className="w-16 font-mono font-bold tabular-nums">{t.number}</span>
                <span className="truncate text-sm">{t.name ?? "—"}</span>
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="px-3 py-3 text-sm text-base-content/60">Nenhuma equipe com esse número ou nome.</li>}
        </ul>
      )}
    </div>
  );
}

export function TeamPicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { setTeam, team } = useHub();
  return (
    <Sheet open={open} onClose={onClose} title="Escolha sua equipe" description="Fica salvo só neste aparelho. Não precisa de conta.">
      <TeamPickerList
        autoFocus
        onPick={(n, name) => {
          setTeam(n, name);
          onClose();
        }}
      />
      {team && (
        <ToolButton type="button" variant="ghost" className="mt-3" onClick={() => (setTeam(undefined), onClose())}>
          Remover equipe escolhida
        </ToolButton>
      )}
    </Sheet>
  );
}
