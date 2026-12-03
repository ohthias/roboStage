/**
 * .BUG — controladores (Bang-Bang, P, PD, PID) e simulação do laboratório
 * "Encontre o equilíbrio". Modelo cinemático idealizado: os ganhos daqui
 * não se transferem diretamente para um robô real.
 *
 * Convenção: erro positivo = linha à direita do robô.
 * u = Kp·e + Ki·∫e + Kd·de/dt; PWM esquerdo = base + u; direito = base − u.
 */
import { DEFAULT_DRIVE, PWM_MAX, motorResponse, pwmToSpeed, saturatePwm, stepPose, type DriveParams, type Pose } from "./drive";
import { clamp, closestOnPolyline, createRng, localToWorld, makePolyline, type Polyline, type Rng, type Vec } from "@/features/leagues/obr/bug/shared/lib/math";
import { estimatePosition, lineCoverage } from "./sensors";

/* ================================================================ CONTROLADOR */

export type Strategy = "bangbang" | "p" | "pd" | "pid";

export const STRATEGY_LABEL: Record<Strategy, string> = { bangbang: "Bang-Bang", p: "P", pd: "PD", pid: "PID" };

export type Gains = { kp: number; ki: number; kd: number };

export type ControllerConfig = {
  strategy: Strategy;
  gains: Gains;
  base: number;
  /** Limite do comando de cada roda (PWM). */
  limit?: number;
  /** Limite absoluto da integral (anti-windup por grampo). */
  integralLimit?: number;
  /** Constante do filtro da derivada (s). 0 desliga o filtro. */
  derivativeTau?: number;
  /** Intensidade fixa da correção no Bang-Bang (fração do PWM base). */
  bangFraction?: number;
};

export type ControllerState = {
  integral: number;
  prevError: number | null;
  derivative: number;
};

export const initialController = (): ControllerState => ({ integral: 0, prevError: null, derivative: 0 });

export type ControllerOutput = {
  u: number;
  left: number;
  right: number;
  saturated: boolean;
  state: ControllerState;
};

/**
 * Um passo do controlador. `dt` ≤ 0 não integra nem deriva (devolve só o P).
 * Anti-windup: integra só quando não está saturado ou quando o erro ajuda a
 * sair da saturação, e a integral fica limitada a ±integralLimit.
 */
export function controllerStep(error: number, dt: number, cfg: ControllerConfig, prev: ControllerState): ControllerOutput {
  const limit = cfg.limit ?? PWM_MAX;
  const { kp, ki, kd } = cfg.gains;
  const state: ControllerState = { ...prev };

  let u: number;
  if (cfg.strategy === "bangbang") {
    const mag = (cfg.bangFraction ?? 0.6) * cfg.base;
    u = Math.abs(error) < 0.15 ? 0 : Math.sign(error) * mag;
  } else {
    const useI = cfg.strategy === "pid";
    const useD = cfg.strategy === "pd" || cfg.strategy === "pid";
    const valid = dt > 0;

    if (useD && valid && prev.prevError !== null) {
      const rawD = (error - prev.prevError) / dt;
      const tau = cfg.derivativeTau ?? 0;
      const alpha = tau > 0 ? dt / (tau + dt) : 1;
      state.derivative = prev.derivative + alpha * (rawD - prev.derivative);
    } else if (!useD) {
      state.derivative = 0;
    }

    const pTerm = kp * error;
    const dTerm = useD ? kd * state.derivative : 0;

    if (useI && valid) {
      const candidate = prev.integral + error * dt;
      const iLimit = cfg.integralLimit ?? 50;
      const uTry = pTerm + ki * candidate + dTerm;
      const wouldSaturate = Math.abs(cfg.base + uTry) > limit || Math.abs(cfg.base - uTry) > limit;
      // integração condicional: não acumula se isso empurra mais para a saturação
      const pushesOut = Math.sign(error) === Math.sign(uTry);
      state.integral = wouldSaturate && pushesOut ? prev.integral : clamp(candidate, -iLimit, iLimit);
    } else if (!useI) {
      state.integral = 0;
    }

    u = pTerm + (useI ? ki * state.integral : 0) + dTerm;
    if (valid) state.prevError = error;
  }
  if (cfg.strategy === "bangbang" && dt > 0) state.prevError = error;

  const l = saturatePwm(cfg.base + u, limit);
  const r = saturatePwm(cfg.base - u, limit);
  return { u, left: l.value, right: r.value, saturated: l.saturated || r.saturated, state };
}

/* ==================================================================== PISTAS */

export type TrackId = "reta" | "suave" | "sinuosa";

