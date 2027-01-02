import { ToolNav } from "@/components/kit/ToolPage";

type Tab = "geral" | "competitivo" | "anatix";
const TABS: { id: Tab; href: string; label: string }[] = [
  { id: "geral", href: "/dashboard/labtest", label: "Testes" },
  { id: "competitivo", href: "/dashboard/labtest/competitivo", label: "Competitivo" },
  { id: "anatix", href: "/dashboard/labtest/anatix", label: "Anatix" },
];

/** Seções do LabTest: todos os testes, os protocolos por competição e a telemetria. */
export function LabTestTabs({ active, counts }: { active: Tab; counts?: Partial<Record<Tab, number>> }) {
  return <ToolNav label="Seções do LabTest" items={TABS.map((t) => ({ href: t.href, label: t.label, active: t.id === active, count: counts?.[t.id] }))} />;
}
