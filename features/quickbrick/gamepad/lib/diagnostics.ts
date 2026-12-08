/**
 * Contas do diagnóstico: deadzone virtual, estatísticas dos analógicos e
 * classificação em linguagem cuidadosa. Nunca diz que o controle está com
 * defeito — só "possível desvio" ou "verificação recomendada".
 */

export type Vec2 = { x: number; y: number };

/**
 * Deadzone radial com reescala: abaixo do raio vira zero; acima, o curso
 * restante volta a ir de 0 a 1 (sem "degrau" na borda da zona morta).
 */
export function applyDeadzone(v: Vec2, dz: number): Vec2 {
  const mag = Math.hypot(v.x, v.y);
  if (dz <= 0) return { x: clamp1(v.x), y: clamp1(v.y) };
  if (mag <= dz) return { x: 0, y: 0 };
  const scaled = Math.min(1, (mag - dz) / (1 - dz));
  return { x: (v.x / mag) * scaled, y: (v.y / mag) * scaled };
}

/** Deadzone de um eixo só (gatilhos). */
export const applyDeadzone1 = (v: number, dz: number) => (Math.abs(v) <= dz ? 0 : Math.sign(v) * Math.min(1, (Math.abs(v) - dz) / (1 - dz)));

const clamp1 = (n: number) => Math.max(-1, Math.min(1, n));

export const SECTORS = 16;

export type StickStats = {
  samples: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  /** maior deslocamento já visto em cada setor angular */
  reach: number[];
  maxMag: number;
};

export const emptyStickStats = (): StickStats => ({ samples: 0, minX: 0, maxX: 0, minY: 0, maxY: 0, reach: Array(SECTORS).fill(0), maxMag: 0 });

export function addStickSample(s: StickStats, v: Vec2): StickStats {
  const mag = Math.min(1.5, Math.hypot(v.x, v.y));
  const reach = s.reach.slice();
  if (mag > 0.05) {
    const a = (Math.atan2(v.y, v.x) + Math.PI * 2) % (Math.PI * 2);
    const i = Math.floor((a / (Math.PI * 2)) * SECTORS) % SECTORS;
    reach[i] = Math.max(reach[i], mag);
  }
  return {
    samples: s.samples + 1,
    minX: Math.min(s.minX, v.x),
    maxX: Math.max(s.maxX, v.x),
    minY: Math.min(s.minY, v.y),
    maxY: Math.max(s.maxY, v.y),
    reach,
    maxMag: Math.max(s.maxMag, mag),
  };
}

/** Cobertura do círculo (0–1): média do alcance por setor. */
export const coverage = (s: StickStats) => s.reach.reduce((n, r) => n + Math.min(1, r), 0) / SECTORS;

export type RestReading = { x: number; y: number; magnitude: number; jitter: number; samples: number };

export function restFromSamples(samples: Vec2[]): RestReading | null {
  if (samples.length < 5) return null;
  const x = samples.reduce((n, v) => n + v.x, 0) / samples.length;
  const y = samples.reduce((n, v) => n + v.y, 0) / samples.length;
  const jitter = Math.max(...samples.map((v) => Math.hypot(v.x - x, v.y - y)));
  return { x, y, magnitude: Math.hypot(x, y), jitter, samples: samples.length };
}

export type Indicator = { level: "ok" | "info" | "warn"; text: string };

/** Leitura do repouso → indicador. Limiares conservadores. */
export function restIndicator(r: RestReading | null, deadzone: number): Indicator {
  if (!r) return { level: "info", text: "Solte o analógico e meça o repouso." };
  if (r.magnitude >= 0.12) return { level: "warn", text: `Verificação recomendada: em repouso o analógico marca ${Math.round(r.magnitude * 100)}% fora do centro.` };
  if (r.magnitude >= 0.04 || r.jitter >= 0.05) {
    const covered = r.magnitude + r.jitter <= deadzone;
    return {
      level: covered ? "info" : "warn",
      text: covered
        ? `Possível desvio de ${Math.round(r.magnitude * 100)}%, coberto pela deadzone de ${Math.round(deadzone * 100)}%.`
        : `Possível desvio: ${Math.round(r.magnitude * 100)}% fora do centro em repouso. Uma deadzone maior que ${Math.ceil((r.magnitude + r.jitter) * 100)}% esconderia o desvio.`,
    };
  }
  return { level: "ok", text: "Centro estável em repouso." };
}

export function reachIndicator(s: StickStats): Indicator {
  if (s.maxMag < 0.5) return { level: "info", text: "Gire o analógico em círculos, até a borda, para medir o alcance." };
  const c = coverage(s);
  if (c >= 0.9) return { level: "ok", text: `Alcance observado: ${Math.round(c * 100)}% do círculo.` };
  return { level: c >= 0.7 ? "info" : "warn", text: `Alcance observado: ${Math.round(c * 100)}% do círculo. Continue girando; se não passar disso, verificação recomendada.` };
}

export function triggerIndicator(maxSeen: number, everPressed: boolean): Indicator {
  if (!everPressed && maxSeen < 0.05) return { level: "info", text: "Acionamento não registrado." };
  if (maxSeen >= 0.95) return { level: "ok", text: "Curso completo registrado." };
  return { level: "warn", text: `Curso máximo de ${Math.round(maxSeen * 100)}%. Aperte até o fim; se não chegar a 100%, verificação recomendada.` };
}
