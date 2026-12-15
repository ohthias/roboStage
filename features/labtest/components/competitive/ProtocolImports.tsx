"use client";

// Ligações opcionais da criação do teste com as ferramentas de planejamento
// (Criador de cenas, Design de palcos, Estratégia da Aliança) e o editor de
// grupos da comparação de estratégias. Nada aqui é obrigatório.

import { useEffect, useState } from "react";
import { Clapperboard, Download, Layers3, Link2, Loader2, Map as MapIcon, Plus, Trash2, Users, X } from "lucide-react";
import { IconButton, InlineAlert, ToolBadge, ToolButton } from "@/components/stage/tool/Tool";
import type { ProtocolDefinition, SourceRef } from "@/features/labtest/core/types";
import {
  allianceRef,
  allianceToLists,
  listAlliancePlans,
  listShows,
  listStages,
  showRef,
  showToLists,
  stageRef,
  type LocalProject,
} from "@/features/labtest/integrations/local-projects";
import { unwrapAction } from "@/lib/action-result";
import { listComparableTests } from "@/features/labtest/actions/compare";
import { STAGE_DESIGN_PATH, STAGE_MOTION_PATH } from "@/features/quickbrick/shared/lib/stage-core/bridge";
import { draftKey, toDraftItems, type DraftSettings } from "./ProtocolSetupForm";

const TOOL_META: Record<SourceRef["tool"], { label: string; href: string; icon: React.ReactNode }> = {
  "stage-motion": { label: "Criador de cenas", href: STAGE_MOTION_PATH, icon: <Clapperboard className="size-4" /> },
  "stage-design": { label: "Design de palcos", href: STAGE_DESIGN_PATH, icon: <MapIcon className="size-4" /> },
  "alliance-strategy": { label: "Estratégia da Aliança", href: "/ftc/quickbrick/alliance-strategy", icon: <Users className="size-4" /> },
  "arena-builder": { label: "Criador de Arenas", href: "/obr/quickbrick/criador-de-arenas", icon: <Layers3 className="size-4" /> },
  "cycle-test": { label: "Cycle Test", href: "/ftc/cycle-test", icon: <Layers3 className="size-4" /> },
};

const fmtDate = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR");
};

