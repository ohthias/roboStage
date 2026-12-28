"use client";

import { useState } from "react";
import { ArrowUpRight, Check, Pause, Play, RotateCcw, Save, Trash2 } from "lucide-react";
import { Button, IconButton, PillChoice, Stepper, SwitchRow, ToolButton, ToolInput, cn } from "@robostage/stageui";

import { NewTabNote, TextLink, textLink } from "@/components/kit/TextLink";
import { usePersistentState } from "@/features/leagues/ftc/lib/storage";
import { useMatch } from "../hooks/useMatch";
import { ALLIANCES, ALLIANCE_LABEL, gameById, type Action, type Alliance, type FrcGame } from "../lib/games";
import { activeHubs, firstActive } from "../lib/match-clock";
import { emptyMatch, formatClock, hasCoop, isEmpty, roomFor, scoreMatch, setCount, validCounts, type AllianceResult, type Match, type Sheet } from "../lib/scoring";
import { HubLights } from "./HubLights";

const MAX_MATCHES = 100;
type Saved = { id: string; game: string; at: string; red: { total: number; rp: number }; blue: { total: number; rp: number } };

const isSide = (s: unknown): s is Saved["red"] =>
  !!s && typeof s === "object" && Number.isFinite((s as Saved["red"]).total) && Number.isFinite((s as Saved["red"]).rp);
const parseSaved = (raw: unknown): Saved[] | null =>
  Array.isArray(raw) ? raw.filter((m) => m && typeof m.id === "string" && gameById(m.game) && isSide(m.red) && isSide(m.blue)) : null;

const BAND: Record<Alliance, string> = { red: "bg-primary text-primary-content", blue: "bg-secondary text-secondary-content" };
const FILL: Record<Alliance, string> = { red: "bg-primary", blue: "bg-secondary" };
const OUTCOME = { win: "Vitória", tie: "Empate", loss: "Derrota" } as const;

export default function FrcScore({ gameId }: { gameId: string }) {
  const game = gameById(gameId)!;
  return (
    <main id="conteudo" className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-28 pt-8 lg:pb-12">
      <header>
        <TextLink href="/frc/score" variant="quiet" className="text-sm font-bold">
          Todas as temporadas
        </TextLink>
        <h1 className="stage-display mt-3 text-4xl sm:text-5xl">
          {game.name} <span className="inline-block -rotate-1 bg-primary px-3 italic text-primary-content">{game.season}</span>
        </h1>
        <p className="mt-4 max-w-2xl leading-7 text-base-content/80">{game.summary}</p>
      </header>
      <Board key={game.id} game={game} />
    </main>
  );
}

