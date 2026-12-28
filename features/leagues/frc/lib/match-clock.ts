import type { Alliance, FrcGame, Period } from "./games";

export type MatchMode = "full" | "auto" | "teleop";
export type Slot = Period & { start: number; end: number };

/** Períodos com início e fim em segundos desde o começo da partida. */
export function timeline(game: FrcGame): Slot[] {
  let at = 0;
  return game.periods.map((p) => {
    const start = at;
    at += p.seconds;
    return { ...p, start, end: at };
  });
}

/** Trecho da partida que cada modo de treino usa. */
export function modeRange(game: FrcGame, mode: MatchMode): { start: number; end: number } {
  const slots = timeline(game);
  const pick = mode === "full" ? slots : slots.filter((s) => s.kind === mode);
  return { start: pick[0].start, end: pick[pick.length - 1].end };
}

export type Moment = { slot: Slot; /** Segundos no relógio da arena. */ display: number; /** Segundos que faltam no período. */ inSlot: number };

/** Onde a partida está no segundo `t`. O relógio conta o AUTO e o TELEOP em separado. */
export function momentAt(game: FrcGame, t: number): Moment {
  const slots = timeline(game);
  const slot = slots.find((s) => t < s.end) ?? slots[slots.length - 1];
  const block = slots.filter((s) => s.kind === slot.kind);
  return {
    slot,
    display: slot.kind === "gap" ? 0 : Math.max(0, block[block.length - 1].end - t),
    inSlot: Math.max(0, slot.end - t),
  };
}

const other = (a: Alliance): Alliance => (a === "red" ? "blue" : "red");

/** Alianças com o alvo ativo no período. `null` enquanto não se sabe quem começa. */
export function activeHubs(period: Period, first: Alliance | null): Alliance[] | null {
  if (period.hub === "both") return ["red", "blue"];
  if (period.hub === "none") return [];
  if (!first) return null;
  return [period.hub === "first" ? first : other(first)];
}

/** Quem marcou MAIS no AUTO começa com o alvo inativo. Empate: a arena sorteia. */
export function firstActive(autoFuel: Record<Alliance, number>): Alliance | null {
  if (autoFuel.red === autoFuel.blue) return null;
  return autoFuel.red > autoFuel.blue ? "blue" : "red";
}
