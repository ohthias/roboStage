// ---------------------------------------------------------------------------
// Importação de projetos das ferramentas de planejamento para a criação de
// testes do Competitivo. As ferramentas guardam tudo NESTE aparelho:
//
// - Criador de cenas (StageMotion): `ShowDoc` no IndexedDB (store "shows").
// - Design de palcos: `StageSpec` no IndexedDB (store "stages").
// - Estratégia da Aliança (FTC): biblioteca local (localStorage).
//
// O LabTest copia o essencial (snapshot) para a configuração do teste e
// guarda a referência (id, nome, data). Nada aqui é obrigatório: sem
// projeto, a equipe cadastra à mão. Só roda no navegador.
// ---------------------------------------------------------------------------

import { idbAll } from "@/features/quickbrick/shared/lib/stage-core/storage";
import type { StageSpec } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { migrateAny } from "@/features/quickbrick/stage-map/lib/migrate";
import { sceneStart } from "@/features/quickbrick/stage-map/lib/model";
import type { ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";
import { createLibrary } from "@/features/quickbrick/shared/lib/localLibrary";
import { LIBRARY_NS, sanitizePlan } from "@/features/quickbrick/alliance-strategy/lib/storage";
import type { AlliancePlan } from "@/features/quickbrick/alliance-strategy/types";
import type { SourceRef } from "@/features/labtest/core/types";

export interface LocalProject<T> {
  id: string;
  name: string;
  updatedAt: string | null;
  summary: string;
  doc: T;
}

const browser = () => typeof window !== "undefined";
const round1 = (n: number) => Math.round(n * 10) / 10;

/* ------------------------------------------------------ Criador de cenas */

export async function listShows(): Promise<LocalProject<ShowDoc>[]> {
  if (!browser()) return [];
  try {
    const rows = await idbAll<unknown>("shows");
    return rows
      .flatMap(({ value }) => {
        const migrated = migrateAny(value);
        if (!migrated) return [];
        const doc = migrated.doc;
        return [
          {
            id: doc.id,
            name: doc.title || "Apresentação sem título",
            updatedAt: doc.updatedAt ?? null,
            summary: `${doc.scenes.length} cena(s) · ${doc.cues.length} cue(s) · ${doc.participants.length} participante(s)`,
            doc,
          },
        ];
      })
      .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
  } catch {
    return [];
  }
}

type ListItem = Record<string, string | number | boolean | null> & { id: string };

/** Ids aceitos pelo servidor (a–z, 0–9, hífen, até 32). */
const safeId = (prefix: string, raw: string, i: number) =>
  `${prefix}${i + 1}-${raw.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 16)}`.slice(0, 32);

/**
 * Cenas, acontecimentos (cues e ações) e eventos de sincronização de uma
 * apresentação, no formato das listas dos protocolos da Artística.
 */
export function showToLists(doc: ShowDoc) {
  const names = new Map(doc.participants.map((p) => [p.id, p.name]));
  const scenes: ListItem[] = doc.scenes.map((scene, i) => {
    const people = [...new Set(scene.actions.map((a) => names.get(a.participantId)).filter(Boolean))];
    return {
      id: safeId("c", scene.id, i),
      name: scene.title || `Cena ${i + 1}`,
      expectedSec: round1(scene.duration),
      robots: people.join(", ") || null,
      plannedActions: scene.actions.length || null,
      personagens: null,
      recursos: scene.resources?.join(", ") || null,
    };
  });
  const sceneIdOf = new Map(doc.scenes.map((s, i) => [s.id, scenes[i].id]));
  const events: (ListItem & { order: number })[] = [];
  doc.scenes.forEach((scene, si) => {
    const start = sceneStart(doc, si);
    for (const cue of doc.cues.filter((c) => c.sceneId === scene.id)) {
      events.push({
        id: "",
        order: start + cue.t,
        name: cue.description || cue.code || "Cue",
        cena: sceneIdOf.get(scene.id) ?? null,
        expectedSec: round1(start + cue.t),
        kind: cue.kind === "music" ? "audio" : cue.kind === "mechanism" || cue.kind === "routine" ? "movimento" : cue.kind === "meeting" ? "interacao" : "robo",
      });
    }
    for (const action of scene.actions) {
      events.push({
        id: "",
        order: start + action.t,
        name: `${names.get(action.participantId) ?? "Robô"}: ${action.label || action.kind}`,
        cena: sceneIdOf.get(scene.id) ?? null,
        expectedSec: round1(start + action.t),
        kind: action.kind === "light" ? "luz" : action.kind === "sound" ? "audio" : action.kind === "interact" ? "interacao" : "movimento",
      });
    }
  });
  const ordered = events
    .sort((a, b) => a.order - b.order)
    .slice(0, 40)
    .map((e, i): ListItem => {
      const { order: _order, ...rest } = e;
      return { ...(rest as ListItem), id: safeId("e", String(e.name), i) };
    });
  return { scenes: scenes.slice(0, 40), events: ordered };
}

export function showRef(p: LocalProject<ShowDoc>): SourceRef {
  return { tool: "stage-motion", id: p.id, name: p.name, updatedAt: p.updatedAt, summary: p.summary };
}

/* ------------------------------------------------------ Design de palcos */

export async function listStages(): Promise<LocalProject<StageSpec>[]> {
  if (!browser()) return [];
  try {
    const rows = await idbAll<StageSpec>("stages");
    return rows
      .filter(({ value }) => value && typeof value === "object" && typeof value.id === "string" && value.stage)
      .map(({ value }) => ({
        id: value.id,
        name: value.name || "Palco sem nome",
        updatedAt: value.updatedAt ?? null,
        summary: `${(value.stage.width / 1000).toLocaleString("pt-BR")} × ${(value.stage.depth / 1000).toLocaleString("pt-BR")} m · ${value.objects.length} objeto(s) · revisão ${value.revision}`,
        doc: value,
      }))
      .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
  } catch {
    return [];
  }
}

export function stageRef(p: LocalProject<StageSpec>): SourceRef {
  return { tool: "stage-design", id: p.id, name: p.name, updatedAt: p.updatedAt, summary: p.summary };
}

/* -------------------------------------------- Estratégia da Aliança (FTC) */

export function listAlliancePlans(): LocalProject<AlliancePlan>[] {
  if (!browser()) return [];
  try {
    const lib = createLibrary<AlliancePlan>(window.localStorage, {
      ns: LIBRARY_NS,
      sanitize: sanitizePlan,
      fallback: () => null as unknown as AlliancePlan,
      nameOf: (p) => p.name,
    });
    return lib.list().flatMap((item) => {
      const doc = lib.load(item.id);
      if (!doc) return [];
      const scenario = doc.scenarios.find((s) => s.id === doc.activeScenario) ?? doc.scenarios[0];
      const allies = scenario?.robots.filter((r) => r.side === "ally") ?? [];
      return [
        {
          id: item.id,
          name: item.name,
          updatedAt: new Date(item.updatedAt).toISOString(),
          summary: `${doc.match || "Partida"} · ${allies.length} robô(s) da aliança · cenário ${scenario?.name ?? "—"}`,
          doc,
        },
      ];
    });
  } catch {
    return [];
  }
}

/** Robôs da aliança e divisão de responsabilidades do cenário ativo. */
export function allianceToLists(plan: AlliancePlan) {
  const scenario = plan.scenarios.find((s) => s.id === plan.activeScenario) ?? plan.scenarios[0];
  if (!scenario) return { robots: [], duties: [] };
  const allies = scenario.robots.filter((r) => r.side === "ally").slice(0, 4);
  const robots: ListItem[] = allies.map((r, i) => ({ id: safeId("r", r.id, i), name: r.name || `Robô ${i + 1}`, equipe: r.team || null }));
  const idOf = new Map(allies.map((r, i) => [r.id, robots[i].id]));
  const duties: ListItem[] = [];
  for (const [phaseKey, phase] of Object.entries(scenario.phases)) {
    for (const [robotId, duty] of Object.entries(phase.duties ?? {})) {
      if (duty && idOf.has(robotId)) duties.push({ id: "", name: `${duty} (${phaseKey})`, dono: idOf.get(robotId)!, regiao: null });
    }
    for (const o of phase.objectives ?? []) {
      if (o.robotId && idOf.has(o.robotId)) duties.push({ id: "", name: `${o.label} (${phaseKey})`, dono: idOf.get(o.robotId)!, regiao: null });
    }
    for (const region of phase.regions ?? []) {
      const owner = duties.find((d) => d.dono === idOf.get(region.robotId ?? ""));
      if (owner && region.label) owner.regiao = region.label;
    }
  }
  return {
    robots,
    duties: duties.slice(0, 40).map((d, i) => ({ ...d, id: safeId("f", String(d.name), i) })),
  };
}

export function allianceRef(p: LocalProject<AlliancePlan>): SourceRef {
  return { tool: "alliance-strategy", id: p.id, name: p.name, updatedAt: p.updatedAt, summary: p.summary };
}
