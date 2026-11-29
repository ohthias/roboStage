"use client";

import { Home, Radio } from "lucide-react";
import { useRouter } from "next/navigation";
import { Segmented } from "@/components/stage/tool/Tool";

type Tab = "geral" | "anatix";
const HREF: Record<Tab, string> = {
  geral: "/dashboard/labtest",
  anatix: "/dashboard/labtest/anatix",
};

/** Abas do LabTest: testes gerais e laboratórios Anatix (telemetria ao vivo). */
export function LabTestTabs({
  active,
  counts,
}: {
  active: Tab;
  counts?: Partial<Record<Tab, number>>;
}) {
  const router = useRouter();
  return (
    <Segmented
      label="Modo"
      value={active}
      onChange={(v) => {
        const tab = v === "anatix" ? "anatix" : "geral";
        router.push(HREF[tab], { scroll: false });
      }}
      options={[
        {
          value: "geral",
          icon: (
            <span className="inline-flex items-center gap-1">
              <Home size={14} />
              Geral
              {counts?.geral != null ? ` (${counts.geral})` : ""}
            </span>
          ),
          title: "Geral",
        },
        {
          value: "anatix",
          icon: (
            <span className="inline-flex items-center gap-1">
              <Radio size={14} />
              Anatix
              {counts?.anatix != null ? ` (${counts.anatix})` : ""}
            </span>
          ),
          title: "Anatix",
        },
      ]}
    />
  );
}
