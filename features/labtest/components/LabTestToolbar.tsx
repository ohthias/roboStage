"use client";

import { Grid2X2, Home, List, Plus, Radio } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Segmented } from "@/components/stage/tool/Tool";
import { kit } from "@/components/stage/tool/kit-classes";
import { Kbd } from "@/components/stage/core/Typography";
import { listHref, type ListParams } from "@/features/labtest/lib/list-filters";
import { useHotkey } from "@/features/labtest/hooks/useHotkey";
import { LabTestTabs } from "./LabTestTabs";

/** Troca lista/grade (mantém os filtros) e cria teste — atalho N. */
export function LabTestToolbar({
  viewMode,
  params,
}: {
  viewMode: "grid" | "list";
  /** Parâmetros atuais da lista — trocar a visualização mantém os filtros. */
  params: ListParams;
}) {
  const router = useRouter();
  useHotkey("n", () => router.push("/dashboard/labtest/new"));

  return (
    <div className="flex items-center gap-2">
      <Segmented
        label="Modo de visualização"
        value={viewMode}
        onChange={(v) => router.replace(listHref(params, { visualizacao: v, pagina: undefined }), { scroll: false })}
        options={[
          { value: "list", icon: <List />, title: "Lista" },
          { value: "grid", icon: <Grid2X2 />, title: "Grade" },
        ]}
      />
      <LabTestTabs active={viewMode === "grid" ? "geral" : "geral"} />
      <Link href="/dashboard/labtest/new" className={`${kit.btn} ${kit.sm} ${kit.primary} rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm`}>
        <Plus />
        Novo teste
        <span className="ml-1 hidden opacity-80 sm:inline [&_kbd]:border-white/40 [&_kbd]:bg-white/15 [&_kbd]:text-current">
          <Kbd>N</Kbd>
        </span>
      </Link>
    </div>
  );
}
