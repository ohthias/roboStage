"use client";

import { useState, type ReactNode } from "react";
import { Save } from "lucide-react";
import { PillChoice, ScoreBar, ToolButton, ToolInput } from "@robostage/stageui";

import { playSound } from "@/lib/audio";
import { usePersistentState } from "@/features/leagues/ftc/lib/storage";
import { MissionQuestion, MissionShell } from "@/features/scoring/components/MissionShell";
import { OfficialRules } from "@/features/scoring/components/OfficialRules";
import { SavedList } from "@/features/scoring/components/SavedList";
import { ScoreHero, SeasonMark } from "@/features/scoring/components/ScoreHero";
import { ChoiceInput, CountInput, YesNo } from "@/features/scoring/components/ScoreInputs";
import { ScoreLayout } from "@/features/scoring/components/ScoreLayout";
import { SummaryPanel } from "@/features/scoring/components/SummaryPanel";
import { TimerBar } from "@/features/scoring/components/TimerBar";
import { useRunClock } from "@/features/timers/hooks/useRunClock";
import { WRO_SEASONS } from "../lib/seasons";
import { DOC_CRITERIA, DOC_LEVELS, gameById, gamesOf, type ScoreLine, type ScoreSection, type WroGame } from "../lib/games";
import { robosportsOf } from "../lib/robosports";
import {
  JOURNAL_MAX,
  answer,
  bestRun,
  carTotal,
  emptySheet,
  engineersTotal,
  formatClock,
  formatPoints,
  lineCounts,
  scoreGame,
  setCount,
  stateKey,
  type Result,
  type Run,
  type Sheet,
} from "../lib/scoring";
import { RoboSportsScore } from "./RoboSportsScore";

const MAX_RUNS = 100;

type Store = { runs: Run[]; secret: number; docs: number[]; journal: number };
const initialStore = (): Store => ({ runs: [], secret: 0, docs: DOC_CRITERIA.map(() => 0), journal: 0 });

const within = (n: unknown, max: number) => Math.min(max, Math.max(0, Math.floor(Number(n) || 0)));

/** O que veio do aparelho pode ser de outra versão: só entra o que tem a forma certa. */
function parseStore(raw: unknown): Store | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<Store>;
  const runs = Array.isArray(s.runs) ? s.runs.filter((r) => r && typeof r.id === "string" && gameById(r.game) && Number.isFinite(r.total)) : [];
  const levels: number[] = DOC_LEVELS.map((l) => l.value);
  return {
    runs,
    secret: within(s.secret, 100),
    journal: within(s.journal, JOURNAL_MAX),
    docs: DOC_CRITERIA.map((_, i) => (levels.includes(Number(s.docs?.[i])) ? Number(s.docs![i]) : 0)),
  };
}

type Category = WroGame["category"] | "RoboSports";
const SPORTS = "robosports";

