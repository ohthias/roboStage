"use client";

import { useState } from "react";
import { Check, Save } from "lucide-react";
import { ScoreBar, ToolButton, cn } from "@robostage/stageui";

import { usePersistentState } from "@/features/leagues/ftc/lib/storage";
import { MissionQuestion, MissionShell } from "@/features/scoring/components/MissionShell";
import { OfficialRules } from "@/features/scoring/components/OfficialRules";
import { SavedList } from "@/features/scoring/components/SavedList";
import { FRC_SEASONS } from "@/features/leagues/frc/lib/seasons";
import { ScoreHero, SeasonMark } from "@/features/scoring/components/ScoreHero";
import { CountInput, YesNo } from "@/features/scoring/components/ScoreInputs";
import { ScoreLayout } from "@/features/scoring/components/ScoreLayout";
import { SummaryPanel } from "@/features/scoring/components/SummaryPanel";
import { TimerBar } from "@/features/scoring/components/TimerBar";
import { useMatch } from "../hooks/useMatch";
import { ALLIANCES, ALLIANCE_LABEL, gameById, type Alliance, type FrcGame } from "../lib/games";
import { activeHubs, firstActive } from "../lib/match-clock";
import {
  cardPoints,
  emptyMatch,
  formatClock,
  hasCoop,
  isEmpty,
  roomFor,
  scoreMatch,
  setCount,
  validCounts,
  type AllianceResult,
  type Match,
  type Sheet,
} from "../lib/scoring";

const MAX_MATCHES = 100;
type Saved = { id: string; game: string; at: string; red: { total: number; rp: number }; blue: { total: number; rp: number } };

const isSide = (s: unknown): s is Saved["red"] =>
  !!s && typeof s === "object" && Number.isFinite((s as Saved["red"]).total) && Number.isFinite((s as Saved["red"]).rp);
const parseSaved = (raw: unknown): Saved[] | null =>
  Array.isArray(raw) ? raw.filter((m) => m && typeof m.id === "string" && gameById(m.game) && isSide(m.red) && isSide(m.blue)) : null;

const BAND: Record<Alliance, string> = { red: "bg-primary text-primary-content", blue: "bg-secondary text-secondary-content" };
const OUTCOME = { win: "Vitória", tie: "Empate", loss: "Derrota" } as const;
const FOULS = "F1";
const RANKING = "RP";

