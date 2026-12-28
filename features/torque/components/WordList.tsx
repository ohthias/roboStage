"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { ToolInput, ToolScope } from "@robostage/stageui";
import { ToolSelectBox } from "@/components/kit";
import { plain } from "../lib/game";

export type ListedWord = { word: string; definition: string; league?: string; day: string };

const shortDate = (day: string) => day.split("-").reverse().join("/");

export function WordList({ words }: { words: ListedWord[] }) {
  const [query, setQuery] = useState("");
  const [league, setLeague] = useState("");
  const q = plain(query.trim());
  const found = words.filter((w) => (!league || w.league === league) && (!q || plain(`${w.word} ${w.definition}`).includes(q)));
  return (
    <ToolScope className="flex flex-col gap-4 bg-transparent">
      <div className="flex gap-2">
        <ToolInput type="search" aria-label="Buscar palavra" placeholder="Buscar" icon={<Search />} value={query} onChange={(e) => setQuery(e.target.value)} className="flex-1" />
        <ToolSelectBox aria-label="Liga" value={league} onChange={(e) => setLeague(e.target.value)} className="w-40">
          <option value="">Todas</option>
          <option value="FLL">Só da FLL</option>
          <option value="FTC">Só da FTC</option>
          <option value="OBR">Só da OBR</option>
        </ToolSelectBox>
      </div>
      <p role="status" className="text-sm">
        {found.length === 0 ? "Nenhuma palavra encontrada." : found.length === 1 ? "1 palavra" : `${found.length} palavras`}
      </p>
      <dl>
        {found.map((w) => (
          <div key={w.word} className="grid gap-x-6 gap-y-1 border-t border-base-300 py-3 sm:grid-cols-[10rem_1fr_auto]">
            <dt className="text-lg font-bold leading-snug">{w.word}</dt>
            <dd className="leading-relaxed">{w.definition}</dd>
            <dd className="text-sm tabular-nums text-base-content/70 sm:text-right">
              {w.league && `${w.league}, `}
              {shortDate(w.day)}
            </dd>
          </div>
        ))}
      </dl>
    </ToolScope>
  );
}