export default function WroScore({ season, initialGame }: { season: number; initialGame?: string }) {
  const games = gamesOf(season);
  const sports = robosportsOf(season);
  const info = WRO_SEASONS.find((x) => x.slug === String(season))!;
  const [gameId, setGameId] = useState(initialGame === SPORTS && sports ? SPORTS : (games.find((g) => g.id === initialGame) ?? games[0]).id);
  const [sheets, setSheets] = useState<Record<string, Sheet>>({});
  const [store, setStore] = usePersistentState("robostage:wro-score:v1", initialStore, parseStore);

  const game = gameById(gameId);
  const category: Category = game?.category ?? "RoboSports";
  const categories: Category[] = [...new Set(games.map((g) => g.category)), ...(sports ? ["RoboSports" as const] : [])];
  const peers = games.filter((g) => g.category === category);
  const oneName = category === "RoboMission";
  const oneGroup = new Set(peers.map((g) => g.group)).size === 1;

  return (
    <main id="conteudo" className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-28 pt-8 lg:pb-12">
      <ScoreHero kicker={`PONTUADOR WRO ${season}`} title={info.title} media={<SeasonMark>{info.mark}</SeasonMark>} back="/wro/score">
        Marque como o campo ficou no fim da rodada. A pontuação soma sozinha, missão por missão.
      </ScoreHero>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {categories.length > 1 && (
          <PillChoice
            label="Categoria"
            tone="primary"
            value={category}
            onChange={(c) => setGameId(c === "RoboSports" ? SPORTS : games.find((g) => g.category === c)!.id)}
            options={categories.map((c) => ({ value: c, label: c }))}
          />
        )}
        {game && (
          <PillChoice
            label={oneName ? "Faixa" : oneGroup ? "Desafio" : "Faixa e missão"}
            tone="secondary"
            size={categories.length > 1 ? "sm" : "md"}
            value={game.id}
            onChange={setGameId}
            options={peers.map((g) => ({ value: g.id, label: oneName ? g.group : oneGroup ? g.name : `${g.group} · ${g.name}` }))}
          />
        )}
      </div>

      {/* A chave zera o cronômetro ao trocar de jogo. */}
      {game ? (
        <Sheets
          key={game.id}
          game={game}
          sheet={sheets[game.id] ?? emptySheet()}
          onChange={(next) => setSheets((all) => ({ ...all, [game.id]: next }))}
          store={store}
          setStore={setStore}
        />
      ) : (
        sports && <RoboSportsScore game={sports} />
      )}
    </main>
  );
}

const sectionCode = (i: number) => `M${String(i + 1).padStart(2, "0")}`;
const DAY = "DIA";

