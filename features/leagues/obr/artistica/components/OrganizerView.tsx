"use client";

import { useState } from "react";
import { ArrowRight, CalendarClock, Download, FileSpreadsheet, FolderInput, MapPinned, MonitorPlay, Plus, Printer, Shuffle, Timer, Trash2, Trophy, UserRoundPlus } from "lucide-react";
import { InlineAlert, Panel, Segmented, ToolBadge, ToolButton, ToolDialog, ToolEmpty, ToolInput, ToolMenu, cn, useToolConfirm } from "@robostage/stageui";
import { ToolTable, ToolTextarea } from "@/components/kit";
import { toolButton } from "@/components/kit/classes";
import { downloadBlob } from "@/features/quickbrick/shared/lib/svgExport";
import { AREA_LIST, ETAPA_LABEL, forEtapa, type Etapa, type Nivel } from "../lib/rules";
import { buildSchedule, fromMinutes, parseTeams, rankTeams, rankingCsv, shuffle, type RankRow, type ScheduleConfig, type Slot } from "../lib/event";
import { ETAPA_SHEETS, SHEETS, emptyDraft, evaluateSheet, finalScore, fmtPts, sheetCriteria, type Draft, type SheetId } from "../lib/sheets";
import { eventFile, fileSlug, newEvent, newId, readEventFile, scheduleIsStale, type ArtEvent, type EventTeam } from "../lib/store";
import { useArtistica } from "../hooks/useArtistica";
import SheetForm from "./SheetForm";
import { FileButton } from "./FileButton";
import { ShowLiveCard, ShowLiveDialog } from "./ShowLiveBridge";
import { CheckList, Field, IdentityFields, RulesPanel, clock, fieldLabel, usePrint } from "./shared";

type Patch = (v: Partial<ArtEvent>) => void;
type Confirm = ReturnType<typeof useToolConfirm>["confirm"];

const KIND_LABEL: Record<Slot["kind"], string> = { palco1: "Palco 1", palco2: "Palco 2", entrevista: "Entrevista" };
const eventTimerHref = (teamId: string, stage: "palco1" | "palco2") => `/obr/timers/artistica?etapa=${teamId}&palco=${stage === "palco1" ? 1 : 2}`;

const teamsFrom = (text: string, nivel: Nivel): EventTeam[] => parseTeams(text, nivel).map((t) => ({ ...t, id: newId(), sheets: {}, runs: {} }));

/**
 * Tela da organização, para um evento pequeno num aparelho só: a tabela de
 * notas já é a classificação. Público, telão e vários juízes são o ShowLive.
 */
