/**
 * Porta de entrada das outras ferramentas. Cria um documento novo já
 * preenchido e devolve o endereço dele; nenhum documento existente é alterado.
 * Importe sob demanda (`await import(...)`): aqui estão todos os modelos.
 */
import type { DocDraft, DocImage, TableRowValue } from "@/features/quickdoc/types";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import type { Round } from "@/features/leagues/obr/score/lib/types";
import { filledDraft, fromArena, fromProgram, fromRound, fromSimulation, mergeFill, robotFillFor, type Fill, type SimProgram, type SimRound } from "./fill";
import { docQuery, freeDocId, listDrafts, writeDraft } from "./storage";
import { putImage } from "./images";
import { processPhoto } from "./logo";
import { getTemplate } from "./templates";
import { allFields, docName, isRowEmpty, newId } from "./values";

export const QUICKDOC_OBR = "/obr/docs/quickdoc";

/** Guarda a foto e devolve a referência; sem IndexedDB, o documento sai sem ela. */
export async function savePhoto(blob: Blob, caption: string): Promise<DocImage | undefined> {
  try {
    const { dataUrl, width, height } = await processPhoto(blob);
    const id = newId("i");
    await putImage(id, dataUrl);
    return { id, caption, width, height };
  } catch {
    return undefined;
  }
}

function create(templateId: string, fill: (t: NonNullable<ReturnType<typeof getTemplate>>) => Fill): string | null {
  const template = getTemplate(templateId);
  if (!template) return null;
  const draft = filledDraft(template, freeDocId(template.id), fill(template));
  return writeDraft(draft) ? `${QUICKDOC_OBR}${docQuery(draft)}` : null;
}

export const openRobotSheet = (robot: RobotSpec, photo?: DocImage) => create("obr-ficha-tecnica-do-robo", (t) => robotFillFor(t, robot, photo));
export const openArenaRound = (arena: Project, photo?: DocImage) => create("obr-registro-de-rodada", () => fromArena(arena, photo));
export const openSimulatedRound = (round: SimRound) => create("obr-registro-de-rodada", () => fromSimulation(round));
export const openScoredRound = (round: Round) => create("obr-registro-de-rodada", () => fromRound(round));

/* ------------------------------------------ do Simulador do Resgate */

/** o que dá para levar do Simulador, e para qual modelo vai */
export const SIM_DOCS = { round: "obr-registro-de-rodada", diary: "obr-diario-do-programa", report: "obr-relatorio-de-evolucao", robot: "obr-ficha-tecnica-do-robo" } as const;
export type SimDoc = keyof typeof SIM_DOCS;
export interface SimParcel {
  robot: RobotSpec;
  program: SimProgram;
  /** só existe depois de uma rodada terminada */
  round: SimRound | null;
}
export interface Sent {
  id: string;
  href: string;
  title: string;
  /** rótulos do que entrou e do que já tinha resposta e ficou como estava */
  filled: string[];
  kept: string[];
}

/** documentos deste navegador que podem receber este conteúdo */
export const docsFor = (kind: SimDoc) => listDrafts().flatMap(({ template, draft }) => (template.id === SIM_DOCS[kind] ? [{ id: draft.id, name: docName(template, draft.values) }] : []));

/** rodadas novas entram embaixo das que o diário já tem */
function withTests(draft: DocDraft, fill: Fill): DocDraft["values"] {
  const key = (c: TableRowValue["cells"]) => [c.quando, c.pista, c.pontos, c.falhas, c.tempo].join("|");
  const old = ((draft.values.testes ?? []) as TableRowValue[]).filter((r) => !isRowEmpty(r));
  const known = new Set(old.map((r) => key(r.cells)));
  const fresh = ((fill.testes ?? []) as TableRowValue["cells"][]).filter((c) => !known.has(key(c))).map((cells) => ({ id: newId(), cells }));
  return { ...draft.values, testes: [...old, ...fresh] };
}

/** Leva para um documento novo ou completa um que já existe. O que a equipe escreveu só muda com `replace`. */
export function sendFromSim(kind: SimDoc, parcel: SimParcel, target: string | null, photo?: DocImage, replace = false): Sent | null {
  const template = getTemplate(SIM_DOCS[kind]);
  if (!template) return null;
  const fill =
    kind === "robot"
      ? robotFillFor(template, parcel.robot)
      : kind === "round"
        ? parcel.round && { ...fromSimulation(parcel.round), ...(photo ? { mapa: [photo] } : {}) }
        : fromProgram(parcel.program, kind === "diary" ? photo : undefined);
  if (!fill) return null;
  const open = target ? listDrafts().find(({ draft }) => draft.id === target)?.draft : undefined;
  const label = (ids: string[]) => ids.map((id) => allFields(template).find((f) => f.id === id)?.label ?? "").filter(Boolean);
  if (target && !open) return null;
  const { testes, ...others } = fill;
  const merged = open ? mergeFill(template, kind === "diary" ? withTests(open, fill) : open.values, kind === "diary" ? others : fill, replace) : null;
  if (open && merged && kind === "diary" && (merged.values.testes as TableRowValue[]).length > ((open.values.testes ?? []) as TableRowValue[]).filter((r) => !isRowEmpty(r)).length) merged.filled.push("testes");
  const draft = open && merged ? { ...open, values: merged.values, updatedAt: new Date().toISOString() } : filledDraft(template, freeDocId(template.id), fill);
  if (!writeDraft(draft)) return null;
  return { id: draft.id, href: `${QUICKDOC_OBR}${docQuery(draft)}`, title: template.title, filled: label(merged?.filled ?? Object.keys(fill)), kept: label(merged?.kept ?? []) };
}