function useLocal<T>(load: () => Promise<LocalProject<T>[]> | LocalProject<T>[]) {
  const [items, setItems] = useState<LocalProject<T>[] | null>(null);
  useEffect(() => {
    let alive = true;
    Promise.resolve(load()).then((list) => alive && setItems(list));
    return () => {
      alive = false;
    };
    // a lista é lida uma vez por abertura do painel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return items;
}

function ProjectList<T>({
  tool,
  items,
  linked,
  action,
  onPick,
}: {
  tool: SourceRef["tool"];
  items: LocalProject<T>[] | null;
  linked: string | null;
  action: string;
  onPick: (p: LocalProject<T>) => void;
}) {
  const meta = TOOL_META[tool];
  if (!items) {
    return (
      <p className="flex items-center gap-2 text-xs text-base-content/55">
        <Loader2 className="size-3.5 animate-spin" /> Procurando projetos neste aparelho…
      </p>
    );
  }
  if (items.length === 0) {
    return (
      <p className="text-xs text-base-content/55">
        Nenhum projeto do {meta.label} neste aparelho.{" "}
        <a className="link link-primary" href={meta.href}>
          Abrir o {meta.label}
        </a>{" "}
        ou siga sem ligar: dá para cadastrar tudo à mão.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {items.slice(0, 8).map((p) => (
        <li key={p.id} className="flex items-center gap-2 rounded-md border border-base-300 bg-base-100 px-2.5 py-2">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{p.name}</span>
            <span className="block truncate text-[11px] text-base-content/55">
              {p.summary}
              {p.updatedAt ? ` · salvo em ${fmtDate(p.updatedAt)}` : ""}
            </span>
          </span>
          {linked === p.id ? (
            <ToolBadge tone="success">Ligado</ToolBadge>
          ) : (
            <ToolButton size="xs" icon={<Download />} onClick={() => onPick(p)}>
              {action}
            </ToolButton>
          )}
        </li>
      ))}
    </ul>
  );
}

function ImportBox({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-base-300 bg-base-200/40 p-3">
      <p className="text-sm font-semibold">{title}</p>
      <p className="mb-2 text-xs text-base-content/55">{hint}</p>
      {children}
    </div>
  );
}

function ShowImport({ settings, onSettings, linked, onLink }: ImportProps) {
  const items = useLocal(listShows);
  return (
    <ImportBox
      title="Apresentação do Criador de cenas"
      hint="Traz cenas, durações e acontecimentos (cues e ações dos robôs). Você pode ajustar depois."
    >
      <ProjectList
        tool="stage-motion"
        items={items}
        linked={linked}
        action="Importar"
        onPick={(p) => {
          const { scenes, events } = showToLists(p.doc);
          const next: DraftSettings = { ...settings };
          if ("cenas" in settings) next.cenas = toDraftItems(scenes);
          if ("acontecimentos" in settings) next.acontecimentos = toDraftItems(events);
          if ("eventos" in settings) next.eventos = toDraftItems(events.map(({ cena: _c, ...e }) => e));
          onSettings(next);
          onLink(showRef(p));
        }}
      />
    </ImportBox>
  );
}

function StageImport({ linked, onLink }: ImportProps) {
  const items = useLocal(listStages);
  return (
    <ImportBox title="Palco do Design de palcos" hint="Liga o teste ao palco usado. O teste guarda nome, medidas e revisão do palco.">
      <ProjectList tool="stage-design" items={items} linked={linked} action="Ligar" onPick={(p) => onLink(stageRef(p))} />
    </ImportBox>
  );
}

function AllianceImport({ settings, onSettings, linked, onLink }: ImportProps) {
  const items = useLocal(listAlliancePlans);
  return (
    <ImportBox
      title="Plano da Estratégia da Aliança"
      hint="Traz os robôs da aliança e as responsabilidades de cada um no cenário ativo do plano."
    >
      <ProjectList
        tool="alliance-strategy"
        items={items}
        linked={linked}
        action="Importar"
        onPick={(p) => {
          const { robots, duties } = allianceToLists(p.doc);
          onSettings({ ...settings, robos: toDraftItems(robots), funcoes: toDraftItems(duties) });
          onLink(allianceRef(p));
        }}
      />
    </ImportBox>
  );
}

type ImportProps = {
  settings: DraftSettings;
  onSettings: (next: DraftSettings) => void;
  linked: string | null;
  onLink: (ref: SourceRef) => void;
};

/** Painel de importações do protocolo. Só aparece se o protocolo usa alguma ferramenta. */
export function ProtocolSources({
  protocol,
  settings,
  onSettings,
  sources,
  onSources,
}: {
  protocol: ProtocolDefinition;
  settings: DraftSettings;
  onSettings: (next: DraftSettings) => void;
  sources: SourceRef[];
  onSources: (next: SourceRef[]) => void;
}) {
  const has = (f: string) => protocol.features.includes(f as never);
  if (!has("show-import") && !has("stage-import") && !has("alliance-import")) return null;
  const linkedOf = (tool: SourceRef["tool"]) => sources.find((s) => s.tool === tool)?.id ?? null;
  const link = (ref: SourceRef) => onSources([...sources.filter((s) => s.tool !== ref.tool), ref]);

  return (
    <section className="flex flex-col gap-3" aria-labelledby="protocol-sources-title">
      <div>
        <h3 id="protocol-sources-title" className="flex items-center gap-1.5 text-sm font-semibold">
          <Link2 className="size-4 text-primary" /> Usar um projeto que vocês já têm
        </h3>
        <p className="text-xs text-base-content/55">Opcional. Os projetos ficam neste aparelho; o teste guarda uma cópia do que foi importado.</p>
      </div>
      {sources.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {sources.map((s) => (
            <li key={s.tool} className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 py-0.5 pl-2.5 pr-1 text-xs">
              {TOOL_META[s.tool].icon}
              <span className="font-medium">{s.name}</span>
              <IconButton size="xs" label={`Desligar ${s.name}`} icon={<X />} onClick={() => onSources(sources.filter((x) => x.tool !== s.tool))} />
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        {has("show-import") && <ShowImport settings={settings} onSettings={onSettings} linked={linkedOf("stage-motion")} onLink={link} />}
        {has("stage-import") && <StageImport settings={settings} onSettings={onSettings} linked={linkedOf("stage-design")} onLink={link} />}
        {has("alliance-import") && (
          <AllianceImport settings={settings} onSettings={onSettings} linked={linkedOf("alliance-strategy")} onLink={link} />
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------- Grupos da comparação */

export type DraftCompareGroup = { _k: string; name: string; testIds: string[]; plannedScore: string };

export function initialCompareGroups(): DraftCompareGroup[] {
  return [
    { _k: draftKey(), name: "Estratégia A", testIds: [], plannedScore: "" },
    { _k: draftKey(), name: "Estratégia B", testIds: [], plannedScore: "" },
  ];
}

export function serializeCompareGroups(groups: DraftCompareGroup[]) {
  return {
    groups: groups.map((g, i) => ({
      id: g._k,
      name: g.name.trim() || `Estratégia ${i + 1}`,
      testIds: g.testIds,
      plannedScore: g.plannedScore.trim() === "" ? null : Number(g.plannedScore.replace(",", ".")),
    })),
  };
}

export function CompareGroupsEditor({
  protocol,
  groups,
  onGroups,
}: {
  protocol: ProtocolDefinition;
  groups: DraftCompareGroup[];
  onGroups: (next: DraftCompareGroup[]) => void;
}) {
  const [tests, setTests] = useState<{ id: string; name: string; protocol: string | null }[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    listComparableTests(protocol.competition, protocol.modality)
      .then(unwrapAction)
      .then((list) => alive && setTests(list))
      .catch(() => alive && setError("Não foi possível carregar os testes."));
    return () => {
      alive = false;
    };
  }, [protocol.competition, protocol.modality]);

  const update = (k: string, patch: Partial<DraftCompareGroup>) => onGroups(groups.map((g) => (g._k === k ? { ...g, ...patch } : g)));

  return (
    <section className="flex flex-col gap-3" aria-labelledby="compare-groups-title">
      <div>
        <h3 id="compare-groups-title" className="text-sm font-semibold">
          Estratégias a comparar <span className="text-error">*</span>
        </h3>
        <p className="text-xs text-base-content/55">
          Cada estratégia junta testes que vocês já fizeram. A comparação usa as tentativas registradas: nada é digitado de novo.
        </p>
      </div>
      {error && <InlineAlert type="error">{error}</InlineAlert>}
      {tests && tests.length < 2 && (
        <InlineAlert type="info">
          Ainda há poucos testes desta modalidade para comparar. Registre tentativas em pelo menos dois testes e volte aqui.
        </InlineAlert>
      )}
      <ol className="grid gap-3 lg:grid-cols-2">
        {groups.map((g, i) => (
          <li key={g._k} className="flex flex-col gap-2 rounded-lg border border-base-300 bg-base-100 p-3">
            <div className="flex items-center gap-2">
              <input
                aria-label={`Nome da estratégia ${i + 1}`}
                className="input input-sm min-w-0 flex-1 font-semibold"
                maxLength={60}
                value={g.name}
                onChange={(e) => update(g._k, { name: e.target.value })}
              />
              <IconButton
                label={`Remover ${g.name || "estratégia"}`}
                icon={<Trash2 />}
                variant="danger"
                disabled={groups.length <= 2}
                onClick={() => onGroups(groups.filter((x) => x._k !== g._k))}
              />
            </div>
            <label className="input input-sm flex items-center gap-2">
              <span className="text-xs text-base-content/55">Pontuação planejada</span>
              <input
                type="number"
                step="any"
                min={0}
                className="min-w-0 grow"
                value={g.plannedScore}
                onChange={(e) => update(g._k, { plannedScore: e.target.value })}
              />
              <span className="text-xs text-base-content/45">pts</span>
            </label>
            {!tests ? (
              <p className="flex items-center gap-2 text-xs text-base-content/55">
                <Loader2 className="size-3.5 animate-spin" /> Carregando testes…
              </p>
            ) : (
              <fieldset className="max-h-48 overflow-y-auto rounded-md border border-base-300 p-1.5">
                <legend className="sr-only">Testes da {g.name}</legend>
                {tests.map((t) => {
                  const on = g.testIds.includes(t.id);
                  return (
                    <label key={t.id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-base-200">
                      <input
                        type="checkbox"
                        className="checkbox checkbox-xs checkbox-primary"
                        checked={on}
                        onChange={() => update(g._k, { testIds: on ? g.testIds.filter((x) => x !== t.id) : [...g.testIds, t.id].slice(0, 20) })}
                      />
                      <span className="min-w-0 flex-1 truncate">{t.name}</span>
                      {t.protocol && <span className="shrink-0 text-[10px] text-base-content/45">{t.protocol}</span>}
                    </label>
                  );
                })}
              </fieldset>
            )}
            <p className="text-[11px] text-base-content/50">{g.testIds.length} teste(s)</p>
          </li>
        ))}
      </ol>
      {groups.length < 6 && (
        <ToolButton
          size="sm"
          icon={<Plus />}
          className="self-start"
          onClick={() => onGroups([...groups, { _k: draftKey(), name: `Estratégia ${String.fromCharCode(65 + groups.length)}`, testIds: [], plannedScore: "" }])}
        >
          Adicionar estratégia
        </ToolButton>
      )}
    </section>
  );
}
