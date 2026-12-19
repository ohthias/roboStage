"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { findActiveNav, type NavContext } from "../nav-model";

/**
 * Onde a pessoa está, na navbar: espaço › seção › página. Usa o mesmo mapa da
 * barra lateral, então o que acende lá é o que aparece aqui. Em subpáginas
 * (um quadro, um documento) a página vira link de volta para a lista.
 */
export function NavBreadcrumb({
  spaceLabel,
  activeTeamId,
  context,
}: {
  spaceLabel: string;
  activeTeamId: string | null;
  context?: NavContext;
}) {
  const pathname = usePathname();
  const query = useSearchParams();
  const active = findActiveNav(pathname, query, context ?? activeTeamId);
  const item = active?.item;
  const atItemRoot = item ? pathname === item.href.split("?")[0] : false;

  return (
    <nav aria-label="Você está em" className="hidden min-w-0 lg:block">
      <ol className="flex min-w-0 items-center gap-1 text-xs">
        <li className="shrink-0 truncate font-medium text-base-content/55">{spaceLabel}</li>
        {active?.group && (
          <li className="flex shrink-0 items-center gap-1 text-base-content/45">
            <ChevronRight className="size-3" aria-hidden="true" />
            <span>{active.group.label}</span>
          </li>
        )}
        {item && (
          <li className="flex min-w-0 items-center gap-1">
            <ChevronRight className="size-3 shrink-0 text-base-content/35" aria-hidden="true" />
            {atItemRoot ? (
              <span aria-current="page" className="flex min-w-0 items-center gap-1.5 font-semibold text-base-content">
                <item.Icon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
            ) : (
              <Link
                href={item.href}
                className="flex min-w-0 items-center gap-1.5 rounded font-medium text-base-content/75 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <item.Icon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            )}
          </li>
        )}
      </ol>
    </nav>
  );
}
