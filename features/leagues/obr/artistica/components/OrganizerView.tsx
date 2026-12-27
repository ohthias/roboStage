"use client";

import { useState } from "react";
import { ArrowRight, CalendarClock, Download, FileSpreadsheet, FolderInput, MapPinned, Plus, Printer, Shuffle, Timer, Trash2, Trophy, Users } from "lucide-react";
import { InlineAlert, Panel, Segmented, ToolBadge, ToolButton, ToolDialog, ToolEmpty, ToolInput, ToolTabs, cn, useToolConfirm } from "@robostage/stageui";
import { ToolTable, ToolTextarea } from "@/components/kit";
import { toolButton } from "@/components/kit/classes";
import { downloadBlob } from "@/features/quickbrick/shared/lib/svgExport";
import { AREA_LIST, ETAPA_LABEL, forEtapa, type Etapa, type Nivel } from "../lib/rules";
import { buildSchedule, fromMinutes, parseTeams, rankTeams, rankingCsv, shuffle, type ScheduleConfig, type Slot } from "../lib/event";
import { ETAPA_SHEETS, SHEETS, emptyDraft, evaluateSheet, finalScore, fmtPts, type SheetId } from "../lib/sheets";
import { eventFile, fileSlug, newEvent, newId, readEventFile, scheduleIsStale, type ArtEvent, type EventTeam } from "../lib/store";
import { useArtistica } from "../hooks/useArtistica";
import SheetForm from "./SheetForm";
import { FileButton } from "./FileButton";
import { CheckList, Field, IdentityFields, RulesPanel, clock, fieldLabel, usePrint } from "./shared";

type Tab = "equipes" | "cronograma" | "notas" | "classificacao" | "area";
type Patch = (v: Partial<ArtEvent>) => void;

const KIND_LABEL: Record<Slot["kind"], string> = { palco1: "Palco 1", palco2: "Palco 2", entrevista: "Entrevista" };
const eventTimerHref = (teamId: string, stage: "palco1" | "palco2") => `/obr/timers/artistica?etapa=${teamId}&palco=${stage === "palco1" ? 1 : 2}`;

