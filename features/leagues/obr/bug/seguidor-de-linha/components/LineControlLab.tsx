"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, StepForward } from "lucide-react";
import { Button } from "@/components/stage/core/Button";
import { cn } from "@/components/stage/lib";
import {
  buildTrack,
  DEFAULT_GEOMETRY,
  DEFAULT_SIM_DT,
  initialSim,
  meanAbsError,
  MODE_LABEL,
  simDone,
  stepSim,
  STRATEGY_LABEL,
  TRACK_LABEL,
  type SimConfig,
  type SimState,
  type Strategy,
  type TrackId,
} from "@/features/leagues/obr/bug/seguidor-de-linha/lib/control";
import { localToWorld, type Vec } from "@/features/leagues/obr/bug/shared/lib/math";
import { ChoiceGroup, LabFrame, RangeField, Readout } from "@/features/leagues/obr/bug/shared/components/ui";
import { useLoop } from "@/features/leagues/obr/bug/shared/hooks/useLoop";

const SEED = 2026;
const SAMPLE_EVERY = 0.1; // 10 Hz para gráfico e indicadores
const BUFFER = 200; // 20 s
const MAX_STEPS_PER_FRAME = 12;

type Params = { strategy: Strategy; track: TrackId; base: number; kp: number; ki: number; kd: number; noise: number };

const INITIAL: Params = { strategy: "p", track: "suave", base: 150, kp: 60, ki: 0, kd: 3, noise: 0 };

type Sample = { t: number; e: number | null; l: number; r: number };
type RunResult = Params & { id: number; mae: number; max: number; out: number; time: number; mode: SimState["mode"] };

const fmt = (v: number, d = 2) => v.toFixed(d).replace(".", ",");

function toConfig(p: Params): SimConfig {
  return {
    strategy: p.strategy,
    track: p.track,
    base: p.base,
    gains: { kp: p.kp, ki: p.ki, kd: p.kd },
    noise: p.noise,
    seed: SEED,
    derivativeTau: p.noise > 0 ? 0.05 : 0.02,
    integralLimit: 40,
  };
}

function feedbackFor(s: SimState): string | null {
  if (s.mode === "finished") return "Percurso concluído.";
  if (s.mode === "stopped") return "O robô interrompeu a busca após o limite de recuperação.";
  if (s.mode === "timeout") return "Tempo esgotado: o robô não completou o percurso.";
  if (s.mode === "recovering") return "Linha perdida: o robô está tentando reencontrar o caminho.";
  if (s.saturated) return "O comando atingiu seu limite.";
  return null;
}

