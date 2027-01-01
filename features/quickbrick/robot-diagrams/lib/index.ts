/** Diagramas do robô: leitura segura e ponto de partida de cada tipo. */
import type { DiagramKind } from "@/features/quickbrick/notebook/lib/notebook";
import type { QuickbrickProfile } from "@/features/stagebook/lib/league-features";
import { sanitizeArtScore } from "./art-score";
import { sanitizeScript, starterScript } from "./art-script";
import { sanitizeChecklist, starterChecklist } from "./checklist";
import { sanitizeControls } from "./controls";
import { sanitizeDecision } from "./decision";
import { BATTERIES, sanitizeEnergy } from "./energy";
import { sanitizeEvolution, type Evolution } from "./evolution";
import { sanitizeRoute } from "./ftc-auto";
import { sanitizeMatch } from "./ftc-match";
import { sanitizeParts } from "./parts";
import { sanitizePid } from "./pid";
import { sanitizeProgram } from "./program";
import { sanitizeRuns } from "./runs";
import { sanitizeSensors } from "./sensors";
import { sanitizeWiring } from "./wiring";

const SANITIZE = {
  conexoes: sanitizeWiring,
  programa: sanitizeProgram,
  energia: sanitizeEnergy,
  pecas: sanitizeParts,
  decisao: sanitizeDecision,
  evolucao: sanitizeEvolution,
  checklist: sanitizeChecklist,
  saidas: sanitizeRuns,
  "autonomo-ftc": sanitizeRoute,
  "partida-ftc": sanitizeMatch,
  "controles-ftc": sanitizeControls,
  "sensores-linha": sanitizeSensors,
  "ajuste-pid": sanitizePid,
  "roteiro-artistica": sanitizeScript,
  "nota-artistica": sanitizeArtScore,
} satisfies Partial<Record<DiagramKind, (raw: unknown) => unknown>>;
export type RobotDiagramKind = keyof typeof SANITIZE;
export const isRobotDiagram = (kind: DiagramKind): kind is RobotDiagramKind => Object.hasOwn(SANITIZE, kind);

/** O servidor grava só o que o editor sabe ler. Os outros tipos passam como vieram. */
export const cleanDiagram = (kind: DiagramKind, data: unknown): unknown => (isRobotDiagram(kind) ? SANITIZE[kind](data) : data);

const BOARD: Record<QuickbrickProfile, string> = { fll: "spike", ftc: "rev", "obr-resgate": "uno", "obr-artistica": "esp32", geral: "spike" };

/** Um exemplo que já funciona ensina mais que uma tela vazia. */
export function starterDiagram(kind: DiagramKind, profile: QuickbrickProfile, versions: { title: string; day: string; notes: string | null }[] = []): unknown {
  switch (kind) {
    case "conexoes":
      return sanitizeWiring({ board: BOARD[profile] });
    case "checklist":
      return starterChecklist(profile);
    case "energia":
      return sanitizeEnergy({ minutes: profile === "obr-resgate" ? 24 : 30, ...(profile === "ftc" ? { battery: { ...BATTERIES.find((b) => b.name.includes("FTC")) } } : {}) });
    case "programa":
      return sanitizeProgram(
        profile === "obr-resgate"
          ? { steps: [{ id: "cal", kind: "acao", text: "Calibrar sensores" }, { id: "laco", kind: "repetir", text: "para sempre", yes: [{ id: "obs", kind: "decisao", text: "tem obstáculo na frente?", yes: [{ id: "desvia", kind: "acao", text: "Desviar e voltar à linha" }], no: [{ id: "segue", kind: "acao", text: "Seguir a linha" }] }] }] }
          : { steps: [{ id: "sai", kind: "acao", text: "Andar até a missão" }, { id: "linha", kind: "esperar", text: "o sensor ver a linha preta" }, { id: "braco", kind: "acao", text: "Baixar o braço" }, { id: "volta", kind: "acao", text: "Voltar para a base" }] },
      );
    case "decisao":
      return sanitizeDecision({ options: [{ id: "a", name: "Opção A" }, { id: "b", name: "Opção B" }], criteria: [{ id: "acerto", name: "Acerta sempre", weight: 5 }, { id: "tempo", name: "Rápido de usar", weight: 3 }, { id: "montar", name: "Fácil de montar", weight: 2 }] });
    case "evolucao": {
      const start: Evolution = {
        metrics: [
          { id: "acerto", name: "Taxa de acerto", unit: "%", better: "maior" },
          { id: "tempo", name: "Tempo da rodada", unit: "s", better: "menor" },
          { id: "massa", name: "Massa", unit: "g", better: "menor" },
        ],
        // As versões com foto já entram na ordem, com o que mudou.
        entries: versions.map((v, i) => ({ id: `v${i + 1}`, label: v.title, date: v.day, change: (v.notes ?? "").slice(0, 300), values: {} })),
      };
      return sanitizeEvolution(start);
    }
    case "roteiro-artistica":
      return starterScript();
    case "sensores-linha":
      return sanitizeSensors({ sensors: ["Esquerdo", "Centro", "Direito"].map((name, i) => ({ id: `s${i + 1}`, name, port: `A${i}` })) });
    default:
      return cleanDiagram(kind, {});
  }
}