function Sheets({ game, sheet, onChange, store, setStore }: {
  game: WroGame;
  sheet: Sheet;
  onChange: (s: Sheet) => void;
  store: Store;
  setStore: (fn: (s: Store) => Store) => void;
}) {
  const clock = useRunClock(game.seconds, () => playSound("end"));
  const result = scoreGame(game, sheet);
  const max = game.max;

  const clear = () => {
    onChange(emptySheet());
    clock.reset();
  };

  const save = () => {
    clock.pause();
    const run: Run = {
      id: crypto.randomUUID(),
      game: game.id,
      total: result.total,
      seconds: clock.started ? clock.elapsed : null,
      at: new Date().toISOString(),
    };
    setStore((s) => ({ ...s, runs: [run, ...s.runs].slice(0, MAX_RUNS) }));
    clear();
  };

  const rows = [
    ...game.sections.map((s, i) => ({ id: sectionCode(i), name: s.title, total: result.sections[s.id] ? formatPoints(result.sections[s.id]) : 0 })),
    ...(game.surpriseMax ? [{ id: DAY, name: "Regra surpresa", total: result.surprise }] : []),
  ];
  const scored = game.sections.filter((s) => result.sections[s.id] > 0).length;
  const mine = store.runs.filter((r) => r.game === game.id);
  const best = bestRun(store.runs, game.id);

  return (
    <>
      <TimerBar
        timeLeft={clock.left}
        duration={game.seconds}
        status={clock.finished ? "FIM" : clock.running ? "EM JOGO" : clock.started ? "PAUSADO" : "PRONTO"}
        running={clock.running}
        started={clock.started}
        finished={clock.finished}
        onStart={() => {
          if (!clock.started) playSound("go");
          clock.start();
        }}
        onPause={clock.pause}
        onReset={clock.reset}
      />

      <OfficialRules
        title={game.title}
        href={game.rulesUrl}
        linkLabel="Regras do jogo em PDF, em inglês"
        warningTitle="Confira a sua etapa"
        warning="A conta segue o regulamento internacional. A etapa nacional pode ter regras próprias."
      >
        {game.summary}
      </OfficialRules>

      <ScoreLayout
        summary={
          <SummaryPanel
            total={formatPoints(result.total)}
            max={max}
            note={
              <>
                Missões pontuadas{" "}
                <span className="font-mono font-bold">
                  {scored}/{game.sections.length}
                </span>
                {game.repairHalves && sheet.repair && <span className="block">Reparo: {formatPoints(result.subtotal)} ÷ 2</span>}
              </>
            }
            rows={rows}
            footer="Soma automática das missões marcadas."
            actions={
              <ToolButton icon={<Save />} variant="primary" onClick={save}>
                Salvar
              </ToolButton>
            }
            onReset={clear}
          />
        }
        bar={<ScoreBar total={result.total} max={max} onSave={save} onReset={clear} className="mx-auto max-w-3xl" />}
      >
        {game.sections.map((section, i) => (
          <SectionCard key={section.id} code={sectionCode(i)} section={section} sheet={sheet} result={result} onChange={onChange} />
        ))}

        {(game.surpriseMax || game.repairHalves) && (
          <MissionShell id={DAY} name={game.surpriseMax ? "Surpresa e reparo" : "Reparo"} total={result.surprise} showPoints={!!game.surpriseMax}>
            {game.surpriseMax && (
              <MissionQuestion first label="Regra surpresa" points={`até +${game.surpriseMax}`} note="Anunciada na manhã da competição.">
                <ToolInput
                  type="number"
                  inputMode="numeric"
                  aria-label="Pontos da regra surpresa"
                  min={0}
                  max={game.surpriseMax}
                  suffix="pts"
                  className="w-28"
                  value={sheet.surprise}
                  onChange={(e) => onChange({ ...sheet, surprise: within(e.target.value, game.surpriseMax!) })}
                />
              </MissionQuestion>
            )}
            <MissionQuestion first={!game.surpriseMax} label="O robô saiu do campo para reparo?" points="÷ 2" note="Divide a pontuação da rodada por 2.">
              <YesNo label="O robô saiu do campo para reparo" value={sheet.repair || undefined} onChange={(repair) => onChange({ ...sheet, repair })} />
            </MissionQuestion>
          </MissionShell>
        )}
      </ScoreLayout>

      <SavedList
        title="Rodadas salvas"
        empty="Salve uma rodada para comparar. Fica só neste aparelho."
        onRemove={(id) => setStore((s) => ({ ...s, runs: s.runs.filter((r) => r.id !== id) }))}
        items={mine.map((r) => ({
          id: r.id,
          removeLabel: `Apagar rodada de ${formatPoints(r.total)} pontos`,
          content: (
            <>
              <span className="w-14 font-mono text-base font-bold tabular-nums">{formatPoints(r.total)}</span>
              <span className="text-base-content/70">{r.seconds === null ? "sem tempo" : formatClock(r.seconds)}</span>
              {r.id === best?.id && <strong>Melhor</strong>}
            </>
          ),
        }))}
      />

      {game.category === "Future Engineers" && (game.season === 2027 ? <WarehouseTotal game={game} store={store} setStore={setStore} /> : <CarTotal game={game} store={store} setStore={setStore} />)}
    </>
  );
}

/* ============================================================== MISSÃO */

function SectionCard({ code, section, sheet, result, onChange }: {
  code: string;
  section: ScoreSection;
  sheet: Sheet;
  result: Result;
  onChange: (s: Sheet) => void;
}) {
  return (
    <MissionShell id={code} name={section.title} total={result.sections[section.id]}>
      {section.text && <p className="text-sm leading-6 text-base-content/65">{section.text}</p>}
      {section.lines.map((line, i) => (
        <Line key={line.id} first={i === 0} line={line} sheet={sheet} blocked={result.blocked.includes(line.id)} onChange={onChange} />
      ))}
    </MissionShell>
  );
}

const cleared = (sheet: Sheet, line: ScoreLine) =>
  Object.fromEntries(Object.entries(sheet.counts).filter(([key]) => !key.startsWith(`${line.id}.`)));

