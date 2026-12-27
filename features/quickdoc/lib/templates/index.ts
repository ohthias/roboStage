/**
 * Registro dos modelos do QuickDoc. Modelo novo: crie o schema no arquivo da
 * categoria e inclua aqui. Nada mais precisa mudar (formulário, documento,
 * PDF, texto e busca saem do schema).
 */
import type { DocCategory, DocModality, DocTemplate, DocTrack } from "@/features/quickdoc/types";
import type { Competicao } from "@/features/leagues/shared/lib/routes";
import { fichaDePrototipagem, fichaDeTestes, registroDeIteracao, relatorioDeFalhas } from "./engenharia";
import { ataDeReuniao, inventario, planoDeAcao, planoDeTreinamento } from "./gestao";
import { fichaDeEntrevista, fichaDePesquisa, validacaoDeSolucao } from "./pesquisa";
import { checklistPreCompeticao, fichaDeEstrategia, relatorioDeRodada } from "./competicao";
import { fichaDeParceria, relatorioDeImpacto } from "./comunicacao";
import { OBR_TEMPLATES } from "./obr";

export const TEMPLATES: readonly DocTemplate[] = [
  fichaDeTestes,
  relatorioDeFalhas,
  fichaDePrototipagem,
  registroDeIteracao,
  ataDeReuniao,
  planoDeAcao,
  planoDeTreinamento,
  inventario,
  fichaDePesquisa,
  fichaDeEntrevista,
  validacaoDeSolucao,
  checklistPreCompeticao,
  relatorioDeRodada,
  fichaDeEstrategia,
  relatorioDeImpacto,
  fichaDeParceria,
  ...OBR_TEMPLATES,
];

const BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));

export function getTemplate(id: string | null | undefined): DocTemplate | undefined {
  return id ? BY_ID.get(id) : undefined;
}

export function getTemplatesForCompetition(competition: Competicao): readonly DocTemplate[] {
  return TEMPLATES.filter((template) => template.modalities.includes(competition) || template.modalities.includes("universal"));
}

export const CATEGORIES: { id: DocCategory; label: string }[] = [
  { id: "engenharia", label: "Engenharia" },
  { id: "gestao", label: "Gestão" },
  { id: "pesquisa", label: "Pesquisa" },
  { id: "competicao", label: "Competição" },
  { id: "comunicacao", label: "Comunicação" },
];

export const MODALITIES: { id: DocModality; label: string }[] = [
  { id: "universal", label: "Universal" },
  { id: "fll", label: "FLL" },
  { id: "obr", label: "OBR" },
  { id: "ftc", label: "FTC" },
];

export const TRACK_LABEL: Record<DocTrack, string> = { resgate: "Resgate", artistica: "Artística", teorica: "Teórica" };

export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label])) as Record<DocCategory, string>;
export const MODALITY_LABEL = Object.fromEntries(MODALITIES.map((m) => [m.id, m.label])) as Record<DocModality, string>;
