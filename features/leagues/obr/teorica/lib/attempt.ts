/** Confere no servidor o que o navegador diz ter respondido. Função pura. */
import { NIVEIS, type NivelId } from "./teorica";
import { QUESTOES } from "./teorica-questoes";
import { corrigir, type Modo, type Resultado } from "./teorica-quiz";
import { simuladoById } from "./teorica-simulados";

export type Envio = {
  nivel: NivelId;
  modo: Modo;
  simulado?: string | null;
  /** Todas as questões do teste → índice da alternativa na ordem do banco, ou null em branco. */
  respostas: Record<string, number | null>;
  segundos?: number;
};

const PORQUESTAO = new Map(QUESTOES.map((q) => [q.id, q]));

export function conferirEnvio(raw: unknown): (Resultado & { nivel: NivelId; modo: Modo; simulado: string | null; segundos: number | null }) | null {
  if (!raw || typeof raw !== "object") return null;
  const e = raw as Partial<Record<keyof Envio, unknown>>;
  if (!NIVEIS.some((n) => n.id === e.nivel) || (e.modo !== "treino" && e.modo !== "simulado")) return null;
  if (!e.respostas || typeof e.respostas !== "object" || Array.isArray(e.respostas)) return null;
  const entradas = Object.entries(e.respostas as Record<string, unknown>);
  if (!entradas.length || entradas.length > 100) return null;
  const questoes = [];
  const respostas: Record<string, number | undefined> = {};
  for (const [id, r] of entradas) {
    const q = PORQUESTAO.get(id);
    if (!q || q.nivel !== e.nivel) return null;
    if (r !== null && !(Number.isInteger(r) && (r as number) >= 0 && (r as number) < 5)) return null;
    questoes.push(q);
    respostas[id] = r === null ? undefined : (r as number);
  }
  const simulado = typeof e.simulado === "string" ? simuladoById(e.simulado) : null;
  const completo = simulado && simulado.nivel === e.nivel && simulado.questoes.length === questoes.length && simulado.questoes.every((id) => id in respostas);
  const s = e.segundos;
  return {
    ...corrigir(questoes, respostas),
    nivel: e.nivel as NivelId,
    modo: e.modo,
    simulado: completo ? simulado.id : null,
    segundos: typeof s === "number" && Number.isFinite(s) && s >= 0 ? Math.min(Math.round(s), 86_400) : null,
  };
}
