import type { ReactNode } from "react";
import { Navbar } from "@/components/layout/Navbar";

/** Sem rodapé: durante a prova, a tela é só a prova. */
export default function ProvaLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="min-h-[80vh] bg-base-200/40 px-4 pb-20 pt-8">
        {children}
      </main>
    </>
  );
}
