import { cn } from "@/components/stage";

/** Numeração editorial das seções: "02 ——— / O MANIFESTO". */
export function SectionMark({ number, label, className }: { number: string; label: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span className="stage-display text-2xl text-primary">{number}</span>
      <span aria-hidden="true" className="h-px w-12 bg-current opacity-25" />
      <span className="stage-kicker opacity-55">/ {label}</span>
    </div>
  );
}