function Line({ line, sheet, blocked, first, onChange }: {
  line: ScoreLine;
  sheet: Sheet;
  blocked: boolean;
  first: boolean;
  onChange: (s: Sheet) => void;
}) {
  const counts = lineCounts(line, sheet);
  const used = counts.reduce((a, b) => a + b, 0);
  const unmet = !blocked
    ? null
    : line.requires === "any"
      ? "Ainda não vale: falta outro ponto na rodada."
      : (line.requires?.text ?? "Não combina com as voltas marcadas no percurso.");
  const question = { first, label: line.label, note: line.hint, unmet };

  if (line.states.length === 1) {
    const [state] = line.states;
    const value = answer(sheet, line, state.id);
    const set = (n: number) => onChange(setCount(sheet, line, state.id, n));
    // Sim ou não.
    if (line.count === 1) {
      return (
        <MissionQuestion {...question} points={`+${state.points}`}>
          <YesNo label={line.label} value={value === undefined ? undefined : value === 1} onChange={(yes) => set(yes ? 1 : 0)} />
        </MissionQuestion>
      );
    }
    return (
      <MissionQuestion {...question} points={`+${state.points} cada`}>
        <CountInput label={line.label} max={line.count} value={value} onChange={set} />
      </MissionQuestion>
    );
  }

  // Um objeto, vários estados: escolha única.
  if (line.count === 1) {
    const active = line.states.find((_, i) => counts[i] === 1)?.id;
    const answered = line.states.some((s) => answer(sheet, line, s.id) !== undefined);
    return (
      <MissionQuestion {...question} points={`até +${Math.max(...line.states.map((s) => s.points))}`}>
        <ChoiceInput
          label={line.label}
          value={active ?? (answered ? "" : undefined)}
          onChange={(id) => {
            const base = { ...sheet, counts: cleared(sheet, line) };
            onChange(id ? setCount(base, line, id, 1) : { ...base, counts: { ...base.counts, [stateKey(line.id, line.states[0].id)]: 0 } });
          }}
          options={[{ value: "", label: "Não" }, ...line.states.map((s) => ({ value: s.id, label: `${s.label} (+${s.points})` }))]}
        />
      </MissionQuestion>
    );
  }

  // Vários objetos divididos entre estados.
  return (
    <MissionQuestion {...question} points={`${used} de ${line.count}`}>
      <div className="grid gap-3">
        {line.states.map((s, i) => (
          <div key={s.id} className="space-y-1.5">
            <p className="text-xs font-semibold text-base-content/70">
              {s.label} <span className="font-mono">+{s.points} cada</span>
            </p>
            <CountInput
              label={`${line.label}: ${s.label}`}
              max={line.count}
              room={line.count - (used - counts[i])}
              value={answer(sheet, line, s.id) === undefined ? undefined : counts[i]}
              onChange={(n) => onChange(setCount(sheet, line, s.id, n))}
            />
          </div>
        ))}
      </div>
    </MissionQuestion>
  );
}

/* ==================================================== TOTAL DO EVENTO */

type TotalProps = { game: WroGame; store: Store; setStore: (fn: (s: Store) => Store) => void };

/** Quanto cada parte soma no evento, com barras. */
function EventPanel({ title, text, total, max, parts, children }: {
  title: string;
  text: string;
  total: number;
  max: number;
  parts: { label: string; value: number; max: number }[];
  children: ReactNode;
}) {
  return (
    <section aria-labelledby="wro-evento" className="stage-paper rounded-2xl border border-base-300 bg-base-100 p-5 sm:p-8">
      <p className="stage-kicker text-base-content/45">/ EVENTO</p>
      <h2 id="wro-evento" className="stage-display mt-2 text-3xl">
        {title}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-base-content/70">{text}</p>
      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div>
          <p className="flex items-baseline gap-2">
            <span className="stage-display text-6xl leading-none tabular-nums">{formatPoints(total)}</span>
            <span className="font-mono text-sm font-bold text-base-content/70">de {max}</span>
          </p>
          <dl className="mt-6 space-y-4">
            {parts.map((p) => (
              <div key={p.label}>
                <div className="flex justify-between gap-3 text-sm">
                  <dt>{p.label}</dt>
                  <dd className="font-mono font-bold tabular-nums">
                    {formatPoints(p.value)} de {p.max}
                  </dd>
                </div>
                <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden bg-base-200">
                  <div className="h-full bg-primary" style={{ width: `${(p.value / p.max) * 100}%` }} />
                </div>
              </div>
            ))}
          </dl>
        </div>
        <div className="space-y-3">{children}</div>
      </div>
    </section>
  );
}

