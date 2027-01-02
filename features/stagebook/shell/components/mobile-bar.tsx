"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { LayoutGrid } from "lucide-react";
import { cn } from "@robostage/stageui/lib";
import { HOME_LINK, TOOLS_LINK, findActiveNav, handTools, navGroups, type NavContext, type NavItem } from "../nav-model";

/** Nomes que não cabem embaixo de um ícone. */
const SHORT: Record<string, string> = { "Minhas tarefas": "Tarefas", "Ligas e competições": "Ligas", "Eventos de robótica": "Eventos", "Banco de questões": "Questões", "Diário de bordo": "Diário" };

/**
 * Barra de baixo do celular: a bancada, as três primeiras ferramentas à mão e
 * todas as outras. Só aparece nas páginas de lista. Num editor, num round ou
 * num formulário a tela é do trabalho, e várias delas já têm botões embaixo.
 */
export function MobileBar({ context }: { context: NavContext }) {
  const pathname = usePathname();
  const active = findActiveNav(pathname, useSearchParams(), context)?.item.href;
  const isList = [HOME_LINK, TOOLS_LINK, ...navGroups(context).flatMap((g) => g.items)].some((i) => i.href === pathname);
  if (!isList) return null;

  const tools: NavItem[] = handTools(context).filter((i) => !i.external && i.href.startsWith("/dashboard")).slice(0, 3);
  const items = [HOME_LINK, ...tools, { ...TOOLS_LINK, label: "Ferramentas", Icon: LayoutGrid }];
  return (
    <nav aria-label="Atalhos do celular" className="dash-mobile-bar border-t border-base-300 bg-base-100 lg:hidden" data-tour="mobile-bar">
      <ul className="mx-auto flex h-14 max-w-lg">
        {items.map(({ href, label, Icon }) => (
          <li key={href} className="min-w-0 flex-1">
            <Link
              href={href}
              aria-current={href === active ? "page" : undefined}
              className={cn(
                "flex h-full flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                href === active ? "font-bold text-primary" : "text-base-content/75",
              )}
            >
              <Icon className="size-5" strokeWidth={href === active ? 2.3 : 1.8} aria-hidden="true" />
              <span className="w-full truncate text-center">{SHORT[label] ?? label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
