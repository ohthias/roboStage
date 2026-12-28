"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BarChart3, Check, CircleHelp } from "lucide-react";
import { IconButton, InlineAlert, ToolButton, ToolScope, ToolTabs } from "@robostage/stageui";
import { ToolSpinner } from "@/components/kit";
import { msToMidnight } from "../lib/days";
import { MODES, MODE_KEYS, isMode, type Mode, type Today } from "../lib/game";
import { addResult, dailyId, readProgress, type Progress } from "../lib/progress";
import { HelpDialog, StatsDialog } from "./Dialogs";
import { TorqueGame } from "./TorqueGame";
import { loadProgress, updateProgress } from "./progress-store";

const urlOf = (mode: Mode) => (mode === "facil" ? "/torque" : `/torque?modo=${mode}`);

export function TorqueDaily() {
  const [today, setToday] = useState<Today | null>(null);
  const [stats, setStats] = useState<Progress["stats"]>(() => readProgress(null).stats);
  const [mode, setMode] = useState<Mode>("facil");
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState<"help" | "stats" | null>(null);
  const playing = useRef(false);
  const onPlaying = useCallback((value: boolean) => {
    playing.current = value;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/torque", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      setToday((await r.json()) as Today);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    const saved = loadProgress();
    const asked = new URLSearchParams(window.location.search).get("modo");
    /* eslint-disable react-hooks/set-state-in-effect -- só o navegador conhece o endereço e o progresso */
    if (isMode(asked)) setMode(asked);
    setStats(saved.stats);
    const isNew = !Object.keys(saved.games).length && MODE_KEYS.every((m) => !saved.stats[m].played);
    if (isNew) setDialog("help");
    void refresh();
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [refresh]);

  // Vira o dia com a aba aberta. Jogo pela metade fica na tela: o servidor ainda aceita o dia anterior.
  const day = today?.day;
  useEffect(() => {
    if (!day) return;
    const check = () => {
      if (document.visibilityState === "visible" && !playing.current) void refresh();
    };
    const timer = setTimeout(check, msToMidnight(Date.now()) + 1500);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [day, refresh]);

  if (!today)
    return failed ? (
      <ToolScope className="flex flex-col items-start gap-3 bg-transparent">
        <InlineAlert type="error" title="Os jogos de hoje não carregaram">
          Confira sua conexão e tente de novo.
        </InlineAlert>
        <ToolButton onClick={() => void refresh()}>Tentar de novo</ToolButton>
      </ToolScope>
    ) : (
      <div className="grid h-96 place-items-center">
        <ToolSpinner size="md" aria-label="Carregando os jogos de hoje" />
      </div>
    );

  const choose = (next: Mode) => {
    setMode(next);
    window.history.replaceState(null, "", urlOf(next));
  };
  const { label, words, rows } = MODES[mode];
  const length = today.lengths[mode];
  const finished = stats[mode].last === today.day;
  return (
    <ToolScope className="flex flex-col gap-4 bg-transparent">
      <ToolTabs
        label="Modo de jogo"
        value={mode}
        onChange={choose}
        className="gap-5 [&_button]:h-11 [&_button]:text-[15px]"
        tabs={MODE_KEYS.map((m) => ({
          value: m,
          label: (
            <>
              {MODES[m].label}
              {stats[m].last === today.day && <Check role="img" aria-label="terminado hoje" className="size-4 text-success" />}
            </>
          ),
        }))}
      />
      <div className="flex items-center gap-1">
        <p className="flex-1 text-sm">
          Nº {today.number}: {words > 1 ? `duas palavras de ${length} letras` : `${length} letras`}
        </p>
        <IconButton label="Como jogar" icon={<CircleHelp />} onClick={() => setDialog("help")} />
        <IconButton label="Estatísticas" icon={<BarChart3 />} onClick={() => setDialog("stats")} />
      </div>

      <TorqueGame
        key={dailyId(mode, today.day)}
        puzzle={{ id: dailyId(mode, today.day), title: `Torque nº ${today.number}, ${label.toLowerCase()}`, url: urlOf(mode), length, words, rows, request: { mode, day: today.day } }}
        paused={dialog !== null}
        onPlaying={onPlaying}
        onDone={(won, used) => setStats(updateProgress((p) => ({ ...p, stats: { ...p.stats, [mode]: addResult(p.stats[mode], today.day, won, used) } })).stats)}
        onExpired={() => void refresh()}
      />
      {finished && <Countdown />}

      <HelpDialog open={dialog === "help"} onClose={() => setDialog(null)} />
      <StatsDialog open={dialog === "stats"} onClose={() => setDialog(null)} mode={mode} stats={stats[mode]} today={today.day} />
    </ToolScope>
  );
}

function Countdown() {
  const [ms, setMs] = useState(() => msToMidnight(Date.now()));
  useEffect(() => {
    const id = setInterval(() => setMs(msToMidnight(Date.now())), 1000);
    return () => clearInterval(id);
  }, []);
  const time = new Date(ms).toISOString().slice(11, 19);
  return (
    <p className="text-sm">
      Palavras novas em <span className="font-bold tabular-nums">{time}</span>
    </p>
  );
}
