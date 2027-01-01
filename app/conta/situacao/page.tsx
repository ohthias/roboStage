import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { activeMeasures, getAccountState } from "@/features/trust/lib/account-state.server";
import { latestGuardianRequest } from "@/features/trust/lib/account-guardian.server";
import { getMyCases } from "@/features/trust/lib/center.server";
import { GuardianRequestView, SuspendedView } from "@/features/trust/components/AccountStatusView";
import { HelpContacts } from "@/features/trust/components/HelpContacts";

export const metadata: Metadata = { title: "Situação da conta", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Para onde vai quem não pode usar o painel agora: o porquê e o que dá para fazer. */
export default async function AccountStatusPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  const state = await getAccountState(userId);
  if (state === "active") redirect("/dashboard");

  const guardian = state === "guardian";
  const [request, measures, cases] = await Promise.all([guardian ? latestGuardianRequest(userId) : null, guardian ? [] : activeMeasures(userId), guardian ? [] : getMyCases(userId)]);
  return (
    <>
      <Navbar />
      <main id="conteudo" className="mx-auto max-w-3xl space-y-8 px-6 py-14">
        <header>
          <h1 className="text-4xl font-black tracking-tight sm:text-5xl">{guardian ? "Falta um adulto autorizar" : "Sua conta está suspensa"}</h1>
          <p className="mt-4 text-lg leading-8 text-base-content/80">
            {guardian
              ? "Quem tem menos de 12 anos precisa da autorização do pai, da mãe ou do responsável para usar o painel. As ferramentas sem login continuam abertas."
              : "Uma pessoa da equipe do RoboStage tomou esta decisão. Você pode ler o motivo e contestar."}
          </p>
        </header>
        {guardian ? (
          <GuardianRequestView request={request && { name: request.name, email: request.email, decision: request.decision, expired: request.expiresAt < new Date(), createdAt: request.createdAt.toISOString() }} />
        ) : (
          <SuspendedView
            measures={measures.filter((m) => m.kind === "suspension").map((m) => ({ id: m.id, reason: m.reason, rule: m.rule, endsAt: m.endsAt?.toISOString() ?? null, createdAt: m.createdAt.toISOString() }))}
            appeals={cases.filter((c) => c.kind === "appeal").map((c) => ({ code: c.code, status: c.status, response: c.response }))}
          />
        )}
        {guardian && <HelpContacts minor />}
      </main>
    </>
  );
}
