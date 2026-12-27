"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookCopy,
  BookOpen,
  BrainCircuit,
  Bug,
  Calculator,
  Cuboid,
  FileText,
  FlaskConical,
  Flower2,
  Gauge,
  ListChecks,
  Lock,
  MonitorDot,
  NotepadText,
  Plus,
  Radar,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Timer,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { LEAGUE_IDENTITY } from "@/features/stagebook/leagues/lib/identity";
import { RELATION_LABEL, unlockedCount, type Station, type StationTool } from "../lib/station-types";
import { relativeDay } from "../../shared/components/ui";
import { textLink } from "@/components/kit/TextLink";

const TOOL_ICON: Record<string, LucideIcon> = {
  runs: FlaskConical,
  calibrabot: Gauge,
  custom: SlidersHorizontal,
  anatix: Activity,
  quickbrick: Cuboid,
  templates: FileText,
  score: Calculator,
  timers: Timer,
  "partiu-mesa": MonitorDot,
  rubric: NotepadText,
  missions: BookCopy,
  checklist: ListChecks,
  docs: BookOpen,
  arena: Flower2,
  scouting: Radar,
  "cycle-test": RotateCcw,
  awards: Trophy,
  line: Bug,
  challenges: Bug,
  theory: BrainCircuit,
  exams: FileText,
};

const LEVEL_TAG: Record<StationTool["level"], { label: string; className: string } | null> = {
  full: { label: "Completo", className: "border-success/40 text-success" },
  simple: { label: "Simplificado", className: "border-info/40 text-info" },
  paused: { label: "Pausado", className: "border-warning/50 text-warning" },
  soon: { label: "Em breve", className: "border-base-300 text-base-content/45" },
  open: null,
};

const SETTINGS_LEAGUES = "/dashboard/settings?tab=ligas";
const STORAGE_KEY = "rs:bancada:estacao";

function look(station: Station) {
  if (station.key === "generic") {
    return { band: "bg-neutral text-neutral-content", ink: "text-base-content", Icon: Trophy };
  }
  const id = LEAGUE_IDENTITY[station.key];
  return { band: id.band, ink: id.ink, Icon: id.icon };
}

function ToolCard({ tool }: { tool: StationTool }) {
  const Icon = TOOL_ICON[tool.id] ?? ArrowRight;
  const tag = LEVEL_TAG[tool.level];
  const body = (
    <>
      {/* Gancho do painel perfurado */}
      <span aria-hidden="true" className="bench-hook" />
      <span className="flex items-start gap-2.5">
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-tl-lg rounded-br-lg border ${
            tool.href ? "border-base-300 bg-base-200 text-base-content/80 group-hover:border-[#D96936]/50 group-hover:text-[#D96936]" : "border-dashed border-base-300 text-base-content/35"
          }`}
        >
          {tool.href ? <Icon size={16} strokeWidth={2.1} /> : <Lock size={14} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span className={`text-sm font-bold leading-tight ${tool.href ? "group-hover:text-primary" : "text-base-content/55"}`}>{tool.label}</span>
            {tool.external && tool.href && <ArrowUpRight size={12} className="text-base-content/35" aria-label="(página da liga)" />}
          </span>
          <span className="mt-0.5 block text-xs leading-snug text-base-content/55">{tool.hint}</span>
          {(tag || tool.badge) && (
            <span className="mt-1.5 flex flex-wrap items-center gap-1">
              {tag && <span className={`stage-label rounded-sm border px-1.5 py-0.5 text-[9px] ${tag.className}`}>{tag.label}</span>}
              {tool.badge && <span className="stage-label rounded-sm bg-base-200 px-1.5 py-0.5 text-[9px] text-base-content/60">{tool.badge}</span>}
            </span>
          )}
        </span>
      </span>
    </>
  );
  const base = "group bench-tool relative block h-full rounded-tl-xl rounded-br-xl border bg-base-100 px-3 pb-3 pt-4";
  return (
    <li>
      {tool.href ? (
        <Link
          href={tool.href}
          className={`${base} border-base-300 transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-[#D96936]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:hover:translate-y-0`}
        >
          {body}
        </Link>
      ) : (
        <div className={`${base} border-dashed border-base-300 bg-base-100/60`} aria-disabled="true">
          {body}
        </div>
      )}
    </li>
  );
}

