/**
 * .BUG — cinemática de tração diferencial (modelo idealizado).
 *
 * Hipótese simplificada exibida na página: a velocidade da roda é
 * proporcional ao comando, v = PWM/255 · vMax. PWM é comando, não velocidade
 * medida; carga, bateria e atrito mudam a relação no robô real.
 */
import { clamp, wrapAngle } from "@/features/leagues/obr/bug/shared/lib/math";

export type Pose = { x: number; y: number; theta: number };

export type DriveParams = {
  /** Distância entre as rodas, em cm. */
  wheelBase: number;
  /** Velocidade da roda com PWM 255, em cm/s. */
  vMax: number;
  /** Constante de tempo do motor (s): a roda não muda de velocidade na hora. 0 = instantâneo. */
  motorTau?: number;
};

export const DEFAULT_DRIVE: DriveParams = { wheelBase: 12, vMax: 40, motorTau: 0.2 };

/** Resposta de 1ª ordem da roda: aproxima `current` de `target` com constante `tau`. */
export function motorResponse(current: number, target: number, dt: number, tau = 0) {
  if (!(dt > 0)) return current;
  if (!(tau > 0)) return target;
  return current + (target - current) * (1 - Math.exp(-dt / tau));
}

export const PWM_MAX = 255;

/** Satura um comando PWM em −255…255 e informa se cortou. */
export function saturatePwm(pwm: number, limit = PWM_MAX) {
  const value = clamp(pwm, -limit, limit);
  return { value, saturated: value !== pwm };
}

/** PWM (−255…255) → velocidade da roda (cm/s), pela hipótese linear. */
export function pwmToSpeed(pwm: number, params: DriveParams = DEFAULT_DRIVE) {
  return (clamp(pwm, -PWM_MAX, PWM_MAX) / PWM_MAX) * params.vMax;
}

/** v = (vR + vL)/2 e ω = (vR − vL)/B (ω > 0 gira para a esquerda). */
export function bodyVelocity(vLeft: number, vRight: number, wheelBase: number) {
  return { v: (vRight + vLeft) / 2, omega: wheelBase > 0 ? (vRight - vLeft) / wheelBase : 0 };
}

/**
 * Integra um passo. Usa o arco exato quando ω ≠ 0 (mais estável que Euler).
 * dt ≤ 0 devolve a pose sem mudança.
 */
export function stepPose(pose: Pose, vLeft: number, vRight: number, dt: number, wheelBase: number): Pose {
  if (!(dt > 0)) return pose;
  const { v, omega } = bodyVelocity(vLeft, vRight, wheelBase);
  if (Math.abs(omega) < 1e-9) {
    return { x: pose.x + v * Math.cos(pose.theta) * dt, y: pose.y + v * Math.sin(pose.theta) * dt, theta: pose.theta };
  }
  const theta = pose.theta + omega * dt;
  const r = v / omega;
  return {
    x: pose.x + r * (Math.sin(theta) - Math.sin(pose.theta)),
    y: pose.y - r * (Math.cos(theta) - Math.cos(pose.theta)),
    theta: wrapAngle(theta),
  };
}

/** Trajetória prevista com PWMs constantes (laboratório "Mova seu robô"). */
export function predictTrajectory(
  leftPwm: number,
  rightPwm: number,
  seconds: number,
  params: DriveParams = DEFAULT_DRIVE,
  dt = 1 / 60,
  start: Pose = { x: 0, y: 0, theta: Math.PI / 2 },
): Pose[] {
  const vl = pwmToSpeed(leftPwm, params);
  const vr = pwmToSpeed(rightPwm, params);
  const out: Pose[] = [start];
  let p = start;
  const steps = Math.max(0, Math.round(seconds / dt));
  for (let i = 0; i < steps; i++) {
    p = stepPose(p, vl, vr, dt, params.wheelBase);
    out.push(p);
  }
  return out;
}

export type MotionKind = "parado" | "frente" | "re" | "re-curva" | "curva-esquerda" | "curva-direita" | "giro-esquerda" | "giro-direita";

/** Descrição do movimento para o leitor de tela e a legenda do laboratório. */
export function describeMotion(leftPwm: number, rightPwm: number): MotionKind {
  if (leftPwm === 0 && rightPwm === 0) return "parado";
  if (leftPwm === rightPwm) return leftPwm > 0 ? "frente" : "re";
  if (leftPwm === -rightPwm) return rightPwm > leftPwm ? "giro-esquerda" : "giro-direita";
  if (leftPwm <= 0 && rightPwm <= 0) return "re-curva";
  return rightPwm > leftPwm ? "curva-esquerda" : "curva-direita";
}

export const MOTION_LABEL: Record<MotionKind, string> = {
  parado: "Parado",
  frente: "Avança em linha reta",
  re: "Recua em linha reta",
  "re-curva": "Recua fazendo uma curva",
  "curva-esquerda": "Curva à esquerda",
  "curva-direita": "Curva à direita",
  "giro-esquerda": "Gira sobre o eixo central, para a esquerda",
  "giro-direita": "Gira sobre o eixo central, para a direita",
};
