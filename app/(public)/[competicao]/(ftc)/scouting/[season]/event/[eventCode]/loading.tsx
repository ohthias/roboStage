import { PageLoading } from "@/features/quickscout/components/shared/PageLoading";

export default function Loading() {
  return (
    <main id="conteudo" className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-6">
      <PageLoading label="Abrindo a competição…" layout="competition" />
    </main>
  );
}
