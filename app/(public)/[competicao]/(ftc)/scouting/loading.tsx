import { PageLoading } from "@/features/quickscout/components/shared/PageLoading";

export default function Loading() {
  return (
    <main id="conteudo" className="mx-auto min-h-screen w-full max-w-6xl px-3 py-5 sm:px-5 sm:py-8 lg:px-6 lg:py-12">
      <PageLoading label="Carregando o radar de eventos…" layout="radar" />
    </main>
  );
}
