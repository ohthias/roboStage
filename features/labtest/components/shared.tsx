
// ---------------------------------------------------------------------------
// Peças pequenas reaproveitadas pelo LabTest (lista, detalhe, gráficos).
// ---------------------------------------------------------------------------

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { AccentColor } from "@/features/labtest/lib/modes";
import type { Tone } from "@/components/stage/lib";
import { normalizeStatus, STATUS_META, type StatusKey } from "@/features/labtest/lib/catalog";

/** Tom do ToolBadge para cada status do teste. */
export const STATUS_TONE: Record<StatusKey, Tone> = {
  planejamento: "ink",
  em_andamento: "warning",
  concluido: "success",
  reaberto: "warning",
  cancelado: "primary",
};

/** Rótulo e tom do status (aceita chave ou rótulo antigo gravado no banco). */
export function statusBadge(status: string | null | undefined): { label: string; tone: Tone } {
  const key = normalizeStatus(status);
  return key ? { label: STATUS_META[key].label, tone: STATUS_TONE[key] } : { label: status || "Sem status", tone: "ink" };
}

/** Atraso escalonado para a entrada `animate-rise` (tokens de movimento da Stage UI). */
export const riseDelay = (index: number, step = 40, max = 400) => ({ animationDelay: `${Math.min(index * step, max)}ms` });

export function fmtDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

// Classes estáticas (o Tailwind precisa enxergá-las por inteiro).
const TONES: Record<
  AccentColor,
  { card: string; chip: string; text: string }
> = {
  primary: { card: "bg-primary/8 border-primary/20", chip: "bg-primary text-primary-content", text: "text-primary" },
  secondary: { card: "bg-secondary/8 border-secondary/20", chip: "bg-secondary text-secondary-content", text: "text-secondary" },
  accent: { card: "bg-accent/15 border-accent/30", chip: "bg-accent text-accent-content", text: "text-accent-content" },
  info: { card: "bg-info/8 border-info/20", chip: "bg-info text-info-content", text: "text-info" },
};

/** Card de métrica em tom pastel, no estilo do dashboard de referência. */
export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  accent,
  href,
  active = false,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: LucideIcon;
  accent: AccentColor;
  /** Quando presente, o card vira atalho (ex.: aplicar um filtro). */
  href?: string;
  /** Destaca o card cujo filtro está aplicado. */
  active?: boolean;
}) {
  const tone = TONES[accent];
  const className = `flex flex-col gap-3 rounded-tl-2xl rounded-br-2xl border p-4 sm:p-5 ${tone.card} ${
    href ? "transition hover:-translate-y-0.5 hover:shadow-[4px_4px_0_0_var(--stage-shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50" : ""
  } ${active ? "border-base-content shadow-[4px_4px_0_0_var(--stage-shadow)]" : ""}`;
  const body = (
    <>
      <div className="flex items-center gap-2.5">
        <span className={`stage-noise flex size-8 items-center justify-center rounded-tl-lg rounded-br-lg ${tone.chip}`}>
          <Icon className="size-4" />
        </span>
        <p className="stage-label truncate text-base-content/65">{label}</p>
      </div>
      <p className="text-2xl font-black tracking-tight sm:text-3xl">{value}</p>
      {sub && <p className="-mt-1 truncate text-xs text-base-content/50">{sub}</p>}
    </>
  );
  return href ? (
    <Link href={href} className={className} aria-current={active ? "true" : undefined} scroll={false}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

export function SectionHeader({ label }: { label: string }) {
  return (
    <h3 className="mb-4 text-sm font-bold tracking-tight text-base-content/80">
      {label}
    </h3>
  );
}

export function SectionDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="whitespace-nowrap text-xs font-semibold uppercase tracking-widest text-base-content/40">
        {label}
      </span>
      <div className="h-px flex-1 bg-base-content/10" />
    </div>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-base-300 bg-base-100 px-5 py-10 text-center text-[13px] text-base-content/55 motion-safe:animate-rise">
      {children}
    </div>
  );
}

export function CustomTooltip({ active, payload, label }: {
  active?: boolean;
  payload?: { name?: string; value?: number | string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-base-content/10 bg-base-100 px-3 py-2 text-xs shadow-md">
      <p className="font-medium text-base-content/70">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-base-content/50">
          {p.name}: <span className="font-semibold text-base-content">{p.value}</span>
        </p>
      ))}
    </div>
  );
}