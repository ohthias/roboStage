"use client";

import { useState } from "react";
import { ArrowUpRight, Pause, Play, RotateCcw, Save, Trash2 } from "lucide-react";
import { Button, IconButton, PillChoice, ScoreBar, Stepper, SwitchRow, Tabs, ToolButton, ToolInput, cn } from "@robostage/stageui";

import { NewTabNote, textLink } from "@/components/kit/TextLink";
import { playSound } from "@/lib/audio";
import { usePersistentState } from "@/features/leagues/ftc/lib/storage";
import { useRunClock } from "@/features/timers/hooks/useRunClock";
import { DEFAULT_GAME, DOC_CRITERIA, DOC_LEVELS, GAMES, gameById, type ScoreLine, type WroGame } from "../lib/games";
import {
  bestRun,
  emptySheet,
  engineersTotal,
  formatClock,
  formatPoints,
  lineCounts,
  scoreGame,
  setCount,
  type Result,
  type Run,
  type Sheet,
} from "../lib/scoring";

const MAX_RUNS = 100;

type Store = { runs: Run[]; secret: number; docs: number[] };
const initialStore = (): Store => ({ runs: [], secret: 0, docs: DOC_CRITERIA.map(() => 0) });

/** O que veio do aparelho pode ser de outra versão: só entra o que tem a forma certa. */
function parseStore(raw: unknown): Store | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<Store>;
  const runs = Array.isArray(s.runs) ? s.runs.filter((r) => r && typeof r.id === "string" && gameById(r.game) && Number.isFinite(r.total)) : [];
  const levels: number[] = DOC_LEVELS.map((l) => l.value);
  return {
    runs,
    secret: Number.isFinite(s.secret) ? Math.min(100, Math.max(0, Number(s.secret))) : 0,
    docs: DOC_CRITERIA.map((_, i) => (levels.includes(Number(s.docs?.[i])) ? Number(s.docs![i]) : 0)),
  };
}

export default function WroScore({ initialGame }: { initialGame?: string }) {
  const [gameId, setGameId] = useState(gameById(initialGame)?.id ?? DEFAULT_GAME);
  const [sheets, setSheets] = useState<Record<string, Sheet>>({});
  const [store, setStore] = usePersistentState("robostage:wro-score:v1", initialStore, parseStore);

  const game = gameById(gameId)!;
  const sheet = sheets[game.id] ?? emptySheet();
  const update = (next: Sheet) => setSheets((all) => ({ ...all, [game.id]: next }));
  const result = scoreGame(game, sheet);
  const category = game.category;

  return (
    <main id="conteudo" className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-28 pt-8 lg:pb-12">
      <header>
        <h1 className="stage-display text-4xl sm:text-5xl">
          Pontuador da <span className="inline-block -rotate-1 bg-info px-3 italic text-info-content">WRO</span>
        </h1>
        <p className="mt-4 max-w-2xl leading-7 text-base-content/80">
          Future Engineers já usa as regras de 2027. RoboMission usa as mesas de 2026, para treino, até a WRO publicar as novas.
        </p>
      </header>

      <div className="flex flex-col items-start gap-4">
        <Tabs
          label="Categoria"
          value={category}
          onChange={(c) => setGameId(GAMES.find((g) => g.category === c)!.id)}
          tabs={[
            { value: "Future Engineers", label: "Future Engineers 2027" },
            { value: "RoboMission", label: "RoboMission 2026" },
          ]}
        />
        <PillChoice
          label={category === "RoboMission" ? "Faixa" : "Faixa e missão"}
          tone="secondary"
          value={game.id}
          onChange={setGameId}
          options={GAMES.filter((g) => g.category === category).map((g) => ({
            value: g.id,
            label: category === "RoboMission" ? g.group : `${g.group} · ${g.name}`,
          }))}
        />
      </div>

      {/* A chave zera o cronômetro ao trocar de jogo. */}
      <Sheets key={game.id} game={game} sheet={sheet} result={result} onChange={update} store={store} setStore={setStore} />
    </main>
  );
}

