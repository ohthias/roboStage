"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Box, Camera, Layers3, Plus, Search, Trophy, Wrench } from "lucide-react";
import { PageHeader, PageShell, HeaderStat } from "@/components/stage/platform/PageHeader";
import { buttonClasses } from "@/components/stage/core/Button";
import { ToolInput, ToolSelect } from "@/components/stage/tool/Tool";
import { Mascot } from "@/components/stage/decor/Stickers";
import { TagChip, TagList } from "@/features/stagebook/components/labels/tag-chip";
import { MilestoneChip } from "@/features/stagebook/components/labels/milestone-chip";
import {
  NOTEBOOK_MAX_PHOTOS,
  seasonName,
  type NotebookCardDTO,
  type QuickbrickLeague,
} from "@/features/quickbrick/notebook/lib/notebook";
import { NotebookFormModal } from "./notebook-form";
import { fmtDate } from "./upload";

/** Estante de cadernos: capas, busca e filtro por tag. */
export function NotebookShelf({
  notebooks,
  leagues,
  headerAction,
}: {
  notebooks: NotebookCardDTO[];
  /** Ação extra no cabeçalho (ex.: "Transferir para equipe", no espaço pessoal). */
  headerAction?: ReactNode;
  /** Competições do usuário, com a marca de suporte ao QuickBrick. */
  leagues: QuickbrickLeague[];
}) {
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const [tagId, setTagId] = useState<string | null>(null);
  const [leagueId, setLeagueId] = useState<string | null>(null);

  const supported = leagues.filter((l) => l.supported);
  const soon = leagues.filter((l) => !l.supported);

  // Competições que aparecem nos cadernos (para o filtro).
  const notebookLeagues = useMemo(() => {
    const map = new Map(notebooks.flatMap((n) => (n.league ? [[n.league.id, n.league] as const] : [])));
    return [...map.values()].sort((a, b) => a.code.localeCompare(b.code));
  }, [notebooks]);

  const allTags = useMemo(() => {
    const map = new Map(notebooks.flatMap((n) => n.tags).map((t) => [t.id, t]));
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [notebooks]);

  const totals = useMemo(
    () => ({
      photos: notebooks.reduce((sum, n) => sum + n.photoCount, 0),
      diagrams: notebooks.reduce((sum, n) => sum + n.diagramCount, 0),
      studio: notebooks.filter((n) => n.studio).length,
    }),
    [notebooks],
  );

  const visible = notebooks.filter((n) => {
    const q = query.trim().toLowerCase();
    const matchesQuery = !q || [n.name, n.robotName, n.description].some((v) => v?.toLowerCase().includes(q));
    const matchesTag = !tagId || n.tags.some((t) => t.id === tagId);
    const matchesLeague = !leagueId || n.league?.id === leagueId;
    return matchesQuery && matchesTag && matchesLeague;
  });

  return (
    <div className="qb-paper min-h-full">
      <PageShell>
        <PageHeader
          kicker="Cadernos do robô"
          title="QuickBrick "
          highlight="Studio"
          description="Registre cada versão do robô com fotos, data e anotações, guarde o projeto 3D do Studio 2.0 e planeje estratégias, riscos e missões no mesmo caderno."
          sticker="gear"
          stickerTone="accent"
          actions={
            <>
              {headerAction}
              <Link href="/fll/quickbrick" className={buttonClasses({ tone: "outline", size: "sm" })}>
                <Wrench className="size-4" /> Ferramentas avulsas
              </Link>
              <button className={buttonClasses({ tone: "primary", size: "sm" })} onClick={() => setCreating(true)}>
                <Plus className="size-4" /> Novo caderno
              </button>
            </>
          }
        >
        </PageHeader>

        <CompetitionsStrip supported={supported} soon={soon} />

        {notebooks.length > 0 && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <ToolInput
              type="search"
              icon={<Search />}
              placeholder="Buscar caderno ou robô"
              aria-label="Buscar caderno ou robô"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full sm:w-72"
            />
            {notebookLeagues.length > 1 && (
              <ToolSelect
                className="sm:w-48"
                value={leagueId ?? ""}
                onChange={(e) => setLeagueId(e.target.value || null)}
                aria-label="Filtrar por competição"
              >
                <option value="">Todas as competições</option>
                {notebookLeagues.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.code}
                  </option>
                ))}
              </ToolSelect>
            )}
            {allTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por tag">
                <button
                  className={`stage-label rounded-tl-md rounded-br-md border px-2 py-1 transition-colors ${
                    tagId === null ? "border-base-content bg-base-content text-base-100" : "border-base-300 text-base-content/60 hover:border-base-content/40"
                  }`}
                  onClick={() => setTagId(null)}
                >
                  Todas
                </button>
                {allTags.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTagId(tagId === t.id ? null : t.id)}
                    aria-pressed={tagId === t.id}
                    className={`rounded-full transition ${tagId === t.id ? "ring-2 ring-base-content/30 ring-offset-1" : "opacity-80 hover:opacity-100"}`}
                  >
                    <TagChip tag={t} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {notebooks.length === 0 ? (
          <section className="stage-paper relative isolate flex min-h-80 flex-col items-center justify-center overflow-hidden rounded-tl-3xl rounded-br-3xl border border-dashed border-base-300 bg-base-100 px-6 py-14 text-center">
            <Mascot size={84} rotate={-6} className="mb-4" />
            <p className="stage-kicker text-base-content/45">/ Comece por aqui</p>
            <h2 className="mt-1 text-3xl font-black tracking-tight">Seu primeiro caderno</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-base-content/60">
              Um caderno por robô: até {NOTEBOOK_MAX_PHOTOS} fotos de versões, o modelo 3D e os diagramas da equipe.
            </p>
            <button className={buttonClasses({ tone: "primary", size: "md", className: "mt-6" })} onClick={() => setCreating(true)}>
              <Plus className="size-4" /> Criar caderno
            </button>
          </section>
        ) : visible.length === 0 ? (
          <p className="rounded-tl-xl rounded-br-xl border border-dashed border-base-300 py-10 text-center text-sm text-base-content/55">
            Nenhum caderno encontrado com esse filtro.
          </p>
        ) : (
          <section className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-9 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((n) => (
              <NotebookCover key={n.id} notebook={n} />
            ))}
          </section>
        )}
      </PageShell>

      {creating && <NotebookFormModal open leagues={leagues} onClose={() => setCreating(false)} />}
    </div>
  );
}

