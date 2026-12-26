/**
 * Simulados prontos: a mesma prova para todo mundo, para uma turma fazer junta
 * ou para comparar duas tentativas. Têm o nº de questões da prova oficial e a
 * mesma quantidade de cada tema.
 *
 * Saem do banco por posição dentro do tema: questão nova vai no FIM do arquivo
 * do nível, senão a composição dos simulados muda.
 */
import { NIVEIS, nivelById, type NivelId } from "./teorica";
import { QUESTOES, TEMAS, type Questao } from "./teorica-questoes";
import { shuffle } from "./teorica-quiz";

/** Cabem dois simulados sem repetir questão em todos os níveis, menos no 5 (20 questões por prova). */
const QUANTOS: Record<NivelId, number> = { 0: 2, 1: 2, 2: 2, 3: 2, 4: 2, 5: 1 };

export type Simulado = { id: string; nivel: NivelId; titulo: string; questoes: string[] };

export function montarSimulados(nivel: NivelId, banco: readonly Questao[] = QUESTOES): Simulado[] {
  const n = QUANTOS[nivel];
  const porTema = nivelById(nivel).questoes / TEMAS.length;
  return Array.from({ length: n }, (_, k) => {
    // alterna as posições (k, k+n, k+2n…) para dividir as dificuldades entre os simulados
    const ids = TEMAS.flatMap((tema) => {
      const doTema = banco.filter((q) => q.nivel === nivel && q.tema === tema);
      return Array.from({ length: porTema }, (_, i) => doTema[k + i * n].id);
    });
    return { id: `n${nivel}-s${k + 1}`, nivel, titulo: n > 1 ? `Simulado ${k + 1}` : "Simulado completo", questoes: shuffle(ids, nivel * 100 + k + 1) };
  });
}

export const SIMULADOS: Simulado[] = NIVEIS.flatMap((n) => montarSimulados(n.id));
export const simuladosDoNivel = (nivel: NivelId) => SIMULADOS.filter((s) => s.nivel === nivel);
export const simuladoById = (id: string | null | undefined) => SIMULADOS.find((s) => s.id === id) ?? null;
