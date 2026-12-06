"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { IconButton, ToolButton } from "@/components/stage/tool/Tool";
import { listHref, type ListParams } from "@/features/labtest/lib/list-filters";

/** Paginação da lista (mantém filtros e visualização na URL). */
export function LabTestPager({ page, total, params }: { page: number; total: number; params: ListParams }) {
  const router = useRouter();
  if (total <= 1) return null;
  const go = (p: number) => router.push(listHref(params, { pagina: p === 1 ? undefined : String(p) }));
  return (
    <nav aria-label="Páginas" className="mt-6 flex items-center justify-center gap-1">
      <IconButton label="Página anterior" icon={<ChevronLeft />} variant="outline" disabled={page <= 1} onClick={() => go(page - 1)} />
      {Array.from({ length: total }, (_, i) => i + 1).map((p) => (
        <ToolButton
          key={p}
          variant={p === page ? "primary" : "ghost"}
          aria-current={p === page ? "page" : undefined}
          className="min-w-8 tabular-nums"
          onClick={() => go(p)}
        >
          {p}
        </ToolButton>
      ))}
      <IconButton label="Próxima página" icon={<ChevronRight />} variant="outline" disabled={page >= total} onClick={() => go(page + 1)} />
    </nav>
  );
}
