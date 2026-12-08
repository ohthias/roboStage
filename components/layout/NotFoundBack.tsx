"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/stage/core/Button";

/** "Voltar" só quando há página anterior neste site (senão o botão não faria nada). */
export function BackButton({ size }: { size?: "sm" | "md" }) {
  const router = useRouter();
  return (
    <Button
      tone="ghost"
      size={size}
      iconLeft={<ArrowLeft size={16} />}
      onClick={() => {
        const sameSite = document.referrer && new URL(document.referrer).origin === window.location.origin;
        if (sameSite && window.history.length > 1) router.back();
        else router.push("/");
      }}
    >
      Voltar
    </Button>
  );
}
