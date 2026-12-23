/* ------------------------------------------------------------------ */
/*  Regras puras de teclado (sem DOM), para testar sem navegador.      */
/* ------------------------------------------------------------------ */

export type Orientation = "horizontal" | "vertical" | "both";

/**
 * Próximo índice num grupo (abas, rádios, menu) para a tecla apertada.
 * Dá a volta nas pontas. `null` = a tecla não é deste grupo.
 */
export function nextIndex(key: string, index: number, count: number, orientation: Orientation): number | null {
  if (count < 1) return null;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  const horizontal = orientation !== "vertical";
  const vertical = orientation !== "horizontal";
  const forward = (horizontal && key === "ArrowRight") || (vertical && key === "ArrowDown");
  const back = (horizontal && key === "ArrowLeft") || (vertical && key === "ArrowUp");
  if (!forward && !back) return null;
  if (index < 0) return forward ? 0 : count - 1;
  return (index + (forward ? 1 : -1) + count) % count;
}

/**
 * tabIndex de um item em grupo com foco único (roving tabindex): o Tab entra
 * só no item escolhido e as setas (KeyboardNav) andam entre os outros. Sem
 * escolhido, o primeiro item habilitado recebe o Tab.
 */
export function rovingTabIndex(index: number, items: { active: boolean; disabled?: boolean }[]): 0 | -1 {
  const chosen = items.findIndex((i) => i.active && !i.disabled);
  const entry = chosen >= 0 ? chosen : items.findIndex((i) => !i.disabled);
  return index === entry ? 0 : -1;
}
