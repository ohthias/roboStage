import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import ClassEntry from "@/features/ensino/components/ClassEntry";
import { textLink } from "@/components/kit/TextLink";

const description = "Cole o link que o professor enviou e abra a aula de robótica no celular ou no computador, sem criar conta.";
export const metadata: Metadata = { title: "Entrar em uma aula", description, alternates: { canonical: "/aula" } };

export default function AulaPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="min-h-[70vh] bg-base-200/40 px-4 pb-20 pt-10 sm:pt-16">
        <div className="mx-auto max-w-xl space-y-8">
          <header className="space-y-3">
            <h1 className="stage-display text-4xl sm:text-5xl">Entrar em uma aula</h1>
            <p className="text-lg text-base-content/75">
              Cole o link que o professor enviou. A aula abre na hora, sem criar conta. O código de uma prova também funciona aqui.
            </p>
          </header>
          <ClassEntry />
          <section aria-labelledby="sem-link" className="space-y-3 border-t border-base-300 pt-6">
            <h2 id="sem-link" className="text-lg font-black">
              Ainda não tem um link?
            </h2>
            <ul className="space-y-2 text-base-content/75">
              <li>
                <Link href="/aula/exemplo" className={textLink("inline", "text-base-content")}>
                  Abra a aula de exemplo
                </Link>{" "}
                e veja como uma aula aparece para a turma.
              </li>
              <li>
                É professor?{" "}
                <Link href="/dashboard/ensino/planos" className={textLink("inline", "text-base-content")}>
                  Crie a sua aula
                </Link>{" "}
                e envie o link.
              </li>
            </ul>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