export default function FrcScore({ gameId }: { gameId: string }) {
  const game = gameById(gameId)!;
  return (
    <main id="conteudo" className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-28 pt-8 lg:pb-12">
      <ScoreHero kicker={`Pontuador da FRC, ${game.season}`} title={game.name} media={<SeasonMark image={FRC_SEASONS.find((x) => x.slug === game.id)?.image}>{String(game.season).slice(2)}</SeasonMark>} back="/frc/score">
        Marque uma aliança por vez: toque no placar para trocar. Os pontos e o ranking somam sozinhos.
      </ScoreHero>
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
  const live = clock.started && !clock.finished;
  const hubs = game.hub && live ? activeHubs(clock.slot, firstActive({ red: autoFuel("red"), blue: autoFuel("blue") })) : null;

  const sheet = match[side];
  const mine = result[side];
  const rp = empty ? 0 : mine.rp;
  const update = (next: Sheet) => setMatch((m) => ({ ...m, [side]: next }));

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

  const rows = [
    ...game.cards.map((c) => ({ id: c.id, name: c.title, total: cardPoints(game, sheet, c.id) })),
    { id: FOULS, name: "Faltas da outra aliança", total: mine.fouls },
    { id: RANKING, name: "Pontos de ranking", total: rp ? `${rp} RP` : 0 },
  ];

  return (
    <>
      <TimerBar
        timeLeft={clock.left}
        duration={clock.left + clock.elapsed}
        clock={formatClock(clock.display).padStart(5, "0")}
        status={clock.status.toUpperCase()}
        running={clock.running}
        started={clock.started}
        finished={clock.finished}
        onStart={clock.start}
        onPause={clock.pause}
        onReset={clock.reset}
        aside={
          <div role="radiogroup" aria-label="Aliança que está sendo marcada" className="flex w-full gap-2 sm:w-auto">
            {ALLIANCES.map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={side === a}
                onClick={() => setSide(a)}
                className={cn(
                  "flex h-12 flex-1 items-center justify-between gap-3 rounded-tl-lg rounded-br-lg border px-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-36",
                  side === a ? cn("stage-shadow-sm -translate-y-px border-transparent", BAND[a]) : "border-base-300 bg-base-100 hover:border-base-content/40",
                )}
              >
                <span className="text-xs font-bold leading-tight">
                  {ALLIANCE_LABEL[a]}
                  <span className="block font-semibold">
                    {hubs ? `${game.hub!.name} ${hubs.includes(a) ? "ativo" : "inativo"}` : `${empty ? 0 : result[a].rp} RP`}
                  </span>
                </span>
                <span className="stage-display text-3xl leading-none tabular-nums">{result[a].total}</span>
              </button>
            ))}
          </div>
        }
      />

      <OfficialRules
        title={`${game.name} ${game.season}`}
        href={game.manualUrl}
        linkLabel="Manual oficial, em inglês"
        warningTitle="Pontos de ranking"
        warning="Usam as metas de regional e valem só nas classificatórias. Cartões e regras de desempate ficam de fora."
      >
        {game.summary}
      </OfficialRules>

      <ScoreLayout
        summary={
          <SummaryPanel
            total={mine.total}
            head={
              <div className="mt-2 grid grid-cols-2 gap-3" aria-live="polite">
                {ALLIANCES.map((a) => (
                  <p key={a} className={a === side ? "text-accent" : undefined}>
                    <span className="stage-display block text-5xl leading-none tabular-nums">{result[a].total}</span>
                    <span className="mt-1 block text-xs font-bold text-white/80">
                      {ALLIANCE_LABEL[a]}
                      {!empty && ` · ${OUTCOME[result[a].outcome]}`}
                    </span>
                  </p>
                ))}
              </div>
            }
            note={`Abaixo, a aliança ${ALLIANCE_LABEL[side].toLowerCase()}.`}
            rows={rows}
            footer="Soma automática das ações marcadas."
            actions={
              <ToolButton icon={<Save />} variant="primary" onClick={save} disabled={empty}>
                Salvar
              </ToolButton>
            }
            onReset={clear}
          />
        }
        bar={<ScoreBar total={mine.total} onSave={empty ? undefined : save} onReset={clear} className="mx-auto max-w-3xl" />}
      >
        <h2 className="flex items-center gap-3 text-lg font-black">
          <span aria-hidden className={cn("size-4 rounded-tl-md rounded-br-md", BAND[side])} />
          Marcando a aliança {ALLIANCE_LABEL[side].toLowerCase()}
        </h2>

        {game.cards.map((card) => (
          <MissionShell key={card.id} id={card.id} name={card.title} total={cardPoints(game, sheet, card.id)}>
            {game.actions
              .filter((x) => x.card === card.id)
              .map((action, i) => {
                const raw = sheet.counts[action.id];
                const change = (n: number) => update(setCount(game, sheet, action, n));
                const label = `${ALLIANCE_LABEL[side]}: ${action.label}`;
                const single = action.max === 1;
                return (
                  <MissionQuestion key={action.id} first={i === 0} label={action.label} points={single ? `+${action.points}` : `+${action.points} cada`} note={action.hint}>
                    {single ? (
                      <YesNo label={label} value={raw === undefined ? undefined : raw === 1} onChange={(yes) => change(yes ? 1 : 0)} />
                    ) : (
                      <CountInput
                        label={label}
                        max={action.max}
                        room={roomFor(game, sheet, action)}
                        value={raw === undefined ? undefined : validCounts(game, sheet)[action.id]}
                        onChange={change}
                      />
                    )}
                  </MissionQuestion>
                );
              })}
          </MissionShell>
        ))}

        <MissionShell id={FOULS} name="Faltas cometidas" total={0} showPoints={false}>
          <p className="text-sm leading-6 text-base-content/65">Os pontos vão para a outra aliança.</p>
          {game.fouls.map((f, i) => (
            <MissionQuestion key={f.id} first={i === 0} label={f.label} points={`+${f.points} cada`}>
              <CountInput
                label={`${ALLIANCE_LABEL[side]}: ${f.label}`}
                max={20}
                value={sheet.fouls[f.id]}
                onChange={(n) => update({ ...sheet, fouls: { ...sheet.fouls, [f.id]: n } })}
              />
            </MissionQuestion>
          ))}
        </MissionShell>

        <Ranking game={game} match={match} result={mine} rp={rp} onCoop={(coop) => setMatch((m) => ({ ...m, coop }))} />
      </ScoreLayout>

      <SavedList
        title="Partidas salvas"
        empty="Salve uma partida para comparar. Fica só neste aparelho."
        onRemove={(id) => setSaved((l) => l.filter((m) => m.id !== id))}
        items={saved
          .filter((m) => m.game === game.id)
          .map((m) => ({
            id: m.id,
            removeLabel: `Apagar partida ${m.red.total} a ${m.blue.total}`,
            content: (
              <>
                <span className="font-mono text-xs text-base-content/70">
                  {new Date(m.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                </span>
                <span className="tabular-nums">
                  Vermelha <strong>{m.red.total}</strong> ({m.red.rp} RP) × <strong>{m.blue.total}</strong> ({m.blue.rp} RP) Azul
                </span>
              </>
            ),
          }))}
      />
    </>
  );
}

/* ============================================================= RANKING */

function Ranking({ game, match, result, rp, onCoop }: { game: FrcGame; match: Match; result: AllianceResult; rp: number; onCoop: (v: boolean) => void }) {
  const { coop } = game;
  return (
    <MissionShell id={RANKING} name="Pontos de ranking" total={rp} unit="RP" totalLabel={`${rp} pontos de ranking`}>
      {game.bonuses.map((b, i) => {
        const { value, target, done } = result.bonuses[i];
        return (
          <MissionQuestion
            key={b.id}
            first={i === 0}
            label={<strong>{b.label}</strong>}
            note={b.text}
            points={
              <span className="inline-flex items-center gap-1">
                {done && <Check size={14} strokeWidth={2.5} aria-label="Alcançado" className="text-success" />}
                {value} de {target}
              </span>
            }
          >
            <div aria-hidden className="h-1.5 overflow-hidden bg-base-200">
              <div className={cn("h-full transition-[width] duration-300", done ? "bg-success" : "bg-primary")} style={{ width: `${Math.min(100, (value / target) * 100)}%` }} />
            </div>
          </MissionQuestion>
        );
      })}
      {coop && (
        <MissionQuestion label={<strong>{coop.label}</strong>} note={coop.text} points={coop.from ? (hasCoop(game, match) ? "alcançada" : "ainda não") : undefined}>
          {!coop.from && <YesNo label={coop.label} value={match.coop} onChange={onCoop} />}
        </MissionQuestion>
      )}
    </MissionShell>
  );
}
