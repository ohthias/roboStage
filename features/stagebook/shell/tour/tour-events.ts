/** Evento que abre o tour do painel à mão (ver "Mais › Rever tour do painel"). */
export const DASHBOARD_TOUR_EVENT = "rs:dashboard-tour";

export function openDashboardTour() {
  window.dispatchEvent(new CustomEvent(DASHBOARD_TOUR_EVENT));
}
