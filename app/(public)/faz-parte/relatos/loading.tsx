import { SkeletonBlock } from "@/components/stage";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Carregando relatos" className="mx-auto max-w-6xl px-6 py-16">
      <SkeletonBlock className="h-6 w-40" />
      <SkeletonBlock className="mt-6 h-20 w-full max-w-3xl" />
      <SkeletonBlock className="mt-4 h-6 w-full max-w-xl" />
      <div className="mt-16 grid gap-12 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-3">
            <SkeletonBlock className="h-4 w-32" />
            <SkeletonBlock className="h-8 w-4/5" />
            <SkeletonBlock className="h-16 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
