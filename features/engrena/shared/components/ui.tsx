import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, type LucideIcon } from "lucide-react";

/* Peças de interface do Engrena (server components, Stage UI). */

/** Data curta e relativa ("hoje", "amanhã", "há 3 dias", "12 de mar."). */
export function relativeDay(iso: string | null, now = Date.now()): string {
  if (!iso) return "";
  const d = new Date(iso);
  const start = (t: number) => {
    const x = new Date(t);
    x.setHours(0, 0, 0, 0);
    return x.getTime();
  };
  const diff = Math.round((start(d.getTime()) - start(now)) / 86_400_000);
  if (diff === 0) return "hoje";
  if (diff === 1) return "amanhã";
  if (diff === -1) return "ontem";
  if (diff > 1 && diff < 7) return `em ${diff} dias`;
  if (diff < -1 && diff > -7) return `há ${-diff} dias`;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

export function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

/** Card de widget: título, ação "ver tudo" e corpo. */
export function Widget({
  title,
  Icon,
  href,
  hrefLabel = "Ver tudo",
  action,
  children,
  className = "",
}: {
  title: string;
  Icon: LucideIcon;
  href?: string;
  hrefLabel?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`stage-paper stage-ink flex h-full min-w-0 flex-col rounded-2xl border border-base-300 bg-base-100 p-4 sm:p-5 ${className}`}>
      <header className="mb-3 flex items-center gap-2">
        <Icon size={16} className="shrink-0 text-[#D96936]" strokeWidth={2.2} aria-hidden="true" />
        <h2 className="min-w-0 flex-1 truncate text-sm font-bold tracking-tight">{title}</h2>
        {action}
        {href && (
          <Link href={href} className="inline-flex items-center gap-1 text-xs font-medium text-base-content/50 hover:text-primary">
            {hrefLabel} <ArrowRight size={12} />
          </Link>
        )}
      </header>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  );
}

/** Estado vazio com o próximo passo, em vez de um "nada aqui" seco. */
export function EmptyHint({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-xl border border-dashed border-base-300 px-3 py-4 text-sm text-base-content/55">
      <p>{children}</p>
      {action}
    </div>
  );
}

/** Linha de lista com ícone, título, contexto e lado direito. */
export function ItemRow({
  href,
  leading,
  title,
  context,
  trailing,
}: {
  href: string;
  leading: ReactNode;
  title: ReactNode;
  context?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="group flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-base-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        {leading}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium group-hover:text-primary">{title}</span>
          {context && <span className="block truncate text-xs text-base-content/50">{context}</span>}
        </span>
        {trailing && <span className="shrink-0 text-xs text-base-content/45">{trailing}</span>}
      </Link>
    </li>
  );
}

/** Kicker do Engrena com a engrenagem laranja. */
export function EngrenaKicker({ children }: { children: ReactNode }) {
  return (
    <p className="stage-kicker inline-flex items-center gap-1.5 text-base-content/45">
      <span aria-hidden="true" className="inline-block size-2 rotate-45 rounded-[2px] bg-[#D96936]" />/ {children}
    </p>
  );
}
