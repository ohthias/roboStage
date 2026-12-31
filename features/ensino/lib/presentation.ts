import type { Pos } from "./slides";

/** Estado da apresentação, dividido entre o telão e a janela do professor. Regras puras. */
export type Clock = { /** s que faltavam na última mudança */ left: number; /** instante em que zera; nulo = parado */ endsAt: number | null };
export type PresentState = Pos & { clock: Clock };
export type PresentAction = { type: "go"; to: Pos; /** min da parte de destino */ minutes: number | null } | { type: "start" | "pause"; now: number } | { type: "add"; seconds: number; now: number } | { type: "set"; seconds: number };

export const MAX_SECONDS = 3 * 3600;
export const leftOf = (c: Clock, now: number) => (c.endsAt === null ? c.left : Math.max(0, (c.endsAt - now) / 1000));
const hold = (s: number) => Math.min(MAX_SECONDS, Math.max(0, Math.round(s)));

export function presentReducer(s: PresentState, a: PresentAction): PresentState {
  switch (a.type) {
    case "go": {
      // Mudar de slide na mesma parte não mexe no relógio. Parte nova já vem com o tempo do título, parado: quem começa é o professor.
      return a.to.step === s.step ? { ...a.to, clock: s.clock } : { ...a.to, clock: { left: (a.minutes ?? 0) * 60, endsAt: null } };
    }
    case "start": {
      const left = leftOf(s.clock, a.now);
      return left > 0 ? { ...s, clock: { left, endsAt: a.now + left * 1000 } } : s;
    }
    case "pause":
      return { ...s, clock: { left: hold(leftOf(s.clock, a.now)), endsAt: null } };
    case "add": {
      const left = hold(leftOf(s.clock, a.now) + a.seconds);
      return { ...s, clock: { left, endsAt: s.clock.endsAt === null || left === 0 ? null : a.now + left * 1000 } };
    }
    case "set":
      return { ...s, clock: { left: hold(a.seconds), endsAt: null } };
  }
}
/** O que chega da outra janela: só o formato conhecido passa. */
export function readState(raw: unknown, count: number): PresentState | null {
  const d = raw as { step?: unknown; page?: unknown; beat?: unknown; clock?: { left?: unknown; endsAt?: unknown } } | null;
  const whole = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < 500;
  if (!d || typeof d !== "object" || !whole(d.step) || !whole(d.page) || !whole(d.beat) || typeof d.clock?.left !== "number" || d.step >= count) return null;
  return { step: d.step, page: d.page, beat: d.beat, clock: { left: hold(d.clock.left), endsAt: typeof d.clock.endsAt === "number" ? d.clock.endsAt : null } };
}
export const mmss = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;