const PointsField = ({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (n: number) => void }) => (
  <ToolInput
    type="number"
    inputMode="numeric"
    aria-label={label}
    min={0}
    max={max}
    suffix="pts"
    className="w-28"
    value={value}
    onChange={(e) => onChange(within(e.target.value, max))}
  />
);

/** Carro autônomo, 2024 a 2026: melhor Open, melhor Obstacle e a documentação. */
function CarTotal({ game, store, setStore }: TotalProps) {
  const [open, obstacle] = gamesOf(game.season).filter((g) => g.category === "Future Engineers");
  const o = bestRun(store.runs, open.id)?.total ?? 0;
  const b = bestRun(store.runs, obstacle.id)?.total ?? 0;
  return (
    <EventPanel
      title="O evento inteiro"
      text="Conta a melhor rodada salva de cada desafio, mais a documentação de engenharia."
      total={carTotal({ open: o, obstacle: b, journal: store.journal })}
      max={open.max + obstacle.max + JOURNAL_MAX}
      parts={[
        { label: "Open Challenge, melhor rodada", value: o, max: open.max },
        { label: "Obstacle Challenge, melhor rodada", value: b, max: obstacle.max },
        { label: "Documentação", value: store.journal, max: JOURNAL_MAX },
      ]}
    >
      <MissionQuestion first label="Documentação de engenharia" points={`até +${JOURNAL_MAX}`} note="Diário e repositório no GitHub, avaliados pelos juízes.">
        <PointsField label="Pontos da documentação" value={store.journal} max={JOURNAL_MAX} onChange={(journal) => setStore((s) => ({ ...s, journal }))} />
      </MissionQuestion>
    </EventPanel>
  );
}

/** Smart Warehouse, 2027. */
function WarehouseTotal({ game, store, setStore }: TotalProps) {
  const [m1, m2] = gamesOf(game.season)
    .filter((g) => g.group === game.group)
    .map((g) => bestRun(store.runs, g.id)?.total ?? 0);
  return (
    <EventPanel
      title={`O evento inteiro, faixa ${game.group}`}
      text="As missões usam as suas rodadas salvas. A missão secreta só aparece no dia, e a documentação tem cinco critérios."
      total={engineersTotal({ mission1: m1, mission2: m2, secret: store.secret, docs: store.docs })}
      max={500}
      parts={[
        { label: "Missão 1, melhor rodada", value: m1, max: 150 },
        { label: "Missão 2, melhor rodada", value: m2, max: 150 },
        { label: "Missão secreta", value: store.secret, max: 100 },
        { label: "Documentação", value: store.docs.reduce((a, b) => a + b, 0), max: 100 },
      ]}
    >
      <MissionQuestion first label="Missão secreta" points="até +100">
        <PointsField label="Pontos da missão secreta" value={store.secret} max={100} onChange={(secret) => setStore((s) => ({ ...s, secret }))} />
      </MissionQuestion>
      {DOC_CRITERIA.map((label, i) => (
        <MissionQuestion key={label} label={label}>
          <ChoiceInput
            label={label}
            value={store.docs[i]}
            onChange={(v) => setStore((s) => ({ ...s, docs: s.docs.map((d, j) => (j === i ? v : d)) }))}
            options={DOC_LEVELS.map((l) => ({ value: l.value as number, label: `${l.label} (+${l.value})` }))}
          />
        </MissionQuestion>
      ))}
    </EventPanel>
  );
}