/** Tela da organização: da lista de equipes à classificação. */
export default function OrganizerView() {
  const { state, update } = useArtistica();
  const { confirm, dialog } = useToolConfirm();
  const [tab, setTab] = useState<Tab | null>(null);
  const [error, setError] = useState<string | null>(null);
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

  if (!event)
    return (
      <div className="space-y-4">
        {error && <InlineAlert type="error" onClose={() => setError(null)}>{error}</InlineAlert>}
        <StartEvent onCreate={(e) => update((s) => ({ ...s, event: e }))} onOpen={open} onError={setError} />
        <RulesPanel etapa="nacional" />
      </div>
    );

  const patch: Patch = (v) => update((s) => (s.event ? { ...s, event: { ...s.event, ...v } } : s));
  const patchTeam = (id: string, v: (t: EventTeam) => Partial<EventTeam>) =>
    update((s) => (s.event ? { ...s, event: { ...s.event, teams: s.event.teams.map((t) => (t.id === id ? { ...t, ...v(t) } : t)) } } : s));
  const save = () => downloadBlob(`${fileSlug(event.name)}.etapa.json`, new Blob([eventFile(event)], { type: "application/json" }));

  // Abre onde o trabalho está.
  const active: Tab = tab ?? (!event.teams.length ? "equipes" : !event.slots.length ? "cronograma" : "notas");
  const complete = event.teams.filter((t) => !finalScore(event.etapa, t.sheets).missing.length).length;

  return (
    <div className="space-y-4">
      {error && <InlineAlert type="error" onClose={() => setError(null)}>{error}</InlineAlert>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-black tracking-tight">{event.name}</h2>
          <p className="text-[13px] text-base-content/60">
            {ETAPA_LABEL[event.etapa]}{event.date && ` · ${event.date.split("-").reverse().join("/")}`} · {event.teams.length} equipe(s) · {complete} com todas as notas
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          <FileButton
            icon={<FolderInput />}
            onError={setError}
            onText={async (t) => {
              if (await confirm({ title: "Abrir outra etapa?", message: "Ela substitui a que está aberta. Salve o arquivo desta antes.", confirmLabel: "Abrir" })) open(t);
            }}
          >
            Abrir
          </FileButton>
          <ToolButton icon={<Download />} onClick={save}>Salvar arquivo</ToolButton>
          <ToolButton
            variant="ghost"
            icon={<Trash2 />}
            onClick={async () => {
              if (await confirm({ title: "Encerrar esta etapa?", message: "Equipes, notas e cronograma saem deste navegador. Salve o arquivo antes.", confirmLabel: "Encerrar" })) {
                setTab(null);
                update((s) => ({ ...s, event: null }));
              }
            }}
          >
            Encerrar
          </ToolButton>
        </div>
      </div>

      <div className="relative overflow-x-auto">
        <ToolTabs<Tab>
          label="Partes da etapa"
          className="min-w-max"
          value={active}
          onChange={setTab}
          tabs={[
            { value: "equipes", label: "1. Equipes", count: event.teams.length },
            { value: "area", label: "2. Área", count: forEtapa(AREA_LIST, event.etapa).filter((i) => !event.area[i.id]).length || undefined },
            { value: "cronograma", label: "3. Cronograma" },
            { value: "notas", label: "4. Notas" },
            { value: "classificacao", label: "5. Classificação" },
          ]}
        />
      </div>

      {active === "equipes" && <TeamsTab event={event} patch={patch} confirm={confirm} />}
      {active === "area" && (
        <Panel title="Área de competição" icon={<MapPinned />}>
          <CheckList items={AREA_LIST} etapa={event.etapa} done={event.area} onToggle={(id) => patch({ area: { ...event.area, [id]: !event.area[id] } })} />
        </Panel>
      )}
      {active === "cronograma" && <ScheduleTab event={event} patch={patch} confirm={confirm} />}
      {active === "notas" && <ScoresTab event={event} patchTeam={patchTeam} />}
      {active === "classificacao" && <RankingTab event={event} />}

      <RulesPanel etapa={event.etapa} />
      <p className="text-xs text-base-content/60">Um aparelho por etapa: as notas ficam só neste navegador. Salve o arquivo ao longo do dia.</p>
      {dialog}
    </div>
  );
}

function StartEvent({ onCreate, onOpen, onError }: { onCreate: (e: ArtEvent) => void; onOpen: (t: string) => void; onError: (m: string) => void }) {
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [etapa, setEtapa] = useState<Etapa>("estadual");
  return (
    <Panel title="Nova etapa" icon={<CalendarClock />}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onCreate(newEvent(name.trim(), date, etapa)); }}>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-[1_1_20rem]"><IdentityFields nameLabel="Nome da etapa" name={name} onName={setName} etapa={etapa} onEtapa={setEtapa} /></div>
          <Field label="Data"><ToolInput type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        <div className="flex flex-wrap gap-2">
          <ToolButton type="submit" variant="primary" disabled={!name.trim()} iconRight={<ArrowRight />}>Criar etapa</ToolButton>
          <FileButton icon={<FolderInput />} onText={onOpen} onError={onError}>Abrir arquivo de etapa</FileButton>
        </div>
      </form>
    </Panel>
  );
}

type Confirm = ReturnType<typeof useToolConfirm>["confirm"];

/* ------------------------------------------------------------- equipes */

function TeamsTab({ event, patch, confirm }: { event: ArtEvent; patch: Patch; confirm: Confirm }) {
  const [text, setText] = useState("");
  const [nivel, setNivel] = useState<Nivel>("1");
  const parsed = parseTeams(text, nivel);
  const setTeam = (id: string, v: Partial<EventTeam>) => patch({ teams: event.teams.map((t) => (t.id === id ? { ...t, ...v } : t)) });
  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <Panel title="Adicionar equipes" icon={<Plus />} className="self-start">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!parsed.length) return;
            patch({ teams: [...event.teams, ...parsed.map((t) => ({ ...t, id: newId(), sheets: {}, runs: {} }))].slice(0, 80) });
            setText("");
          }}
        >
          <Field label="Uma por linha">
            <ToolTextarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Circo Elétrico\nBoneca de Lata; 2"} />
          </Field>
          <div>
            <span className={fieldLabel}>Nível, quando a linha não diz</span>
            <Segmented<Nivel> label="Nível" value={nivel} onChange={setNivel} options={[{ value: "1", label: "Nível 1" }, { value: "2", label: "Nível 2" }]} />
          </div>
          <ToolButton type="submit" variant="primary" disabled={!parsed.length}>{parsed.length > 1 ? `Adicionar ${parsed.length} equipes` : "Adicionar"}</ToolButton>
        </form>
      </Panel>
      <Panel title={`Equipes · ${event.teams.length}`} icon={<Users />}>
        {!event.teams.length ? (
          <ToolEmpty icon={<Users />} title="Nenhuma equipe ainda" description="Cole a lista de inscritas ao lado." />
        ) : (
          <ul className="divide-y divide-base-300">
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
        )}
      </Panel>
    </div>
  );
}

/* ---------------------------------------------------------- cronograma */

