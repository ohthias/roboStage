// Abas de status da lista, com a contagem de cada uma (respeitando os
// demais filtros). São links: dá para abrir em outra aba e voltar.

import Link from "next/link";
import { STATUS_META, type StatusKey } from "@/features/labtest/lib/catalog";

export function StatusTabs({
  active,
  counts,
  total,
  hrefFor,
}: {
  active: StatusKey | null;
  counts: Record<StatusKey, number>;
  total: number;
  hrefFor: (status: StatusKey | null) => string;
}) {
  const tabs: { key: StatusKey | null; label: string; count: number }[] = [
    { key: null, label: "Todos", count: total },
    ...(Object.keys(STATUS_META) as StatusKey[])
      // Status sem nenhum teste só aparece se estiver selecionado.
      .filter((key) => counts[key] > 0 || active === key)
      .map((key) => ({ key, label: STATUS_META[key].label, count: counts[key] })),
  ];
  return (
    <nav aria-label="Filtrar por status" className="-mx-1 overflow-x-auto px-1">
      <ul className="flex min-w-max gap-5 border-b border-base-300">
        {tabs.map((tab) => {
          const on = tab.key === active;
          return (
            <li key={tab.key ?? "all"}>
              <Link
                href={hrefFor(tab.key)}
                scroll={false}
                aria-current={on ? "page" : undefined}
                className={`-mb-px inline-flex h-10 items-center gap-1.5 border-b-2 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                  on ? "border-primary text-base-content" : "border-transparent text-base-content/55 hover:text-base-content"
                }`}
              >
                {tab.label}
                <span className={`rounded px-1.5 font-mono text-[10px] ${on ? "bg-primary/10 text-primary" : "bg-base-200"}`}>
                  {tab.count}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
