import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Flag,
  Minus,
  Play,
  Radio,
  Target,
  Users,
} from "lucide-react";
import { cn, toneFill, toneText, toneVar, type Tone } from "@robostage/stageui/lib";
import { buttonClasses } from "@robostage/stageui/core/Button";
import { CoverArt, coverFromSeed } from "@robostage/stageui/covers/Covers";
import { ProgressRing } from "@robostage/stageui/platform/MoreCards";
import { Bolt, Flower, Gear, Mascot, Sparkle, Starburst } from "@robostage/stageui/decor/Stickers";
import { ActivityItem } from "@/features/stagebook/team/components/activity-item";
import { COMPETICOES } from "@/features/leagues/shared/lib/competicoes";
import type {
  AttentionItem,
  DashboardData,
  PersonaType,
  TestPerformance,
} from "@/features/home/dashboard/lib/data";
import { ToolBadge } from "@robostage/stageui/tool/Tool";
import { NewTabNote, textLink } from "@/components/kit/TextLink";

/* ------------------------------------------------------------------ */
/*  Peças da home do dashboard (Stage UI, camada vitrine).             */
/*  Tudo server component: sem estado, só tokens do tema.              */
/* ------------------------------------------------------------------ */

export const PERSONA_LABEL: Record<PersonaType, string> = {
  competidor: "Competidor",
  mentor_tecnico: "Mentor / Técnico",
  professor: "Professor",
  entusiasta: "Entusiasta",
  organizador: "Organizador",
};

export const ROLE_LABEL: Record<string, string> = {
  owner: "Técnico",
  mentor: "Mentor",
  competidor: "Competidor",
  colaborador: "Colaborador",
};

export const MODE_META: Record<string, {
  color: string; label: string; tone: Tone 
}> = {
  runs: { label: "Competitivo", tone: "primary", color: "#F97316" },
  calibrabot: { label: "CalibraBot", tone: "info", color: "#3B82F6" },
  individual: { label: "Individual", tone: "secondary", color: "#6B7280" },
  custom: { label: "Personalizado", tone: "accent", color: "#8B5CF6" },
};

const TZ = "America/Sao_Paulo";

/** Relógio isolado: o lint (`react-hooks/purity`) barra `Date.now()` direto no render. */
export function nowMs() {
  return new Date().getTime();
}

export function formatDate(value: string | Date | null) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: TZ });
}

function formatTime(value: string | Date) {
  return new Date(value).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
}

export function daysUntil(value: string | Date) {
  return Math.max(0, Math.ceil((new Date(value).getTime() - nowMs()) / 86_400_000));
}

export function relativeDays(value: string | Date | null) {
  if (!value) return "sem data";
  const d = daysUntil(value);
  if (new Date(value).getTime() < nowMs()) return "atrasado";
  if (d === 0) return "hoje";
  if (d === 1) return "amanhã";
  return `em ${d} dias`;
}

/* ---------- Saudação ---------- */

const GREETING_PHRASES: Record<PersonaType, { morning: string[]; afternoon: string[]; evening: string[] }> = {
  competidor: {
    morning: ["Bora superar seus recordes?", "Pronto para o próximo treino?"],
    afternoon: ["Hora de evoluir mais um pouco!", "Vamos buscar seu próximo resultado?"],
    evening: ["Que tal fechar o dia com uma conquista?", "Seu próximo recorde começa agora!"],
  },
  mentor_tecnico: {
    morning: ["Vamos fortalecer sua equipe!", "Pronto para guiar mais uma evolução?"],
    afternoon: ["Vamos acompanhar o avanço da equipe?", "Hora de transformar treino em resultado?"],
    evening: ["Veja como sua equipe está evoluindo!", "Mais um dia construindo grandes resultados!"],
  },
  professor: {
    morning: ["Pronto para a próxima aula?", "Vamos preparar o dia da turma?"],
    afternoon: ["Que tal deixar a próxima aula pronta?", "Vamos ver como está o planejamento?"],
    evening: ["Vamos organizar os próximos encontros?", "Hora de registrar o que a turma aprendeu."],
  },
  entusiasta: {
    morning: ["Que tal descobrir algo novo?", "Pronto para explorar novas ideias?"],
    afternoon: ["Sempre há algo novo para explorar!", "Vamos encontrar sua próxima inspiração?"],
    evening: ["Que tal terminar o dia com uma descoberta?", "Novas ideias esperam por você!"],
  },
  organizador: {
    morning: ["Vamos colocar o dia em movimento.", "Tudo pronto para organizar seus próximos passos."],
    afternoon: ["Vamos manter tudo no ritmo certo.", "Hora de transformar planos em ação."],
    evening: ["Vamos conferir o que vem pela frente.", "Seu planejamento está ganhando forma."],
  },
};

function currentTimeGreeting() {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    hour: "numeric",
    hour12: false,
    timeZone: TZ,
    day: "numeric",
    month: "numeric",
    year: "numeric",
  }).formatToParts(new Date());
  const v = Object.fromEntries(
    parts.filter(({ type }) => type !== "literal").map(({ type, value }) => [type, Number(value)]),
  );
  const hour = v.hour ?? 0;
  return {
    dateKey: (v.year ?? 0) * 10000 + (v.month ?? 0) * 100 + (v.day ?? 0),
    period: hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening",
  } as const;
}

