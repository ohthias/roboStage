"use client";

import { RotateCcw } from "lucide-react";
import { Button, ButtonLink } from "@/components/stage";

/** Erro dentro do Faz Parte: mantém a navegação e oferece tentar de novo. */
export default function EetError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section className="stage-paper mx-auto max-w-2xl px-6 py-24 text-center">
      <p className="stage-kicker opacity-60">/ Algo não carregou</p>
      <h1 className="stage-display mt-6 text-4xl sm:text-5xl">Não conseguimos abrir esta parte agora.</h1>
      <p className="mx-auto mt-5 max-w-md leading-7 text-base-content/70">
        Pode ser a conexão ou um problema do nosso lado. Nada do que você escreveu e salvou foi perdido.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button tone="primary" onClick={reset} iconLeft={<RotateCcw size={16} aria-hidden />}>
          Tentar de novo
        </Button>
        <ButtonLink href="/faz-parte" tone="outline">
          Voltar ao início
        </ButtonLink>
      </div>
    </section>
  );
}
