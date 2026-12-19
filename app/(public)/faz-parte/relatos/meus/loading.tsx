import { SkeletonBlock } from "@/components/stage";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Carregando seus relatos" className="mx-auto max-w-5xl px-6 py-16">
      <SkeletonBlock className="h-14 w-72" />
      <div className="mt-12 space-y-4">
        {Array.from({ length: 3 }, (_, i) => (
          <SkeletonBlock key={i} className="h-28 w-full" />
        ))}
      </div>
    </div>
  );
}