export function greeting() {
  const { period } = currentTimeGreeting();
  return period === "morning" ? "Bom dia" : period === "afternoon" ? "Boa tarde" : "Boa noite";
}

export function personalizedGreeting(persona: PersonaType) {
  const { dateKey, period } = currentTimeGreeting();
  const phrases = GREETING_PHRASES[persona][period];
  return phrases[dateKey % phrases.length];
}

/** Primeira liga de interesse com página pública (fll/obr/ftc), para atalhos de arena e pontuador. */
export function primaryLeague(data: DashboardData) {
  const hit = data.leagueInterests.find((l) => Object.prototype.hasOwnProperty.call(COMPETICOES, l.leagueCode.toLowerCase()));
  return hit ? { code: hit.leagueCode.toLowerCase(), name: hit.leagueName } : null;
}

export function firstName(name: string | null | undefined) {
  return name?.split(" ")[0] || "por aqui";
}

/* ------------------------------------------------------------------ */
/*  Estrutura                                                          */
/* ------------------------------------------------------------------ */

/** Coluna principal + lateral de 340px a partir de xl. */
export function HomeGrid({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mx-auto grid w-full gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-8">{children}</div>
      {aside && <aside className="min-w-0 space-y-5">{aside}</aside>}
    </div>
  );
}

/** Saudação do topo: data em kicker, nome com destaque e um chip de espaço. */
export function HomeHeader({
  data,
  right,
}: {
  data: DashboardData;
  right?: ReactNode;
}) {
  const today = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TZ,
  });
  return (
    <header data-tour="home" className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="stage-kicker flex items-center gap-2 text-base-content/45">
          <CalendarDays size={13} /> / {today}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
          {greeting()},{" "}
          <span className="inline-block -rotate-1 bg-primary px-2 italic text-primary-content">
            {firstName(data.currentUser.name)}
          </span>
        </h1>
        <p className="mt-2 text-sm text-base-content/60 sm:text-base">{personalizedGreeting(data.persona)}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="stage-label stage-corner-sm border border-base-300 bg-base-100 px-2.5 py-1.5 text-base-content/70">
          {PERSONA_LABEL[data.persona]}
        </span>
        <Link
          href="/dashboard/team"
          className="stage-label stage-corner-sm inline-flex items-center gap-1.5 border border-base-300 bg-base-100 px-2.5 py-1.5 text-base-content/70 transition-colors hover:border-primary hover:text-primary"
        >
          <Users size={12} />
          {data.activeTeam ? data.activeTeam.name : "Espaço pessoal"}
        </Link>
        {right}
      </div>
    </header>
  );
}

