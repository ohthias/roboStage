import type { ReactNode } from "react";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { TorqueMark } from "./TorqueMark";

const LINKS = [
  { href: "/torque", label: "Jogar as palavras de hoje" },
  { href: "/torque/palavras", label: "Palavras que já saíram" },
  { href: "/torque/turma", label: "Criar uma palavra para a turma" },
];

/** Moldura das páginas do Torque. Sem `title`, a marca é o título. */
export function TorquePage({ path, title, intro, children }: { path?: string; title?: string; intro?: string; children: ReactNode }) {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="min-h-[calc(100dvh-4rem)] px-4 pb-16 pt-6">
        <div className="mx-auto flex max-w-xl flex-col">
          {title ? (
            <>
              <TorqueMark className="text-2xl" />
              <h1 className="stage-display mt-6 text-3xl sm:text-4xl">{title}</h1>
              {intro && <p className="mb-6 mt-3 max-w-prose leading-relaxed">{intro}</p>}
            </>
          ) : (
            <h1 className="mb-2">
              <TorqueMark className="text-4xl" />
            </h1>
          )}
          {children}
          <nav aria-label="Mais do Torque" className="mt-10 flex flex-col items-start gap-1 border-t border-base-300 pt-4 text-sm">
            {LINKS.filter((l) => l.href !== path).map((l) => (
              <TextLink key={l.href} href={l.href}>
                {l.label}
              </TextLink>
            ))}
          </nav>
        </div>
      </main>
      <Footer />
    </>
  );
}
