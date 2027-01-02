import type { ReactNode } from "react";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { EetNav } from "@/features/emotions/components/EetNav";

/** Faz Parte: navbar do site + navegação própria da iniciativa. */
export default function EveryEmotionsTogetherLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Navbar />
      <EetNav />
      <main id="conteudo" className="eet-page overflow-x-clip bg-base-100">
        {children}
      </main>
      <Footer />
    </>
  );
}
