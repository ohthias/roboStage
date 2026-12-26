"use client";

import { useEffect } from "react";
import { RefreshCw, RotateCcw } from "lucide-react";
import { Button } from "@robostage/stageui/core/Button";
import { StickerTag } from "@robostage/stageui/core/Tag";
import { Gear, Mascot } from "@robostage/stageui/decor/Stickers";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="conteudo" className="stage-texture relative flex min-h-screen items-center justify-center overflow-hidden bg-base-200 px-4 py-16">
      <Gear aria-hidden className="absolute -left-10 -top-10 size-44 text-secondary/25 motion-safe:animate-spin-slow" />
      <Gear aria-hidden className="absolute -bottom-14 -right-8 size-56 text-accent/40 motion-safe:animate-spin-slow" />

      <section className="stage-paper relative w-full max-w-xl rounded-tl-[2.5rem] rounded-br-[2.5rem] border border-base-300 bg-base-100 p-8 shadow-[8px_8px_0_0_var(--color-primary)] sm:p-10">
        <div className="flex items-start justify-between gap-4">
          <p className="stage-kicker text-primary">/ ERRO 500</p>
          <Mascot className="size-20 shrink-0" />
        </div>
        <h1 className="stage-display mt-2 text-4xl sm:text-5xl">
          Robô <span className="inline-block -rotate-1 bg-primary px-2 italic text-primary-content">desconfigurado!</span>
        </h1>
        <p className="mt-5 max-w-md leading-relaxed text-base-content/70">
          Alguma engrenagem saiu do lugar e esta página não abriu. Tente de novo. Se continuar, recarregue a página.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button onClick={reset} iconLeft={<RotateCcw size={18} />}>
            Tentar novamente
          </Button>
          <Button tone="outline" onClick={() => window.location.reload()} iconLeft={<RefreshCw size={18} />}>
            Recarregar página
          </Button>
        </div>
        {error.digest && (
          <div className="mt-8">
            <StickerTag tone="neutral">REF {error.digest}</StickerTag>
          </div>
        )}
      </section>
    </main>
  );
}