function ScheduleTab({ event, patch, confirm }: { event: ArtEvent; patch: Patch; confirm: Confirm }) {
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

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <Panel title="Como montar" icon={<CalendarClock />} className="self-start">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Começa às"><ToolInput type="time" value={cfg.start} onChange={(e) => e.target.value && set({ start: e.target.value })} /></Field>
          {num("Palco por equipe", "stageMin", 7, 60, "min")}
          {num("Entrevista", "interviewMin", 5, 60, "min")}
          {num("Salas", "rooms", 1, 6)}
          {num("Descanso entre atividades", "gapMin", 0, 120, "min")}
          {num("Pausa geral", "breakMin", 0, 240, "min")}
          <Field label="Pausa às"><ToolInput type="time" value={cfg.breakStart} onChange={(e) => e.target.value && set({ breakStart: e.target.value })} /></Field>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-base-content/60">O palco usa 7 min por equipe; o que passar disso é folga. A entrevista nunca cruza com o palco da mesma equipe.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <ToolButton variant="primary" icon={<Shuffle />} disabled={!event.teams.length} onClick={() => void generate(true)}>Sortear e gerar</ToolButton>
          <ToolButton disabled={!event.teams.length} onClick={() => void generate(false)}>Gerar nesta ordem</ToolButton>
        </div>
      </Panel>
      <Panel
        title="Cronograma"
        actions={event.slots.length > 0 && (
          <ToolButton
            size="xs"
            icon={<Printer />}
            onClick={() => print(<><h1>{event.name}: cronograma</h1><table><thead><tr><th>Horário</th><th>Atividade</th><th>Equipe</th></tr></thead><tbody>{rows(() => null)}</tbody></table></>)}
          >
            Imprimir
          </ToolButton>
        )}
      >
        {stale && <InlineAlert type="warning" className="mb-3">A lista de equipes mudou. Gere o cronograma de novo.</InlineAlert>}
        {event.slots.at(-1) && event.slots.at(-1)!.end > 20 * 60 && <InlineAlert type="warning" className="mb-3">O dia termina às {fromMinutes(Math.max(...event.slots.map((s) => s.end)))}. Tente mais salas ou menos folga.</InlineAlert>}
        {!event.slots.length ? (
          <ToolEmpty icon={<CalendarClock />} title="Sem horários ainda" description={event.teams.length ? "Ajuste os tempos e gere o cronograma." : "Adicione as equipes primeiro."} />
        ) : (
          <div className="relative overflow-x-auto">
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
      </Panel>
      {sheet}
    </div>
  );
}

/* --------------------------------------------------------------- notas */

function ScoresTab({ event, patchTeam }: { event: ArtEvent; patchTeam: (id: string, v: (t: EventTeam) => Partial<EventTeam>) => void }) {
  const [open, setOpen] = useState<{ teamId: string; sheet: SheetId } | null>(null);
  const { print, sheet: printed } = usePrint();
  const ids = ETAPA_SHEETS[event.etapa];
  const team = event.teams.find((t) => t.id === open?.teamId);
  const run = team && open && (open.sheet === "palco1" || open.sheet === "palco2") ? team.runs[open.sheet] : undefined;

  if (!event.teams.length) return <Panel><ToolEmpty icon={<Users />} title="Nenhuma equipe para avaliar" description="Adicione as equipes no passo 1." /></Panel>;

  const setSheet = (id: SheetId, draft: ReturnType<typeof emptyDraft>) => team && patchTeam(team.id, (t) => ({ sheets: { ...t.sheets, [id]: draft } }));

  return (
    <Panel title="Toque em uma célula para avaliar" padded={false}>
      <div className="relative overflow-x-auto">
        <ToolTable>
          <thead>
            <tr>
              <th className="sticky left-0 z-10">Equipe</th>
              {ids.map((id) => <th key={id} className="text-center">{SHEETS[id].label}</th>)}
              <th className="text-right">Final</th>
              <th><span className="sr-only">Retorno</span></th>
            </tr>
          </thead>
          <tbody>
            {event.teams.map((t) => (
              <tr key={t.id}>
                <th scope="row" className="sticky left-0 z-10 max-w-44 bg-base-100 font-semibold">
                  <span className="block truncate">{t.name}</span>
                  <span className="text-xs font-normal text-base-content/60">Nível {t.nivel}</span>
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
                          "h-9 min-w-16 rounded-md border px-2 font-mono text-[13px] font-bold tabular-nums hover:border-primary focus-visible:outline-2 focus-visible:outline-primary",
                          !touched ? "border-dashed border-base-content/25 text-base-content/60" : r.complete ? "border-success/40 bg-success/10" : "border-warning/50 bg-warning/15",
                        )}
                      >
                        {touched ? `${fmtPts(r.total)}${r.complete ? "" : "*"}` : "–"}
                      </button>
                    </td>
                  );
                })}
                <td className="text-right font-mono font-bold">{fmtPts(finalScore(event.etapa, t.sheets).total)}</td>
                <td className="text-right">
                  <ToolButton size="xs" variant="ghost" icon={<Printer />} aria-label={`Imprimir retorno de ${t.name}`} title="Imprimir retorno para a equipe" onClick={() => print(<Feedback event={event} team={t} />)} />
                </td>
              </tr>
            ))}
          </tbody>
        </ToolTable>
      </div>
      <p className="border-t border-base-300 px-3 py-2 text-xs text-base-content/60">* faltam notas nesta ficha. Registre a nota de consenso dos juízes.</p>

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
          <SheetForm key={`${team.id}-${open.sheet}`} sheet={open.sheet} draft={team.sheets[open.sheet]} onChange={(d) => setSheet(open.sheet, d)} />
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
                {SHEETS[id].criteria.filter((c) => d.points[c.id] != null || d.notes[c.id]).map((c) => (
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

/* ------------------------------------------------------- classificação */

function RankingTab({ event }: { event: ArtEvent }) {
  const { print, sheet } = usePrint();
  const niveis = (["1", "2"] as const).filter((n) => event.teams.some((t) => t.nivel === n));
  if (!niveis.length) return <Panel><ToolEmpty icon={<Trophy />} title="Sem classificação ainda" description="Ela aparece quando houver equipes e notas." /></Panel>;
  const byLevel = niveis.map((n) => ({ nivel: n, rows: rankTeams(event.etapa, n, event.teams) }));
  const partial = byLevel.some((l) => l.rows.some((r) => r.score.missing.length));

  return (
    <div className="space-y-4">
      {partial && <InlineAlert type="warning">Classificação parcial: há fichas sem nota, e o que falta conta como zero.</InlineAlert>}
      {byLevel.map(({ nivel, rows }) => {
        const ties = rows.filter((r) => r.tied);
        return (
          <Panel
            key={nivel}
            title={`Nível ${nivel}`}
            icon={<Trophy />}
            padded={false}
            actions={
              <>
                <ToolButton size="xs" variant="ghost" icon={<FileSpreadsheet />} onClick={() => downloadBlob(`${fileSlug(event.name)}-nivel-${nivel}.csv`, new Blob([rankingCsv(event.etapa, rows)], { type: "text/csv;charset=utf-8" }))}>Planilha</ToolButton>
                <ToolButton
                  size="xs"
                  variant="ghost"
                  icon={<Printer />}
                  onClick={() => print(
                    <>
                      <h1>{event.name}: Nível {nivel}{rows.some((r) => r.score.missing.length) ? " (parcial)" : ""}</h1>
                      <table>
                        <thead><tr><th>Posição</th><th>Equipe</th><th>Nota final</th></tr></thead>
                        <tbody>{rows.map((r) => <tr key={r.team.id}><td>{r.position}º{r.tied ? " (empate)" : ""}</td><td>{r.team.name}</td><td>{fmtPts(r.score.total)}</td></tr>)}</tbody>
                      </table>
                    </>,
                  )}
                >
                  Imprimir
                </ToolButton>
              </>
            }
          >
            <div className="relative overflow-x-auto">
              <ToolTable>
                <thead>
                  <tr>
                    <th>Pos.</th><th>Equipe</th>
                    {rows[0].score.parts.map((p) => <th key={p.id} className="text-right">{p.label}</th>)}
                    <th className="text-right">Final</th><th className="text-right" title="1º desempate">Soma palcos</th><th className="text-right" title="2º desempate">Descontos</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.team.id}>
                      <td className="font-mono font-bold">{r.position}º</td>
                      <td className="font-semibold">
                        {r.team.name} {r.tied && <ToolBadge tone="warning">empate</ToolBadge>} {r.score.missing.length > 0 && <ToolBadge>parcial</ToolBadge>}
                      </td>
                      {r.score.parts.map((p) => <td key={p.id} className="text-right">{p.started ? fmtPts(p.raw) : "–"}</td>)}
                      <td className="text-right font-bold">{fmtPts(r.score.total)}</td>
                      <td className="text-right">{fmtPts(r.score.stageSum)}</td>
                      <td className="text-right">{r.score.deduction}</td>
                    </tr>
                  ))}
                </tbody>
              </ToolTable>
            </div>
            {ties.length > 0 && <InlineAlert type="warning" className="m-3">Empate que os critérios não resolvem: {ties.map((r) => r.team.name).join(", ")}. O manual prevê nova apresentação.</InlineAlert>}
          </Panel>
        );
      })}
      {sheet}
    </div>
  );
}
