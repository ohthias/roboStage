"use client";

import Link from "next/link";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import { ArrowUpRight, Check, ChevronDown, Eye, Info, Pencil, Sparkles, Trash2, Trophy, Users } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import {
  ACCESS_META,
  FEATURES,
  GENERAL_FEATURES,
  getLeagueAccess,
  type AccessLevel,
  type FeatureId,
} from "@/features/stagebook/lib/league-features";
import { getLeagueBrand } from "@/features/leagues/shared/lib/league-branding";
import Image from "next/image";
import { SettingsCard, SettingsGroup, SettingsStat } from "@/features/stagebook/settings/components/settings-card";
import {
  Segmented,
  ToolBadge,
  ToolButton,
  ToolDialog,
  ToolEmpty,
  ToolInput,
  ToolTabs,
  cn,
  type Tone,
} from "@robostage/stageui";
import { removeLeagueInterest, saveLeagueInterest, type LeagueRelation } from "../actions";
import { competitionHref, type CompetitionKey } from "../lib/implemented";
import { identityOf, type CompetitionIdentity } from "../lib/identity";

import { unwrapAction, type ActionResult } from "@/lib/action-result";

export type LeagueItem = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  /** Competição implementada a que a liga pertence (FLL, FTC ou OBR). */
  competition: CompetitionKey;
  relation: LeagueRelation | null;
  teamName: string | null;
  season: string | null;
};

type Tab = "ligas" | "comparar";
type Filter = "all" | "participante" | "interessado" | "none";

const RELATION_LABEL: Record<LeagueRelation, string> = {
  participante: "Participo",
  interessado: "Acompanhando",
};

const RELATION_HINT: Record<LeagueRelation, string> = {
  participante: "Sua equipe compete nesta liga. Libera os recursos da liga no LabTest, QuickBrick e ThinkLab.",
  interessado: "Você só quer acompanhar: notícias e páginas da liga, sem vincular equipe ou temporada.",
};

/** Ranking para escolher o melhor nível de acesso entre várias ligas. */
const LEVEL_RANK: Record<AccessLevel, number> = { soon: 0, paused: 1, simple: 2, full: 3 };

const LEVEL_TONE: Record<AccessLevel, Tone> = { full: "primary", simple: "info", paused: "warning", soon: "ink" };

function LevelBadge({ level }: { level: AccessLevel }) {
  return <ToolBadge tone={LEVEL_TONE[level]}>{ACCESS_META[level].label}</ToolBadge>;
}

