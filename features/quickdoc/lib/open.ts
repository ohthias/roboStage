/**
 * Porta de entrada das outras ferramentas. Cria um documento novo já
 * preenchido e devolve o endereço dele; nenhum documento existente é alterado.
 * Importe sob demanda (`await import(...)`): aqui estão todos os modelos.
 */
import type { DocImage } from "@/features/quickdoc/types";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import type { Round } from "@/features/leagues/obr/score/lib/types";
import { filledDraft, fromArena, fromRound, fromSimulation, robotFillFor, type Fill, type SimRound } from "./fill";
import { docQuery, freeDocId, writeDraft } from "./storage";
import { putImage } from "./images";
import { processPhoto } from "./logo";
import { getTemplate } from "./templates";
import { newId } from "./values";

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