export default function OrganizerView() {
  const { state, update } = useArtistica();
  const { confirm, dialog } = useToolConfirm();
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [showLive, setShowLive] = useState(false);
  const event = state.event;

  function open(text: string) {
    try {
      const e = readEventFile(text);
      update((s) => ({ ...s, event: e }));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Este arquivo não pôde ser lido.");
    }
  }
  const alert = error && <InlineAlert type="error" onClose={() => setError(null)}>{error}</InlineAlert>;

  if (!event)
    return (
      <div className="space-y-4">
        {alert}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <StartEvent onCreate={(e) => update((s) => ({ ...s, event: e }))} onOpen={open} onError={setError} />
          <ShowLiveCard onOpen={() => setShowLive(true)} />
        </div>
        {showLive && <ShowLiveDialog etapa="nacional" teams={[]} onClose={() => setShowLive(false)} />}
      </div>
    );

  const patch: Patch = (v) => update((s) => (s.event ? { ...s, event: { ...s.event, ...v } } : s));
  const patchTeam = (id: string, v: (t: EventTeam) => Partial<EventTeam>) =>
    update((s) => (s.event ? { ...s, event: { ...s.event, teams: s.event.teams.map((t) => (t.id === id ? { ...t, ...v(t) } : t)) } } : s));
  const save = () => downloadBlob(`${fileSlug(event.name)}.etapa.json`, new Blob([eventFile(event)], { type: "application/json" }));
  const area = forEtapa(AREA_LIST, event.etapa);

  return (
    <div className="space-y-4">
      {alert}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-black tracking-tight">{event.name}</h2>
          <p className="text-[13px] text-base-content/60">{ETAPA_LABEL[event.etapa]} · {event.teams.length} equipe(s)</p>
        </div>
        <div className="flex flex-wrap gap-1">
          <ToolButton icon={<UserRoundPlus />} onClick={() => setAdding(true)}>Equipes</ToolButton>
          <ToolButton icon={<Download />} onClick={save}>Salvar arquivo</ToolButton>
          <ToolMenu
            label="Mais"
            align="end"
            items={[
              {
                label: "Encerrar esta etapa",
                icon: <Trash2 />,
                danger: true,
                onSelect: async () => {
                  if (await confirm({ title: "Encerrar esta etapa?", message: "Equipes, notas e cronograma saem deste navegador. Salve o arquivo antes.", confirmLabel: "Encerrar" })) update((s) => ({ ...s, event: null }));
                },
              },
            ]}
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-4">
          <Scoreboard event={event} patchTeam={patchTeam} onAdd={() => setAdding(true)} onScreen={() => setShowLive(true)} />
          <SchedulePanel event={event} patch={patch} confirm={confirm} />
          <Panel title={`Montagem da área · ${area.filter((i) => event.area[i.id]).length}/${area.length}`} icon={<MapPinned />} collapsible defaultOpen={false}>
            <CheckList items={AREA_LIST} etapa={event.etapa} done={event.area} onToggle={(id) => patch({ area: { ...event.area, [id]: !event.area[id] } })} />
          </Panel>
          <RulesPanel etapa={event.etapa} />
        </div>
        <aside className="self-start lg:sticky lg:top-[calc(var(--stage-nav-h)+1rem)]">
          <ShowLiveCard onOpen={() => setShowLive(true)} />
        </aside>
      </div>
      <p className="text-xs text-base-content/60">As notas ficam só neste navegador. Salve o arquivo ao longo do dia.</p>
      {adding && <TeamsDialog event={event} patch={patch} confirm={confirm} onClose={() => setAdding(false)} />}
      {showLive && <ShowLiveDialog etapa={event.etapa} teams={event.teams.map((t) => t.name)} onClose={() => setShowLive(false)} />}
      {dialog}
    </div>
  );
}

function StartEvent({ onCreate, onOpen, onError }: { onCreate: (e: ArtEvent) => void; onOpen: (t: string) => void; onError: (m: string) => void }) {
  const [name, setName] = useState("");
  const [etapa, setEtapa] = useState<Etapa>("estadual");
  const [teams, setTeams] = useState("");
  const count = parseTeams(teams, "1").length;
  return (
    <Panel title="Avaliar uma etapa ou um ensaio geral" icon={<Trophy />}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onCreate({ ...newEvent(name.trim(), "", etapa), teams: teamsFrom(teams, "1").slice(0, 80) }); }}>
        <IdentityFields nameLabel="Nome" name={name} onName={setName} etapa={etapa} onEtapa={setEtapa} />
        <Field label="Equipes, uma por linha">
          <ToolTextarea rows={5} value={teams} onChange={(e) => setTeams(e.target.value)} placeholder={"Circo Elétrico; 1\nBoneca de Lata; 2"} />
        </Field>
        <p className="text-xs text-base-content/60">O número depois do ponto e vírgula é o nível. Sem ele, vale o nível 1.</p>
        <div className="flex flex-wrap gap-2">
          <ToolButton type="submit" variant="primary" disabled={!name.trim()} iconRight={<ArrowRight />}>{count ? `Começar com ${count} equipe(s)` : "Começar"}</ToolButton>
          <FileButton icon={<FolderInput />} onText={onOpen} onError={onError}>Abrir arquivo</FileButton>
        </div>
      </form>
    </Panel>
  );
}

/* ------------------------------------------------------------- equipes */

