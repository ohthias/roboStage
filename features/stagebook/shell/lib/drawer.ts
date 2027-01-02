/**
 * Menu lateral do /dashboard. O estado é o checkbox do `drawer` do daisyUI:
 * no desktop, marcado = barra expandida; no celular, marcado = menu aberto por
 * cima. Mudar por aqui avisa quem observa (`change`), para o aria-expanded dos
 * botões nunca ficar atrasado.
 */
export const DRAWER_ID = "lt-drawer";
export const SIDEBAR_ID = "lt-sidebar";
export const DESKTOP_QUERY = "(min-width: 1024px)"; // breakpoint lg

export const drawerInput = () =>
  typeof document === "undefined" ? null : (document.getElementById(DRAWER_ID) as HTMLInputElement | null);

export function setDrawer(open: boolean) {
  const input = drawerInput();
  if (!input || input.checked === open) return;
  input.checked = open;
  input.dispatchEvent(new Event("change"));
}

export function subscribeDrawer(cb: () => void) {
  const input = drawerInput();
  const query = window.matchMedia(DESKTOP_QUERY);
  input?.addEventListener("change", cb);
  query.addEventListener("change", cb);
  return () => {
    input?.removeEventListener("change", cb);
    query.removeEventListener("change", cb);
  };
}
