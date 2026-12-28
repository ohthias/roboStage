"use client";

import { useState } from "react";
import { Dices } from "lucide-react";
import { ScoreBar, ToolButton } from "@robostage/stageui";

import { playSound } from "@/lib/audio";
import { useRunClock } from "@/features/timers/hooks/useRunClock";
import { MissionQuestion, MissionShell } from "@/features/scoring/components/MissionShell";
import { OfficialRules } from "@/features/scoring/components/OfficialRules";
import { ChoiceInput, CountInput, YesNo } from "@/features/scoring/components/ScoreInputs";
import { ScoreLayout } from "@/features/scoring/components/ScoreLayout";
import { SummaryPanel } from "@/features/scoring/components/SummaryPanel";
import { TimerBar } from "@/features/scoring/components/TimerBar";
import {
  BEST,
  MATCHES,
  PURPLE,
  SIDE_LABEL,
  orangeInPlay,
  scoreTennis,
  scoreTennisGame,
  type MatchResult,
  type RoboSportsGame,
  type TennisMatch,
} from "../lib/robosports";
import { ROBOSPORTS_MAX, drawMatchSeconds } from "../lib/timers";
import { formatClock } from "../lib/scoring";

const emptyGame = (): TennisMatch[] => Array.from({ length: MATCHES }, () => ({}));
const OUTCOME = { nos: { letter: "V", text: "Vitória" }, eles: { letter: "D", text: "Derrota" }, empate: { letter: "E", text: "Empate" } } as const;
const num = (n: number) => String(n).replace("-", "−");
const placar = (r: MatchResult) => `${num(r.nos)} × ${num(r.eles)}`;