function Board({ game }: { game: FrcGame }) {
  const [match, setMatch] = useState<Match>(emptyMatch);
  const [side, setSide] = useState<Alliance>("red");
  const [saved, setSaved] = usePersistentState<Saved[]>("robostage:frc-score:v1", () => [], parseSaved);
  const clock = useMatch(game, "full");
  const result = scoreMatch(game, match);
  // Placar em branco não é empate: sem resultado nem RP até a primeira marcação.
  const empty = isEmpty(match);
  const autoFuel = (a: Alliance) =>
    game.actions.filter((x) => x.period === "auto" && x.metrics?.includes("fuel")).reduce((s, x) => s + validCounts(game, match[a])[x.id], 0);
  const first = firstActive({ red: autoFuel("red"), blue: autoFuel("blue") });

  const clear = () => {
    setMatch(emptyMatch());
    clock.reset();
  };
  const save = () => {
    const entry: Saved = {
      id: crypto.randomUUID(),
      game: game.id,
      at: new Date().toISOString(),
      red: { total: result.red.total, rp: result.red.rp },
      blue: { total: result.blue.total, rp: result.blue.rp },
    };
    setSaved((list) => [entry, ...list].slice(0, MAX_MATCHES));
    clear();
  };

  return (
    <>
      {/* ================================================= RELÓGIO E PLACAR */}
      <section aria-label="Placar" className="sticky top-[var(--stage-nav-h)] z-20 -mx-4 border-b border-base-300 bg-base-100 px-4 py-3 lg:static lg:mx-0 lg:rounded-tl-3xl lg:rounded-br-3xl lg:border lg:p-6">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 lg:gap-8">
          <Total alliance="red" result={result.red} empty={empty} />
          <div className="text-center">
            <p role="timer" aria-label="Relógio da partida" className="stage-display text-3xl tabular-nums sm:text-5xl">
              {formatClock(clock.display)}
            </p>
            <p className="text-sm font-bold">{clock.status}</p>
            <div className="mt-1 flex justify-center gap-1">
              <IconButton
                label={clock.running ? "Pausar a partida" : "Iniciar a partida"}
                icon={clock.running ? <Pause /> : <Play />}
                variant="primary"
                size="md"
                disabled={clock.finished}
                onClick={clock.running ? clock.pause : clock.start}
              />
              <IconButton label="Zerar o relógio" icon={<RotateCcw />} size="md" onClick={clock.reset} />
            </div>
          </div>
          <Total alliance="blue" result={result.blue} empty={empty} />
        </div>
        {game.hub && clock.started && !clock.finished && (
          <HubLights name={game.hub.name} active={activeHubs(clock.slot, first)} className="mt-3 hidden lg:grid" />
        )}
      </section>

      <div className="lg:hidden">
        <PillChoice
          label="Aliança"
          tone="secondary"
          value={side}
          onChange={setSide}
          options={ALLIANCES.map((a) => ({ value: a, label: `Aliança ${ALLIANCE_LABEL[a].toLowerCase()}` }))}
        />
      </div>

      {/* ======================================================== ALIANÇAS */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {ALLIANCES.map((a) => (
          <AllianceSheet
            key={a}
            alliance={a}
            game={game}
            sheet={match[a]}
            result={result[a]}
            empty={empty}
            onChange={(sheet) => setMatch((m) => ({ ...m, [a]: sheet }))}
            className={cn(a !== side && "max-lg:hidden")}
          />
        ))}
      </div>

      {game.coop && (
        <div className="stage-paper rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 px-5 py-3">
          {game.coop.from ? (
            <p>
              <strong>
                {game.coop.label}: {hasCoop(game, match) ? "alcançada" : "ainda não"}.
              </strong>{" "}
              <span className="text-base-content/75">{game.coop.text}</span>
            </p>
          ) : (
            <SwitchRow
              label={game.coop.label}
              description={game.coop.text}
              checked={!!match.coop}
              onChange={(coop) => setMatch((m) => ({ ...m, coop }))}
            />
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button iconLeft={<Save size={17} aria-hidden />} onClick={save} disabled={empty}>
          Salvar partida
        </Button>
        <ToolButton icon={<RotateCcw />} variant="ghost" onClick={clear}>
          Zerar tudo
        </ToolButton>
        <a href={game.manualUrl} target="_blank" rel="noopener noreferrer" className={textLink("inline", "inline-flex items-center gap-1 text-sm")}>
          Manual oficial da {game.name}, em inglês <ArrowUpRight size={14} aria-hidden />
          <NewTabNote />
        </a>
      </div>

      <History list={saved.filter((m) => m.game === game.id)} onRemove={(id) => setSaved((l) => l.filter((m) => m.id !== id))} />
      <p className="max-w-3xl text-sm leading-6 text-base-content/75">
        Os pontos de ranking usam as metas de regional e valem só nas classificatórias. Cartões e regras de desempate ficam de fora.
      </p>
    </>
  );
}

function Total({ alliance, result, empty }: { alliance: Alliance; result: AllianceResult; empty: boolean }) {
  return (
    <div className={cn("rounded-tl-xl rounded-br-xl px-3 py-2 text-center sm:py-4", BAND[alliance])}>
      <p className="text-sm font-bold">{ALLIANCE_LABEL[alliance]}</p>
      <p className="stage-display text-4xl leading-none tabular-nums sm:text-6xl" aria-live="polite">
        {result.total}
      </p>
      <p className="mt-1 text-sm font-semibold">{empty ? 0 : result.rp} RP</p>
    </div>
  );
}

/* ============================================================== ALIANÇA */

function AllianceSheet({
  alliance,
  game,
  sheet,
  result,
  empty,
  onChange,
  className,
}: {
  alliance: Alliance;
  game: FrcGame;
  sheet: Sheet;
  result: AllianceResult;
  empty: boolean;
  onChange: (s: Sheet) => void;
  className?: string;
}) {
  const counts = validCounts(game, sheet);
  const parts = [
    { id: "auto" as const, title: "AUTO", points: result.auto },
    { id: "teleop" as const, title: "TELEOP", points: result.teleop },
  ];
  return (
    <section
      aria-labelledby={`frc-${alliance}`}
      className={cn("stage-paper overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100", className)}
    >
      <h2 id={`frc-${alliance}`} className={cn("flex items-baseline justify-between px-5 py-3 text-xl font-black", BAND[alliance])}>
        Aliança {ALLIANCE_LABEL[alliance].toLowerCase()}
        <span className="text-sm font-bold">{empty ? "" : OUTCOME[result.outcome]}</span>
      </h2>
      <div className="divide-y divide-base-300 px-5">
        {parts.map((p) => (
          <div key={p.id} className="py-5">
            <h3 className="flex items-baseline justify-between text-lg font-black">
              {p.title}
              <span className="text-base tabular-nums">{p.points} pts</span>
            </h3>
            <div className="mt-3 space-y-4">
              {game.actions
                .filter((x) => x.period === p.id)
                .map((action) => (
                  <ActionRow
                    key={action.id}
                    action={action}
                    owner={ALLIANCE_LABEL[alliance]}
                    value={counts[action.id]}
                    max={roomFor(game, sheet, action)}
                    onChange={(n) => onChange(setCount(game, sheet, action, n))}
                  />
                ))}
            </div>
          </div>
        ))}

        <div className="py-5">
          <h3 className="text-lg font-black">Faltas cometidas</h3>
          <p className="mt-0.5 text-sm text-base-content/75">Os pontos vão para a outra aliança.</p>
          <div className="mt-3 space-y-3">
            {game.fouls.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-3">
                <span className="text-sm">
                  {f.label} <strong>· {f.points} pts</strong>
                </span>
                <Stepper
                  value={sheet.fouls[f.id] ?? 0}
                  max={99}
                  label={`${ALLIANCE_LABEL[alliance]}: ${f.label}`}
                  onChange={(n) => onChange({ ...sheet, fouls: { ...sheet.fouls, [f.id]: n } })}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="py-5">
          <h3 className="text-lg font-black">Pontos de ranking</h3>
          <ul className="mt-3 space-y-3">
            {game.bonuses.map((b, i) => {
              const { value, target, done } = result.bonuses[i];
              return (
                <li key={b.id}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span>
                      <strong>{b.label}</strong> · {b.text}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 font-bold tabular-nums">
                      {done && <Check size={16} aria-label="Alcançado" />}
                      {value} de {target}
                    </span>
                  </div>
                  <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-base-300">
                    <div className={cn("h-full", FILL[alliance])} style={{ width: `${Math.min(100, (value / target) * 100)}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

function ActionRow({ action, owner, value, max, onChange }: { action: Action; owner: string; value: number; max: number; onChange: (n: number) => void }) {
  const label = `${owner}: ${action.label}`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0 flex-1 basis-40">
        <p className="font-bold leading-snug">
          {action.label} <span className="whitespace-nowrap font-normal">· {action.points} {action.points === 1 ? "pt" : "pts"}</span>
        </p>
        {action.hint && <p className="text-sm text-base-content/75">{action.hint}</p>}
      </div>
      {action.bulk ? (
        <div className="flex items-center gap-1.5">
          <IconButton label={`Tirar 1. ${label}`} icon={<span className="font-bold">−1</span>} size="md" className="border border-base-300" disabled={value === 0} onClick={() => onChange(value - 1)} />
          <ToolInput
            type="number"
            inputMode="numeric"
            aria-label={label}
            min={0}
            max={max}
            className="w-20"
            value={value}
            onChange={(e) => onChange(Number(e.target.value))}
          />
          {[1, 5, 10].map((n) => (
            <IconButton key={n} label={`Somar ${n}. ${label}`} icon={<span className="font-bold">+{n}</span>} size="md" variant={n === 1 ? "primary" : undefined} className="border border-base-300" onClick={() => onChange(value + n)} />
          ))}
        </div>
      ) : (
        <Stepper value={value} max={max} label={label} onChange={onChange} />
      )}
    </div>
  );
}

/* ============================================================= HISTÓRICO */

function History({ list, onRemove }: { list: Saved[]; onRemove: (id: string) => void }) {
  return (
    <section aria-labelledby="frc-historico" className="stage-paper rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-5">
      <h2 id="frc-historico" className="text-lg font-black">
        Partidas salvas
      </h2>
      {list.length === 0 ? (
        <p className="mt-1 text-sm leading-6 text-base-content/75">Salve uma partida para comparar. Fica só neste aparelho.</p>
      ) : (
        <ul className="mt-2 max-h-80 divide-y divide-base-300 overflow-y-auto">
          {list.map((m) => (
            <li key={m.id} className="flex items-center gap-4 py-2">
              <span className="w-28 text-sm text-base-content/75">
                {new Date(m.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
              </span>
              <span className="flex-1 tabular-nums">
                Vermelha <strong>{m.red.total}</strong> ({m.red.rp} RP) × <strong>{m.blue.total}</strong> ({m.blue.rp} RP) Azul
              </span>
              <IconButton label={`Apagar partida ${m.red.total} a ${m.blue.total}`} icon={<Trash2 />} variant="danger" onClick={() => onRemove(m.id)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
