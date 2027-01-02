import type { Metadata } from "next";
import { GuardianConsentView } from "@/features/emotions/components/GuardianConsentView";
import { getGuardianView } from "@/features/emotions/lib/guardian.server";

// O endereço contém um código pessoal: fora dos buscadores e nunca enviado a outros sites.
export const metadata: Metadata = {
  title: "Autorização do responsável · Faz Parte",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export const dynamic = "force-dynamic";

export default async function GuardianConsentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <GuardianConsentView token={token} view={await getGuardianView(token)} />;
}
