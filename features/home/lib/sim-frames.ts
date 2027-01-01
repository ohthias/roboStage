/**
 * Uma corrida do Simulador da OBR (pista "Primeira pista", programa de exemplo)
 * em 65 quadros, para a cena dirigida pela rolagem em `SimulatorScroll`.
 * 1246 × 798, WebP, em public/images/telas/simulador-obr.
 */
export const SIM_FRAMES = 65;
export const simFrame = (i: number) => `/images/telas/simulador-obr/${String(i).padStart(2, "0")}.webp`;
