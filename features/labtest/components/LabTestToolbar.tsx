"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { kit } from "@/components/stage/tool/kit-classes";
import { Kbd } from "@/components/stage/core/Typography";
import { useHotkey } from "@/features/labtest/hooks/useHotkey";
import { LabTestTabs } from "./LabTestTabs";

/** Ações do cabeçalho: áreas do LabTest e criar teste (atalho N). */
export function LabTestToolbar({ counts }: { counts?: { geral?: number; competitivo?: number } }) {
  const router = useRouter();
  useHotkey("n", () => router.push("/dashboard/labtest/new"));

  return (
    <div className="flex flex-wrap items-center gap-2">
      <LabTestTabs active="geral" counts={counts} />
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
