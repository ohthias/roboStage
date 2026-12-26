import { Lock } from "lucide-react";
import { PageShell, ToolEmpty } from "@robostage/stageui";
import Link from "next/link";
import { toolButton } from "@/components/kit";
import { blockedBy } from "../lib/capabilities.server";
import { CAPABILITY_LABEL, type Capability } from "../lib/capabilities";

/**
 * Use no começo da página: `const blocked = await unavailable("labtest"); if (blocked) return blocked;`
 * Um link direto para algo que a conta não usa explica o motivo, em vez de 404.
 */
export async function unavailable(capability: Capability) {
  const denied = await blockedBy(capability);
  if (!denied) return null;
  return (
    <PageShell>
      <ToolEmpty
        icon={<Lock />}
        title={`${CAPABILITY_LABEL[capability]} não está disponível na sua conta`}
        description={denied.reason}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link href={denied.href} className={toolButton({ variant: "primary" })}>
              {denied.action}
            </Link>
            <Link href="/dashboard" className={toolButton()}>
              Voltar ao início
            </Link>
          </div>
        }
      />
    </PageShell>
  );
}