/** Bloco com título no padrão da marca (kicker mono + título black). */
export function Block({
  title,
  kicker,
  href,
  action = "Ver tudo",
  children,
  className,
}: {
  title: string;
  kicker?: string;
  href?: string;
  action?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          {kicker && <p className="stage-kicker text-base-content/40">/ {kicker}</p>}
          <h2 className="truncate text-lg font-black tracking-tight">{title}</h2>
        </div>
        {href && (
          <Link
            href={href}
            className="group inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-base-content/50 transition-colors hover:text-primary"
          >
            {action}
            <ArrowUpRight size={13} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** Cartão base da lateral e dos blocos menores. */
export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("stage-paper rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-4", className)}>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Herói                                                              */
/* ------------------------------------------------------------------ */

type HeroTone = "primary" | "secondary" | "success" | "ink";

const HERO_STICKERS: Record<HeroTone, Tone> = {
  primary: "accent",
  secondary: "accent",
  success: "accent",
  ink: "primary",
};

/**
 * Banner principal de cada persona: tom cheio com grão, grade sobre a cor,
 * o Bit e dois stickers no lugar da ilustração das referências.
 */
export function HeroBanner({
  tone = "primary",
  kicker,
  title,
  text,
  stats,
  children,
  aside,
}: {
  tone?: HeroTone;
  kicker: string;
  title: ReactNode;
  text?: ReactNode;
  stats?: { label: string; value: ReactNode }[];
  children?: ReactNode;
  /** Conteúdo à direita (ex.: código do telão); some com o mascote em telas pequenas. */
  aside?: ReactNode;
}) {
  const sticker = HERO_STICKERS[tone];
  return (
    <section
      className={cn(
        "stage-noise stage-shadow-lg relative isolate overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] p-6 sm:p-8",
        toneFill[tone],
      )}
    >
      <div className="stage-grid-on-color pointer-events-none absolute inset-0 -z-10 opacity-60 [mask-image:linear-gradient(to_left,black,transparent_75%)]" />
      <Starburst size={70} tone={sticker} motion="spin" className="pointer-events-none absolute -right-4 -top-5 hidden sm:block" />
      <Sparkle size={30} tone="paper" shadow={false} className="pointer-events-none absolute right-40 top-8 hidden md:block" />
      {!aside && <Mascot size={112} rotate={8} className="pointer-events-none absolute bottom-4 right-8 hidden md:block" />}

      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl">
          <p className="stage-kicker opacity-70">/ {kicker}</p>
          <h2 className="mt-2 text-2xl font-black leading-[1.05] tracking-tight sm:text-4xl">{title}</h2>
          {text && <p className="mt-3 max-w-lg text-sm leading-relaxed opacity-85 sm:text-base">{text}</p>}
          {stats && stats.length > 0 && (
            <dl className="mt-5 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
              {stats.map((s) => (
                <div key={s.label} className="min-w-0 rounded-tl-xl rounded-br-xl border border-current/20 bg-black/10 px-3 py-2 backdrop-blur-sm sm:px-3.5">
                  <dd className="text-xl font-black leading-none tracking-tight">{s.value}</dd>
                  <dt className="stage-label mt-1 whitespace-normal leading-tight opacity-75">{s.label}</dt>
                </div>
              ))}
            </dl>
          )}
          {children && <div className="mt-6 flex flex-wrap gap-2">{children}</div>}
        </div>
        {aside && <div className="shrink-0 lg:pr-4">{aside}</div>}
      </div>
    </section>
  );
}

/** Botão do herói: claro sobre o tom cheio (principal) ou contorno (secundário). */
export function HeroCta({
  href,
  children,
  variant = "solid",
  icon,
  external,
}: {
  href: string;
  children: ReactNode;
  variant?: "solid" | "ghost";
  icon?: ReactNode;
  external?: boolean;
}) {
  const cls =
    variant === "solid"
      ? buttonClasses({
          tone: "outline",
          size: "sm",
          className: "border-transparent bg-base-100 text-base-content stage-shadow hover:bg-base-100",
        })
      : buttonClasses({
          tone: "ghost",
          size: "sm",
          className: "border border-current/30 text-current hover:bg-white/10",
        });
  const inner = (
    <>
      {icon}
      {children}
      <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
    </>
  );
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>
      {inner}
    <NewTabNote /></a>
  ) : (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/*  Prateleiras e tiles                                                */
/* ------------------------------------------------------------------ */

const SHELF_BG: Record<"primary" | "secondary" | "accent" | "success" | "info", string> = {
  primary: "bg-primary/8 border-primary/20",
  secondary: "bg-secondary/8 border-secondary/20",
  accent: "bg-accent/15 border-accent/30",
  success: "bg-success/8 border-success/20",
  info: "bg-info/8 border-info/20",
};

/** Faixa colorida com uma fileira de cards que rola na horizontal no celular. */
export function ToneShelf({
  tone,
  children,
  className,
}: {
  tone: keyof typeof SHELF_BG;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-tl-3xl rounded-br-3xl border p-3 sm:p-4", SHELF_BG[tone], className)}>
      <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible xl:grid-cols-3">
        {children}
      </div>
    </div>
  );
}

/** Card de teste do LabTest: capa gerada pelo nome, melhor nota e progresso até 10 execuções. */
export function TestTile({
  test,
  best,
}: {
  test: DashboardData["recentTests"][number];
  best?: number | null;
}) {
  const cover = coverFromSeed(test.name);
  const mode = MODE_META[test.type] ?? MODE_META.custom;
  const progress = Math.min(10, test.executionCount);
  return (
    <Link
      href={`/dashboard/labtest/${test.id}`}
      className="group flex w-64 shrink-0 snap-start flex-col overflow-hidden rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-[6px_6px_0_0_var(--stage-shadow)] sm:w-auto"
    >
      <div className="relative h-24 overflow-hidden border-b border-base-300">
        <CoverArt pattern={cover.pattern} tone={cover.tone} seed={test.name} className="absolute inset-0 size-full" />
        <span className="stage-label absolute bottom-2 left-2 rounded-tl-md rounded-br-md bg-base-100 px-2 py-0.5 text-base-content">
          {mode.label}
        </span>
        {test.status === "draft" && (
          <span className="stage-label absolute right-2 top-2 rounded-tl-md rounded-br-md bg-warning px-2 py-0.5 text-warning-content">
            rascunho
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-3.5">
        <p className="line-clamp-2 min-h-10 text-sm font-bold leading-snug group-hover:text-primary">{test.name}</p>
        <div className="flex items-center gap-3 font-mono text-[11px] text-base-content/55">
          <span className="inline-flex items-center gap-1">
            <Play size={11} /> {test.executionCount}
          </span>
          {best != null && <span className="font-bold text-base-content">melhor {best} pts</span>}
        </div>
        <div className="mt-auto">
          <div className="flex h-1.5 gap-0.5" aria-hidden>
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className={cn("flex-1 rounded-full", i < progress ? "bg-primary" : "bg-base-300")} />
            ))}
          </div>
          <p className="mt-1.5 text-[10px] text-base-content/45">
            {progress < 10 ? `${test.executionCount} de 10 execuções sugeridas` : "Amostra completa"}
          </p>
        </div>
      </div>
    </Link>
  );
}

/** Tile genérico colorido (ligas, equipes, eventos, ferramentas). */
export function ShelfTile({
  href,
  title,
  kicker,
  description,
  icon,
  tone = "primary",
  footer,
  external,
}: {
  href: string;
  title: string;
  kicker?: string;
  description?: ReactNode;
  icon?: ReactNode;
  tone?: Tone;
  footer?: ReactNode;
  external?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-tl-lg rounded-br-lg", toneFill[tone])}>{icon}</span>
        <ArrowUpRight size={16} className="text-base-content/30 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
      </div>
      <div className="mt-4 min-w-0">
        {kicker && <p className="stage-label truncate text-base-content/45">{kicker}</p>}
        <p className="mt-0.5 truncate font-black tracking-tight">{title}</p>
        {description && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-base-content/55">{description}</p>}
      </div>
      {footer && <div className="mt-3 border-t border-base-300 pt-3 text-xs text-base-content/60">{footer}</div>}
    </>
  );
  const cls =
    "group flex w-60 shrink-0 snap-start flex-col rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-4 transition-all duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-[6px_6px_0_0_var(--stage-shadow)] sm:w-auto";
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>
      {body}
    <NewTabNote /></a>
  ) : (
    <Link href={href} className={cls}>
      {body}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/*  Métricas                                                           */
/* ------------------------------------------------------------------ */

/** Diferença com sinal: ▲ verde, ▼ vermelho, — neutro. */
export function Delta({ value, suffix = "" }: { value: number | null; suffix?: string }) {
  if (value == null) return <span className="text-base-content/35">—</span>;
  if (value === 0)
    return (
      <span className="inline-flex items-center gap-0.5 text-base-content/50">
        <Minus size={12} /> 0{suffix}
      </span>
    );
  const up = value > 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-bold", up ? "text-success" : "text-error")}>
      {up ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      {up ? "+" : ""}
      {value}
      {suffix}
    </span>
  );
}

/** Cartão com anel de progresso (meta da semana, exploração, temporada). */
export function StatRingCard({
  title,
  value,
  max,
  tone = "primary",
  label,
  caption,
  footer,
}: {
  title: string;
  value: number;
  max: number;
  tone?: Tone;
  label?: ReactNode;
  caption: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Panel>
      <p className="stage-kicker text-base-content/40">/ {title}</p>
      <div className="mt-3 flex items-center gap-4">
        <ProgressRing value={value} max={Math.max(1, max)} size={92} stroke={10} tone={tone} label={label} />
        <div className="min-w-0 text-sm leading-relaxed text-base-content/65">{caption}</div>
      </div>
      {footer && <div className="mt-4 border-t border-base-300 pt-3 text-xs text-base-content/55">{footer}</div>}
    </Panel>
  );
}

/** Barras da semana (execuções por dia), hoje em destaque. */
export function WeekBars({
  points,
  title = "Ritmo da semana",
}: {
  points: DashboardData["dailyExecutions"];
  title?: string;
}) {
  const max = Math.max(1, ...points.map((p) => p.count));
  const total = points.reduce((s, p) => s + p.count, 0);
  return (
    <Panel>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="stage-kicker text-base-content/40">/ {title}</p>
          <p className="mt-1 text-2xl font-black tracking-tight">
            {total} <span className="text-sm font-semibold text-base-content/50">execuções em 7 dias</span>
          </p>
        </div>
        <Bolt size={30} tone="accent" shadow={false} className="shrink-0" />
      </div>
      <div className="mt-4 flex h-28 items-end gap-2" role="img" aria-label={`${total} execuções nos últimos 7 dias`}>
        {points.map((p, i) => {
          const isToday = i === points.length - 1;
          const h = p.count === 0 ? 4 : Math.max(10, (p.count / max) * 100);
          return (
            <div key={p.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className={cn("font-mono text-[10px]", p.count ? "text-base-content/60" : "text-transparent")}>{p.count}</span>
              <span
                className={cn(
                  "w-full rounded-tl-md rounded-br-md transition-all",
                  isToday ? "stage-noise bg-primary" : p.count ? "bg-base-content/80" : "bg-base-300",
                )}
                style={{ height: `${h}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2">
        {points.map((p, i) => (
          <span
            key={p.date}
            className={cn("flex-1 text-center text-[10px] uppercase", i === points.length - 1 ? "font-bold text-primary" : "text-base-content/40")}
          >
            {new Date(p.date).toLocaleDateString("pt-BR", { weekday: "short", timeZone: TZ }).slice(0, 3)}
          </span>
        ))}
      </div>
    </Panel>
  );
}

/** Medidor semicircular: testes por modo. */
export function ModeGauge({ rows }: { rows: DashboardData["testsByMode"] }) {
  const total = rows.reduce((s, r) => s + r.count, 0);
  const R = 70;
  const C = Math.PI * R; // meia volta
  let offset = 0;
  return (
    <Panel>
      <p className="stage-kicker text-base-content/40">/ Testes por modo</p>
      <div className="relative mx-auto mt-3 w-full max-w-[220px]">
        <svg viewBox="0 0 180 100" className="w-full" role="img" aria-label={`${total} testes`}>
          <path d="M20 90 A70 70 0 0 1 160 90" fill="none" stroke="var(--color-base-300)" strokeWidth="16" strokeLinecap="round" />
          {total > 0 &&
            rows.map((r) => {
              const len = (r.count / total) * C;
              const seg = (
                <path
                  key={r.mode}
                  d="M20 90 A70 70 0 0 1 160 90"
                  fill="none"
                  stroke={toneVar[(MODE_META[r.mode] ?? MODE_META.custom).tone]}
                  strokeWidth="16"
                  strokeDasharray={`${Math.max(len - 2, 0.1)} ${C}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return seg;
            })}
        </svg>
        <div className="absolute inset-x-0 bottom-0 text-center">
          <p className="text-3xl font-black leading-none tracking-tight">{total}</p>
          <p className="stage-label text-base-content/45">testes</p>
        </div>
      </div>
      {rows.length > 0 ? (
        <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1.5">
          {rows.map((r) => {
            const meta = MODE_META[r.mode] ?? { label: r.mode, tone: "neutral" as Tone };
            return (
              <li key={r.mode} className="flex items-center gap-2 text-xs">
                <span className="size-2.5 shrink-0 rounded-sm" style={{ background: toneVar[meta.tone] }} />
                <span className="truncate text-base-content/60">{meta.label}</span>
                <span className="ml-auto font-bold">{r.count}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 text-center text-xs text-base-content/50">Nenhum teste criado ainda.</p>
      )}
    </Panel>
  );
}

/** Tabela de desempenho por teste (30 dias). */
export function PerformanceTable({ rows }: { rows: TestPerformance[] }) {
  return (
    <div className="overflow-hidden rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-base-300 bg-base-200/60 text-left">
              {["Teste", "Execuções", "Média", "Melhor", "Última", "Tendência"].map((h, i) => (
                <th key={h} className={cn("stage-label px-4 py-2.5 font-semibold text-base-content/55", i > 0 && "text-right")}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.testId} className="border-b border-base-300/70 last:border-0 hover:bg-base-200/40">
                <td className="max-w-[220px] px-4 py-3">
                  <Link href={`/dashboard/labtest/${r.testId}`} className="block truncate font-semibold hover:text-primary">
                    {r.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-right font-mono">{r.runs}</td>
                <td className="px-4 py-3 text-right font-mono">{r.avg ?? "—"}</td>
                <td className="px-4 py-3 text-right font-mono font-bold">{r.best ?? "—"}</td>
                <td className="px-4 py-3 text-right font-mono">{r.last ?? "—"}</td>
                <td className="px-4 py-3 text-right font-mono text-xs">
                  <Delta value={r.trend} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Agenda, tarefas e equipe                                           */
/* ------------------------------------------------------------------ */

const EVENT_TONE: Record<string, Tone> = {
  competicao: "primary",
  treino: "secondary",
  reuniao: "info",
  prazo: "warning",
};

/** Agenda em linha do tempo. */
export function AgendaRail({ events, limit = 5 }: { events: DashboardData["upcomingEvents"]; limit?: number }) {
  if (events.length === 0)
    return <QuietEmpty icon={<CalendarDays size={18} />} text="Nada marcado por enquanto." href="/dashboard/calendar" cta="Abrir calendário" />;
  return (
    <ol className="relative space-y-3 before:absolute before:bottom-2 before:left-[1.4rem] before:top-2 before:w-px before:bg-base-300">
      {events.slice(0, limit).map((e) => {
        const d = new Date(e.startAt);
        const tone = EVENT_TONE[e.type] ?? "neutral";
        return (
          <li key={e.id}>
            <Link href="/dashboard/calendar" className="group relative flex items-center gap-3">
              <span className={cn("z-10 flex size-11 shrink-0 flex-col items-center justify-center rounded-tl-lg rounded-br-lg leading-none", toneFill[tone])}>
                <span className="text-base font-black">{d.toLocaleDateString("pt-BR", { day: "2-digit", timeZone: TZ })}</span>
                <span className="text-[9px] font-bold uppercase opacity-80">
                  {d.toLocaleDateString("pt-BR", { month: "short", timeZone: TZ }).replace(".", "")}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold group-hover:text-primary">{e.title}</span>
                <span className="block truncate text-[11px] text-base-content/50">
                  {formatTime(e.startAt)} · {relativeDays(e.startAt)}
                  {e.location ? ` · ${e.location}` : ""}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

const PRIORITY_TONE: Record<string, string> = {
  urgent: "bg-error",
  high: "bg-primary",
  alta: "bg-primary",
  medium: "bg-accent",
  media: "bg-accent",
  low: "bg-base-300",
  baixa: "bg-base-300",
};

/** Tarefas com prazo (cards do Kanban). */
export function TaskList({ cards, emptyText = "Nenhum card com prazo." }: { cards: DashboardData["pendingCards"]; emptyText?: string }) {
  if (cards.length === 0) return <QuietEmpty icon={<CheckCircle2 size={18} />} text={emptyText} />;
  return (
    <ul className="space-y-2">
      {cards.map((c) => {
        const late = c.dueAt ? new Date(c.dueAt).getTime() < nowMs() : false;
        return (
          <li key={c.id}>
            <Link
              href={`/dashboard/kanban/${c.boardId}`}
              className="group flex items-center gap-3 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-3 transition-colors hover:border-primary/40"
            >
              <span className={cn("h-9 w-1 shrink-0 rounded-full", PRIORITY_TONE[c.priority ?? ""] ?? "bg-base-300")} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{c.title}</span>
                <span className="block truncate text-[11px] text-base-content/50">
                  {c.boardName} · {c.columnName}
                </span>
              </span>
              <span
                className={cn(
                  "stage-label shrink-0 rounded-tl-md rounded-br-md px-2 py-1",
                  late ? "bg-error/15 text-error" : "bg-base-200 text-base-content/60",
                )}
              >
                {relativeDays(c.dueAt)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Faixa de sessão ao vivo (treino/simulado/competição em andamento). */
export function LiveSessionStrip({
  session,
  teamId,
}: {
  session: NonNullable<DashboardData["activeSession"]>;
  teamId: string;
}) {
  return (
    <Link
      href={`/dashboard/team/${teamId}/treinos/${session.id}`}
      className="stage-noise group flex flex-wrap items-center gap-3 rounded-tl-2xl rounded-br-2xl border border-success/40 bg-success/10 p-3 pr-4 transition-colors hover:bg-success/15"
    >
      <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-success text-success-content">
        <Radio size={18} />
        <span className="absolute -right-0.5 -top-0.5 size-3 animate-live rounded-full border-2 border-base-100 bg-error" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="stage-label text-success">Ao vivo agora</span>
        <span className="block truncate font-bold">{session.title}</span>
      </span>
      <span className={buttonClasses({ tone: "success", size: "sm", className: "pointer-events-none" })}>
        Entrar <ArrowRight size={14} />
      </span>
    </Link>
  );
}

/** Minhas próximas funções na escala. */
export function DutyList({ duties, teamId }: { duties: DashboardData["myDuties"]; teamId: string }) {
  if (duties.length === 0) return <QuietEmpty icon={<Flag size={18} />} text="Você não está escalado em nenhuma sessão." />;
  return (
    <ul className="space-y-2">
      {duties.map((s) => (
        <li key={s.sessionId}>
          <Link
            href={`/dashboard/team/${teamId}/treinos/${s.sessionId}`}
            className="group block rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-3 transition-colors hover:border-primary/40"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-bold group-hover:text-primary">{s.sessionTitle}</p>
              <span className="shrink-0 text-[11px] text-base-content/50">{s.when ? formatDate(s.when) : "a definir"}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {s.duties.map((d) => (
                <span key={d.label} className="stage-label rounded-tl-md rounded-br-md bg-secondary/10 px-2 py-0.5 text-secondary">
                  {d.label}
                  {d.rounds.some((r) => r != null) && ` · R${d.rounds.filter((r) => r != null).join(", R")}`}
                </span>
              ))}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const ATTENTION_ICON: Record<AttentionItem["kind"], ComponentType<{ size?: number }>> = {
  roster: CalendarClock,
  milestone: Target,
  overdue: AlertTriangle,
};

/** "Precisa de você" (só staff). */
export function AttentionList({ items }: { items: AttentionItem[] }) {
  if (items.length === 0)
    return (
      <div className="flex items-center gap-3 rounded-tl-xl rounded-br-xl border border-success/30 bg-success/8 p-3 text-sm">
        <CheckCircle2 size={18} className="shrink-0 text-success" />
        Nada esperando a sua decisão. Bom treino!
      </div>
    );
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {items.map((item) => {
        const Icon = ATTENTION_ICON[item.kind];
        return (
          <li key={item.id}>
            <Link
              href={item.href}
              className="group flex h-full items-start gap-3 rounded-tl-xl rounded-br-xl border border-warning/40 bg-warning/10 p-3 transition-colors hover:border-warning"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-tl-md rounded-br-md bg-warning text-warning-content">
                <Icon size={15} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold leading-snug">{item.title}</span>
                <span className="block text-[11px] text-base-content/60">{item.detail}</span>
              </span>
              <ChevronRight size={16} className="mt-1 shrink-0 text-base-content/30 group-hover:text-base-content" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Metas abertas com progresso pelos critérios. */
export function MilestoneList({ items }: { items: DashboardData["milestones"] }) {
  if (items.length === 0)
    return <QuietEmpty icon={<Target size={18} />} text="Nenhuma meta aberta." href="/dashboard/settings?tab=tags" cta="Criar meta" />;
  return (
    <ul className="space-y-3">
      {items.map((m) => {
        const pct = m.total ? Math.round((m.done / m.total) * 100) : 0;
        return (
          <li key={m.id} className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="flex min-w-0 items-center gap-2 text-sm font-bold">
                <span className="size-2.5 shrink-0 rounded-sm" style={{ background: m.color ?? "var(--color-primary)" }} />
                <span className="truncate">{m.name}</span>
              </p>
              <span className="shrink-0 text-[11px] text-base-content/50">{m.dueAt ? relativeDays(m.dueAt) : "sem prazo"}</span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-base-300">
                <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
              </div>
              <span className="font-mono text-[10px] text-base-content/55">
                {m.total ? `${m.done}/${m.total}` : "sem critérios"}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Feed da equipe (reusa o item do feed da aba Geral). */
export function ActivityFeed({ items, teamId }: { items: DashboardData["activity"]; teamId: string }) {
  if (items.length === 0) return <QuietEmpty icon={<Users size={18} />} text="A equipe ainda não registrou atividade." />;
  return (
    <Panel className="py-2">
      <ul className="divide-y divide-base-300/70">
        {items.map((item) => (
          <ActivityItem key={item.id} teamId={teamId} item={item} compact />
        ))}
      </ul>
    </Panel>
  );
}

function Initials({ name, src, size = 36 }: { name: string | null; src?: string | null; size?: number }) {
  const initials = (name ?? "?")
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-accent text-[11px] font-black text-accent-content"
      style={{ width: size, height: size }}
    >
      {initials}
    </span>
  );
}

/** Membros da equipe em grade compacta. */
export function MemberStrip({ members, total }: { members: DashboardData["teamMembers"]; total: number }) {
  if (members.length === 0) return <QuietEmpty icon={<Users size={18} />} text="Nenhum membro por aqui." />;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {members.map((m) => (
        <div key={m.id} className="flex items-center gap-3 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-2.5">
          <Initials name={m.name} src={m.avatarUrl} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{m.name ?? "Membro"}</span>
            <span className="stage-label text-base-content/45">{ROLE_LABEL[m.role] ?? m.role}</span>
          </span>
        </div>
      ))}
      {total > members.length && (
        <Link
          href="/dashboard/team?tab=membros"
          className="flex items-center justify-center rounded-tl-xl rounded-br-xl border border-dashed border-base-300 p-2.5 text-sm font-semibold text-base-content/55 hover:border-primary hover:text-primary"
        >
          +{total - members.length} membros
        </Link>
      )}
    </div>
  );
}

/** Próximo grande momento (competição) com contagem em dias. */
export function NextUpCard({
  event,
  fallback,
}: {
  event: { title: string; startAt: Date | string } | null;
  fallback?: ReactNode;
}) {
  if (!event) return fallback ? <>{fallback}</> : null;
  const days = daysUntil(event.startAt);
  return (
    <div className="stage-noise stage-shadow relative isolate overflow-hidden rounded-tl-2xl rounded-br-2xl bg-base-content p-5 text-base-100">
      <Gear size={90} tone="primary" motion="spin" className="pointer-events-none absolute -bottom-6 -right-6 opacity-90" />
      <p className="stage-kicker opacity-60">/ Próximo grande momento</p>
      <p className="mt-2 pr-16 text-lg font-black leading-tight tracking-tight">{event.title}</p>
      <p className="mt-4 flex items-baseline gap-2">
        <span className="text-5xl font-black leading-none tracking-tighter">{days}</span>
        <span className="text-sm font-semibold opacity-70">{days === 1 ? "dia" : "dias"}</span>
      </p>
      <p className="mt-1 text-xs opacity-60">{formatDate(event.startAt)}</p>
    </div>
  );
}

export type Shortcut = {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number }>;
  tone: Tone;
  external?: boolean;
};

/** Grade de atalhos (ferramentas). */
export function ShortcutGrid({ items, columns = 2 }: { items: Shortcut[]; columns?: 2 | 4 }) {
  return (
    <div className={cn("grid gap-2", columns === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2")}>
      {items.map((s) => {
        const Icon = s.icon;
        const cls =
          "group flex flex-col gap-3 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-3 transition-all hover:-translate-y-0.5 hover:border-primary/40";
        const inner = (
          <>
            <span className={cn("grid size-9 place-items-center rounded-tl-lg rounded-br-lg", toneFill[s.tone])}>
              <Icon size={17} />
            </span>
            <span className="flex items-center justify-between gap-1 text-sm font-bold">
              {s.label}
              <ArrowUpRight size={14} className="text-base-content/30 group-hover:text-primary" />
            </span>
          </>
        );
        return s.external ? (
          <a key={s.label} href={s.href} target="_blank" rel="noreferrer" className={cls}>
            {inner}
          <NewTabNote /></a>
        ) : (
          <Link key={s.label} href={s.href} className={cls}>
            {inner}
          </Link>
        );
      })}
    </div>
  );
}

/** Card de próximo passo (o "upgrade" das referências). */
export function NextStepCard({
  title,
  text,
  href,
  cta,
  tone = "accent",
}: {
  title: string;
  text: string;
  href: string;
  cta: string;
  tone?: "accent" | "secondary" | "primary";
}) {
  return (
    <div className={cn("stage-noise relative isolate overflow-hidden rounded-tl-2xl rounded-br-2xl p-5", toneFill[tone])}>
      <Flower size={64} tone={tone === "accent" ? "primary" : "accent"} motion="spin" className="pointer-events-none absolute -right-4 -top-4" />
      <p className="max-w-[80%] text-lg font-black leading-tight tracking-tight">{title}</p>
      <p className="mt-2 text-sm leading-relaxed opacity-85">{text}</p>
      <Link
        href={href}
        className={buttonClasses({ tone: "ink", size: "sm", className: "mt-4" })}
      >
        {cta} <ArrowRight size={14} />
      </Link>
    </div>
  );
}

/** Estado vazio discreto, para dentro de blocos. */
export function QuietEmpty({
  icon,
  text,
  href,
  cta,
}: {
  icon: ReactNode;
  text: string;
  href?: string;
  cta?: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-tl-xl rounded-br-xl border border-dashed border-base-300 bg-base-100/60 p-4 text-sm text-base-content/55">
      <span className="grid size-9 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-base-200 text-base-content/50">{icon}</span>
      <span className="min-w-0 flex-1">{text}</span>
      {href && cta && (
        <Link href={href} className="shrink-0 text-xs font-bold text-primary hover:underline">
          {cta}
        </Link>
      )}
    </div>
  );
}

/** Ícone colorido do tom, para listas. */
export function ToneIcon({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={cn("inline-flex", toneText[tone])}>{children}</span>;
}

/* ---------- Donut (distribuição genérica) ---------- */

export type DonutItem = {
  key: string;
  label: string;
  count: number;
  color: string;
};

export function modeDonutItems(
  rows: DashboardData["testsByMode"],
): DonutItem[] {
  return rows.map((r) => ({
    key: r.mode,
    label: MODE_META[r.mode]?.label ?? r.mode,
    count: r.count,
    color: MODE_META[r.mode]?.color ?? "var(--color-neutral)",
  }));
}

export function Donut({
  items,
  centerLabel,
}: {
  items: DonutItem[];
  centerLabel: string;
}) {
  const total = items.reduce((s, r) => s + r.count, 0);
  const R = 42;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative h-40 w-40">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke="var(--color-base-200)"
            strokeWidth="11"
          />
          {total > 0 &&
            items.map((r) => {
              const len = (r.count / total) * C;
              const seg = (
                <circle
                  key={r.key}
                  cx="50"
                  cy="50"
                  r={R}
                  fill="none"
                  stroke={r.color}
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray={`${Math.max(len - 3, 0.1)} ${C}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return seg;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] text-base-content/45">
            {centerLabel}
          </span>
          <span className="text-3xl font-black tracking-tight">{total}</span>
        </div>
      </div>

      {items.length > 0 && (
        <ul className="grid w-full grid-cols-2 gap-x-4 gap-y-1.5">
          {items.map((r) => (
            <li key={r.key} className="flex items-center gap-2 text-xs">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: r.color }}
              />
              <span className="truncate capitalize text-base-content/60">
                {r.label}
              </span>
              <span className="ml-auto font-semibold">{r.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- Card do perfil (coluna direita) ---------- */

export function ProfileCard({
  data,
  stats,
}: {
  data: DashboardData;
  stats: { icon: ReactNode; value: number | string; label: string }[];
}) {
  const { currentUser, persona, activeTeamName } = data;

  return (
    <div className="stage-paper overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100">
      {/* Faixa institucional RoboStage */}
      <div className="group relative isolate h-20 overflow-hidden bg-linear-to-r from-primary to-error sm:h-24">
        {/* Luz suave para integrar as três cores */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(115deg,transparent_15%,rgba(255,255,255,0.12)_50%,transparent_85%)]"
        />

        {/* Textura técnica discreta */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:linear-gradient(rgba(255,255,255,0.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.5)_1px,transparent_1px)] [background-size:28px_28px]"
        />

        {/* Traços geométricos inspirados em circuitos */}
        <svg
          aria-hidden="true"
          viewBox="0 0 480 96"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 size-full text-white"
          fill="none"
        >
          <g stroke="currentColor" strokeWidth="1" strokeOpacity="0.3">
            <path d="M250 96V68H278V40H318" />
            <path d="M310 96V82H350V54H390V26H430" />
            <path d="M370 96V76H400V66H450" />
            <path d="M480 18H450V38H426" />
            <path d="M280 0V16H302V28" />
          </g>
          <g fill="currentColor" fillOpacity="0.45">
            <circle cx="318" cy="40" r="2" />
            <circle cx="390" cy="54" r="2" />
            <circle cx="450" cy="66" r="2" />
            <circle cx="426" cy="38" r="2" />
            <circle cx="302" cy="28" r="2" />
          </g>
        </svg>

        {/* Assinatura geométrica */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-16 size-48 rotate-45 border border-white/20 sm:-right-4 sm:-top-24 sm:size-64"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-5 -top-12 size-36 rotate-45 border border-white/15 sm:right-12 sm:-top-16 sm:size-44"
        />

        {/* Acabamento inferior */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-white/30"
        />
      </div>

      <div className="-mt-10 flex flex-col items-center px-5 pb-5">
        <Avatar
          name={currentUser.name}
          src={currentUser.avatarUrl}
          size="w-20"
          ring
        />
        <p className="mt-3 text-base font-bold">{currentUser.name ?? "Você"}</p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
          <ToolBadge tone="primary">
            {PERSONA_LABEL[persona]}
          </ToolBadge>
          {activeTeamName && (
            <ToolBadge tone="paper">{activeTeamName}</ToolBadge>
          )}
        </div>

        <div
          className="mt-5 grid w-full gap-2"
          style={{
            gridTemplateColumns: `repeat(${stats.length}, minmax(0,1fr))`,
          }}
        >
          {stats.map((s) => (
            <div
              key={s.label}
              className="flex flex-col items-center gap-1 rounded-xl border border-base-300 bg-base-200/50 py-3"
              title={s.label}
            >
              <span className="text-base-content/50">{s.icon}</span>
              <span className="text-sm font-bold">{s.value}</span>
              <span className="text-[10px] text-base-content/45">
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}


/* ---------- Avatar ---------- */

export function Avatar({
  name,
  src,
  size = "w-10",
  ring = false,
}: {
  name: string | null;
  src?: string | null;
  size?: string;
  ring?: boolean;
}) {
  const initials = (name ?? "?")
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  return (
    <div className={`avatar ${src ? "" : "avatar-placeholder"}`}>
      <div
        className={`${size} rounded-full ${
          ring ? "ring-4 ring-base-100 ring-offset-0" : ""
        } ${src ? "" : "bg-accent text-accent-content"}`}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={name ?? "Avatar"} />
        ) : (
          <span className="text-sm font-bold">{initials}</span>
        )}
      </div>
    </div>
  );
}

/* ---------- Cabeçalho de seção ---------- */

export function SectionHeader({
  title,
  href,
  action = "Ver tudo",
}: {
  title: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      {href && (
        <Link
          href={href}
          className={textLink("quiet", "inline-flex items-center gap-1 text-xs font-medium text-base-content/50 hover:text-primary")}
        >
          {action}
          <ArrowUpRight size={12} />
        </Link>
      )}
    </div>
  );
}
