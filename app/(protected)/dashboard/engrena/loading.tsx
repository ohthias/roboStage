import { SkeletonBlock } from "@/components/stage";

export default function EngrenaLoading() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8" aria-busy="true" aria-live="polite">
      <span className="sr-only">Carregando…</span>
      <div className="space-y-3">
        <SkeletonBlock className="h-3 w-40" />
        <SkeletonBlock className="h-9 w-64 max-w-full" />
        <SkeletonBlock className="h-4 w-[28rem] max-w-full" />
      </div>
      <SkeletonBlock className="h-24" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <SkeletonBlock key={i} className="h-52" />
        ))}
      </div>
    </div>
  );
}
