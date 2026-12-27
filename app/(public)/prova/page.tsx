import type { Metadata } from "next";
import Link from "next/link";
import CodeEntry from "@/features/ensino/components/CodeEntry";
import { textLink } from "@/components/kit/TextLink";

const description = "Digite o código que seu professor passou e responda a prova ou o simulado no celular ou no computador, sem criar conta.";
export const metadata: Metadata = { title: "Responder prova", description, alternates: { canonical: "/prova" } };

export default function ProvaPage() {
  return (
    <div className="mx-auto max-w-xl space-y-8 pt-8">
      <header className="space-y-3">
        <h1 className="stage-display text-4xl sm:text-5xl">Entrar na prova</h1>
        <p className="text-lg text-base-content/75">Digite o código que você recebeu. Se a conexão cair, volte neste mesmo aparelho e continue de onde parou.</p>
      </header>
      <CodeEntry />
      <p className="text-sm text-base-content/70">
        Quer só treinar?{" "}
        <Link href="/obr/teorica/testes" className={textLink()}>
          Testes da OBR Teórica
        </Link>
        . É professor?{" "}
        <Link href="/dashboard/ensino/provas" className={textLink()}>
          Crie uma prova
        </Link>
        .
      </p>
    </div>
  );
}