function TeamsDialog({ event, patch, confirm, onClose }: { event: ArtEvent; patch: Patch; confirm: Confirm; onClose: () => void }) {
  const [text, setText] = useState("");
  const [nivel, setNivel] = useState<Nivel>("1");
  const added = teamsFrom(text, nivel);
  const setTeam = (id: string, v: Partial<EventTeam>) => patch({ teams: event.teams.map((t) => (t.id === id ? { ...t, ...v } : t)) });
  return (
    <ToolDialog open size="lg" onClose={onClose} title="Equipes" footer={<ToolButton variant="primary" onClick={onClose}>Pronto</ToolButton>}>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!added.length) return;
          patch({ teams: [...event.teams, ...added].slice(0, 80) });
          setText("");
        }}
      >
        <Field label="Adicionar, uma por linha" className="flex-[1_1_16rem]">
          <ToolTextarea rows={2} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <div>
          <span className={fieldLabel}>Nível</span>
          <Segmented<Nivel> label="Nível" value={nivel} onChange={setNivel} options={[{ value: "1", label: "1" }, { value: "2", label: "2" }]} />
        </div>
        <ToolButton type="submit" icon={<Plus />} disabled={!added.length}>Adicionar</ToolButton>
      </form>
      <ul className="mt-4 divide-y divide-base-300 border-t border-base-300">
        {event.teams.map((t) => (
          <li key={t.id} className="flex items-center gap-2 py-2">
            <ToolInput className="min-w-0 flex-1" aria-label="Nome da equipe" maxLength={80} value={t.name} onChange={(e) => setTeam(t.id, { name: e.target.value })} />
            <Segmented<Nivel> size="xs" label={`Nível de ${t.name}`} value={t.nivel} onChange={(v) => setTeam(t.id, { nivel: v })} options={[{ value: "1", label: "N1" }, { value: "2", label: "N2" }]} />
            <ToolButton
              size="xs"
              variant="ghost"
              icon={<Trash2 />}
              aria-label={`Remover ${t.name}`}
              onClick={async () => {
                if (Object.keys(t.sheets).length && !(await confirm({ title: `Remover “${t.name}”?`, message: "As notas dela também serão apagadas.", confirmLabel: "Remover" }))) return;
                patch({ teams: event.teams.filter((x) => x.id !== t.id), slots: event.slots.filter((s) => s.teamId !== t.id) });
              }}
            />
          </li>
        ))}
      </ul>
    </ToolDialog>
  );
}

/* ------------------------------------------------ notas = classificação */

