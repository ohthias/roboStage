"use client";

// Seletor de missões do catálogo oficial (FLL Challenge por temporada ou
// Future Edition). O LabTest não tem catálogo próprio: lê os mesmos arquivos
// do pontuador e mostra imagem, descrição e critérios de pontuação.

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, Loader2, Plus, Trash2 } from "lucide-react";
import { IconButton, InlineAlert, ToolBadge } from "@/components/stage/tool/Tool";
import { loadFutureEditionData, loadSeasonMissions } from "@/lib/data/missions-client";
import type { FEMission } from "@/features/labtest/lib/future-edition";
import {
  NOT_ROBOT_MISSIONS,
  challengeMissionMax,
  feMissionMax,
  type ChallengeMission,
} from "@/features/labtest/competitions/fll/catalog";

type Item = { id: string; code: string; name: string; description: string; image: string | null; max: number | null; criteria: string[] };

function fromChallenge(m: ChallengeMission): Item {
  const criteria = [
    ...(m.mission ? [m.mission] : []),
    ...(m["sub-mission"] ?? []).map((s) => s.submission ?? s.name ?? "").filter(Boolean),
  ];
  return { id: m.id, code: m.id, name: m.name, description: m.mission ?? "", image: m.image ?? null, max: challengeMissionMax(m), criteria };
}

function fromFe(m: FEMission): Item {
  return {
    id: m.id,
    code: m.code,
    name: m.title,
    description: m.description ?? "",
    image: m.image ?? null,
    max: feMissionMax(m),
    criteria: m.objectives.map((o) => `${o.label}${o.type === "counter" ? ` (até ${o.max ?? "—"})` : ""}`),
  };
}

export function CatalogMissionPicker({
  source,
  season,
  mode,
  value,
  onChange,
}: {
  source: "fll-challenge" | "fll-future-edition";
  /** Temporada da Challenge (a Future Edition tem um catálogo só). */
  season: string | null;
  mode: "single" | "sequence";
  /** Ids escolhidos, na ordem. */
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load =
      source === "fll-challenge"
        ? season
          ? loadSeasonMissions<ChallengeMission>(season).then((list) => list.filter((m) => !NOT_ROBOT_MISSIONS.has(m.id)).map(fromChallenge))
          : Promise.resolve(null)
        : loadFutureEditionData().then((data) => data.missions.map(fromFe));
    Promise.resolve(load)
      .then((list) => alive && (setItems(list), setError(null)))
      .catch(() => alive && setError("Não foi possível carregar as missões. Verifique a conexão e tente de novo."));
    return () => {
      alive = false;
    };
  }, [source, season]);

  const byId = useMemo(() => new Map((items ?? []).map((m) => [m.id, m])), [items]);
  const detail = byId.get(focus ?? value[value.length - 1] ?? "") ?? null;

  if (source === "fll-challenge" && !season) {
    return <p className="text-xs text-base-content/55">Escolha a temporada para ver as missões.</p>;
  }
  if (error) return <InlineAlert type="error">{error}</InlineAlert>;
  if (!items) {
    return (
      <p className="flex items-center gap-2 text-xs text-base-content/55">
        <Loader2 className="size-3.5 animate-spin" /> Carregando missões do catálogo…
      </p>
    );
  }

  const toggle = (id: string) => {
    setFocus(id);
    if (mode === "single") return onChange([id]);
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id].slice(0, 30));
  };
  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex flex-col gap-3">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4" role={mode === "single" ? "radiogroup" : "group"} aria-label="Missões do catálogo">
          {items.map((m) => {
            const pos = value.indexOf(m.id);
            const on = pos >= 0;
            return (
              <li key={m.id}>
                <button
                  type="button"
                  role={mode === "single" ? "radio" : "checkbox"}
                  aria-checked={on}
                  onClick={() => toggle(m.id)}
                  onFocus={() => setFocus(m.id)}
                  className={`relative flex w-full flex-col overflow-hidden rounded-lg border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    on ? "border-primary ring-2 ring-primary/15" : "border-base-300 hover:border-base-content/30"
                  }`}
                >
                  <span className="relative block aspect-[4/3] bg-base-200">
                    {m.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.image} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                    )}
                    {on && (
                      <span className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-primary font-mono text-[11px] font-bold text-primary-content">
                        {mode === "sequence" ? pos + 1 : <Check className="size-3.5" />}
                      </span>
                    )}
                  </span>
                  <span className="px-2 py-1.5">
                    <span className="block font-mono text-[10px] text-base-content/50">{m.code}</span>
                    <span className="line-clamp-2 block text-[12px] font-semibold leading-4">{m.name}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <aside className="flex flex-col gap-3 lg:sticky lg:top-24 lg:self-start">
        {mode === "sequence" && (
          <div className="rounded-lg border border-base-300 bg-base-100 p-3">
            <p className="mb-2 text-xs font-semibold">Ordem planejada ({value.length})</p>
            {value.length === 0 ? (
              <p className="text-xs text-base-content/50">Toque nas missões na ordem em que o robô vai fazê-las.</p>
            ) : (
              <ol className="flex flex-col gap-1">
                {value.map((id, i) => (
                  <li key={id} className="flex items-center gap-1.5 text-[12px]">
                    <span className="w-5 text-right font-mono text-base-content/45">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">
                      {byId.get(id)?.code} · {byId.get(id)?.name ?? id}
                    </span>
                    <IconButton size="xs" label="Subir" icon={<ArrowUp />} disabled={i === 0} onClick={() => move(i, -1)} />
                    <IconButton size="xs" label="Descer" icon={<ArrowDown />} disabled={i === value.length - 1} onClick={() => move(i, 1)} />
                    <IconButton size="xs" label="Remover" icon={<Trash2 />} variant="danger" onClick={() => onChange(value.filter((x) => x !== id))} />
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
        {detail ? (
          <div className="rounded-lg border border-base-300 bg-base-100 p-3">
            <p className="font-mono text-[11px] text-base-content/50">{detail.code}</p>
            <p className="text-sm font-bold">{detail.name}</p>
            {detail.description && <p className="mt-1 text-xs text-base-content/65">{detail.description}</p>}
            {detail.criteria.length > 0 && (
              <>
                <p className="mt-2 text-[11px] font-semibold text-base-content/60">Critérios de pontuação</p>
                <ul className="mt-1 list-disc pl-4 text-[12px] text-base-content/70">
                  {detail.criteria.slice(0, 8).map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </>
            )}
            {detail.max !== null && (
              <p className="mt-2">
                <ToolBadge tone="primary">Até {detail.max} pts</ToolBadge>
              </p>
            )}
            {mode === "sequence" && !value.includes(detail.id) && (
              <button type="button" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary" onClick={() => toggle(detail.id)}>
                <Plus className="size-3.5" /> Adicionar à saída
              </button>
            )}
          </div>
        ) : (
          <p className="text-xs text-base-content/50">Toque numa missão para ver objetivo e critérios.</p>
        )}
        <p className="text-[11px] text-base-content/45">
          As missões são copiadas para o teste ao criar: mudanças futuras no catálogo não alteram os resultados já registrados.
        </p>
      </aside>
    </div>
  );
}