export function LeaguesView({ leagues: serverLeagues, news }: { leagues: LeagueItem[]; news?: ReactNode }) {
  const { addToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [items, setItems] = useState(serverLeagues);
  // Dados novos do servidor (revalidação) substituem o estado local otimista.
  const [lastServer, setLastServer] = useState(serverLeagues);
  if (lastServer !== serverLeagues) {
    setLastServer(serverLeagues);
    setItems(serverLeagues);
  }

  const [tab, setTab] = useState<Tab>("ligas");
  const [filter, setFilter] = useState<Filter>("all");

  // Edição
  const [editing, setEditing] = useState<LeagueItem | null>(null);
  const [draftRelation, setDraftRelation] = useState<LeagueRelation>("participante");
  const [draftTeam, setDraftTeam] = useState("");
  const [draftSeason, setDraftSeason] = useState("");

  const accessById = useMemo(() => new Map(items.map((l) => [l.id, getLeagueAccess(l)])), [items]);

  const counts = useMemo(
    () => ({
      all: items.length,
      participante: items.filter((l) => l.relation === "participante").length,
      interessado: items.filter((l) => l.relation === "interessado").length,
      none: items.filter((l) => !l.relation).length,
    }),
    [items],
  );

  const filtered = useMemo(
    () =>
      items.filter((league) => {
        if (filter === "all") return true;
        if (filter === "none") return !league.relation;
        return league.relation === filter;
      }),
    [items, filter],
  );

  // Recursos liberados pelas ligas em que o usuário participa (melhor nível de cada um).
  const unlocked = useMemo(() => {
    const participating = items.filter((l) => l.relation === "participante");
    return FEATURES.map((feature) => {
      let best: AccessLevel | null = null;
      for (const league of participating) {
        const level = accessById.get(league.id)?.features.find((f) => f.id === feature.id)?.level;
        if (level && (best === null || LEVEL_RANK[level] > LEVEL_RANK[best])) best = level;
      }
      return { feature, level: best };
    });
  }, [items, accessById]);

  function patchLocal(id: string, patch: Partial<LeagueItem>) {
    setItems((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }

  function run(action: () => Promise<ActionResult>, success: string, rollback: () => void) {
    startTransition(async () => {
      try {
        unwrapAction(await action());
        addToast(success, "success");
      } catch (error) {
        rollback();
        addToast(error instanceof Error ? error.message : "Não foi possível atualizar a liga.", "error");
      }
    });
  }

  function follow(league: LeagueItem) {
    patchLocal(league.id, { relation: "interessado", teamName: null, season: null });
    run(
      () => saveLeagueInterest({ leagueId: league.id, relationType: "interessado" }),
      `Acompanhando ${league.code}.`,
      () => patchLocal(league.id, league),
    );
  }

  function remove(league: LeagueItem) {
    patchLocal(league.id, { relation: null, teamName: null, season: null });
    run(() => removeLeagueInterest(league.id), `${league.code} removida da sua lista.`, () => patchLocal(league.id, league));
  }

  function openEditor(league: LeagueItem, relation?: LeagueRelation) {
    setEditing(league);
    setDraftRelation(relation ?? league.relation ?? "participante");
    setDraftTeam(league.teamName ?? "");
    setDraftSeason(league.season ?? getLeagueBrand(league).seasons[0] ?? "");
  }

  function saveEditor() {
    if (!editing) return;
    const league = editing;
    const participates = draftRelation === "participante";
    const next = {
      relation: draftRelation,
      teamName: participates ? draftTeam.trim() || null : null,
      season: participates ? draftSeason.trim() || null : null,
    };
    patchLocal(league.id, next);
    setEditing(null);
    run(
      () =>
        saveLeagueInterest({
          leagueId: league.id,
          relationType: draftRelation,
          teamName: next.teamName,
          season: next.season,
        }),
      "Liga atualizada.",
      () => patchLocal(league.id, league),
    );
  }

  const editingBrand = editing ? getLeagueBrand(editing) : null;
  const EditIcon = editing ? identityOf(editing).icon : Trophy;

  return (
    <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-3">
        <SettingsStat
          filled
          icon={<Trophy size={18} />}
          label={counts.all === 1 ? "Liga disponível" : "Ligas disponíveis"}
          value={counts.all}
          hint="com ferramentas no RoboStage"
        />
        <SettingsStat
          icon={<Users size={18} />}
          label="Participo"
          value={counts.participante}
          hint={counts.participante ? "liberam recursos nas ferramentas" : "nenhuma equipe vinculada"}
        />
        <SettingsStat
          icon={<Eye size={18} />}
          label="Acompanho"
          value={counts.interessado}
          hint="notícias e páginas da liga"
        />
      </div>

      {/* Recursos liberados para o usuário */}
      <SettingsCard
        icon={Sparkles}
        title="Recursos liberados para você"
        description={
          counts.participante === 0
            ? "Marque “Participo” em uma liga para ver o que ela libera nas ferramentas."
            : `Melhor nível entre ${counts.participante === 1 ? "a liga em que você participa" : `as ${counts.participante} ligas em que você participa`}.`
        }
      >
        <ul className="grid grid-cols-2 gap-px bg-base-300 md:grid-cols-3 xl:grid-cols-5">
          {unlocked.map(({ feature, level }) => (
            <li key={feature.id} className={cn("bg-base-100 p-3 odd:last:col-span-2 sm:p-4 md:odd:last:col-span-1", !level && "text-base-content/50")}>
              <p className="stage-label text-base-content/45">{feature.tool}</p>
              <p className="mt-1 text-sm font-bold leading-snug">{feature.label}</p>
              <div className="mt-2">{level ? <LevelBadge level={level} /> : <ToolBadge>Não liberado</ToolBadge>}</div>
            </li>
          ))}
        </ul>
        <p className="border-t border-base-300 px-5 py-2.5 text-[12px] text-base-content/55">
          Em qualquer liga: {GENERAL_FEATURES.join(", ")}.
        </p>
      </SettingsCard>

      <SettingsGroup
        title="Competições"
        description="Marque onde sua equipe compete ou o que você acompanha. Cada competição libera um conjunto diferente de recursos."
        action={
          <ToolTabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "ligas", label: <><Trophy size={14} /> Ligas</> },
              { value: "comparar", label: <><Eye size={14} /> Comparar recursos</> },
            ]}
          />
        }
      >
        {tab === "ligas" ? (
          <div className="space-y-4 py-5" aria-label="Ligas">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="stage-kicker text-base-content/45">
                / {filtered.length} {filtered.length === 1 ? "liga" : "ligas"}
              </p>
              <div className="-mx-5 max-w-[calc(100%+2.5rem)] overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:max-w-full sm:px-0">
                <Segmented<Filter>
                  className="whitespace-nowrap"
                  label="Filtrar ligas"
                  value={filter}
                  onChange={setFilter}
                  options={[
                    { value: "all", label: `Todas · ${counts.all}` },
                    { value: "participante", label: `Participo · ${counts.participante}` },
                    { value: "interessado", label: `Acompanho · ${counts.interessado}` },
                    { value: "none", label: `Não adicionadas · ${counts.none}` },
                  ]}
                />
              </div>
            </div>

            {items.length === 0 ? (
              <ToolEmpty icon={<Trophy />} title="Nenhuma liga disponível" description="As ligas do RoboStage (FLL, FTC, OBR, WRO e FRC) ainda não estão no catálogo." />
            ) : filtered.length === 0 ? (
              <ToolEmpty icon={<Trophy />} title="Nenhuma liga neste filtro" description="Escolha outro filtro para ver as demais ligas." />
            ) : (
              <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {filtered.map((league) => (
                  <LeagueCard
                    key={league.id}
                    league={league}
                    access={accessById.get(league.id)!}
                    pending={isPending}
                    onEdit={() => openEditor(league)}
                    onParticipate={() => openEditor(league, "participante")}
                    onFollow={() => follow(league)}
                    onRemove={() => remove(league)}
                  />
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="py-5">
            <CompareTable items={items} accessById={accessById} />
          </div>
        )}
      </SettingsGroup>

      {news}

      {/* Edição da relação com a liga */}
      <ToolDialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        size="md"
        icon={<EditIcon />}
        title={editing?.name ?? "Liga"}
        description="Diga como você se relaciona com esta liga."
        footer={
          <>
            <ToolButton onClick={() => setEditing(null)}>Cancelar</ToolButton>
            <ToolButton variant="primary" icon={<Check />} onClick={saveEditor} disabled={isPending}>
              Salvar
            </ToolButton>
          </>
        }
      >
        {editing && (
          <div className="space-y-4 pb-2">
            <div className="space-y-1.5">
              <p className="text-[12px] font-bold text-base-content/80">Sua relação</p>
              <Segmented<LeagueRelation>
                label="Sua relação com a liga"
                value={draftRelation}
                onChange={setDraftRelation}
                options={(Object.keys(RELATION_LABEL) as LeagueRelation[]).map((r) => ({ value: r, label: RELATION_LABEL[r] }))}
              />
              <p className="text-[11px] leading-4 text-base-content/50">{RELATION_HINT[draftRelation]}</p>
            </div>

            {draftRelation === "participante" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-[12px] font-bold text-base-content/80">
                    Nome da equipe <span className="font-normal text-base-content/45">(opcional)</span>
                  </span>
                  <ToolInput value={draftTeam} maxLength={80} onChange={(e) => setDraftTeam(e.target.value)} placeholder="Ex.: Robôs do Cerrado" />
                  <span className="block text-[11px] text-base-content/50">Como aparece no painel e no Legado.</span>
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] font-bold text-base-content/80">
                    Temporada <span className="font-normal text-base-content/45">(opcional)</span>
                  </span>
                  <ToolInput
                    value={draftSeason}
                    maxLength={40}
                    list={`seasons-${editing.id}`}
                    onChange={(e) => setDraftSeason(e.target.value)}
                    placeholder="Ex.: 2026/2027"
                  />
                  <datalist id={`seasons-${editing.id}`}>
                    {editingBrand?.seasons.map((s) => <option key={s} value={s} />)}
                  </datalist>
                  <span className="block text-[11px] text-base-content/50">Usada para filtrar testes e missões da temporada.</span>
                </label>
                {editingBrand && editingBrand.seasons.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 sm:col-span-2">
                    {editingBrand.seasons.map((s) => (
                      <ToolButton key={s} size="xs" active={draftSeason === s} onClick={() => setDraftSeason(s)}>
                        {s}
                      </ToolButton>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="rounded-md border border-base-300 p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">O que esta liga libera</p>
              <ul className="space-y-1.5">
                {getLeagueAccess(editing).features.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-2 text-[13px]">
                    <span>{f.label}</span>
                    <LevelBadge level={f.level} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </ToolDialog>
    </div>
  );
}

function LeagueCard({
  league,
  access,
  pending,
  onEdit,
  onParticipate,
  onFollow,
  onRemove,
}: {
  league: LeagueItem;
  access: ReturnType<typeof getLeagueAccess>;
  pending: boolean;
  onEdit: () => void;
  onParticipate: () => void;
  onFollow: () => void;
  onRemove: () => void;
}) {
  const brand = getLeagueBrand(league);
  const id = identityOf(league);
  const Icon = id.icon;
  const participates = league.relation === "participante";
  const released = access.features.filter((f) => f.level === "full" || f.level === "simple").length;

  return (
    <li
      className={cn(
        "group flex flex-col overflow-hidden rounded-tl-[26px] rounded-br-[26px] rounded-tr-md rounded-bl-md border bg-base-100 transition-[box-shadow,transform] duration-200",
        participates
          ? "stage-shadow border-base-content/80"
          : "border-base-300 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_var(--stage-shadow)]",
      )}
    >
      {/* Faixa da competição: ícone próprio, código grande e logo oficial */}
      <div className={cn("stage-noise relative overflow-hidden px-5 pb-5 pt-4", id.band)}>
        <Icon
          aria-hidden
          strokeWidth={1.25}
          className="pointer-events-none absolute -bottom-10 -right-8 size-44 rotate-12 opacity-[0.14] transition-transform duration-500 group-hover:rotate-[24deg]"
        />
        <div className="relative flex items-start justify-between gap-3">
          <span className="stage-shadow-sm grid size-11 shrink-0 place-items-center rounded-tl-xl rounded-br-xl rounded-tr-sm rounded-bl-sm border border-base-content/80 bg-base-100">
            <Icon size={20} strokeWidth={2.25} className={id.ink} />
          </span>
          {league.relation ? (
            <span
              className={cn(
                "stage-label inline-flex items-center gap-1 rounded-tl-md rounded-br-md border px-2 py-1",
                participates ? "border-base-content/80 bg-base-content text-base-100" : "border-current/40 bg-base-100/15",
              )}
            >
              {participates ? <Check size={11} strokeWidth={3} /> : <Eye size={11} />}
              {RELATION_LABEL[league.relation]}
            </span>
          ) : (
            <span className="stage-label rounded-tl-md rounded-br-md border border-current/30 px-2 py-1 opacity-75">Não adicionada</span>
          )}
        </div>

        <div className="relative mt-6 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-mono text-[10px] font-bold uppercase tracking-[0.22em] opacity-75">/ {id.edition}</p>
            <p className="mt-1 text-5xl font-black uppercase italic leading-[0.85] tracking-tight">{id.mark}</p>
          </div>
          <LogoPlate logo={id.logo} name={league.name} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-black leading-tight tracking-tight">{league.name}</h3>
        {(brand.tagline || league.description) && (
          <p className="mt-1.5 line-clamp-3 text-[13px] leading-5 text-base-content/60">{league.description || brand.tagline}</p>
        )}

        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Formato da competição">
          {id.facts.map(({ icon: FactIcon, label }) => (
            <li
              key={label}
              className={cn("inline-flex items-center gap-1.5 rounded-tl-md rounded-br-md border px-2 py-1 text-[11px] font-semibold", id.soft)}
            >
              <FactIcon size={12} className={id.ink} />
              {label}
            </li>
          ))}
        </ul>

        {participates && (league.teamName || league.season) && (
          <p className="mt-4 flex items-center gap-2 rounded-tl-lg rounded-br-lg border border-dashed border-base-300 px-3 py-2 text-xs font-semibold text-base-content/75">
            <Users size={13} className={cn("shrink-0", id.ink)} />
            <span className="truncate">{[league.teamName, league.season].filter(Boolean).join(" · ")}</span>
          </p>
        )}

        <details className="group/feat mt-4 rounded-md border border-base-300 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer select-none items-center justify-between gap-2 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-base-content/55 hover:text-base-content">
            <span className="whitespace-nowrap">Recursos</span>
            <span className="inline-flex items-center gap-2 normal-case tracking-normal">
              <span className="font-mono text-[11px] text-base-content/70">
                {released}/{access.features.length}
              </span>
              <ChevronDown size={14} className="transition-transform group-open/feat:rotate-180" />
            </span>
          </summary>
          <ul className="divide-y divide-base-300 border-t border-base-300">
            {access.features.map((feature) => (
              <li key={feature.id} title={feature.detail} className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs">
                <span className={cn(feature.level === "soon" && "text-base-content/55")}>{feature.label}</span>
                <LevelBadge level={feature.level} />
              </li>
            ))}
          </ul>
        </details>
        {access.note && (
          <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-4 text-base-content/50">
            <Info size={12} className="mt-px shrink-0" />
            {access.note}
          </p>
        )}

        <div className="mt-5 flex flex-1 flex-col justify-end gap-2">
          <div className="flex gap-2">
            {league.relation ? (
              <>
                <ToolButton className="flex-1" icon={<Pencil />} onClick={onEdit} disabled={pending}>
                  Editar
                </ToolButton>
                <ToolButton variant="danger" icon={<Trash2 />} onClick={onRemove} disabled={pending} aria-label={`Remover ${league.code} da minha lista`} title="Remover da minha lista" />
              </>
            ) : (
              <>
                <ToolButton variant="primary" className="flex-1" onClick={onParticipate} disabled={pending}>
                  Participo
                </ToolButton>
                <ToolButton className="flex-1" onClick={onFollow} disabled={pending}>
                  Acompanhar
                </ToolButton>
              </>
            )}
          </div>
          <Link
            href={competitionHref(league.competition)}
            className="inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[13px] font-bold text-primary underline-offset-4 hover:underline"
          >
            Abrir a página da {league.code} <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </li>
  );
}

/**
 * Placa do logo: caixa de tamanho fixo e a imagem em `fill` + `object-contain`,
 * então qualquer proporção (logo largo ou quadrado) cabe inteira, sem vazar.
 */
function LogoPlate({ logo, name, small = false }: { logo: CompetitionIdentity["logo"]; name: string; small?: boolean }) {
  return (
    <span
      className={cn(
        "relative block shrink-0 overflow-hidden rounded-tl-lg rounded-br-lg rounded-tr-sm rounded-bl-sm border border-base-content/80",
        small ? "h-9 w-12" : "stage-shadow-sm h-16 w-24",
        logo.onDark ? "bg-[#1f1c18]" : "bg-white",
      )}
    >
      <span className={cn("absolute", small ? "inset-1" : "inset-2")}>
        <Image src={logo.src} alt={`Logo ${name}`} fill sizes={small ? "48px" : "96px"} className="object-contain" />
      </span>
    </span>
  );
}

function CompareTable({
  items,
  accessById,
}: {
  items: LeagueItem[];
  accessById: Map<string, ReturnType<typeof getLeagueAccess>>;
}) {
  if (items.length === 0) return null;

  return (
    <section className="space-y-3" aria-label="Comparar recursos">
      <div className="overflow-x-auto rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100">
        <table className="w-full text-left text-[13px]">
          <thead>
            <tr className="border-b border-base-300 bg-base-200/40">
              <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-base-content/55">Liga</th>
              {FEATURES.map((feature) => (
                <th key={feature.id} className="px-4 py-3 align-bottom">
                  <span className="block text-[12px] font-bold">{feature.label}</span>
                  <span className="stage-label block text-base-content/40">{feature.tool}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-base-300">
            {items.map((league) => {
              const access = accessById.get(league.id)!;
              const byFeature = new Map<FeatureId, (typeof access.features)[number]>(access.features.map((f) => [f.id, f]));
              return (
                <tr key={league.id} className={cn(league.relation === "participante" && "bg-primary/[0.04]")}>
                  <td className="min-w-52 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <LogoPlate logo={identityOf(league).logo} name={league.name} small />
                      <div className="min-w-0">
                        <p className="font-bold leading-tight">{league.name}</p>
                        <p className="text-xs text-base-content/50">
                          {league.code}
                          {league.relation && ` · ${RELATION_LABEL[league.relation]}`}
                        </p>
                      </div>
                    </div>
                  </td>
                  {FEATURES.map((feature) => {
                    const cell = byFeature.get(feature.id)!;
                    return (
                      <td key={feature.id} className="min-w-44 px-4 py-3 align-top">
                        <LevelBadge level={cell.level} />
                        <p className="mt-1 text-[11px] leading-4 text-base-content/55">{cell.detail}</p>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-base-content/55">
        {(Object.keys(ACCESS_META) as AccessLevel[]).map((level) => (
          <LevelBadge key={level} level={level} />
        ))}
        <span>· Em qualquer liga: {GENERAL_FEATURES.join(", ")}.</span>
      </p>
    </section>
  );
}
