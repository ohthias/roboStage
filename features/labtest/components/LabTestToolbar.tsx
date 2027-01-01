"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Kbd } from "@robostage/stageui/core/Typography";
import { toolButton } from "@/components/kit";
import { useHotkey } from "@/features/labtest/hooks/useHotkey";

/** Criar teste (atalho N). */
export function LabTestToolbar() {
  const router = useRouter();
  useHotkey("n", () => router.push("/dashboard/labtest/new"));
  return (
    <Link href="/dashboard/labtest/new" className={toolButton({ variant: "primary", size: "md" })}>
      <Plus /> Novo teste
      <span className="ml-1 hidden sm:inline [&_kbd]:border-current/50 [&_kbd]:bg-transparent [&_kbd]:text-current">
        <Kbd>N</Kbd>
      </span>
    </Link>
  );
}
