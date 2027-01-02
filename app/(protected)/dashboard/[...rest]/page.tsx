import { notFound } from "next/navigation";

/**
 * Qualquer /dashboard/... sem página cai aqui e vira o 404 do painel
 * (dashboard/not-found.tsx), com a barra lateral, em vez do 404 do site.
 * Rotas que existem têm prioridade sobre este catch-all.
 */
export default function DashboardCatchAll() {
  notFound();
}
