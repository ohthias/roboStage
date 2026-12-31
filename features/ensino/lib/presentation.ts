/** Estado da apresentação, dividido entre o telão e a janela do professor. Regras puras. */
export type Clock = { /** s que faltavam na última mudança */ left: number; /** instante em que zera; nulo = parado */ endsAt: number | null };
export type PresentState = { step: number; clock: Clock };
export type PresentAction = { type: "go"; step: number; minutes: number | null; count: number } | { type: "start" | "pause"; now: number } | { type: "add"; seconds: number; now: number } | { type: "set"; seconds: number };

export const MAX_SECONDS = 3 * 3600;
export const leftOf = (c: Clock, now: number) => (c.endsAt === null ? c.left : Math.max(0, (c.endsAt - now) / 1000));
const hold = (s: number) => Math.min(MAX_SECONDS, Math.max(0, Math.round(s)));

export function presentReducer(s: PresentState, a: PresentAction): PresentState {
  switch (a.type) {
    case "go": {
      const step = Math.min(a.count - 1, Math.max(0, a.step));
      // Parte com tempo no título já vem com o relógio pronto, parado: quem começa é o professor.
      return step === s.step ? s : { step, clock: { left: (a.minutes ?? 0) * 60, endsAt: null } };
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
  const d = raw as { step?: unknown; clock?: { left?: unknown; endsAt?: unknown } } | null;
  if (!d || typeof d !== "object" || !Number.isInteger(d.step) || typeof d.clock?.left !== "number") return null;
  const step = d.step as number;
  if (step < 0 || step >= count) return null;
  return { step, clock: { left: hold(d.clock.left), endsAt: typeof d.clock.endsAt === "number" ? d.clock.endsAt : null } };
}
export const mmss = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;
