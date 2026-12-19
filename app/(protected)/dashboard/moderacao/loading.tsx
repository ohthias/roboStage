import { SkeletonBlock } from "@/components/stage";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Carregando a moderação" className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8">
      <SkeletonBlock className="h-16 w-80" />
      <SkeletonBlock className="h-10 w-full" />
      {Array.from({ length: 5 }, (_, i) => (
        <SkeletonBlock key={i} className="h-16 w-full" />
      ))}
    </div>
  );
}
