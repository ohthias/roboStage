import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { GuardianAccountView } from "@/features/trust/components/GuardianAccountView";
import { getAccountGuardianView } from "@/features/trust/lib/account-guardian.server";

// O endereço contém um código pessoal: fora dos buscadores e nunca enviado a outros sites.
export const metadata: Metadata = { title: "Autorização do responsável", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function GuardianPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <>
      <Navbar />
      <main id="conteudo">
        <GuardianAccountView token={token} view={await getAccountGuardianView(token)} />
      </main>
      <Footer />
    </>
  );
}
