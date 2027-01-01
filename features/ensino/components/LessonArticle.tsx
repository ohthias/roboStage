import type { ReactNode } from "react";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";

/** A página que o aluno lê. A aula publicada e a aula de exemplo usam a mesma. */
export function LessonArticle({ title, byline, before, children }: { title: string; byline: ReactNode; before?: ReactNode; children: ReactNode }) {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="bg-base-200/40 px-4 pb-20 pt-8">
        {/* No papel vai só a aula. */}
        <style>{`@page { margin: 16mm; } @media print { :root { color-scheme: light !important; } html, body { background: #fff !important; } a[href="#conteudo"] { display: none !important; } body :is(nav, footer):not(article *), header:has(nav) { display: none !important; } main { background: none !important; padding: 0 !important; } article { border: 0 !important; padding: 0 !important; max-width: none !important; } }`}</style>
        {before}
        <article data-theme="lightScheme" className="mx-auto max-w-3xl rounded-tl-3xl rounded-br-3xl border border-base-300 bg-white [color-scheme:light] px-5 py-8 text-neutral-900 sm:px-12 sm:py-12">
          <h1 className="stage-display break-words text-4xl leading-tight sm:text-5xl">{title}</h1>
          <p className="mb-8 mt-3 text-sm text-neutral-600">{byline}</p>
          {children}
        </article>
      </main>
      <Footer />
    </>
  );
}