function NotebookCover({ notebook: n }: { notebook: NotebookCardDTO }) {
  const color = n.coverColor ?? "#cf2a2a";
  return (
    <article className="group">
      <Link
        href={`/dashboard/quickbrick/${n.id}`}
        className="qb-spiral stage-noise relative block aspect-[4/5] overflow-hidden rounded-tr-lg rounded-br-lg border border-black/20 shadow-[4px_4px_0_0_var(--stage-shadow)] transition duration-200 group-hover:-translate-y-1 group-hover:shadow-[8px_8px_0_0_var(--stage-shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-offset-2"
        style={{
          background: `linear-gradient(135deg, ${color}, color-mix(in oklab, ${color} 70%, black))`,
        }}
        aria-label={`Abrir ${n.name}`}
      >
        {/* textura de capa dura */}
        <span
          aria-hidden
          className="absolute inset-0 opacity-25 mix-blend-overlay"
          style={{
            backgroundImage:
              "repeating-linear-gradient(45deg, rgba(255,255,255,.25) 0 1px, transparent 1px 6px)",
          }}
        />
        {n.league && (
          <span
            className={`stage-label absolute left-6 top-5 rounded-tl-md rounded-br-md px-2 py-0.5 ${
              n.league.supported ? "bg-white/90 text-black/75" : "bg-black/35 text-white/80"
            }`}
            title={n.league.name}
          >
            {n.league.code}
          </span>
        )}
        {/* elástico */}
        <span aria-hidden className="absolute bottom-0 right-6 top-0 w-2 bg-black/25" />

        {n.coverUrl && (
          <span className="qb-polaroid absolute right-9 top-6 w-[46%] rotate-[4deg]">
            <span className="qb-tape" aria-hidden />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={n.coverUrl} alt="" className="aspect-square w-full rounded-sm object-cover" />
          </span>
        )}

        {/* etiqueta */}
        <span className="absolute bottom-4 left-4 right-8 rounded-tl-lg sm:bottom-6 sm:left-6 sm:right-12 rounded-br-lg border border-black/10 bg-base-100 px-3 py-2.5 shadow-[3px_3px_0_0_rgb(0_0_0/0.35)]">
          <span className="block truncate text-sm font-black leading-tight tracking-tight text-base-content sm:text-lg">{n.name}</span>
          <span className="stage-label mt-0.5 block truncate text-base-content/50">
            {n.robotName ? `Robô ${n.robotName}` : (seasonName(n.season) ?? "Caderno do robô")}
          </span>
        </span>
      </Link>

      <div className="mt-3 space-y-2 px-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-base-content/55">
          <span className="inline-flex items-center gap-1" title="Fotos / versões">
            <Camera className="size-3.5" /> {n.photoCount}/{NOTEBOOK_MAX_PHOTOS}
          </span>
          <span className="inline-flex items-center gap-1" title="Diagramas">
            <Layers3 className="size-3.5" /> {n.diagramCount}
          </span>
          {n.studio && (
            <span className="inline-flex items-center gap-1" title="Projeto do Studio 2.0">
              <Box className="size-3.5" /> 3D
            </span>
          )}
          <span className="ml-auto">{fmtDate(n.updatedAt)}</span>
        </div>
        {(n.tags.length > 0 || n.milestone) && (
          <div className="flex flex-wrap items-center gap-1">
            {n.milestone && <MilestoneChip milestone={n.milestone} size="xs" />}
            <TagList tags={n.tags} />
          </div>
        )}
      </div>
    </article>
  );
}

