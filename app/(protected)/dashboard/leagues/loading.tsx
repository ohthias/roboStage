export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-7xl animate-pulse space-y-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
      role="status"
      aria-busy="true"
      aria-label="Carregando ligas"
    >
      <div className="space-y-3 border-b border-base-300 pb-6">
        <div className="h-3 w-28 rounded bg-base-200" />
        <div className="h-10 w-80 max-w-full rounded-lg bg-base-200" />
        <div className="h-4 w-96 max-w-full rounded bg-base-200" />
        <div className="flex gap-3 pt-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-14 w-32 rounded-tl-xl rounded-br-xl bg-base-200" />
          ))}
        </div>
      </div>
      <div className="h-36 rounded-tl-[26px] rounded-br-[26px] border border-base-300 bg-base-200/40" />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-tl-[26px] rounded-br-[26px] border border-base-300">
            <div className="h-32 bg-base-200" />
            <div className="space-y-3 p-5">
              <div className="h-3 w-16 rounded bg-base-200" />
              <div className="h-5 w-3/4 rounded bg-base-200" />
              <div className="h-3 w-full rounded bg-base-200" />
              <div className="h-28 rounded-md bg-base-200/70" />
              <div className="h-8 w-full rounded-md bg-base-200" />
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