/** Gráfico de linhas leve em SVG (atualizado a 10 Hz). */
function MiniChart({
  title,
  series,
  min,
  max,
  zero,
  height = 90,
}: {
  title: string;
  series: { label: string; color: string; values: (number | null)[] }[];
  min: number;
  max: number;
  zero?: boolean;
  height?: number;
}) {
  const W = 320;
  const n = BUFFER;
  const y = (v: number) => height - 6 - ((Math.max(min, Math.min(max, v)) - min) / (max - min)) * (height - 12);
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1 flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-[0.14em] text-base-content/60">
        {title}
        {series.map((s) => (
          <span key={s.label} className="inline-flex items-center gap-1 normal-case tracking-normal">
            <span className="inline-block h-0.5 w-3" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${height}`} className="h-auto w-full rounded-lg bg-base-200/50" aria-hidden>
        {zero && <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="currentColor" strokeOpacity="0.25" strokeDasharray="3 3" />}
        {series.map((s) => {
          const segs: string[] = [];
          let cur = "";
          s.values.forEach((v, i) => {
            const x = (i / (n - 1)) * W;
            if (v === null || !Number.isFinite(v)) {
              if (cur) segs.push(cur);
              cur = "";
            } else cur += `${cur ? "L" : "M"}${x.toFixed(1)} ${y(v).toFixed(1)} `;
          });
          if (cur) segs.push(cur);
          return <path key={s.label} d={segs.join(" ")} fill="none" stroke={s.color} strokeWidth="1.6" />;
        })}
      </svg>
    </figure>
  );
}

export function LineControlLab() {
  const [params, setParams] = useState<Params>(INITIAL);
  const cfg = useMemo(() => toConfig(params), [params]);
  const track = useMemo(() => buildTrack(params.track), [params.track]);
  const [initial] = useState(() => initialSim(toConfig(INITIAL), buildTrack(INITIAL.track)));
  const simRef = useRef<SimState>(initial);
  const trailRef = useRef<Vec[]>([]);
  const samplesRef = useRef<Sample[]>([]);
  const accRef = useRef(0);
  const sampleAccRef = useRef(0);
  const recordedRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [running, setRunning] = useState(false);
  const [ui, setUi] = useState<{ sim: SimState; samples: Sample[] }>({ sim: initial, samples: [] });
  const [results, setResults] = useState<RunResult[]>([]);

  /* ---------------------------------------------------------------- desenho */
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const cssW = canvas.clientWidth || 640;
    const cssH = canvas.clientHeight || 200;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // transformação explícita mundo (cm, y para cima) → canvas (px, y para baixo)
    const xs = track.points.map((p) => p.x);
    const ys = track.points.map((p) => p.y);
    const minX = Math.min(...xs) - 10;
    const maxX = Math.max(...xs) + 10;
    const minY = Math.min(...ys, -12) - 8;
    const maxY = Math.max(...ys, 12) + 8;
    const k = Math.min(cssW / (maxX - minX), cssH / (maxY - minY));
    const ox = (cssW - (maxX - minX) * k) / 2;
    const oy = (cssH - (maxY - minY) * k) / 2;
    const T = (p: Vec) => ({ x: ox + (p.x - minX) * k, y: cssH - oy - (p.y - minY) * k });

    ctx.fillStyle = "#f7f6f2";
    ctx.fillRect(0, 0, cssW, cssH);

    ctx.strokeStyle = "#141210";
    ctx.lineWidth = Math.max(2, DEFAULT_GEOMETRY.lineWidth * k);
    ctx.lineJoin = "round";
    ctx.beginPath();
    track.points.forEach((p, i) => {
      const q = T(p);
      if (i) ctx.lineTo(q.x, q.y);
      else ctx.moveTo(q.x, q.y);
    });
    ctx.stroke();

    // chegada
    const end = T(track.points[track.points.length - 1]);
    ctx.fillStyle = "#4f7a2a";
    ctx.fillRect(end.x - 2, end.y - 10, 4, 20);

    // trajetória
    const trail = trailRef.current;
    if (trail.length > 1) {
      ctx.strokeStyle = "#1e459f";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      trail.forEach((p, i) => {
        const q = T(p);
        if (i) ctx.lineTo(q.x, q.y);
        else ctx.moveTo(q.x, q.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // robô
    const s = simRef.current;
    const corners = [
      localToWorld(s.pose, 5.5, -6),
      localToWorld(s.pose, 5.5, 6),
      localToWorld(s.pose, -5, 6),
      localToWorld(s.pose, -5, -6),
    ].map(T);
    ctx.fillStyle = "rgba(207,42,42,0.85)";
    ctx.strokeStyle = "#1b150f";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    corners.forEach((c, i) => (i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    DEFAULT_GEOMETRY.sensorLateral.forEach((lat, i) => {
      const q = T(localToWorld(s.pose, DEFAULT_GEOMETRY.sensorForward, lat));
      const v = s.sensorValues[i] ?? 0;
      ctx.fillStyle = v > 0.5 ? "#fabd32" : "#ffffff";
      ctx.strokeStyle = "#1b150f";
      ctx.beginPath();
      ctx.arc(q.x, q.y, Math.max(2, 0.7 * k), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }, [track]);

  /* ----------------------------------------------------------- reinício */
  const reset = useCallback(
    (nextCfg: SimConfig = cfg, nextTrack = track) => {
      simRef.current = initialSim(nextCfg, nextTrack);
      trailRef.current = [{ x: simRef.current.pose.x, y: simRef.current.pose.y }];
      samplesRef.current = [];
      accRef.current = 0;
      sampleAccRef.current = 0;
      recordedRef.current = false;
      setUi({ sim: simRef.current, samples: [] });
    },
    [cfg, track],
  );

  useEffect(() => {
    draw();
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => draw());
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [draw]);

  /* ------------------------------------------------------------ passo */
  const advance = useCallback(
    (steps: number) => {
      let s = simRef.current;
      for (let i = 0; i < steps && !simDone(s); i++) {
        s = stepSim(s, cfg, track);
        sampleAccRef.current += DEFAULT_SIM_DT;
        if (i % 4 === 0) trailRef.current.push({ x: s.pose.x, y: s.pose.y });
        if (sampleAccRef.current >= SAMPLE_EVERY) {
          sampleAccRef.current -= SAMPLE_EVERY;
          const buf = samplesRef.current;
          buf.push({ t: s.t, e: s.error, l: s.left, r: s.right });
          if (buf.length > BUFFER) buf.shift();
        }
      }
      simRef.current = s;
      if (trailRef.current.length > 4000) trailRef.current = trailRef.current.slice(-4000);
      return s;
    },
    [cfg, track],
  );

  const publish = useCallback(
    (s: SimState) => {
      setUi({ sim: s, samples: [...samplesRef.current] });
      if (simDone(s) && !recordedRef.current) {
        recordedRef.current = true;
        setRunning(false);
        setResults((rs) =>
          [
            {
              ...params,
              id: Date.now(),
              mae: meanAbsError(s.metrics),
              max: s.metrics.maxAbsError,
              out: s.metrics.timeOutOfBand,
              time: s.t,
              mode: s.mode,
            },
            ...rs,
          ].slice(0, 6),
        );
      }
    },
    [params],
  );

  const publishAcc = useRef(0);
  const { ref } = useLoop<HTMLDivElement>(running, (dt) => {
    accRef.current += dt;
    const steps = Math.min(MAX_STEPS_PER_FRAME, Math.floor(accRef.current / DEFAULT_SIM_DT));
    accRef.current -= steps * DEFAULT_SIM_DT;
    if (steps === MAX_STEPS_PER_FRAME) accRef.current = 0; // limita o catch-up
    const s = advance(steps);
    draw();
    publishAcc.current += dt;
    if (publishAcc.current >= SAMPLE_EVERY || simDone(s)) {
      publishAcc.current = 0;
      publish(s);
    }
  });

  // qualquer mudança de parâmetro reinicia: comparações sempre nas mesmas condições
  const set = <K extends keyof Params>(k: K, v: Params[K]) => {
    const next = { ...params, [k]: v };
    setParams(next);
    setRunning(false);
    reset(toConfig(next), k === "track" ? buildTrack(next.track) : track);
  };
  const sim = ui.sim;
  const fb = feedbackFor(sim);
  const usesI = params.strategy === "pid";
  const usesD = params.strategy === "pd" || params.strategy === "pid";
  const usesP = params.strategy !== "bangbang";

  return (
    <LabFrame
      title="Encontre o equilíbrio"
      objective="Escolha uma pista e compare estratégias de controle nas mesmas condições. Comece com P; depois experimente PD e, se necessário, PID. Ajuste apenas um parâmetro por vez."
      onReset={() => {
        setRunning(false);
        setParams(INITIAL);
        reset(toConfig(INITIAL), buildTrack(INITIAL.track));
        setResults([]);
      }}
      legend={`Modelo cinemático idealizado, sem reproduzir todos os efeitos físicos. Os resultados e ganhos não são medidas de um robô real. Hipóteses: erro em cm (positivo = linha à direita), v = PWM/255 · 40 cm/s, atraso de motor de 0,2 s, passo fixo de 1/120 s, ruído com semente ${SEED}.`}
      status={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold" role="status">
            {fb ?? MODE_LABEL[sim.mode]}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              tone="primary"
              size="sm"
              iconLeft={running ? <Pause size={14} /> : <Play size={14} />}
              onClick={() => {
                if (simDone(simRef.current)) reset();
                setRunning(!running);
              }}
              aria-pressed={running}
            >
              {running ? "Pausar" : "Iniciar"}
            </Button>
            <Button
              tone="outline"
              size="sm"
              iconLeft={<StepForward size={14} />}
              disabled={running || simDone(sim)}
              onClick={() => {
                const s = advance(12);
                draw();
                publish(s);
              }}
            >
              Avançar um passo
            </Button>
            <Button tone="ghost" size="sm" onClick={() => { setRunning(false); reset(); }}>
              Reiniciar percurso
            </Button>
          </div>
        </div>
      }
      controls={
        <div className="space-y-4">
          <ChoiceGroup<Strategy>
            label="Estratégia"
            value={params.strategy}
            onChange={(v) => set("strategy", v)}
            options={(["bangbang", "p", "pd", "pid"] as Strategy[]).map((v) => ({ value: v, label: STRATEGY_LABEL[v] }))}
          />
          <ChoiceGroup<TrackId>
            label="Pista"
            value={params.track}
            onChange={(v) => set("track", v)}
            options={(["reta", "suave", "sinuosa"] as TrackId[]).map((v) => ({ value: v, label: TRACK_LABEL[v] }))}
          />
          <RangeField label="PWM base" value={params.base} min={60} max={230} step={5} onChange={(v) => set("base", v)} />
          <div className={cn(!usesP && "opacity-50")}>
            <RangeField label="Kp" value={params.kp} min={0} max={200} step={1} onChange={(v) => set("kp", v)} hint={usesP ? "PWM por cm de erro" : "Sem efeito no Bang-Bang"} />
          </div>
          <div className={cn(!usesI && "opacity-50")}>
            <RangeField label="Ki" value={params.ki} min={0} max={60} step={1} onChange={(v) => set("ki", v)} hint={usesI ? "Com anti-windup" : "Usado só no PID"} />
          </div>
          <div className={cn(!usesD && "opacity-50")}>
            <RangeField label="Kd" value={params.kd} min={0} max={10} step={0.1} onChange={(v) => set("kd", v)} format={(v) => fmt(v, 1)} hint={usesD ? "Derivada filtrada" : "Usado no PD e no PID"} />
          </div>
          <RangeField label="Ruído simulado" value={params.noise} min={0} max={0.3} step={0.01} onChange={(v) => set("noise", v)} format={(v) => (v === 0 ? "Desligado" : fmt(v))} tone="accent" />
        </div>
      }
    >
      <div ref={ref} className="space-y-4">
        <div className="relative w-full overflow-hidden rounded-xl border border-base-300" style={{ aspectRatio: "16 / 6" }}>
          <canvas
            ref={canvasRef}
            className="absolute inset-0 h-full w-full"
            role="img"
            aria-label={`Pista ${TRACK_LABEL[params.track]}, estratégia ${STRATEGY_LABEL[params.strategy]}. ${MODE_LABEL[sim.mode]}. Progresso ${Math.round(sim.progress * 100)} por cento.`}
          >
            Visualização da trajetória do robô na pista.
          </canvas>
        </div>
        <dl className="grid gap-x-6 sm:grid-cols-2">
          <Readout label="Erro atual" value={sim.error === null ? "linha perdida" : `${fmt(sim.error)} cm`} tone={sim.error === null ? "bad" : undefined} />
          <Readout label="Erro absoluto médio" value={`${fmt(meanAbsError(sim.metrics))} cm`} />
          <Readout label="Erro máximo" value={`${fmt(sim.metrics.maxAbsError)} cm`} />
          <Readout label="Tempo fora da faixa" value={`${fmt(sim.metrics.timeOutOfBand, 1)} s`} />
          <Readout label="PWM esquerdo" value={Math.round(sim.left)} tone={sim.saturated ? "warn" : undefined} />
          <Readout label="PWM direito" value={Math.round(sim.right)} tone={sim.saturated ? "warn" : undefined} />
          <Readout label="Estado do robô" value={MODE_LABEL[sim.mode]} tone="info" />
          <Readout label="Tempo" value={`${fmt(sim.t, 1)} s · ${Math.round(sim.progress * 100)}%`} />
        </dl>
        <div className="grid gap-4 md:grid-cols-2">
          <MiniChart
            title="Gráfico de erro (cm)"
            min={-3.2}
            max={3.2}
            zero
            series={[{ label: "erro", color: "var(--color-primary)", values: padSeries(ui.samples.map((s) => s.e)) }]}
          />
          <MiniChart
            title="Comando PWM"
            min={-255}
            max={255}
            zero
            series={[
              { label: "esquerdo", color: "var(--color-secondary)", values: padSeries(ui.samples.map((s) => s.l)) },
              { label: "direito", color: "var(--color-accent)", values: padSeries(ui.samples.map((s) => s.r)) },
            ]}
          />
        </div>
        <p className="sr-only">
          {`Resumo: erro absoluto médio ${fmt(meanAbsError(sim.metrics))} centímetros, erro máximo ${fmt(sim.metrics.maxAbsError)} centímetros, ${fmt(sim.metrics.timeOutOfBand, 1)} segundos fora da faixa.`}
        </p>
        {results.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-xs">
              <caption className="mb-2 text-left font-mono text-[10px] uppercase tracking-[0.14em] text-base-content/60">Comparação das últimas execuções (mesma pose inicial e semente)</caption>
              <thead>
                <tr className="border-b border-base-300 text-base-content/60">
                  <th className="py-1.5 pr-2 font-semibold">Estratégia</th>
                  <th className="pr-2 font-semibold">Pista</th>
                  <th className="pr-2 font-semibold">Base</th>
                  <th className="pr-2 font-semibold">Kp · Ki · Kd</th>
                  <th className="pr-2 font-semibold">Ruído</th>
                  <th className="pr-2 font-semibold">Erro médio</th>
                  <th className="pr-2 font-semibold">Máx.</th>
                  <th className="pr-2 font-semibold">Fora</th>
                  <th className="font-semibold">Resultado</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.id} className="border-b border-dashed border-base-300 tabular-nums">
                    <td className="py-1.5 pr-2 font-bold">{STRATEGY_LABEL[r.strategy]}</td>
                    <td className="pr-2">{TRACK_LABEL[r.track]}</td>
                    <td className="pr-2">{r.base}</td>
                    <td className="pr-2">{`${r.kp} · ${r.ki} · ${fmt(r.kd, 1)}`}</td>
                    <td className="pr-2">{r.noise ? fmt(r.noise) : "—"}</td>
                    <td className="pr-2">{fmt(r.mae)} cm</td>
                    <td className="pr-2">{fmt(r.max)} cm</td>
                    <td className="pr-2">{fmt(r.out, 1)} s</td>
                    <td>{MODE_LABEL[r.mode]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </LabFrame>
  );
}

function padSeries<T>(values: (T | null)[]): (T | null)[] {
  if (values.length >= BUFFER) return values.slice(-BUFFER);
  return [...values, ...Array<null>(BUFFER - values.length).fill(null)];
}