function Scoreboard({ event, patchTeam, onAdd, onScreen }: { event: ArtEvent; patchTeam: (id: string, v: (t: EventTeam) => Partial<EventTeam>) => void; onAdd: () => void; onScreen: () => void }) {
  const [open, setOpen] = useState<{ teamId: string; sheet: SheetId } | null>(null);
  const [picked, setPicked] = useState<Nivel>("1");
  const { print, sheet: printed } = usePrint();
  const ids = ETAPA_SHEETS[event.etapa];
  const niveis = (["1", "2"] as const).filter((n) => event.teams.some((t) => t.nivel === n));
  const nivel = niveis.includes(picked) ? picked : niveis[0];

  if (!nivel)
    return (
      <Panel>
        <ToolEmpty icon={<UserRoundPlus />} title="Adicione as equipes" description="Depois é só tocar em uma nota para avaliar. A classificação sai na hora." action={<ToolButton variant="primary" onClick={onAdd}>Adicionar equipes</ToolButton>} />
      </Panel>
    );

  const rows: RankRow<EventTeam>[] = rankTeams(event.etapa, nivel, event.teams);
  const partial = rows.some((r) => r.score.missing.length);
  const ties = rows.filter((r) => r.tied);
  const team = event.teams.find((t) => t.id === open?.teamId);
  const run = team && open && (open.sheet === "palco1" || open.sheet === "palco2") ? team.runs[open.sheet] : undefined;
  const setSheet = (id: SheetId, draft: Draft) => team && patchTeam(team.id, (t) => ({ sheets: { ...t.sheets, [id]: draft } }));

  return (
    <Panel title="Notas e classificação" icon={<Trophy />} padded={false}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 px-3 py-2">
        {niveis.length > 1 ? (
          <Segmented<Nivel> label="Nível" value={nivel} onChange={setPicked} options={niveis.map((n) => ({ value: n, label: `Nível ${n}` }))} />
        ) : (
          <span className="text-[13px] font-semibold">Nível {nivel}</span>
        )}
        <div className="flex flex-wrap gap-1">
          <ToolButton size="xs" icon={<MonitorPlay />} onClick={onScreen}>Mostrar no telão</ToolButton>
          <ToolButton size="xs" variant="ghost" icon={<FileSpreadsheet />} onClick={() => downloadBlob(`${fileSlug(event.name)}-nivel-${nivel}.csv`, new Blob([rankingCsv(event.etapa, rows)], { type: "text/csv;charset=utf-8" }))}>Planilha</ToolButton>
          <ToolButton
            size="xs"
            variant="ghost"
            icon={<Printer />}
            onClick={() => print(
              <>
                <h1>{event.name}: Nível {nivel}{partial ? " (parcial)" : ""}</h1>
                <table>
                  <thead><tr><th>Posição</th><th>Equipe</th><th>Nota final</th></tr></thead>
                  <tbody>{rows.map((r) => <tr key={r.team.id}><td>{r.position}º{r.tied ? " (empate)" : ""}</td><td>{r.team.name}</td><td>{fmtPts(r.score.total)}</td></tr>)}</tbody>
                </table>
              </>,
            )}
          >
            Imprimir
          </ToolButton>
        </div>
      </div>
      <div className="relative overflow-x-auto">
        <ToolTable>
          <thead>
            <tr>
              <th>Equipe</th>
              {ids.map((id) => <th key={id} className="text-center">{SHEETS[id].label}</th>)}
              <th className="text-right">Final</th>
              <th><span className="sr-only">Retorno</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ team: t, position, tied, score }) => (
              <tr key={t.id}>
                <th scope="row" className="sticky left-0 z-10 max-w-44 bg-base-100 font-semibold">
                  <span className="flex items-center gap-2">
                    <span className="w-6 shrink-0 font-mono text-base-content/60">{score.parts.some((x) => x.started) ? `${position}º` : "–"}</span>
                    <span className="truncate">{t.name}</span>
                    {tied && <ToolBadge tone="warning">empate</ToolBadge>}
                  </span>
                </th>
                {ids.map((id) => {
                  const r = evaluateSheet(id, t.sheets[id]);
                  const touched = r.filled > 0 || !!t.sheets[id]?.belowMinimum;
                  return (
                    <td key={id} className="text-center">
                      <button
                        type="button"
                        onClick={() => setOpen({ teamId: t.id, sheet: id })}
                        aria-label={`${SHEETS[id].label} de ${t.name}: ${!touched ? "sem nota" : `${fmtPts(r.total)}${r.complete ? "" : ", parcial"}`}`}
                        className={cn(
                          "h-9 min-w-14 rounded-md border px-2 font-mono text-[13px] font-bold tabular-nums hover:border-primary focus-visible:outline-2 focus-visible:outline-primary",
                          !touched ? "border-dashed border-base-content/25 text-base-content/60" : r.complete ? "border-success/40 bg-success/10" : "border-warning/50 bg-warning/15",
                        )}
                      >
                        {touched ? `${fmtPts(r.total)}${r.complete ? "" : "*"}` : "–"}
                      </button>
                    </td>
                  );
                })}
                <td className="text-right font-mono text-base font-bold">{fmtPts(score.total)}</td>
                <td className="text-right">
                  <ToolButton size="xs" variant="ghost" icon={<Printer />} aria-label={`Imprimir retorno de ${t.name}`} title="Imprimir retorno para a equipe" onClick={() => print(<Feedback event={event} team={t} />)} />
                </td>
              </tr>
            ))}
          </tbody>
        </ToolTable>
      </div>
      {ties.length > 0 && <InlineAlert type="warning" className="m-3">Empate que os critérios não resolvem: {ties.map((r) => r.team.name).join(", ")}. O manual prevê nova apresentação.</InlineAlert>}
      <p className="border-t border-base-300 px-3 py-2 text-xs text-base-content/60">
        Toque em uma nota para avaliar.{partial && " O que falta (– e *) conta como zero."}
      </p>

      {team && open && (
        <ToolDialog
          open
          size="lg"
          onClose={() => setOpen(null)}
          title={`${SHEETS[open.sheet].label} · ${team.name}`}
          footer={
            <>
              {(open.sheet === "palco1" || open.sheet === "palco2") && <a className={toolButton({})} href={eventTimerHref(team.id, open.sheet)}><Timer /> Cronometrar</a>}
              <ToolButton variant="primary" onClick={() => setOpen(null)}>Pronto</ToolButton>
            </>
          }
        >
          {run && (
            <InlineAlert
              className="mb-3"
              title={`Cronômetro: ${clock(run.showSec)} de apresentação, ${clock(run.stageSec)} de palco`}
              action={
                <ToolButton
                  size="xs"
                  onClick={() => {
                    const d = team.sheets[open.sheet] ?? emptyDraft();
                    setSheet(open.sheet, {
                      ...d,
                      points: { ...d.points, reinicios: run.restarts, intervencoes: run.interventions, excesso: run.overtime },
                      belowMinimum: run.showSec < 90 || undefined,
                    });
                  }}
                >
                  Usar na ficha
                </ToolButton>
              }
            >
              {run.restarts} reinício(s), {run.interventions} intervenção(ões), {run.overtime} bloco(s) de 10 s. Retire o que não for culpa da equipe.
            </InlineAlert>
          )}
          <SheetForm key={`${team.id}-${open.sheet}`} sheet={open.sheet} etapa={event.etapa} draft={team.sheets[open.sheet]} onChange={(d) => setSheet(open.sheet, d)} />
        </ToolDialog>
      )}
      {printed}
    </Panel>
  );
}