export const TRACK_LABEL: Record<TrackId, string> = { reta: "Reta", suave: "Curvas suaves", sinuosa: "Sinuosa" };

function sampleTrack(fn: (s: number) => Vec, length: number, step = 1): Vec[] {
  const pts: Vec[] = [];
  for (let s = 0; s <= length; s += step) pts.push(fn(s));
  return pts;
}

/** Pistas em cm, começando na origem e seguindo para +x. */
export function buildTrack(id: TrackId): Polyline {
  switch (id) {
    case "reta":
      return makePolyline(sampleTrack((s) => ({ x: s, y: 0 }), 240, 4));
    case "suave":
      return makePolyline(sampleTrack((s) => ({ x: s, y: s < 20 ? 0 : 18 * Math.sin(((s - 20) / 90) * Math.PI) }), 290, 1));
    case "sinuosa":
      return makePolyline(
        sampleTrack(
          (s) => ({ x: s, y: s < 20 ? 0 : 11 * Math.sin(((s - 20) / 42) * Math.PI) + 3.5 * Math.sin(((s - 20) / 17) * Math.PI) }),
          280,
          0.5,
        ),
      );
  }
}

/* ================================================================= SIMULAÇÃO */

export type RobotGeometry = {
  /** Distância da barra de sensores à frente do eixo das rodas (cm). */
  sensorForward: number;
  /** Posições laterais dos sensores (cm, positiva = direita). */
  sensorLateral: number[];
  lineWidth: number;
  footprint: number;
};

export const DEFAULT_GEOMETRY: RobotGeometry = {
  sensorForward: 4.5,
  sensorLateral: [-3, -1.5, 0, 1.5, 3],
  lineWidth: 1.8,
  footprint: 0.5,
};

export type SimConfig = ControllerConfig & {
  track: TrackId;
  /** Desvio-padrão do ruído na leitura normalizada (0 = sem ruído). */
  noise: number;
  seed: number;
  drive?: DriveParams;
  geometry?: RobotGeometry;
  /** Passo fixo (s). */
  dt?: number;
  /** Tempo máximo de prova (s). */
  maxTime?: number;
  /** Tempo máximo de busca após perder a linha (s). */
  recoveryTimeout?: number;
  /** PWM das rodas durante a busca. */
  recoveryPwm?: number;
  /** Faixa aceitável de erro (cm) para "tempo fora da faixa". */
  band?: number;
};

export type RobotMode = "following" | "recovering" | "finished" | "stopped" | "timeout";

export const MODE_LABEL: Record<RobotMode, string> = {
  following: "Seguindo a linha",
  recovering: "Buscando a linha",
  finished: "Percurso concluído",
  stopped: "Parado após o limite de recuperação",
  timeout: "Tempo esgotado",
};

export type SimMetrics = {
  samples: number;
  sumAbsError: number;
  maxAbsError: number;
  timeOutOfBand: number;
  saturatedTime: number;
};

export type SimState = {
  t: number;
  pose: Pose;
  mode: RobotMode;
  controller: ControllerState;
  /** Erro estimado (cm) ou null quando a linha está perdida. */
  error: number | null;
  lastError: number;
  sensorValues: number[];
  left: number;
  right: number;
  /** Velocidade atual de cada roda (cm/s), com o atraso do motor. */
  vLeft: number;
  vRight: number;
  saturated: boolean;
  recoveryTime: number;
  progress: number;
  metrics: SimMetrics;
  rng: Rng;
};

export const DEFAULT_SIM_DT = 1 / 120;

/** Pose inicial: um pouco deslocada e torta, para o controlador ter o que corrigir. */
export const START_OFFSET = { lateral: 1.2, heading: 0.12 };

export function initialSim(cfg: SimConfig, track: Polyline = buildTrack(cfg.track)): SimState {
  const a = track.points[0];
  const b = track.points[1];
  const theta = Math.atan2(b.y - a.y, b.x - a.x);
  return {
    t: 0,
    // deslocada para a esquerda: a linha começa à direita (erro positivo)
    pose: { x: a.x - START_OFFSET.lateral * Math.sin(theta), y: a.y + START_OFFSET.lateral * Math.cos(theta), theta: theta - START_OFFSET.heading },
    mode: "following",
    controller: initialController(),
    error: 0,
    lastError: 0,
    sensorValues: (cfg.geometry ?? DEFAULT_GEOMETRY).sensorLateral.map((p) => (p === 0 ? 1 : 0)),
    left: 0,
    right: 0,
    vLeft: 0,
    vRight: 0,
    saturated: false,
    recoveryTime: 0,
    progress: 0,
    metrics: { samples: 0, sumAbsError: 0, maxAbsError: 0, timeOutOfBand: 0, saturatedTime: 0 },
    rng: createRng(cfg.seed),
  };
}