function Rack({ title, tools }: { title: string; tools: StationTool[] }) {
  if (!tools.length) return null;
  return (
    <div>
      <p className="stage-label mb-2 flex items-center gap-2 text-base-content/50">
        <span aria-hidden="true" className="h-px w-4 bg-base-content/25" />
        {title}
      </p>
      <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {tools.map((tool) => (
          <ToolCard key={tool.id} tool={tool} />
        ))}
      </ul>
    </div>
  );
}

function StationPanel({ station }: { station: Station }) {
  const { band, Icon } = look(station);
  const { unlocked, total } = unlockedCount(station);
  const stats = [
    { label: "testes competitivos", value: station.stats.tests },
    { label: "cadernos do robô", value: station.stats.notebooks },
    { label: "ferramentas liberadas", value: `${unlocked}/${total}` },
  ];
  return (
    <div className="grid overflow-hidden rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 md:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
      {/* Placa da liga */}
      <div className={`stage-noise relative flex flex-col gap-4 overflow-hidden p-5 ${band}`}>
        <Icon aria-hidden="true" className="pointer-events-none absolute -bottom-6 -right-6 size-36 opacity-15" strokeWidth={1.5} />
        <div>
          <p className="stage-kicker opacity-75">/ {station.edition}</p>
          <p className="mt-1 text-5xl font-black italic leading-none tracking-tight">{station.mark}</p>
          <p className="mt-2 text-sm font-medium opacity-85">{station.name}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="stage-tape stage-label px-2 py-1 text-[oklch(24%_0.02_60)]">{RELATION_LABEL[station.relation]}</span>
          {station.season && <span className="stage-label rounded-sm bg-black/15 px-2 py-1">{station.season}</span>}
          {station.teamName && <span className="stage-label max-w-full truncate rounded-sm bg-black/15 px-2 py-1">{station.teamName}</span>}
        </div>
        <dl className="grid grid-cols-3 gap-2 border-t border-current/20 pt-3">
          {stats.map((s) => (
            <div key={s.label}>
              <dd className="text-xl font-black leading-none">{s.value}</dd>
              <dt className="mt-1 text-[10px] leading-tight opacity-75">{s.label}</dt>
            </div>
          ))}
        </dl>
        <p className="text-xs opacity-80">
          {station.stats.lastRunAt ? `Última execução ${relativeDay(station.stats.lastRunAt)}.` : "Nenhuma execução competitiva ainda."}
          {station.stats.latestNotebookHref && (
            <>
              {" "}
              <Link href={station.stats.latestNotebookHref} className={textLink("inline", "hover:opacity-100")}>
                Abrir o último caderno
              </Link>
            </>
          )}
        </p>
        <div className="mt-auto flex flex-wrap gap-2">
          <Link
            href={station.primary.href}
            className="stage-shadow-sm inline-flex items-center gap-1.5 rounded-tl-lg rounded-br-lg border border-base-content bg-base-100 px-3 py-2 text-sm font-bold text-base-content transition-transform hover:-translate-y-0.5 motion-reduce:hover:translate-y-0"
          >
            <Plus size={15} /> {station.primary.label}
          </Link>
        </div>
      </div>

      {/* Painel perfurado com as ferramentas */}
      <div className="bench-pegboard min-w-0 space-y-5 p-4 sm:p-5">
        <Rack title="Na plataforma" tools={station.platform} />
        <Rack title="Na arena" tools={station.arena} />
        {(station.upgrade || station.note) && (
          <div className="space-y-2 rounded-tl-lg rounded-br-lg border border-base-300 bg-base-100/90 px-3 py-2.5 text-xs leading-relaxed text-base-content/65">
            {station.upgrade && (
              <p>
                <strong className="text-base-content">Acompanhando.</strong> {station.upgrade.replace(/^Você acompanha esta liga: /, "")}{" "}
                <Link href={SETTINGS_LEAGUES} className="font-semibold text-primary hover:underline">
                  Alterar em Ligas
                </Link>
              </p>
            )}
            {station.note && <p>{station.note}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyStations() {
  return (
    <div className="bench-pegboard rounded-tl-2xl rounded-br-2xl border border-base-300 p-5 sm:p-6">
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:items-center">
        <div>
          <p className="stage-kicker text-base-content/45">/ Estações vazias</p>
          <h3 className="mt-2 text-2xl font-black leading-tight tracking-tight">Monte a bancada da sua liga</h3>
          <p className="mt-2 max-w-md text-sm text-base-content/60">
            Ative as ligas em que você compete ou que acompanha. Cada uma ganha uma estação com os testes, a calibração, o caderno do robô e as ferramentas de arena que ela libera.
          </p>
          <Link
            href={SETTINGS_LEAGUES}
            className="stage-shadow-sm mt-4 inline-flex items-center gap-1.5 rounded-tl-lg rounded-br-lg border border-base-content bg-primary px-3 py-2 text-sm font-bold text-primary-content transition-transform hover:-translate-y-0.5 motion-reduce:hover:translate-y-0"
          >
            <Settings2 size={15} /> Ativar ligas
          </Link>
        </div>
        <ul className="grid grid-cols-3 gap-2.5" aria-label="Ligas disponíveis">
          {(["fll", "ftc", "obr-resgate"] as const).map((key) => {
            const id = LEAGUE_IDENTITY[key];
            return (
              <li key={key} className="bench-tool relative rounded-tl-xl rounded-br-xl border border-dashed border-base-300 bg-base-100/70 px-3 pb-3 pt-4 text-center">
                <span aria-hidden="true" className="bench-hook" />
                <id.icon className={`mx-auto size-6 ${id.ink}`} strokeWidth={1.8} aria-hidden="true" />
                <p className="mt-1.5 text-lg font-black italic leading-none">{id.mark}</p>
                <p className="stage-label mt-1 text-base-content/45">{key === "obr-resgate" ? "Resgate e Artística" : id.edition}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/**
 * Estações por liga: uma aba por liga ativa (liga da equipe, as que a pessoa
 * participa e as que acompanha) com o que cada uma libera. A última aba
 * aberta fica lembrada neste navegador.
 */
export function LeagueStations({ stations }: { stations: Station[] | null }) {
  const baseId = useId();
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const list = stations ?? [];

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      const i = list.findIndex((s) => s.leagueId === saved);
      // Lembrança do navegador: só existe depois de montar.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (i > 0) setActive(i);
    } catch {
      /* storage bloqueado */
    }
    // Só na montagem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const select = (i: number) => {
    setActive(i);
    try {
      window.localStorage.setItem(STORAGE_KEY, list[i].leagueId);
    } catch {
      /* storage bloqueado */
    }
  };

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const j = (next + list.length) % list.length;
    select(j);
    tabs.current[j]?.focus();
  };

  if (stations === null) {
    return (
      <p className="rounded-tl-xl rounded-br-xl border border-dashed border-base-300 px-4 py-3 text-sm text-base-content/55">
        Não foi possível carregar as estações das suas ligas agora. As ferramentas continuam no menu.
      </p>
    );
  }
  if (!list.length) return <EmptyStations />;

  const current = list[Math.min(active, list.length - 1)];

  return (
    <div className="space-y-3">
      {list.length > 1 && (
        <div role="tablist" aria-label="Estações por liga" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
          {list.map((station, i) => {
            const { Icon, ink } = look(station);
            const selected = station === current;
            const { unlocked, total } = unlockedCount(station);
            return (
              <button
                key={station.leagueId}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${baseId}-tab-${i}`}
                aria-selected={selected}
                aria-controls={`${baseId}-panel`}
                tabIndex={selected ? 0 : -1}
                onClick={() => select(i)}
                onKeyDown={(e) => onKey(e, i)}
                className={`flex shrink-0 items-center gap-2.5 rounded-tl-xl rounded-br-xl border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  selected ? "stage-shadow-sm border-base-content bg-base-100" : "border-base-300 bg-base-100/70 hover:border-base-content/40"
                }`}
              >
                <Icon size={18} className={selected ? ink : "text-base-content/45"} aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm font-black italic leading-none">
                    {station.mark} <span className="font-semibold not-italic text-base-content/60">{station.edition}</span>
                  </span>
                  <span className="stage-label mt-1 block text-base-content/45">
                    {RELATION_LABEL[station.relation]} · {unlocked}/{total}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      <div role={list.length > 1 ? "tabpanel" : undefined} id={`${baseId}-panel`} aria-labelledby={list.length > 1 ? `${baseId}-tab-${list.indexOf(current)}` : undefined}>
        <StationPanel station={current} />
      </div>
    </div>
  );
}
