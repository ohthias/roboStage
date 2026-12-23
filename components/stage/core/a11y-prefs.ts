/* ------------------------------------------------------------------ */
/*  Preferências de acessibilidade deste navegador.                    */
/*                                                                     */
/*  · Movimento  → <html data-motion="full|off"> (sem atributo = segue */
/*    o "reduzir movimento" do sistema; ver core/Motion.tsx)           */
/*  · Contraste  → <html data-contrast="more"> (sem atributo = segue o */
/*    "aumentar contraste" do sistema; ver stage.css)                  */
/*  · Atalhos de uma tecla (WCAG 2.1.4: precisam poder ser desligados) */
/*                                                                     */
/*  Sem "use client" e sem imports: o script de boot é uma string,     */
/*  segura para o layout de servidor (app/layout.tsx).                 */
/* ------------------------------------------------------------------ */

export const MOTION_STORAGE_KEY = "stage:motion";
export const CONTRAST_STORAGE_KEY = "stage:contrast";
export const SHORTCUTS_STORAGE_KEY = "stage:shortcuts";

export type MotionPreference = "auto" | "off" | "full";
export type ContrastPreference = "auto" | "more";

/** Roda no <head>, antes da 1ª pintura: nada anima antes de a escolha valer. */
export const A11Y_BOOT_SCRIPT = `(function(){try{var d=document.documentElement,m=localStorage.getItem("${MOTION_STORAGE_KEY}"),c=localStorage.getItem("${CONTRAST_STORAGE_KEY}");if(m==="off"||m==="full")d.setAttribute("data-motion",m);if(c==="more")d.setAttribute("data-contrast",c)}catch(e){}})();`;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* modo privado: vale só nesta página */
  }
}

export function getMotionPreference(): MotionPreference {
  const v = read(MOTION_STORAGE_KEY);
  return v === "off" || v === "full" ? v : "auto";
}

export function setMotionPreference(pref: MotionPreference) {
  write(MOTION_STORAGE_KEY, pref === "auto" ? null : pref);
  if (pref === "auto") delete document.documentElement.dataset.motion;
  else document.documentElement.dataset.motion = pref;
}

export function getContrastPreference(): ContrastPreference {
  return read(CONTRAST_STORAGE_KEY) === "more" ? "more" : "auto";
}

export function setContrastPreference(pref: ContrastPreference) {
  write(CONTRAST_STORAGE_KEY, pref === "auto" ? null : pref);
  if (pref === "auto") delete document.documentElement.dataset.contrast;
  else document.documentElement.dataset.contrast = pref;
}

/** Atalhos de uma tecla ("?", "G" + letra). Ligados até a pessoa desligar. */
export function areShortcutsEnabled() {
  return read(SHORTCUTS_STORAGE_KEY) !== "off";
}

export function setShortcutsEnabled(on: boolean) {
  write(SHORTCUTS_STORAGE_KEY, on ? null : "off");
}
