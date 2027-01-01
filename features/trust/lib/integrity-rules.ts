import type { AlertCategory } from "./catalog";

/**
 * Regras do Stage Integrity (Termos, 8.1). Funções puras: recebem números e
 * dizem se o registro foge do padrão. Nenhuma regra bloqueia ou restringe nada;
 * o resultado é só um pedido de esclarecimento.
 *
 * Os limites são largos de propósito. Um aviso falso custa a confiança de uma
 * equipe; uma melhora real do robô é o que mais queremos ver.
 */
type Level = "low" | "medium" | "high";
export type Alert = {
  category: AlertCategory;
  rule: string;
  severity: Level;
  /** Chance de haver uma explicação comum. */
  legitChance: Level;
  evidence: Record<string, string | number | null>;
};

export const LIMITS = {
  /** Execuções anteriores, na mesma versão do robô, para haver com o que comparar. */
  minHistory: 8,
  /** Distância da mediana, em desvios robustos. */
  outlier: 8,
  /** Lançamentos da mesma pessoa no mesmo teste, em 2 minutos. */
  burst: 12,
  burstWindowMs: 2 * 60_000,
  reopen: 3,
  reopenWindowMs: 30 * 24 * 3600_000,
  denied: 10,
  deniedWindowSec: 600,
  exportPages: 300,
  exportWindowMs: 3600_000,
  roleChanges: 6,
  deletions: 15,
  adminWindowMs: 600_000,
  clockResets: 5,
  minFrames: 50,
} as const;

const median = (list: number[]) => {
  const s = [...list].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** Pontuação muito acima do histórico do próprio teste, com o robô na mesma versão. */
export function scoreOutlier(score: number | null, previous: readonly number[]): Alert | null {
  if (score === null || previous.length < LIMITS.minHistory) return null;
  const list = [...previous];
  const mid = median(list);
  const best = Math.max(...list);
  const spread = 1.4826 * median(list.map((v) => Math.abs(v - mid)));
  // Equipe muito constante tem desvio quase zero: sem piso, qualquer ponto a mais viraria alerta.
  const deviation = Math.max(spread, Math.abs(mid) * 0.05, 5);
  if (score <= best * 1.25 || (score - mid) / deviation < LIMITS.outlier) return null;
  return {
    category: "results",
    rule: "score_outlier",
    severity: "low",
    legitChance: "high",
    evidence: { pontuacao: score, melhor_antes: best, mediana_antes: Math.round(mid * 10) / 10, execucoes_comparadas: list.length },
  };
}

export function executionBurst(count: number): Alert | null {
  if (count < LIMITS.burst) return null;
  return { category: "frequency", rule: "execution_burst", severity: "low", legitChance: "high", evidence: { execucoes: count, minutos: LIMITS.burstWindowMs / 60_000 } };
}

export function repeatedReopen(count: number): Alert | null {
  if (count < LIMITS.reopen) return null;
  return { category: "changes", rule: "repeated_reopen", severity: "low", legitChance: "medium", evidence: { reaberturas: count, dias: LIMITS.reopenWindowMs / 86_400_000 } };
}

export function repeatedDenials(count: number): Alert | null {
  if (count < LIMITS.denied) return null;
  return { category: "authorship", rule: "repeated_denials", severity: "medium", legitChance: "medium", evidence: { tentativas_recusadas: count, minutos: LIMITS.deniedWindowSec / 60 } };
}

export function bulkExport(pages: number): Alert | null {
  if (pages < LIMITS.exportPages) return null;
  return { category: "sharing", rule: "bulk_export", severity: "medium", legitChance: "high", evidence: { paginas_exportadas: pages, minutos: LIMITS.exportWindowMs / 60_000 } };
}

export function adminBurst(input: { roleChanges: number; deletions: number }): Alert | null {
  const minutos = LIMITS.adminWindowMs / 60_000;
  if (input.roleChanges >= LIMITS.roleChanges) return { category: "administration", rule: "role_churn", severity: "medium", legitChance: "medium", evidence: { trocas_de_cargo: input.roleChanges, minutos } };
  if (input.deletions >= LIMITS.deletions) return { category: "administration", rule: "mass_deletion", severity: "medium", legitChance: "medium", evidence: { exclusoes: input.deletions, minutos } };
  return null;
}

/**
 * Telemetria: lotes repetidos com conteúdo diferente ou relógio do robô voltando
 * muitas vezes. Um ou outro reinício é normal (bateria, cabo, Bluetooth).
 */
export function telemetryIssues(batches: readonly { batch: number; frames: readonly { t?: unknown }[] }[]): Alert | null {
  const seen = new Set<number>();
  let duplicated = 0;
  let resets = 0;
  let last = -Infinity;
  let frames = 0;
  for (const b of [...batches].sort((x, y) => x.batch - y.batch)) {
    if (seen.has(b.batch)) {
      duplicated++;
      continue; // o repetido voltaria o relógio e contaria duas vezes
    }
    seen.add(b.batch);
    for (const f of b.frames) {
      if (typeof f.t !== "number") continue;
      frames++;
      if (f.t < last) resets++;
      last = f.t;
    }
  }
  if (frames < LIMITS.minFrames || (duplicated < 3 && resets < LIMITS.clockResets)) return null;
  return { category: "telemetry", rule: "telemetry_sequence", severity: "low", legitChance: "high", evidence: { leituras: frames, lotes_repetidos: duplicated, relogio_voltou: resets } };
}

/** O que cada regra viu, em uma frase para a pessoa. */
export const RULE_TEXT: Record<string, string> = {
  score_outlier: "Uma pontuação ficou bem acima do histórico deste teste, sem mudança de versão do robô.",
  execution_burst: "Muitas execuções foram registradas em pouco tempo.",
  repeated_reopen: "O mesmo teste foi concluído e reaberto várias vezes.",
  repeated_denials: "Houve várias tentativas seguidas de fazer algo sem permissão.",
  bulk_export: "Um volume grande de páginas foi exportado em pouco tempo.",
  role_churn: "Houve muitas trocas de cargo seguidas em uma equipe.",
  mass_deletion: "Muitos itens foram excluídos em pouco tempo.",
  telemetry_sequence: "A sessão tem lotes repetidos ou o relógio do robô voltou várias vezes.",
};
export const EVIDENCE_LABEL: Record<string, string> = {
  pontuacao: "Pontuação registrada", melhor_antes: "Melhor antes", mediana_antes: "Mediana antes", execucoes_comparadas: "Execuções comparadas",
  execucoes: "Execuções", minutos: "Período (minutos)", dias: "Período (dias)", reaberturas: "Reaberturas", tentativas_recusadas: "Tentativas recusadas",
  paginas_exportadas: "Páginas exportadas", trocas_de_cargo: "Trocas de cargo", exclusoes: "Exclusões", leituras: "Leituras", lotes_repetidos: "Lotes repetidos", relogio_voltou: "Relógio voltou",
};