function Feedback({ event, team }: { event: ArtEvent; team: EventTeam }) {
  return (
    <>
      <h1>{team.name}</h1>
      <p>{event.name} · Robótica Artística · Nível {team.nivel} · Nota final {fmtPts(finalScore(event.etapa, team.sheets).total)}</p>
      {ETAPA_SHEETS[event.etapa].filter((id) => team.sheets[id]).map((id) => {
        const d = team.sheets[id]!;
        return (
          <section key={id}>
            <h2>{SHEETS[id].label}: {fmtPts(evaluateSheet(id, d).total)} / {SHEETS[id].max}</h2>
            {d.belowMinimum && <p>Apresentação abaixo de 1:30: nota zero.</p>}
            <table>
              <tbody>
                {sheetCriteria(id, event.etapa).filter((c) => d.points[c.id] != null || d.notes[c.id]).map((c) => (
                  <tr key={c.id}>
                    <td>{c.label}{d.notes[c.id] && <><br /><small>{d.notes[c.id]}</small></>}</td>
                    <td>{d.points[c.id] ?? "–"}{c.kind === "occurrence" ? " × −3" : c.kind === "deduction" ? " de desconto" : ` / ${c.max}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}
      <p style={{ marginTop: "14pt" }}><small>Registro feito no RoboStage. Não substitui o documento oficial da organização.</small></p>
    </>
  );
}

/* ---------------------------------------------------------- cronograma */

function SchedulePanel({ event, patch, confirm }: { event: ArtEvent; patch: Patch; confirm: Confirm }) {
  const { print, sheet } = usePrint();
  const cfg = event.schedule;
  const set = (v: Partial<ScheduleConfig>) => patch({ schedule: { ...cfg, ...v } });
  const name = (id: string) => event.teams.find((t) => t.id === id)?.name ?? "";
  const stale = scheduleIsStale(event);

  async function generate(random: boolean) {
    if (event.slots.length && !(await confirm({ title: "Gerar outro cronograma?", message: "Os horários atuais serão trocados. Avise as equipes se já foram divulgados.", confirmLabel: "Gerar" }))) return;
    const teams = random ? shuffle(event.teams) : event.teams;
    patch({ teams, slots: buildSchedule(teams.map((t) => t.id), cfg) });
  }
  const num = (label: string, key: "stageMin" | "interviewMin" | "rooms" | "gapMin" | "breakMin", min: number, max: number, suffix?: string) => (
    <Field label={label}>
      <ToolInput
        key={cfg[key]}
        type="number"
        min={min}
        max={max}
        suffix={suffix}
        defaultValue={cfg[key]}
        onBlur={(e) => set({ [key]: Math.min(max, Math.max(min, Math.round(Number(e.target.value)) || min)) })}
      />
    </Field>
  );
  const rows = (cells: (s: Slot) => React.ReactNode) =>
    event.slots.map((s) => (
      <tr key={`${s.teamId}-${s.kind}`}>
        <td className="whitespace-nowrap font-mono">{fromMinutes(s.start)}–{fromMinutes(s.end)}</td>
        <td>{KIND_LABEL[s.kind]}{s.room && cfg.rooms > 1 ? ` · sala ${s.room}` : ""}</td>
        <td className="font-semibold">{name(s.teamId)}</td>
        {cells(s)}
      </tr>
    ));

  const day = event.slots.length ? Math.max(...event.slots.map((s) => s.end)) : 0;

  return (
    <Panel title={event.slots.length ? `Cronograma · termina às ${fromMinutes(day)}` : "Cronograma"} icon={<CalendarClock />} collapsible defaultOpen={false}>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Começa às" className="w-28"><ToolInput type="time" value={cfg.start} onChange={(e) => e.target.value && set({ start: e.target.value })} /></Field>
        <div className="w-24">{num("Salas", "rooms", 1, 6)}</div>
        <ToolButton variant="primary" icon={<Shuffle />} disabled={!event.teams.length} onClick={() => void generate(true)}>Sortear e gerar</ToolButton>
        {event.slots.length > 0 && (
          <ToolButton
            icon={<Printer />}
            onClick={() => print(<><h1>{event.name}: cronograma</h1><table><thead><tr><th>Horário</th><th>Atividade</th><th>Equipe</th></tr></thead><tbody>{rows(() => null)}</tbody></table></>)}
          >
            Imprimir
          </ToolButton>
        )}
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-[13px] font-semibold text-base-content/70">Tempos e pausa</summary>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {num("Palco", "stageMin", 7, 60, "min")}
          {num("Entrevista", "interviewMin", 5, 60, "min")}
          {num("Descanso", "gapMin", 0, 120, "min")}
          <Field label="Pausa às"><ToolInput type="time" value={cfg.breakStart} onChange={(e) => e.target.value && set({ breakStart: e.target.value })} /></Field>
          {num("Pausa", "breakMin", 0, 240, "min")}
        </div>
        <ToolButton size="xs" className="mt-2" disabled={!event.teams.length} onClick={() => void generate(false)}>Gerar sem sortear</ToolButton>
      </details>
      <div className="mt-3">
        {stale && <InlineAlert type="warning" className="mb-3">A lista de equipes mudou. Gere o cronograma de novo.</InlineAlert>}
        {day > 20 * 60 && <InlineAlert type="warning" className="mb-3">O dia termina às {fromMinutes(day)}. Tente mais salas ou menos folga.</InlineAlert>}
        {event.slots.length > 0 && (
          <div className="relative max-h-96 overflow-auto">
            <ToolTable>
              <thead><tr><th>Horário</th><th>Atividade</th><th>Equipe</th><th><span className="sr-only">Cronômetro</span></th></tr></thead>
              <tbody>
                {rows((s) => (
                  <td className="text-right">
                    {s.kind !== "entrevista" && <a className={toolButton({ size: "xs" })} href={eventTimerHref(s.teamId, s.kind)}><Timer /> Cronômetro</a>}
                  </td>
                ))}
              </tbody>
            </ToolTable>
          </div>
        )}
      </div>
      {sheet}
    </Panel>
  );
}