function Sheets({
  game,
  sheet,
  result,
  onChange,
  store,
  setStore,
}: {
  game: WroGame;
  sheet: Sheet;
  result: Result;
  onChange: (s: Sheet) => void;
  store: Store;
  setStore: (fn: (s: Store) => Store) => void;
}) {
  const clock = useRunClock(game.seconds, () => playSound("end"));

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

  return (
    <>
      <section className="stage-paper flex flex-col gap-5 rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0">
          <h2 className="text-2xl font-black tracking-tight">{game.title}</h2>
          <p className="mt-1 max-w-xl leading-7 text-base-content/80">{game.summary}</p>
          <a href={game.rulesUrl} target="_blank" rel="noopener noreferrer" className={textLink("inline", "mt-2 inline-flex items-center gap-1 text-sm")}>
            Regras do jogo em PDF, em inglês <ArrowUpRight size={14} aria-hidden />
            <NewTabNote />
          </a>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span
            role="timer"
            aria-label="Tempo restante"
            className={cn("stage-display w-32 text-5xl tabular-nums", clock.left <= 10 && clock.started && "text-error")}
          >
            {formatClock(clock.left)}
          </span>
          <Button
            tone={clock.running ? "accent" : "primary"}
            iconLeft={clock.running ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
            disabled={clock.finished}
            onClick={() => {
              if (clock.running) return clock.pause();
              if (!clock.started) playSound("go");
              clock.start();
            }}
          >
            {clock.running ? "Parar" : clock.started ? "Continuar" : "Largar"}
          </Button>
          <IconButton label="Zerar o tempo" icon={<RotateCcw />} onClick={clock.reset} />
        </div>
      </section>

      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          {game.sections.map((section) => (
            <section
              key={section.id}
              aria-labelledby={`wro-${section.id}`}
              className="stage-paper rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-5 sm:p-6"
            >
              <div className="flex items-baseline justify-between gap-4">
                <h3 id={`wro-${section.id}`} className="text-xl font-black tracking-tight">
                  {section.title}
                </h3>
                <span className="font-bold tabular-nums">{formatPoints(result.sections[section.id])} pts</span>
              </div>
              {section.text && <p className="mt-1 text-sm leading-6 text-base-content/75">{section.text}</p>}
              <div className="mt-3 divide-y divide-base-300">
                {section.lines.map((line) => (
                  <Line key={line.id} line={line} sheet={sheet} blocked={result.blocked.includes(line.id)} onChange={onChange} />
                ))}
              </div>
            </section>
          ))}

          {(game.surpriseMax || game.repairHalves) && (
            <section aria-labelledby="wro-dia" className="stage-paper rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-5 sm:p-6">
              <h3 id="wro-dia" className="text-xl font-black tracking-tight">
                No dia
              </h3>
              <div className="mt-3 space-y-4">
                <label className="flex flex-wrap items-center justify-between gap-3">
                  <span>
                    <span className="block font-bold">Regra surpresa</span>
                    <span className="text-sm text-base-content/75">Anunciada na manhã da competição. Vale até {game.surpriseMax} pontos.</span>
                  </span>
                  <ToolInput
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={game.surpriseMax}
                    suffix="pts"
                    className="w-28"
                    value={sheet.surprise}
                    onChange={(e) => onChange({ ...sheet, surprise: Math.min(game.surpriseMax!, Math.max(0, Math.floor(Number(e.target.value) || 0))) })}
                  />
                </label>
                <SwitchRow
                  label="Robô saiu do campo para reparo"
                  description="Divide a pontuação da rodada por 2."
                  checked={sheet.repair}
                  onChange={(repair) => onChange({ ...sheet, repair })}
                />
              </div>
            </section>
          )}
        </div>

        <aside aria-label="Resultado" className="space-y-5 lg:sticky lg:top-24">
          <div className="stage-paper overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100">
            <div className="stage-night p-5">
              <p className="text-sm font-bold">Total da rodada</p>
              <p className="mt-1 flex items-baseline gap-2" aria-live="polite">
                <span className="stage-display text-6xl leading-none tabular-nums text-accent">{formatPoints(result.total)}</span>
                <span className="text-sm">de {game.max}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2 p-4">
              <Button size="sm" iconLeft={<Save size={16} aria-hidden />} onClick={save}>
                Salvar rodada
              </Button>
              <ToolButton icon={<RotateCcw />} variant="ghost" onClick={clear}>
                Zerar
              </ToolButton>
            </div>
          </div>
          <Runs game={game} runs={store.runs} onRemove={(id) => setStore((s) => ({ ...s, runs: s.runs.filter((r) => r.id !== id) }))} />
        </aside>
      </div>

      {game.category === "Future Engineers" && <EventTotal group={game.group} store={store} setStore={setStore} />}

      <div className="sticky bottom-4 z-20 lg:hidden">
        <ScoreBar total={result.total} onReset={clear} className="mx-auto max-w-3xl" />
      </div>
    </>
  );
}

/* ================================================================ LINHA */

function Line({ line, sheet, blocked, onChange }: { line: ScoreLine; sheet: Sheet; blocked: boolean; onChange: (s: Sheet) => void }) {
  const counts = lineCounts(line, sheet);
  const used = counts.reduce((a, b) => a + b, 0);
  const note = blocked ? (line.requires === "any" ? "Ainda não vale: falta outro ponto na rodada." : line.requires && line.requires.text) : null;

  const text = (
    <div className="min-w-0 flex-1">
      <p className="font-bold leading-snug">{line.label}</p>
      {line.hint && <p className="mt-0.5 text-sm leading-6 text-base-content/75">{line.hint}</p>}
      {note && <p className="mt-0.5 text-sm font-semibold text-error">{note}</p>}
    </div>
  );

  // Sim ou não: um toque.
  if (line.count === 1 && line.states.length === 1) {
    const [state] = line.states;
    return (
      <div className="py-3">
        <SwitchRow
          label={`${line.label} · ${state.points} ${state.points === 1 ? "pt" : "pts"}`}
          description={note || line.hint}
          checked={counts[0] === 1}
          onChange={(on) => onChange(setCount(sheet, line, state.id, on ? 1 : 0))}
        />
      </div>
    );
  }

  // Um objeto, vários estados: escolha única.
  if (line.count === 1) {
    const active = line.states.find((_, i) => counts[i] === 1)?.id ?? "";
    return (
      <div className="flex flex-col gap-3 py-4">
        {text}
        <PillChoice
          size="sm"
          tone="secondary"
          label={line.label}
          value={active}
          onChange={(id) => onChange(id ? setCount({ ...sheet, counts: cleared(sheet, line) }, line, id, 1) : { ...sheet, counts: cleared(sheet, line) })}
          options={[{ value: "", label: "Não · 0" }, ...line.states.map((s) => ({ value: s.id, label: `${s.label} · ${s.points}` }))]}
        />
      </div>
    );
  }

  return (
    <div className="py-4">
      <div className="flex items-start justify-between gap-3">
        {text}
        <span className="shrink-0 text-sm tabular-nums text-base-content/75">
          {used} de {line.count}
        </span>
      </div>
      <div className="mt-3 grid gap-2">
        {line.states.map((s, i) => (
          <div key={s.id} className="flex items-center justify-between gap-3">
            <span className="text-sm">
              {s.label} <span className="whitespace-nowrap font-bold">· {s.points} {s.points === 1 ? "pt" : "pts"}</span>
            </span>
            <Stepper
              value={counts[i]}
              max={line.count - (used - counts[i])}
              label={`${line.label}: ${s.label}`}
              onChange={(n) => onChange(setCount(sheet, line, s.id, n))}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

const cleared = (sheet: Sheet, line: ScoreLine) =>
  Object.fromEntries(Object.entries(sheet.counts).filter(([key]) => !key.startsWith(`${line.id}.`)));

/* ============================================================== RODADAS */

function Runs({ game, runs, onRemove }: { game: WroGame; runs: Run[]; onRemove: (id: string) => void }) {
  const mine = runs.filter((r) => r.game === game.id);
  const best = bestRun(runs, game.id);
  return (
    <section aria-labelledby="wro-rodadas" className="stage-paper rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-5">
      <h3 id="wro-rodadas" className="font-black">
        Rodadas salvas
      </h3>
      {mine.length === 0 ? (
        <p className="mt-2 text-sm leading-6 text-base-content/75">Salve uma rodada para comparar. Fica só neste aparelho.</p>
      ) : (
        <ul className="mt-2 max-h-72 divide-y divide-base-300 overflow-y-auto">
          {mine.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2">
              <span className="w-14 font-black tabular-nums">{formatPoints(r.total)}</span>
              <span className="flex-1 text-sm text-base-content/75">
                {r.seconds === null ? "sem tempo" : formatClock(r.seconds)}
                {r.id === best?.id && <strong className="ml-2 text-base-content">Melhor</strong>}
              </span>
              <IconButton label={`Apagar rodada de ${formatPoints(r.total)} pontos`} icon={<Trash2 />} variant="danger" onClick={() => onRemove(r.id)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ==================================================== TOTAL DO EVENTO */

function EventTotal({ group, store, setStore }: { group: string; store: Store; setStore: (fn: (s: Store) => Store) => void }) {
  const [m1, m2] = GAMES.filter((g) => g.category === "Future Engineers" && g.group === group).map((g) => bestRun(store.runs, g.id)?.total ?? 0);
  const docs = store.docs.reduce((a, b) => a + b, 0);
  const total = engineersTotal({ mission1: m1, mission2: m2, secret: store.secret, docs: store.docs });
  const parts = [
    { label: "Missão 1, melhor rodada", value: m1, max: 150 },
    { label: "Missão 2, melhor rodada", value: m2, max: 150 },
    { label: "Missão secreta", value: store.secret, max: 100 },
    { label: "Documentação", value: docs, max: 100 },
  ];

  return (
    <section aria-labelledby="wro-evento" className="stage-paper rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-5 sm:p-8">
      <h2 id="wro-evento" className="stage-display text-3xl">
        O evento inteiro, faixa {group}
      </h2>
      <p className="mt-2 max-w-2xl leading-7 text-base-content/80">
        As missões usam as suas rodadas salvas. A missão secreta só aparece no dia, e a documentação tem cinco critérios.
      </p>

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div>
          <p className="flex items-baseline gap-2">
            <span className="stage-display text-6xl leading-none tabular-nums">{formatPoints(total)}</span>
            <span className="text-base-content/75">de 500</span>
          </p>
          <dl className="mt-6 space-y-4">
            {parts.map((p) => (
              <div key={p.label}>
                <div className="flex justify-between gap-3 text-sm">
                  <dt>{p.label}</dt>
                  <dd className="font-bold tabular-nums">
                    {formatPoints(p.value)} de {p.max}
                  </dd>
                </div>
                <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-base-300">
                  <div className="h-full bg-info" style={{ width: `${(p.value / p.max) * 100}%` }} />
                </div>
              </div>
            ))}
          </dl>
        </div>

        <div className="space-y-5">
          <label className="flex items-center justify-between gap-3">
            <span className="font-bold">Missão secreta</span>
            <ToolInput
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              suffix="pts"
              className="w-28"
              value={store.secret}
              onChange={(e) => {
                const secret = Math.min(100, Math.max(0, Math.floor(Number(e.target.value) || 0)));
                setStore((s) => ({ ...s, secret }));
              }}
            />
          </label>
          {DOC_CRITERIA.map((label, i) => (
            <div key={label} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold">{label}</span>
              <PillChoice
                size="sm"
                tone="secondary"
                label={label}
                value={store.docs[i]}
                onChange={(v) => setStore((s) => ({ ...s, docs: s.docs.map((d, j) => (j === i ? v : d)) }))}
                options={DOC_LEVELS.map((l) => ({ value: l.value, label: `${l.label} · ${l.value}` }))}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