/** Faixa com as competições do usuário e o suporte de cada uma ao QuickBrick. */
function CompetitionsStrip({ supported, soon }: { supported: QuickbrickLeague[]; soon: QuickbrickLeague[] }) {
  if (supported.length === 0) {
    return (
      <div className="flex flex-col gap-3 rounded-tl-2xl rounded-br-2xl border border-accent/40 bg-accent/10 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-start gap-3 text-sm text-base-content/75">
          <span className="grid size-8 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-accent text-accent-content">
            <Trophy className="size-4" />
          </span>
          <span>
            O QuickBrick Studio está disponível para a <b>FIRST LEGO League Challenge</b> e a <b>OBR Resgate</b>.
            Adicione uma delas às suas competições para criar cadernos
            {soon.length ? ` — ${soon.map((l) => l.code).join(", ")} ainda não têm suporte.` : "."}
          </span>
        </p>
        <Link href="/dashboard/leagues" className={buttonClasses({ tone: "primary", size: "sm", className: "shrink-0" })}>
          Ligas e Competições
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="qb-label mr-1">Suas competições</span>
      {supported.map((l) => (
        <span
          key={l.id}
          className="stage-label inline-flex items-center gap-1 rounded-tl-md rounded-br-md bg-primary px-2 py-1 text-primary-content"
          title={l.name}
        >
          <Trophy className="size-3" /> {l.code}
          {l.profile === "obr-resgate" && <span className="opacity-70">· arena e falhas</span>}
        </span>
      ))}
      {soon.map((l) => (
        <span
          key={l.id}
          className="stage-label inline-flex items-center gap-1 rounded-tl-md rounded-br-md border border-dashed border-base-300 px-2 py-1 text-base-content/50"
          title={`${l.name}, em breve`}
        >
          {l.code} · em breve
        </span>
      ))}
    </div>
  );
}
