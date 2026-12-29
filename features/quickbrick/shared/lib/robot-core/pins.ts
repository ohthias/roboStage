/**
 * O que acontece quando o programa mexe em um pino: qual canal da ponte H liga,
 * para que lado cada roda gira e o que um sensor devolve. O teste na mesa e o
 * simulador usam a mesma conta.
 */
import type { PartDef } from "./catalog";
import type { RobotPart, RobotSpec } from "./contract";
import { brains, DRIVERS, readChannel, sideOf, tractionMotors, wiredParts, wireOf, type Board, type Terminal } from "./wiring";

export interface PinUse {
  part: RobotPart;
  def: PartDef;
  terminal: Terminal;
}

/** escuridão (0 a 100) → `analogRead`. O módulo real não chega aos extremos. */
export const darkToAdc = (dark: number, adc: number) => Math.round(adc * (0.04 + 0.86 * (dark / 100)));
/** distância em cm → `analogRead` do Sharp 2Y0A21, pela curva da ficha dele */
export const sharpToAdc = (cm: number, volts: number, adc: number) => Math.round(Math.min(1, Math.pow(27.86 / Math.max(8, cm), 1 / 1.15) / volts) * adc);

export class PinBoard {
  readonly board: Board | null;
  readonly uses = new Map<string, PinUse>();
  private level = new Map<string, number>();
  private motors: { side: 0 | 1; sign: number; en: string | null; jumper: boolean; a: string | null; b: string | null }[] = [];
  private driving = new Set<string>();

  /** `index`: 0 é a primeira placa do robô; 1, a segunda */
  constructor(private spec: RobotSpec, index: 0 | 1 = 0) {
    const brain = brains(spec)[index];
    this.board = brain?.board ?? null;
    /** o pino, se o fio for desta placa */
    const mine = (to: string | null) => (!to || to.includes("/") || to.startsWith("2:") !== !!index ? null : index ? to.slice(2) : to);
    if (!this.board || this.board.ports) return;
    for (const p of wiredParts(spec))
      for (const terminal of p.terminals) {
        const to = mine(wireOf(spec, p.part.id, terminal.id));
        if (to) this.uses.set(to, { part: p.part, def: p.def, terminal });
      }
    for (const m of tractionMotors(spec)) {
      const to = readChannel(wireOf(spec, m.part.id, "MOTOR") ?? "");
      const ref = to && spec.parts.find((p) => p.id === to.driver)?.ref;
      const c = to && ref ? DRIVERS[ref]?.[to.channel] : null;
      if (!to || !c) continue;
      const at = (pin: string | null) => (pin ? mine(wireOf(spec, to.driver, pin)) : null);
      const en = at(c.en);
      // só o L298N tem jumper; nas outras, sem fio de PWM o canal não liga
      this.motors.push({ side: sideOf(m), sign: to.sign, en, jumper: !c.en || (!en && ref === "l298n"), a: at(c.a), b: at(c.b) });
      for (const pin of [en, at(c.a), at(c.b)]) if (pin) this.driving.add(pin);
    }
  }

  /** número do pino no programa → nome na placa ("14" e "A0" são o mesmo no Uno) */
  name(n: number): string | null {
    const b = this.board;
    if (!b || !Number.isInteger(n)) return null;
    if (n >= ANALOG) return b.pins.some((p) => p.id === `A${n - ANALOG}`) ? `A${n - ANALOG}` : null;
    if (b.pins.some((p) => p.id === String(n))) return String(n);
    const first = b.pins.some((p) => p.id === "53") ? 54 : 14;
    return b.pins.some((p) => p.id === `A${n - first}`) ? `A${n - first}` : null;
  }

  /** nível de 0 a 1; devolve se o pino mexe nos motores */
  write(pin: string, level: number): boolean {
    this.level.set(pin, Math.max(0, Math.min(1, level)));
    return this.driving.has(pin);
  }
  read = (pin: string | null) => (pin ? (this.level.get(pin) ?? 0) : 0);
  clear() {
    this.level.clear();
  }

  /** quanto cada lado empurra, de −1 (trás) a 1 (frente) */
  sides(): [number, number] {
    const sum: [number, number] = [0, 0];
    const n: [number, number] = [0, 0];
    for (const m of this.motors) {
      n[m.side]++;
      sum[m.side] += m.sign * (m.jumper ? 1 : this.read(m.en)) * (this.read(m.a) - this.read(m.b));
    }
    return [n[0] ? sum[0] / n[0] : 0, n[1] ? sum[1] / n[1] : 0];
  }

  /** sensor de linha ligado neste pino, como posição na lista de sensores do robô */
  lineSensor(use: PinUse): number {
    const id = use.def.sensor?.offsets ? `${use.part.id}-${use.terminal.id.slice(3)}` : use.part.id;
    return this.spec.sensors.filter((s) => s.kind === "line").findIndex((s) => s.id === id);
  }
}

/** A0 no programa: um número que não se confunde com pino digital */
export const ANALOG = 1000;
