import { ButtonLink } from "@/components/stage";

/** Relato que não existe, ainda não foi publicado ou foi retirado a pedido de quem escreveu. */
export default function StoryNotFound() {
  return (
    <section className="stage-paper mx-auto max-w-2xl px-6 py-24 text-center">
      <p className="stage-kicker opacity-60">/ Relatos</p>
      <h1 className="stage-display mt-6 text-4xl sm:text-5xl">Este relato não está disponível.</h1>
      <p className="mx-auto mt-5 max-w-md leading-7 text-base-content/70">
        Ele pode ter sido retirado a pedido de quem escreveu, ou o endereço mudou.
      </p>
      <ButtonLink href="/faz-parte/relatos" tone="primary" className="mt-8">
        Ver todos os relatos
      </ButtonLink>
    </section>
  );
}
