import { History, Play, Sparkles, type LucideIcon } from "lucide-react";
import { PlainCard, ToolBadge } from "@/components/stage/tool/Tool";
import { kit } from "@/components/stage/tool/kit-classes";
import { riseDelay, statusBadge } from "@/features/labtest/components/shared";
import Image from "next/image";
import Link from "next/link";
import { TagList } from "@/features/stagebook/components/labels/tag-chip";
import { MilestoneChip } from "@/features/stagebook/components/labels/milestone-chip";
import type { MilestoneDTO, TagDTO } from "@/features/stagebook/types/labels";
import {
  getModeMeta,
  getRunVariant,
  getTestImage,
  type RunVariant,
  summarizeConfig,
  type TestImage,
} from "@/features/labtest/lib/catalog";

export type LabTestCardData = {
  id: string;
  name: string;
  mode: string;
  status: string;
  description: string | null;
  season: string | null;
  config: unknown;
  createdAt: Date | string;
  /** Data da execução mais recente (null = nunca executado). */
  lastExecutedAt?: Date | string | null;
  executionCount?: number;
  /** Pontos da última execução; null quando o modo não pontua. */
  lastScore?: number | null;
  /** Tags e milestone universais (mesmo catálogo das outras ferramentas). */
  tags?: TagDTO[];
  milestone?: MilestoneDTO | null;
};

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const relativeFormatter = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

/** "há 3 horas", "ontem", "há 2 semanas"… */
function relativeTime(value: Date) {
  const diff = (value.getTime() - Date.now()) / 1000;
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["second", 60],
    ["minute", 60],
    ["hour", 24],
    ["day", 7],
    ["week", 4.35],
    ["month", 12],
    ["year", Infinity],
  ];
  let amount = diff;
  for (const [unit, size] of steps) {
    if (Math.abs(amount) < size) return relativeFormatter.format(Math.round(amount), unit);
    amount /= size;
  }
  return dateFormatter.format(value);
}

const toDate = (v: Date | string | null | undefined) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};


