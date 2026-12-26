"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Unlink } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { disconnectResources } from "../actions";
import { ToolButton } from "@robostage/stageui/tool/Tool";

export function RemoveLinkButton({ linkId, label }: { linkId: string; label: string }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [pending, start] = useTransition();
  return (
    <ToolButton
      type="button"
      variant="ghost" size="xs" className="size-7 px-0 text-base-content/40 hover:text-error"
      disabled={pending}
      aria-label={`Remover conexão: ${label}`}
      title="Remover conexão (os recursos continuam)"
      onClick={() =>
        start(async () => {
          const r = await disconnectResources(linkId);
          if (!r.ok) addToast(r.error, "error");
          router.refresh();
        })
      }
    >
      {pending ? <Loader2 size={12} className="animate-spin" /> : <Unlink size={13} />}
    </ToolButton>
  );
}