/** Leitura normalizada de cada sensor (0 branco … 1 preto) para uma pose. */
export function readSensors(pose: Pose, track: Polyline, geo: RobotGeometry, noise: number, rng?: Rng) {
  return geo.sensorLateral.map((lat) => {
    const p = localToWorld(pose, geo.sensorForward, lat);
    const d = closestOnPolyline(track, p).distance;
    const v = lineCoverage(d, geo.lineWidth, geo.footprint);
    return noise > 0 && rng ? clamp(v + rng.gaussian() * noise, 0, 1) : v;
  });
}

const isDone = (m: RobotMode) => m === "finished" || m === "stopped" || m === "timeout";

/** Avança a simulação em um passo fixo. Função pura: devolve um novo estado. */
export function stepSim(state: SimState, cfg: SimConfig, track: Polyline): SimState {
  if (isDone(state.mode)) return state;
  const dt = cfg.dt ?? DEFAULT_SIM_DT;
  if (!(dt > 0)) return state;
  const geo = cfg.geometry ?? DEFAULT_GEOMETRY;
  const drive = cfg.drive ?? DEFAULT_DRIVE;
  const band = cfg.band ?? 1.5;

  const values = readSensors(state.pose, track, geo, cfg.noise, state.rng);
  const est = estimatePosition(values, geo.sensorLateral);

  let mode: RobotMode = state.mode;
  let { controller, lastError, recoveryTime } = state;
  let left: number;
  let right: number;
  let saturated = false;
  let error: number | null = null;

  if (est.state === "ok") {
    error = est.position;
    if (mode === "recovering") {
      // reencontrou: limpa a memória do controlador para não "chutar"
      mode = "following";
      controller = initialController();
      recoveryTime = 0;
    }
    const out = controllerStep(error, dt, cfg, controller);
    controller = out.state;
    left = out.left;
    right = out.right;
    saturated = out.saturated;
    lastError = error;
  } else {
    // linha perdida: interrompe o PID e gira para o lado do último erro
    mode = "recovering";
    recoveryTime += dt;
    const spin = cfg.recoveryPwm ?? 90;
    const dir = lastError >= 0 ? 1 : -1;
    left = dir * spin;
    right = -dir * spin;
    if (recoveryTime >= (cfg.recoveryTimeout ?? 2.5)) {
      mode = "stopped";
      left = 0;
      right = 0;
    }
  }

  const vLeft = motorResponse(state.vLeft, pwmToSpeed(left, drive), dt, drive.motorTau);
  const vRight = motorResponse(state.vRight, pwmToSpeed(right, drive), dt, drive.motorTau);
  const pose = stepPose(state.pose, vLeft, vRight, dt, drive.wheelBase);
  const t = state.t + dt;
  const near = closestOnPolyline(track, localToWorld(pose, geo.sensorForward, 0));
  const progress = Math.max(state.progress, near.distance < 6 ? near.along / track.length : state.progress);

  const m = { ...state.metrics };
  m.samples += 1;
  const absErr = error === null ? geo.sensorLateral[geo.sensorLateral.length - 1] : Math.abs(error);
  m.sumAbsError += absErr;
  m.maxAbsError = Math.max(m.maxAbsError, absErr);
  if (error === null || Math.abs(error) > band) m.timeOutOfBand += dt;
  if (saturated) m.saturatedTime += dt;

  if (mode !== "stopped") {
    if (progress >= 0.985) mode = "finished";
    else if (t >= (cfg.maxTime ?? 30)) mode = "timeout";
  }
  if (isDone(mode)) {
    left = 0;
    right = 0;
  }

  return { ...state, t, pose, mode, controller, error, lastError, sensorValues: values, left, right, vLeft, vRight, saturated, recoveryTime, progress, metrics: m };
}

/** Roda até terminar (ou até `maxSteps`): usado nos testes e nas comparações. */
export function runSim(cfg: SimConfig, maxSteps = 20000) {
  const track = buildTrack(cfg.track);
  let s = initialSim(cfg, track);
  const trail: Vec[] = [];
  for (let i = 0; i < maxSteps && !isDone(s.mode); i++) {
    s = stepSim(s, cfg, track);
    if (i % 6 === 0) trail.push({ x: s.pose.x, y: s.pose.y });
  }
  return { state: s, trail, track };
}

export function meanAbsError(m: SimMetrics) {
  return m.samples ? m.sumAbsError / m.samples : 0;
}

export function simDone(s: SimState) {
  return isDone(s.mode);
}