export function RoboSportsScore({ game }: { game: RoboSportsGame }) {
  const [matches, setMatches] = useState(emptyGame);
  // 2026: a duração sai no sorteio, antes de cada partida.
  const [drawn, setDrawn] = useState<number | null>(null);
  const seconds = game.randomTime ? (drawn ?? ROBOSPORTS_MAX) : ROBOSPORTS_MAX;
  const clock = useRunClock(seconds, () => playSound("end"));
  const result = scoreTennisGame(game, matches);
  const waiting = game.randomTime && drawn === null;

  const reset = () => {
    setMatches(emptyGame());
    setDrawn(null);
    clock.reset();
  };
  const update = (i: number, patch: Partial<TennisMatch>) => setMatches((all) => all.map((m, j) => (j === i ? { ...m, ...patch } : m)));

  const rows = matches.map((m, i) => {
    const r = scoreTennis(game, m);
    return { id: `P${i + 1}`, name: `Partida ${i + 1}`, total: r ? `${OUTCOME[r.winner].letter} ${placar(r)}` : 0 };
  });
  const status = result.winner
    ? `${{ nos: "Jogo ganho", eles: "Jogo perdido", empate: "Jogo empatado" }[result.winner]}: ${result.points.nos} ${result.points.nos === 1 ? "ponto" : "pontos"}`
    : `Partidas marcadas ${result.played}/${MATCHES}`;

  return (
    <>
      <TimerBar
        timeLeft={clock.left}
        duration={seconds}
        clock={waiting ? "?:??" : undefined}
        status={clock.finished ? "FIM" : clock.running ? "EM JOGO" : clock.started ? "PAUSADO" : waiting ? "SORTEIE" : "PRONTO"}
        running={clock.running}
        started={clock.started}
        finished={clock.finished || waiting}
        onStart={() => {
          if (!clock.started) playSound("go");
          clock.start();
        }}
        onPause={clock.pause}
        onReset={() => {
          setDrawn(null);
          clock.reset();
        }}
        actions={
          game.randomTime && (
            <ToolButton
              size="md"
              variant="outline"
              icon={<Dices />}
              disabled={clock.running}
              onClick={() => {
                clock.reset();
                setDrawn(drawMatchSeconds());
              }}
            >
              Sortear
            </ToolButton>
          )
        }
      />

      <OfficialRules
        title="Double Tennis: menos pontos vence"
        href={game.rulesUrl}
        linkLabel="Regras da RoboSports em PDF, em inglês"
        warningTitle="A partida pode acabar antes"
        warning="Depois dos primeiros 30 segundos, se todas as bolas laranja ficarem 10 segundos na mesma metade, a partida para e o placar vale."
      >
        Conte as bolas na metade da sua equipe. Cada laranja vale 1 ponto e cada roxa tira 2.{" "}
        {game.randomTime ? "O tempo é sorteado entre 1 e 2 minutos antes de cada partida." : `Cada partida dura até ${formatClock(ROBOSPORTS_MAX)}.`}
      </OfficialRules>

      <ScoreLayout
        summary={
          <SummaryPanel
            total={result.points.nos}
            head={
              <div className="mt-2 grid grid-cols-2 gap-3" aria-live="polite">
                {(["nos", "eles"] as const).map((s) => (
                  <p key={s} className={s === "nos" ? "text-accent" : undefined}>
                    <span className="stage-display block text-6xl leading-none tabular-nums">{result.wins[s]}</span>
                    <span className="mt-1 block text-xs font-bold text-white/80">{SIDE_LABEL[s]}</span>
                  </p>
                ))}
              </div>
            }
            note={status}
            rows={rows}
            footer="Vitória no jogo vale 3 pontos. Empate vale 1 para cada."
            onReset={reset}
          />
        }
        bar={<ScoreBar total={result.points.nos} max={3} onReset={reset} className="mx-auto max-w-3xl" />}
      >
        {matches.map((m, i) => {
          const r = scoreTennis(game, m);
          const inPlay = orangeInPlay(game, m);
          return (
            <MissionShell
              key={i}
              id={`P${i + 1}`}
              name={`Partida ${i + 1}`}
              total={r ? OUTCOME[r.winner].letter : "–"}
              unit={r ? placar(r) : "PLACAR"}
              scored={r?.winner === "nos"}
              totalLabel={r ? `${OUTCOME[r.winner].text}, ${placar(r)}` : "Sem placar"}
            >
              {game.middle && (
                <MissionQuestion first label="A bola laranja do meio saiu do lugar?" note="Parada na barreira até o fim, ela não conta.">
                  <YesNo label="A bola do meio saiu do lugar" value={m.middleStill === undefined ? undefined : !m.middleStill} onChange={(moved) => update(i, { middleStill: !moved })} />
                </MissionQuestion>
              )}
              <MissionQuestion first={!game.middle} label="Bolas laranja na nossa metade" points="+1 cada" note={`As outras das ${inPlay} contam para a adversária.`}>
                <CountInput
                  label={`Partida ${i + 1}: bolas laranja na nossa metade`}
                  max={game.orange}
                  buttons={game.orange}
                  room={inPlay}
                  value={m.orange === undefined ? undefined : Math.min(m.orange, inPlay)}
                  onChange={(orange) => update(i, { orange })}
                />
              </MissionQuestion>
              <MissionQuestion label="Bolas roxas na nossa metade" points="−2 cada">
                <CountInput label={`Partida ${i + 1}: bolas roxas na nossa metade`} max={PURPLE} value={m.purple} onChange={(purple) => update(i, { purple })} />
              </MissionQuestion>
              <MissionQuestion label="Alguém perdeu a partida por infração?" note={`Quem cometeu fica com ${game.orange} pontos e perde. A outra equipe fica com ${num(BEST)}.`}>
                <ChoiceInput
                  label={`Partida ${i + 1}: infração`}
                  options={[
                    { value: "", label: "Não" },
                    { value: "nos", label: SIDE_LABEL.nos },
                    { value: "eles", label: SIDE_LABEL.eles },
                  ]}
                  value={m.forfeit ?? ""}
                  onChange={(v) => update(i, { forfeit: v === "nos" || v === "eles" ? v : undefined })}
                />
              </MissionQuestion>
            </MissionShell>
          );
        })}
      </ScoreLayout>
    </>
  );
}
