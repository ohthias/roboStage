/** Energia e autonomia: quanto a bateria dura e se aguenta o pico. */
import { fmt, num, obj, rows, text, type Issue } from "./shared";

export type Consumer = { id: string; name: string; qty: number; /** mA de cada um, em uso */ ma: number; /** mA de cada um, no pior caso */ peak: number; /** % do tempo ligado */ duty: number };
export type Energy = { battery: { name: string; mah: number; volts: number; /** corrente máxima, em A; 0 = não sei */ maxA: number }; /** % da carga que dá para usar */ usable: number; minutes: number; consumers: Consumer[] };
export const MAX_CONSUMERS = 30;

/** Pontos de partida para editar. São ordens de grandeza: vale a ficha da peça ou o amperímetro. */
export const BATTERIES = [
  { name: "Bateria do hub SPIKE Prime", mah: 2100, volts: 7.3, maxA: 0 },
  { name: "Duas 18650 em série", mah: 2500, volts: 7.4, maxA: 10 },
  { name: "LiPo 2S 1500 mAh 20C", mah: 1500, volts: 7.4, maxA: 30 },
  { name: "LiPo 3S 1000 mAh 25C", mah: 1000, volts: 11.1, maxA: 25 },
  { name: "Seis pilhas AA recarregáveis", mah: 2000, volts: 7.2, maxA: 0 },
  { name: "Bateria FTC 12 V", mah: 3000, volts: 12, maxA: 20 },
] as const;
export const CONSUMERS = [
  { name: "Motor TT", ma: 200, peak: 1200, duty: 80 },
  { name: "Motorredutor 25 mm", ma: 500, peak: 3000, duty: 80 },
  { name: "Micro servo", ma: 150, peak: 700, duty: 10 },
  { name: "Servo grande", ma: 500, peak: 2500, duty: 10 },
  { name: "Arduino Uno", ma: 50, peak: 60, duty: 100 },
  { name: "ESP32", ma: 80, peak: 300, duty: 100 },
  { name: "Raspberry Pi 4", ma: 700, peak: 1500, duty: 100 },
  { name: "Sensor de linha", ma: 20, peak: 25, duty: 100 },
  { name: "Ultrassom HC-SR04", ma: 15, peak: 15, duty: 100 },
  { name: "LED de iluminação", ma: 20, peak: 20, duty: 100 },
] as const;

export function sanitizeEnergy(raw: unknown): Energy {
  const d = obj(raw);
  const b = obj(d.battery);
  return {
    battery: { name: text(b.name, 60, "Bateria"), mah: num(b.mah, 0, 100_000, 2000), volts: num(b.volts, 0, 60, 7.4), maxA: num(b.maxA, 0, 500, 0) },
    usable: num(d.usable, 10, 100, 80),
    minutes: num(d.minutes, 0, 600, 20),
    consumers: rows(d.consumers, MAX_CONSUMERS, (r, id) => ({ id, name: text(r.name, 60), qty: Math.round(num(r.qty, 0, 99, 1)), ma: num(r.ma, 0, 100_000), peak: num(r.peak, 0, 100_000), duty: num(r.duty, 0, 100, 100) })),
  };
}
export const averageOf = (c: Consumer) => (c.qty * c.ma * c.duty) / 100;

export function energyResult(e: Energy) {
  const average = e.consumers.reduce((s, c) => s + averageOf(c), 0);
  const peak = e.consumers.reduce((s, c) => s + c.qty * Math.max(c.peak, c.ma), 0);
  const minutes = average > 0 ? ((e.battery.mah * e.usable) / 100 / average) * 60 : null;
  return { average, peak, minutes, /** capacidade para durar o que foi pedido */ needed: (average * e.minutes) / 60 / (e.usable / 100) };
}

export function energyIssues(e: Energy): Issue[] {
  const r = energyResult(e);
  const out: Issue[] = [];
  if (r.minutes !== null && e.minutes > 0 && r.minutes < e.minutes) out.push({ id: "tempo", level: "error", text: `Dura ${fmt(r.minutes, 0)} min e você precisa de ${fmt(e.minutes, 0)}. Com este consumo, só com ${fmt(Math.ceil(r.needed / 50) * 50, 0)} mAh ou mais.` });
  if (e.battery.maxA > 0 && r.peak / 1000 > e.battery.maxA) out.push({ id: "pico", level: "error", text: `No pior caso o robô pede ${fmt(r.peak / 1000)} A e a bateria entrega ${fmt(e.battery.maxA)} A. A placa pode reiniciar quando os motores travam.` });
  if (!e.battery.maxA && e.consumers.length) out.push({ id: "semdado", level: "warning", text: `Sem a corrente máxima da bateria não dá para conferir o pico de ${fmt(r.peak / 1000)} A.` });
  const top = [...e.consumers].sort((a, b) => averageOf(b) - averageOf(a))[0];
  if (top && r.average > 0 && averageOf(top) / r.average > 0.6 && e.consumers.length > 2) out.push({ id: "maior", level: "warning", text: `${top.name || "Um item"} gasta ${fmt((averageOf(top) / r.average) * 100, 0)}% da energia: é onde a economia aparece.` });
  return out;
}
export function summarizeEnergy(raw: unknown): string {
  const e = sanitizeEnergy(raw);
  const r = energyResult(e);
  return r.minutes === null ? "Sem consumo cadastrado" : `Dura cerca de ${fmt(r.minutes, 0)} min, pico de ${fmt(r.peak / 1000)} A`;
}
