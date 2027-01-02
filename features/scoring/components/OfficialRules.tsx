import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Callout } from "@robostage/stageui";
import { NewTabNote, textLink } from "@/components/kit/TextLink";

/** Os dois avisos acima das missões: o que está sendo pontuado e o que o pontuador não cobre. */
export function OfficialRules({ title, children, href, linkLabel, warningTitle, warning }: {
  title: string;
  children: ReactNode;
  href: string;
  linkLabel: string;
  warningTitle: string;
  warning: ReactNode;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
      <Callout type="rule" title={title}>
        <p>{children}</p>
        <a href={href} target="_blank" rel="noopener noreferrer" className={textLink("inline", "mt-2 inline-flex items-center gap-1 text-sm")}>
          {linkLabel} <ArrowUpRight size={14} aria-hidden />
          <NewTabNote />
        </a>
      </Callout>
      <Callout type="warning" title={warningTitle}>
        {warning}
      </Callout>
    </div>
  );
}
