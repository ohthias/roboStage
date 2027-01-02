// Regras dos Testes de Conhecimento: montar o teste, tempo do simulado,
// correção e histórico local. Funções puras (o histórico usa localStorage
// só quando existe, para rodar também nos testes).

import { nivelById, type NivelId } from "./teorica";
import { QUESTOES, TEMAS, type Dificuldade, type Questao, type Tema } from "./teorica-questoes";

export type Modo = "treino" | "simulado";

/** Gerador pseudoaleatório com semente (mulberry32), para embaralhar de forma reproduzível. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  const rand = rng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export type MontarOpcoes = {
  nivel: NivelId;
  modo: Modo;
  /** Só no treino; vazio = todos os temas. */
  temas?: Tema[];
  dificuldade?: Dificuldade | null;
  /** Simulado pronto: estas questões, nesta ordem. */
  fixas?: readonly string[];
  /** Refazer só estas questões (ids). */
  somente?: string[];
  seed: number;
};

/**
 * Treino: todas as questões do nível (ou dos temas escolhidos).
 * Simulado: todas do nível, limitadas ao nº de questões da prova oficial.
 */
export function montarTeste({ nivel, modo, temas = [], dificuldade, fixas, somente, seed }: MontarOpcoes): Questao[] {
  let pool = QUESTOES.filter((q) => q.nivel === nivel);
  if (fixas && !somente?.length) {
    return fixas.flatMap((id) => pool.filter((q) => q.id === id)).map((q, i) => embaralharAlternativas(q, seed + i + 1));
  }
  if (somente?.length) pool = pool.filter((q) => somente.includes(q.id));
  else if (modo === "treino") {
    if (temas.length) pool = pool.filter((q) => temas.includes(q.tema));
    if (dificuldade) pool = pool.filter((q) => q.dificuldade === dificuldade);
  }
  const ordered = shuffle(pool, seed);
  const picked = modo === "simulado" ? ordered.slice(0, nivelById(nivel).questoes) : ordered;
  return picked.map((q, i) => embaralharAlternativas(q, seed + i + 1));
}

/** Alternativas numéricas ("12", "R$ 3,50", "1/4") ficam em ordem, como na prova. */
const NUMERICA = /^(R\$\s*)?[\d−-]/;

/**
 * Embaralha as alternativas de texto (a letra certa muda a cada tentativa) e
 * mantém a ordem das numéricas. Devolve a questão com `correta` remapeada.
 */
export function embaralharAlternativas(q: Questao, seed: number): Questao {
  if (q.opcoes.every((o) => NUMERICA.test(o))) return q;
  const order = shuffle([0, 1, 2, 3, 4], seed);
  return {
    ...q,
    opcoes: order.map((i) => q.opcoes[i]) as Questao["opcoes"],
    correta: order.indexOf(q.correta) as Questao["correta"],
    ordem: order,
  };
}

/** Tempo do simulado em segundos: o mesmo ritmo da prova oficial (duração ÷ nº de questões). */
export function tempoSimulado(nivel: NivelId, questoes: number) {
  const n = nivelById(nivel);
  return Math.round((n.duracaoMin * 60 * questoes) / n.questoes);
}

