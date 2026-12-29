"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { EllipsisVertical } from "lucide-react";
import { ButtonLink } from "@robostage/stageui";
import { isShortcutActive, navbarShortcuts, type NavContext, type NavItem } from "../nav-model";
import { ShellMenu } from "./shell-menu";
import { toolButton, toolMenuPanel } from "@/components/kit";
import { cn } from "@robostage/stageui/lib";

/** Link externo (ShowLive) abre em nova aba. */
const externalProps = (item: NavItem) => (item.external ? { target: "_blank", rel: "noopener noreferrer" } : {});

/**
 * Atalhos da navbar. Padrão: Diário, Calendário e Pastas; com tipo de conta,
 * os três mais usados por ela (ver `navbarShortcuts`). Mesmos ícones e nomes
 * da barra lateral e acendem quando a página aberta é a deles. No celular
 * viram um menu "Mais opções".
 */
export function NavShortcuts({ context }: { context?: NavContext }) {
  const pathname = usePathname();
  const shortcuts = navbarShortcuts(context ?? null);

  return (
    <>
      {shortcuts.map((item) => {
        const active = isShortcutActive(item, pathname);
        return (
          <ButtonLink
            key={item.href}
            href={item.href}
            size="sm"
            shape="square"
            flat
            tone="ghost"
            texture
            className={`hidden md:inline-flex ${active ? "bg-primary/10 text-primary" : ""}`}
            title={item.external ? `${item.label} (abre em nova aba)` : item.label}
            aria-label={item.label}
            {...externalProps(item)}
            aria-current={active ? "page" : undefined}
            iconLeft={<item.Icon size={18} strokeWidth={active ? 2.2 : 2} />}
          />
        );
      })}

      <ShellMenu
        label="Atalhos"
        className="dropdown-end shrink-0 md:hidden"
        triggerClassName={toolButton({ variant: "ghost", square: true })}
        panelClassName="mt-2"
        trigger={<EllipsisVertical size={18} />}
      >
        {(close) => (
          <ul className={cn(toolMenuPanel, "w-52")}>
            {shortcuts.map((item) => {
              const active = isShortcutActive(item, pathname);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={active ? "font-semibold text-primary" : undefined}
                    {...externalProps(item)}
                    onClick={close}
                  >
                    <item.Icon size={16} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </ShellMenu>
    </>
  );
}
