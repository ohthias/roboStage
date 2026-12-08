"use client";

import { ThemeToggle } from "@/components/stage/layout/Navbar";

/**
 * Adaptador: o alternador agora é o `ThemeToggle` da Stage UI.
 * Mantém a escolha no sessionStorage (chave "theme"), como antes, para não
 * mudar o comportamento do dashboard nem das páginas públicas.
 */
export function ThemeController({ className }: { className?: string }) {
  return <ThemeToggle storage="session" storageKey="theme" className={className} />;
}