/** "mm:ss" (ou "h:mm:ss"). */
export function formatClock(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(sec).padStart(2, "0")}`;
}

export type Respostas = Record<string, number | undefined>;

export type Resultado = {
  total: number;
  acertos: number;
  brancos: number;
  pct: number;
  porTema: { tema: Tema; acertos: number; total: number }[];
  erradas: string[];
};

export function corrigir(questoes: readonly Questao[], respostas: Respostas): Resultado {
  let acertos = 0;
  let brancos = 0;
  const erradas: string[] = [];
  const temas = new Map<Tema, { acertos: number; total: number }>();
  for (const q of questoes) {
    const r = respostas[q.id];
    const t = temas.get(q.tema) ?? { acertos: 0, total: 0 };
    t.total++;
    if (r === undefined) brancos++;
    if (r === q.correta) {
      acertos++;
      t.acertos++;
    } else erradas.push(q.id);
    temas.set(q.tema, t);
  }
  const total = questoes.length;
  return {
    total,
    acertos,
    brancos,
    pct: total ? Math.round((acertos / total) * 100) : 0,
    porTema: TEMAS.filter((tema) => temas.has(tema)).map((tema) => ({ tema, ...temas.get(tema)! })),
    erradas,
  };
}

/** Frase curta para o resultado. */
export function veredito(pct: number) {
  if (pct >= 90) return "Nível de medalha!";
  if (pct >= 70) return "Muito bem!";
  if (pct >= 50) return "No caminho certo.";
  return "Bora revisar.";
}

/* ================================================================ HISTÓRICO */

export type Tentativa = {
  nivel: NivelId;
  modo: Modo;
  acertos: number;
  total: number;
  pct: number;
  /** ISO */
  data: string;
  /** Segundos gastos (simulado). */
  tempo?: number;
  /** Simulado pronto usado. */
  simulado?: string | null;
  /** Só no histórico da conta. */
  porTema?: { tema: Tema; acertos: number; total: number }[];
};

type TentativaPersistida = Pick<Tentativa, "nivel" | "modo" | "data" | "acertos" | "total" | "pct" | "tempo" | "simulado">;

export const HISTORICO_KEY = "obr-teorica:historico";
const MAX_TENTATIVAS = 30;

const HISTORICO_EVENT = "obr-teorica:historico-mudou";

/** Texto cru do histórico (estável entre chamadas, para o useSyncExternalStore). */
export function lerHistoricoRaw(): string {
  try {
    return typeof localStorage === "undefined" ? "[]" : (localStorage.getItem(HISTORICO_KEY) ?? "[]");
  } catch {
    return "[]";
  }
}

export function parseHistorico(raw: string): Tentativa[] {
  try {
    const list = JSON.parse(raw) as unknown;
    if (!Array.isArray(list)) return [];
    return list.map((item) => {
      const t = item as Partial<Tentativa>;
      return {
        nivel: t.nivel as NivelId,
        modo: t.modo as Modo,
        acertos: typeof t.acertos === "number" ? t.acertos : 0,
        total: typeof t.total === "number" ? t.total : 0,
        pct: typeof t.pct === "number" ? t.pct : 0,
        data: typeof t.data === "string" ? t.data : new Date(0).toISOString(),
        tempo: typeof t.tempo === "number" ? t.tempo : undefined,
        simulado: typeof t.simulado === "string" ? t.simulado : null,
      };
    });
  } catch {
    return [];
  }
}

export function lerHistorico(): Tentativa[] {
  return parseHistorico(lerHistoricoRaw());
}

/** Avisa quando o histórico muda (nesta aba ou em outra). */
export function assinarHistorico(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(HISTORICO_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(HISTORICO_EVENT, cb);
  };
}

export function salvarTentativa(t: Tentativa): Tentativa[] {
  const list = [t, ...lerHistorico()].slice(0, MAX_TENTATIVAS);
  const persisted: TentativaPersistida[] = list.map(({ nivel, modo, data, acertos, total, pct, tempo, simulado }) => ({ nivel, modo, data, acertos, total, pct, tempo, simulado }));
  try {
    localStorage.setItem(HISTORICO_KEY, JSON.stringify(persisted));
    window.dispatchEvent(new Event(HISTORICO_EVENT));
  } catch {
    /* modo privado ou cota cheia: segue sem guardar */
  }
  return list;
}

/** Melhor porcentagem por nível. */
export function melhoresPorNivel(list: readonly Tentativa[]): Partial<Record<NivelId, number>> {
  const best: Partial<Record<NivelId, number>> = {};
  // tentativas antigas do navegador foram salvas sem a nota
  for (const t of list) if (t.total) best[t.nivel] = Math.max(best[t.nivel] ?? 0, t.pct);
  return best;
}

/** Soma dos temas no histórico da conta, do mais fraco para o mais forte. */
export function temasAReforcar(list: readonly Tentativa[], nivel: NivelId): { tema: Tema; pct: number; total: number }[] {
  const soma = new Map<Tema, { acertos: number; total: number }>();
  for (const t of list) {
    if (t.nivel !== nivel) continue;
    for (const p of t.porTema ?? []) {
      const s = soma.get(p.tema) ?? { acertos: 0, total: 0 };
      soma.set(p.tema, { acertos: s.acertos + p.acertos, total: s.total + p.total });
    }
  }
  return [...soma]
    .map(([tema, s]) => ({ tema, pct: Math.round((s.acertos / s.total) * 100), total: s.total }))
    .sort((a, b) => a.pct - b.pct || TEMAS.indexOf(a.tema) - TEMAS.indexOf(b.tema));
}