export function TestImagePreview({
  image,
  modeIcon: ModeIcon,
}: {
  image: TestImage;
  modeIcon: LucideIcon;
}) {
  if (Array.isArray(image) && image.length > 0) {
    return (
      <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-1 p-1.5">
        {image.slice(0, 4).map((source, index) => (
          <div
            key={`${source}-${index}`}
            className="relative min-h-0 overflow-hidden rounded-lg bg-base-100/70"
          >
            <Image
              src={source}
              alt={`Missão ${index + 1}`}
              fill
              sizes="112px"
              className="object-contain p-1 transition-transform duration-300 group-hover:scale-[1.04]"
            />
          </div>
        ))}
      </div>
    );
  }

  if (typeof image === "string" && image) {
    return (
      <>
        <Image
          src={image}
          alt=""
          fill
          sizes="(max-width: 640px) 160px, 224px"
          className="object-contain transition-transform duration-300 group-hover:scale-[1.04]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-base-300/20 to-transparent" />
      </>
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex size-12 items-center justify-center rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 text-base-content/40 transition-colors duration-200 group-hover:border-primary/30 group-hover:text-primary">
        <ModeIcon className="size-5" strokeWidth={1.7} />
      </div>
    </div>
  );
}

/**
 * Prévia dos modos especiais de run: logo da temporada (ou as imagens do
 * teste, quando não há logo) + selo com o ícone do modo.
 */
function RunVariantPreview({
  variant,
  image,
  modeIcon,
}: {
  variant: RunVariant;
  image: TestImage;
  modeIcon: LucideIcon;
}) {
  const Icon = variant.icon;
  return (
    <div className="relative flex h-full w-full items-center justify-center">
      {variant.logo ? (
        <Image
          src={variant.logo}
          alt=""
          fill
          sizes="(max-width: 640px) 160px, 224px"
          className="object-contain p-6 opacity-90 transition-transform duration-300 group-hover:scale-[1.04]"
        />
      ) : (
        <TestImagePreview image={image} modeIcon={modeIcon} />
      )}
      <span
        className="absolute bottom-2 left-2 z-10 inline-flex items-center gap-1.5 rounded-tl-lg rounded-br-lg bg-primary px-2 py-1 text-[11px] font-semibold text-primary-content shadow-sm"
        title={`${variant.competition} · ${variant.label}`}
      >
        <Icon className="size-3.5" strokeWidth={2.2} />
        <span className="max-sm:sr-only">{variant.label}</span>
      </span>
    </div>
  );
}

function cardData(test: LabTestCardData) {
  const modeMeta = getModeMeta(test.mode);
  const status = statusBadge(test.status);
  const lastRun = toDate(test.lastExecutedAt);
  const created = toDate(test.createdAt);
  const count = test.executionCount ?? 0;
  return {
    modeMeta,
    ModeIcon: modeMeta.icon,
    testImage: getTestImage(test),
    runVariant: getRunVariant(test),
    configSummary: summarizeConfig(test.mode, test.config),
    status,
    lastRunLabel: lastRun
      ? `Última execução ${relativeTime(lastRun)}`
      : created
        ? `Criado em ${dateFormatter.format(created)} · ainda não executado`
        : "Ainda não executado",
    lastRunTitle: lastRun ? lastRun.toLocaleString("pt-BR") : undefined,
    countLabel: count === 1 ? "1 execução" : `${count} execuções`,
    count,
    hasScore: typeof test.lastScore === "number",
  };
}

function Preview({ data }: { data: ReturnType<typeof cardData> }) {
  return data.runVariant ? (
    <RunVariantPreview variant={data.runVariant} image={data.testImage} modeIcon={data.ModeIcon} />
  ) : (
    <TestImagePreview image={data.testImage} modeIcon={data.ModeIcon} />
  );
}

/** Selos da linha de metadados (modo, temporada, execuções, milestone, tags). */
function MetaBadges({ test, data, withLabels = true }: { test: LabTestCardData; data: ReturnType<typeof cardData>; withLabels?: boolean }) {
  const ModeIcon = data.ModeIcon;
  return (
    <div className="relative z-10 flex flex-wrap items-center gap-1">
      <ToolBadge tone="secondary">
        <ModeIcon className="size-3" /> {data.modeMeta.label}
      </ToolBadge>
      {test.season && <ToolBadge className="font-mono uppercase">{test.season}</ToolBadge>}
      {data.count > 0 && <ToolBadge>{data.countLabel}</ToolBadge>}
      {withLabels && test.milestone && <MilestoneChip milestone={test.milestone} size="xs" />}
      {withLabels && <TagList tags={test.tags ?? []} />}
    </div>
  );
}

function ScorePill({ score, tone = "dark" }: { score: number; tone?: "dark" | "onColor" }) {
  return (
    <span
      className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-sm font-bold tabular-nums ${
        tone === "onColor" ? "bg-black/30 text-white backdrop-blur-sm" : "bg-base-content text-base-100"
      }`}
      title="Pontos na última execução"
    >
      {score}
      <span className="ml-0.5 text-[10px] font-semibold opacity-70">pts</span>
    </span>
  );
}

/**
 * Card do LabTest no kit ferramenta (PlainCard + ToolBadge). Título é o link
 * principal (esticado sobre o card); "Executar" fica por cima, com link
 * próprio. O `featured` mantém a versão imersiva para o teste executado mais
 * recentemente. Entram com `animate-rise` escalonado pelo `index`.
 */
export function LabTestCard({
  test,
  viewMode,
  featured = false,
  index = 0,
}: {
  test: LabTestCardData;
  viewMode: "grid" | "list";
  /** Teste executado mais recentemente — destaque na primeira página. */
  featured?: boolean;
  /** Posição na lista (atraso da animação de entrada). */
  index?: number;
}) {
  const data = cardData(test);
  const href = `/dashboard/labtest/${test.id}`;
  const executeHref = `/dashboard/labtest/${test.id}/execute`;
  const rise = "motion-safe:animate-rise";

  const titleLink = (className = "") => (
    <Link href={href} className={`min-w-0 outline-none after:absolute after:inset-0 after:z-0 after:content-[''] focus-visible:underline ${className}`}>
      {test.name}
    </Link>
  );

  const statusBadgeEl = (
    <ToolBadge tone={data.status.tone} dot>
      {data.status.label}
    </ToolBadge>
  );

  const executeLink = (label: string, className = "") => (
    <Link href={executeHref} className={`${kit.btn} ${kit.sm} relative z-10 ${className}`}>
      <Play /> {label}
    </Link>
  );

  const lastRun = (
    <span className="inline-flex items-center gap-1" title={data.lastRunTitle}>
      <History className="size-3" /> {data.lastRunLabel}
    </span>
  );

  // --- Lista ---------------------------------------------------------------
  if (viewMode === "list") {
    return (
      <div className={rise} style={riseDelay(index)}>
        <PlainCard
          className="focus-within:ring-2 focus-within:ring-primary/30 sm:min-h-32 sm:[&>div:last-child]:pl-[11.5rem]"
          title={
            <span className="flex flex-wrap items-center gap-2">
              {titleLink("text-sm transition-colors group-hover:text-primary")}
              {statusBadgeEl}
              {featured && (
                <ToolBadge tone="primary">
                  <Sparkles className="size-3" /> Mais recente
                </ToolBadge>
              )}
            </span>
          }
          actions={
            <div className="flex items-center gap-1.5">
              {data.hasScore && <ScorePill score={test.lastScore as number} />}
              {executeLink("Executar", "hover:border-primary/40 hover:text-primary")}
            </div>
          }
          description={test.description || data.configSummary}
          meta={
            <>
              {lastRun}
            </>
          }
        >
          <div className="pointer-events-none absolute inset-y-2 left-2 hidden w-40 overflow-hidden rounded-md bg-primary/[0.06] sm:block">
            <Preview data={data} />
          </div>
          <MetaBadges test={test} data={data} />
        </PlainCard>
      </div>
    );
  }

  // --- Grade: destaque imersivo ---------------------------------------------
  if (featured) {
    return (
      <article
        className={`${rise} group relative isolate flex min-h-[400px] flex-col justify-end overflow-hidden rounded-lg text-white shadow-sm transition-shadow duration-[var(--duration-base)] ease-[var(--ease-out)] focus-within:ring-2 focus-within:ring-primary/40 hover:shadow-lg md:col-span-2`}
        style={{
          ...riseDelay(index),
          background:
            "linear-gradient(180deg, color-mix(in oklab, var(--color-primary) 9%, var(--color-base-100)) 0%, color-mix(in oklab, var(--color-primary) 22%, var(--color-base-100)) 38%, var(--color-primary) 72%, color-mix(in oklab, var(--color-primary) 80%, black) 100%)",
        }}
      >
        <div className="absolute inset-x-0 top-0 h-[62%] transition-transform duration-[var(--duration-slow)] ease-[var(--ease-out)] group-hover:scale-[1.03]">
          <Preview data={data} />
        </div>
        <div className="absolute left-3 top-3 z-10 flex gap-1 [&>span]:bg-white/80 [&>span]:backdrop-blur">
          {statusBadgeEl}
          <ToolBadge tone="primary">
            <Sparkles className="size-3" /> Executado mais recentemente
          </ToolBadge>
        </div>

        <div className="relative space-y-3 p-5 pt-10">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-2xl font-bold leading-tight tracking-tight drop-shadow-sm">{titleLink()}</h3>
            {data.hasScore && <ScorePill score={test.lastScore as number} tone="onColor" />}
          </div>
          <p className="line-clamp-2 max-w-2xl text-sm text-white/80">{test.description || data.configSummary}</p>
          <div className="[&_span]:bg-white/15 [&_span]:text-white">
            <MetaBadges test={test} data={data} withLabels={false} />
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {executeLink("Nova execução", "h-10 border-transparent bg-white px-6 text-base-content hover:bg-white/90")}
            <span className="text-xs text-white/75" title={data.lastRunTitle}>
              {data.lastRunLabel}
            </span>
          </div>
        </div>
      </article>
    );
  }

  // --- Grade: card padrão ---------------------------------------------------
  return (
    <div className={`${rise} h-full`} style={riseDelay(index)}>
      <PlainCard
        className="flex h-full flex-col focus-within:ring-2 focus-within:ring-primary/30 [&>div:last-child]:flex [&>div:last-child]:flex-1 [&>div:last-child]:flex-col [&>div:last-child>div:nth-child(3)]:flex [&>div:last-child>div:nth-child(3)]:flex-1 [&>div:last-child>div:nth-child(3)]:flex-col"
        media={
          <div className="relative h-40 bg-primary/[0.06]">
            <Preview data={data} />
            <div className="absolute left-2 top-2 z-10 [&>span]:bg-base-100/90 [&>span]:backdrop-blur">{statusBadgeEl}</div>
          </div>
        }
        title={titleLink("text-sm transition-colors group-hover:text-primary")}
        actions={data.hasScore ? <ScorePill score={test.lastScore as number} /> : undefined}
        description={test.description || data.configSummary}
      >
        <MetaBadges test={test} data={data} />
        <p className="mt-2 text-[11px] text-base-content/50">{lastRun}</p>
        <div className="mt-auto pt-3">{executeLink("Nova execução", "w-full hover:border-primary/40 hover:text-primary")}</div>
      </PlainCard>
    </div>
  );
}
