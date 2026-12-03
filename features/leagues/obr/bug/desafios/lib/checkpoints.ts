/**
 * Linha do tempo da rodada (didática): segmentos entre checkpoints, tentativas
 * por segmento, falhas acumuladas e pontos por ladrilho (5/3/1/0).
 * Não infere ladrilhos da geometria: cada segmento informa a quantidade.
 */
import { checkpointRate, START_POINTS } from "./rules-2026";

export type Segment = {
  tiles: number;
  /** Tentativa atual (1 = primeira). */
  attempt: number;
  status: "open" | "reached" | "skipped";
  /** Pontos concedidos ao alcançar o checkpoint. */
  points: number;
};

export type Timeline = {
  startPassed: boolean;
  segments: Segment[];
  current: number;
  failures: number;
  log: { t: number; text: string }[];
};

export function newTimeline(tilesPerSegment: readonly number[]): Timeline {
  return {
    startPassed: true,
    segments: tilesPerSegment.map((tiles) => ({ tiles: Math.max(0, Math.floor(tiles)), attempt: 1, status: "open" as const, points: 0 })),
    current: 0,
    failures: 0,
    log: [{ t: 0, text: "Partida superada: +5 pontos." }],
  };
}

const done = (tl: Timeline) => tl.current >= tl.segments.length;

/** Falha de Progresso: volta ao último checkpoint e a tentativa do segmento sobe. */
export function registerFailure(tl: Timeline): Timeline {
  if (done(tl)) return tl;
  const segments = tl.segments.map((s, i) => (i === tl.current ? { ...s, attempt: s.attempt + 1 } : s));
  const seg = segments[tl.current];
  return {
    ...tl,
    segments,
    failures: tl.failures + 1,
    log: [...tl.log, { t: tl.log.length, text: `Falha de Progresso no segmento ${tl.current + 1}. Reinício no último checkpoint; agora é a ${seg.attempt}ª tentativa.` }],
  };
}

/** Checkpoint alcançado: pontos = ladrilhos × taxa da tentativa. */
export function reachCheckpoint(tl: Timeline): Timeline {
  if (done(tl)) return tl;
  const seg = tl.segments[tl.current];
  const rate = checkpointRate(seg.attempt);
  const points = seg.tiles * rate;
  const segments = tl.segments.map((s, i) => (i === tl.current ? { ...s, status: "reached" as const, points } : s));
  return {
    ...tl,
    segments,
    current: tl.current + 1,
    log: [...tl.log, { t: tl.log.length, text: `Checkpoint alcançado na ${seg.attempt}ª tentativa: ${seg.tiles} × ${rate} = ${points} pontos.` }],
  };
}

/** A partir da 3ª tentativa a equipe pode avançar ao próximo checkpoint (sem pontos do segmento pulado). */
export function canSkip(tl: Timeline): boolean {
  return !done(tl) && tl.segments[tl.current].attempt >= 3 && tl.current < tl.segments.length - 1;
}

export function skipSegment(tl: Timeline): Timeline {
  if (!canSkip(tl)) return tl;
  const segments = tl.segments.map((s, i) => (i === tl.current ? { ...s, status: "skipped" as const, points: 0 } : s));
  return {
    ...tl,
    segments,
    current: tl.current + 1,
    log: [...tl.log, { t: tl.log.length, text: `Segmento ${tl.current + 1} pulado: o próximo checkpoint começa na 1ª tentativa, sem pontos pelo trecho pulado.` }],
  };
}

export function timelinePoints(tl: Timeline): number {
  return (tl.startPassed ? START_POINTS : 0) + tl.segments.reduce((s, x) => s + x.points, 0);
}
