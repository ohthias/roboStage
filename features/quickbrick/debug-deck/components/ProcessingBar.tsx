"use client";

/** Barra de varredura discreta durante o processamento (parada com "reduzir movimento"). */
export function ProcessingBar({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="space-y-1.5">
      <div className="relative h-1.5 overflow-hidden rounded-full bg-base-300">
        <span className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-primary motion-safe:animate-[dd-scan_1.1s_ease-in-out_infinite] motion-reduce:w-full motion-reduce:opacity-60" />
      </div>
      <p className="font-mono text-[11px] text-base-content/60">{label}</p>
      <style>{`@keyframes dd-scan { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }`}</style>
    </div>
  );
}
