"use client";

import { usePathname } from "next/navigation";
import { ToolNav } from "@/components/kit/ToolPage";

const BASE = "/dashboard/engrena";
const SECTIONS = [
  { href: `${BASE}/projetos`, label: "Projetos" },
  { href: `${BASE}/tarefas`, label: "Minhas tarefas" },
  { href: `${BASE}/ciclos`, label: "Ciclos" },
  { href: `${BASE}/decisoes`, label: "Decisões" },
  { href: `${BASE}/rastro`, label: "Rastro" },
  { href: `${BASE}/trama`, label: "Trama" },
  { href: `${BASE}/acervo`, label: "Acervo" },
];

/** Seções do Engrena, no cabeçalho de cada uma. */
export function EngrenaNav() {
  const pathname = usePathname();
  return <ToolNav label="Seções do Engrena" items={SECTIONS.map((s) => ({ ...s, active: pathname === s.href }))} />;
}
