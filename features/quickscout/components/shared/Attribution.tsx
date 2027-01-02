import { QUICKSCOUT } from "@/features/quickscout/lib/constants";
import { cn } from "@robostage/stageui";
import { textLink } from "@/components/kit/TextLink";

/** Fonte (FTCScout) + atribuição exigida pela FIRST + aviso de independência. Sempre visível. */
export function Attribution({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <footer className={cn("border-t border-base-300 pt-4 text-xs text-base-content/60", className)}>
      <p className="font-semibold text-base-content/80">
        Dados via{" "}
        <a href={QUICKSCOUT.sourceUrl} target="_blank" rel="noopener noreferrer" className={textLink()}>
          {QUICKSCOUT.source}
        </a>
        {" · "}
        <a href={QUICKSCOUT.apiInfoUrl} target="_blank" rel="noopener noreferrer" className={textLink()}>
          {QUICKSCOUT.attribution}
        </a>
      </p>
      {!compact && <p className="mt-1 max-w-3xl leading-relaxed">{QUICKSCOUT.disclaimer}</p>}
    </footer>
  );
}
