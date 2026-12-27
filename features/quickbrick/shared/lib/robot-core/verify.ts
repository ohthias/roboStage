import { SPECS } from "@/features/leagues/obr/bug/desafios/lib/rules-2026";
import { partDef } from "./catalog";
import type { RobotSpec } from "./contract";
import { robotSize } from "./geometry";

export interface RobotCheck {
  id: string;
  level: "error" | "warning" | "ok";
  title: string;
  detail: string;
  /** sensor em questão, para destacar no desenho */
  sensorId?: string;
}

const mm = (v: number) => `${Math.round(v)} mm`;

/** problemas de montagem, independentes de competição */
export function verifyRobot(r: RobotSpec): RobotCheck[] {
  const out: RobotCheck[] = [];
  const { chassis: c, drive, sensors } = r;
  const moves = drive.kind !== "static";
  if (moves && c.clearance >= drive.wheelDiameter)
    out.push({ id: "clearance-high", level: "error", title: "Carroceria acima das rodas", detail: `O vão de ${mm(c.clearance)} é maior que a roda (${mm(drive.wheelDiameter)}): as duas não se encostam.` });
  if (moves && c.clearance <= 0) out.push({ id: "clearance-zero", level: "error", title: "Carroceria encostada no chão", detail: "Aumente o vão livre para o robô conseguir andar." });
  if (moves && drive.trackWidth - drive.wheelWidth < c.width * 0.5)
    out.push({ id: "track-narrow", level: "warning", title: "Rodas muito para dentro", detail: "A bitola é pequena para a largura da carroceria: o robô tende a balançar." });
  if (drive.kind === "two-wheel" && drive.casterY === null)
    out.push({ id: "no-caster", level: "warning", title: "Sem roda boba", detail: "Com duas rodas e sem terceiro apoio, o robô tomba para a frente ou para trás." });
  if (moves && r.motors.maxRpm === 0) out.push({ id: "no-rpm", level: "error", title: "Motor parado", detail: "Informe a rotação máxima do motor." });

  for (const s of sensors) {
    const name = s.name || "Sensor sem nome";
    // com a peça escolhida, vale a altura da ficha dela
    const high = (s.model && partDef(s.model)?.sensor?.best?.[1]) || 12;
    if (s.kind === "line" && s.z > high)
      out.push({ id: `line-high-${s.id}`, level: "warning", title: `${name} alto demais`, detail: `Está a ${mm(s.z)} do chão. ${s.model ? `Este sensor lê bem até ${mm(high)}.` : "Sensores de refletância costumam ler bem a poucos milímetros da pista; confira a folha de dados do seu."}`, sensorId: s.id });
    const dx = Math.max(0, Math.abs(s.x) - c.width / 2);
    const dy = Math.max(0, Math.abs(s.y) - c.length / 2);
    if (Math.hypot(dx, dy) > 60)
      out.push({ id: `far-${s.id}`, level: "warning", title: `${name} longe da carroceria`, detail: `Fica a ${mm(Math.hypot(dx, dy))} do corpo do robô. Confira se há como prender.`, sensorId: s.id });
  }
  for (let i = 0; i < sensors.length; i++)
    for (let j = i + 1; j < sensors.length; j++) {
      const a = sensors[i];
      const b = sensors[j];
      // um sensor de cor que também lê linha é uma peça só
      const same = !!a.model && a.model === b.model && a.kind !== b.kind;
      if (!same && Math.hypot(a.x - b.x, a.y - b.y) < 4 && Math.abs(a.z - b.z) < 4)
        out.push({ id: `same-${a.id}-${b.id}`, level: "warning", title: "Sensores no mesmo lugar", detail: `${a.name || "Um sensor"} e ${b.name || "outro sensor"} estão sobrepostos.`, sensorId: b.id });
    }
  return out;
}

/**
 * O robô passa pelos elementos da arena do Resgate? Medidas do manual em
 * `rules-2026.ts`. É uma conferência de tamanho, não uma vistoria oficial.
 */
export function verifyForRescue(r: RobotSpec): RobotCheck[] {
  const { width, height } = robotSize(r);
  const pw = SPECS.passage.minWidthCm * 10;
  const ph = SPECS.passage.minHeightCm * 10;
  const door = SPECS.room.doorCm * 10;
  const bump = SPECS.bump.maxHeightCm * 10;
  const low = r.chassis.clearance;
  const fit = (id: string, ok: boolean, title: string, good: string, bad: string): RobotCheck => ({ id, level: ok ? "ok" : "error", title, detail: ok ? good : bad });
  return [
    fit("passage-w", width < pw, "Largura da passagem", `${mm(width)} de largura para um vão mínimo de ${mm(pw)}.`, `${mm(width)} de largura não passa no vão mínimo de ${mm(pw)}.`),
    fit("passage-h", height < ph, "Altura da passagem", `${mm(height)} de altura para um vão mínimo de ${mm(ph)}.`, `${mm(height)} de altura não passa no vão mínimo de ${mm(ph)}.`),
    fit("door", width < door, "Porta da sala de resgate", `Entra pela porta de ${mm(door)}.`, `Não entra pela porta de ${mm(door)}.`),
    fit("bump", low > bump, "Lombada", `Vão livre de ${mm(low)} para lombadas de até ${mm(bump)}.`, `Vão livre de ${mm(low)}: a carroceria raspa em lombadas de até ${mm(bump)}.`),
    {
      id: "line-sensors",
      level: r.sensors.some((s) => s.kind === "line" || s.kind === "color") ? "ok" : "error",
      title: "Sensor para a linha",
      detail: r.sensors.some((s) => s.kind === "line" || s.kind === "color") ? "Há sensores apontados para a pista." : "Sem sensor de linha ou de cor, o robô não enxerga a pista.",
    },
  ];
}
