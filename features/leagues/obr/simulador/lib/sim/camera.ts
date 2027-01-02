/**
 * Imagem da câmera do robô, pequena e já separada por cor: é o que um programa de
 * visão teria depois de tratar a foto. Os números de 0 a 4 são os de `COLORS`.
 */
import { COLORS, VICTIMS } from "../lang/api";

export const CAMERA_W = 48;
export const CAMERA_H = 32;
/** quadros da câmera, ms */
export const CAMERA_MS = 33;
export const SEEN = { off: 5, wall: 6, alive: 7, dead: 8, far: 9 } as const;
export type CameraImage = Uint8Array;
export const blank = (): CameraImage => new Uint8Array(CAMERA_W * CAMERA_H).fill(SEEN.far);

/** cor de cada código, para mostrar na tela */
export const SEEN_COLOR = ["#f3efe4", "#15161a", "#16a34a", "#dc2626", "#c9d2dc", "#6b5a45", "#b4532a", "#cfd8e3", "#33363d", "#9db4c8"];

const middle = (img: CameraImage, code: number, from = 0): { x: number; n: number } => {
  let sum = 0;
  let n = 0;
  for (let i = from * CAMERA_W; i < img.length; i++)
    if (img[i] === code) {
      sum += i % CAMERA_W;
      n++;
    }
  return { n, x: n ? (((sum / n + 0.5) / CAMERA_W) * 2 - 1) * 100 : 0 };
};

/** posição da linha na parte de baixo da imagem, onde ela está perto */
export const lineAt = (img: CameraImage) => {
  const m = middle(img, COLORS.PRETO, Math.round(CAMERA_H * 0.35));
  return m.n >= 4 ? m.x : 0;
};
export const share = (img: CameraImage, color: number) => (color >= 0 && color <= 4 ? (middle(img, color).n / img.length) * 100 : 0);

/** a vítima que ocupa mais pontos */
export function victimIn(img: CameraImage): { kind: number; x: number } {
  const [a, d] = [middle(img, SEEN.alive), middle(img, SEEN.dead)];
  const best = a.n >= d.n ? a : d;
  return best.n < 2 ? { kind: VICTIMS.NENHUMA, x: 0 } : { kind: best === a ? VICTIMS.VIVA : VICTIMS.MORTA, x: best.x };
}
