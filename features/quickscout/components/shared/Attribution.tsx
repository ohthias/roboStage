import { QUICKSCOUT } from "@/features/quickscout/lib/constants";
import { cn } from "@/components/stage";

/** Fonte (FTCScout) + atribuição exigida pela FIRST + aviso de independência. Sempre visível. */
export function Attribution({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <footer className={cn("border-t border-base-300 pt-4 text-xs text-base-content/60", className)}>
      <p className="font-semibold text-base-content/80">
        Dados via{" "}
        <a href={QUICKSCOUT.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-base-content/30 underline-offset-2 hover:text-primary">
          {QUICKSCOUT.source}
        </a>
        {" · "}
        <a href={QUICKSCOUT.apiInfoUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-base-content/30 underline-offset-2 hover:text-primary">
          {QUICKSCOUT.attribution}
        </a>
      </p>
      {!compact && <p className="mt-1 max-w-3xl leading-relaxed">{QUICKSCOUT.disclaimer}</p>}
    </footer>
  );
}
