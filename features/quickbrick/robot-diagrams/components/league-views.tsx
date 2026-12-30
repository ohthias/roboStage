"use client";

/** Diagramas da FTC e da OBR só para ver (prévia, Documentos, impressão e dossiê). */
import type { PointerEvent as ReactPointerEvent } from "react";
import { FIELD_GEOMETRY, FIELD_INCHES } from "@/features/leagues/ftc/lib/arena";
import { PHASES, ROLES, scorePlan } from "@/features/leagues/ftc/lib/strategy";
import { evaluateSheet, finalMax, finalScore, fmtPts } from "@/features/leagues/obr/artistica/lib/sheets";
import { ETAPA_LABEL } from "@/features/leagues/obr/artistica/lib/rules";
import { mappedList } from "@/features/quickbrick/gamepad/lib/profiles";
import { cn } from "@robostage/stageui/lib";
import { sanitizeArtScore, startedSheets } from "../lib/art-score";
import { SHOW_MAX, sanitizeScript, scriptTimes, type Script } from "../lib/art-script";
import { PADS, sanitizeControls } from "../lib/controls";
import { HALF, routeResult, sanitizeRoute, type AutoRoute } from "../lib/ftc-auto";
import { bonusNames, robotName, sanitizeMatch } from "../lib/ftc-match";
import { BEHAVIORS, bestTrial, pidChart, sanitizePid } from "../lib/pid";
import { calibrate, QUALITY, sanitizeSensors, sensorName, SURFACES, type LineSensor } from "../lib/sensors";
import { clock, fmt } from "../lib/shared";
import { Empty, MetricChart, right, td, th } from "./view-kit";

export type LeagueKind = "autonomo-ftc" | "partida-ftc" | "controles-ftc" | "sensores-linha" | "ajuste-pid" | "roteiro-artistica" | "nota-artistica";
export function LeagueDiagramView({ kind, data }: { kind: LeagueKind; data: unknown }) {
  switch (kind) {
    case "autonomo-ftc":
      return <RouteView route={sanitizeRoute(data)} />;
    case "partida-ftc":
      return <MatchView data={data} />;
    case "controles-ftc":
      return <ControlsView data={data} />;
    case "sensores-linha":
      return <SensorsView data={data} />;
    case "ajuste-pid":
      return <PidView data={data} />;
    case "roteiro-artistica":
      return <ScriptView data={data} />;
    case "nota-artistica":
      return <ArtScoreView data={data} />;
  }
}

/* -------------------------------------------------------------- autônomo */

const G = FIELD_GEOMETRY;
const S = FIELD_INCHES;
type R = { x: number; y: number; w: number; h: number };
const rect = (r: R) => ({ x: r.x * S, y: r.y * S, width: r.w * S, height: r.h * S });
const RED = "fill-error/25 stroke-error";
const BLUE = "fill-secondary/25 stroke-secondary";

/** Campo visto de cima, vermelha embaixo. Uma unidade do desenho é uma polegada. */
export function FieldMap({ route: r, onPoint, onGrab, active, className }: { route: AutoRoute; onPoint?: (x: number, y: number) => void; onGrab?: (id: string, e: ReactPointerEvent<SVGGElement>) => void; active?: string | null; className?: string }) {
  const px = (x: number) => x + HALF;
  const py = (y: number) => HALF - y;
  const line = r.points.map((p) => `${px(p.x)},${py(p.y)}`).join(" ");
  const half = r.robot / 2;
  return (
    <svg
      viewBox={`-4 -4 ${S + 8} ${S + 8}`}
      className={cn("h-auto w-full touch-pan-y", onPoint && "cursor-crosshair", className)}
      role="img"
      aria-label={`Campo da BIOBUZZ com ${r.points.length} pontos: ${r.points.map((p, i) => `${i + 1} em ${fmt(p.x)}, ${fmt(p.y)}`).join("; ")}`}
      onClick={(e) => {
        if (!onPoint) return;
        const b = e.currentTarget.getBoundingClientRect();
        const k = (S + 8) / b.width;
        const [x, y] = [(e.clientX - b.left) * k - 4 - HALF, HALF - ((e.clientY - b.top) * k - 4)];
        if (Math.abs(x) <= HALF && Math.abs(y) <= HALF) onPoint(Math.round(x), Math.round(y));
      }}
    >
      <rect width={S} height={S} className="fill-base-200 stroke-base-content/70" strokeWidth={1.2} />
      {[1, 2, 3, 4, 5].map((i) => (
        <g key={i} className="stroke-base-content/20" strokeWidth={0.4}>
          <line x1={i * 24} x2={i * 24} y2={S} />
          <line y1={i * 24} y2={i * 24} x2={S} />
        </g>
      ))}
      <g strokeWidth={0.7}>
        <rect {...rect(G.gardens.red)} className={RED} />
        <rect {...rect(G.gardens.blue)} className={BLUE} />
        <rect {...rect(G.loadingZones.red)} className={RED} strokeDasharray="2 1.5" />
        <rect {...rect(G.loadingZones.blue)} className={BLUE} strokeDasharray="2 1.5" />
        <rect {...rect(G.hive.frame)} className="fill-base-content/10 stroke-base-content/60" />
        <rect {...rect(G.hive.red)} className={RED} />
        <rect {...rect(G.hive.blue)} className={BLUE} />
        {G.flowers.map((f) => (
          <circle key={`${f.x}-${f.y}`} cx={f.x * S} cy={f.y * S} r={3} className="fill-accent stroke-base-content/70" />
        ))}
      </g>
      <g fontSize={4.2} fontWeight={700} textAnchor="middle" className="pointer-events-none fill-base-content">
        <text x={72} y={73.5}>HIVE</text>
        <text x={36} y={137}>CARGA</text>
        <text x={108} y={10}>CARGA</text>
      </g>
      <polyline points={line} fill="none" strokeWidth={1.8} strokeLinejoin="round" className="pointer-events-none stroke-base-content" />
      {r.points.map((p, i) => (
        <g
          key={p.id}
          transform={`translate(${px(p.x)} ${py(p.y)})`}
          onPointerDown={onGrab && ((e) => onGrab(p.id, e))}
          onClick={onGrab && ((e) => e.stopPropagation())}
          className={onGrab && "cursor-grab touch-none"}
        >
          {(i === 0 || i === r.points.length - 1 || active === p.id) && (
            <g transform={`rotate(${-p.heading})`} className="fill-base-100/70 stroke-base-content" strokeWidth={0.7}>
              <rect x={-half} y={-half} width={r.robot} height={r.robot} rx={1} />
              {/* A frente do robô. */}
              <path d={`M${half} 0 l-4 -3 v6 Z`} className="fill-base-content" stroke="none" />
            </g>
          )}
          <circle r={4} className={cn("stroke-base-100", active === p.id ? "fill-primary" : "fill-base-content")} strokeWidth={0.8} />
          <text y={1.7} fontSize={r.points.filter((q) => q.x === p.x && q.y === p.y).length > 1 ? 3.2 : 4.8} fontWeight={700} textAnchor="middle" className={active === p.id ? "fill-primary-content" : "fill-base-100"}>
            {/* Duas passagens no mesmo lugar: os números dividem a bolinha. */}
            {r.points.flatMap((q, j) => (q.x === p.x && q.y === p.y ? [j + 1] : [])).slice(0, 3).join(",")}
          </text>
        </g>
      ))}
    </svg>
  );
}
function RouteView({ route: r }: { route: AutoRoute }) {
  const res = routeResult(r);
  return (
    <div className="grid gap-5 p-1 sm:grid-cols-2 print:grid-cols-2">
      <FieldMap route={r} />
      <div>
        <p className="text-sm">
          Aliança {r.side === "red" ? "vermelha" : "azul"}, {fmt(res.seconds)} s de 30, {fmt(res.distance, 0)} pol. {res.points} pontos, dá certo em {fmt(r.rate, 0)}% das vezes.
        </p>
        <table className="mt-2 w-full border-collapse">
          <thead>
            <tr>
              <th className={th}>Ponto</th>
              <th className={cn(th, right)}>X, Y (pol)</th>
              <th className={cn(th, right)}>Ângulo</th>
              <th className={cn(th, right)}>Chega em</th>
            </tr>
          </thead>
          <tbody>
            {r.points.map((p, i) => (
              <tr key={p.id}>
                <td className={td}>
                  {i + 1}. {p.action}
                </td>
                <td className={cn(td, right)}>
                  {fmt(p.x)}; {fmt(p.y)}
                </td>
                <td className={cn(td, right)}>{fmt(p.heading, 0)}°</td>
                <td className={cn(td, right)}>{fmt(res.at[i].arrive)} s</td>
              </tr>
            ))}
          </tbody>
        </table>
        {r.notes && <p className="mt-2 whitespace-pre-line text-sm">{r.notes}</p>}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- partida */

function MatchView({ data }: { data: unknown }) {
  const p = sanitizeMatch(data);
  const s = scorePlan(p);
  const bonus = bonusNames(p);
  const row = (label: string, cells: [string, string]) => (
    <tr key={label}>
      <th scope="row" className={cn(td, "text-left font-semibold")}>{label}</th>
      {cells.map((c, i) => (
        <td key={i} className={td}>{c}</td>
      ))}
    </tr>
  );
  const both = (f: (r: (typeof p.robots)[number]) => string) => p.robots.map(f) as [string, string];
  const list = (items: (string | false)[]) => items.filter(Boolean).join(", ") || "–";
  return (
    <div className="space-y-3 p-1">
      <p className="text-sm">
        {p.match && `Partida ${p.match}, `}aliança {p.alliance === "red" ? "vermelha" : "azul"}. <strong>{s.total} pontos</strong>: {s.auto} no AUTO e {s.teleop} no TELEOP. RP de bônus: {bonus.join(", ") || "nenhum"}.
      </p>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={th}>Momento</th>
            <th className={th}>{robotName(p, 0)}</th>
            <th className={th}>{robotName(p, 1)}</th>
          </tr>
        </thead>
        <tbody>
          {row("AUTO", both((r) => list([r.autoLeave && "LEAVE", r.autoTips > 0 && `${r.autoTips} TIP`, r.autoPark && "PARK"])))}
          {PHASES.map((x) => row(x.time.replace("→", "a"), both((r) => ROLES[r.roles[x.key]].label)))}
          {row("Meta no TELEOP", both((r) => list([r.tips > 0 && `${r.tips} TIP`, r.cell > 0 && `${r.cell} na CELL`, r.flower > 0 && `${r.flower} em FLOWER`, r.garden > 0 && `${r.garden} no GARDEN`, r.park && "PARK"])))}
        </tbody>
      </table>
      {p.notes && <p className="whitespace-pre-line text-sm">{p.notes}</p>}
    </div>
  );
}

/* -------------------------------------------------------------- controles */

function ControlsView({ data }: { data: unknown }) {
  const p = sanitizeControls(data);
  return (
    <div className="grid gap-x-8 gap-y-5 p-1 sm:grid-cols-2 print:grid-cols-2">
      {PADS.map((pad) => {
        const list = mappedList(p, pad.slot);
        return (
          <section key={pad.slot}>
            <h4 className="text-base font-bold">{pad.label}</h4>
            {list.length ? (
              <table className="mt-1 w-full border-collapse">
                <tbody>
                  {list.map((m) => (
                    <tr key={m.input.id}>
                      <th scope="row" className={cn(td, "w-2/5 text-left font-semibold")}>
                        {m.input.label}
                        {m.input.ps && <span className="block text-[13px] font-normal text-base-content/80">{m.input.ps}</span>}
                      </th>
                      <td className={td}>
                        {m.entry.action}
                        {m.entry.note && <span className="block text-[13px] text-base-content/80">{m.entry.note}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="mt-1 text-sm">Sem comandos.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

/* --------------------------------------------------------------- sensores */

const DOT = { white: "fill-base-100 stroke-base-content", black: "fill-base-content stroke-base-content", green: "fill-success stroke-success" } as const;
/** As leituras numa régua, com o limiar no meio: dá para ver a folga. */
export function SensorStrip({ sensor }: { sensor: LineSensor }) {
  const all = SURFACES.flatMap((s) => sensor[s.id]);
  const { raw } = calibrate(sensor);
  if (!all.length) return null;
  const [lo, hi] = [Math.min(...all), Math.max(...all)];
  const x = (v: number) => 14 + ((v - lo) / (hi - lo || 1)) * 372;
  return (
    <svg viewBox="0 0 400 46" className="h-auto w-full max-w-lg" role="img" aria-label={`Leituras de ${fmt(lo, 0)} a ${fmt(hi, 0)}${raw === null ? "" : `, limiar em ${raw}`}`}>
      <line x1={14} x2={386} y1={18} y2={18} className="stroke-base-content/35" />
      {SURFACES.flatMap((s) => sensor[s.id].map((v, i) => <circle key={`${s.id}${i}`} cx={x(v)} cy={18} r={5} strokeWidth={1.4} className={DOT[s.id]} />))}
      {raw !== null && <line x1={x(raw)} x2={x(raw)} y1={3} y2={33} strokeWidth={2} className="stroke-error" />}
      <g fontSize={12} className="fill-base-content">
        <text x={4} y={43}>{fmt(lo, 0)}</text>
        <text x={396} y={43} textAnchor="end">{fmt(hi, 0)}</text>
        {raw !== null && <text x={Math.min(330, Math.max(70, x(raw)))} y={44} textAnchor="middle" fontWeight={700}>limiar {raw}</text>}
      </g>
    </svg>
  );
}
function SensorsView({ data }: { data: unknown }) {
  const s = sanitizeSensors(data);
  const rows = s.sensors.filter((x) => SURFACES.some((c) => x[c.id].length));
  if (!rows.length) return <Empty>Nenhuma leitura ainda.</Empty>;
  return (
    <div className="space-y-4 p-1">
      {(s.place || s.height > 0) && <p className="text-sm">{[s.place, s.height > 0 && `sensores a ${fmt(s.height)} mm do chão`].filter(Boolean).join(", ")}.</p>}
      {rows.map((x) => {
        const c = calibrate(x);
        return (
          <div key={x.id} className="break-inside-avoid">
            <p className="text-sm font-bold">
              {sensorName(x, s.sensors.indexOf(x))}
              {x.port && ` (${x.port})`}: {c.raw === null ? "faltam leituras" : QUALITY[c.quality].toLowerCase()}
            </p>
            <SensorStrip sensor={x} />
          </div>
        );
      })}
      <p className="text-[13px] text-base-content/80">Bolinha vazia é branco, cheia é preto, verde é a marca. A linha vermelha é o limiar.</p>
    </div>
  );
}

/* -------------------------------------------------------------------- PID */

function PidView({ data }: { data: unknown }) {
  const p = sanitizePid(data);
  if (!p.trials.length) return <Empty>Nenhuma tentativa ainda.</Empty>;
  const best = bestTrial(p);
  const chart = pidChart(p);
  return (
    <div className="space-y-4 p-1">
      {p.track && <p className="text-sm">{p.track}</p>}
      <div className="max-w-md">
        <MetricChart evolution={chart} metric={chart.metrics[0]} />
      </div>
      <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Tentativas">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={th}>Tentativa</th>
              {["Kp", "Ki", "Kd", "Velocidade", "Tempo", "Perdeu"].map((h) => (
                <th key={h} className={cn(th, right)}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {p.trials.map((t, i) => (
              <tr key={t.id} className={cn(t === best && "font-bold")}>
                <td className={td}>
                  {i + 1}. {BEHAVIORS[t.behavior].label}
                  {t === best && ", a melhor"}
                </td>
                {[t.kp, t.ki, t.kd, t.speed].map((v, k) => (
                  <td key={k} className={cn(td, right)}>{fmt(v, 4)}</td>
                ))}
                <td className={cn(td, right)}>{t.seconds === undefined ? "não terminou" : `${fmt(t.seconds, 2)} s`}</td>
                <td className={cn(td, right)}>{t.lost}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- artística */

/** A apresentação em escala. Cena com recurso é cheia e leva o número dele. */
export function CueBar({ script: s }: { script: Script }) {
  const { cues, show } = scriptTimes(s);
  const end = Math.max(SHOW_MAX, show);
  return (
    <div className="relative h-12 overflow-hidden rounded-md bg-base-300/60" role="img" aria-label={cues.map((c) => `${c.cue.title || "Cena"} de ${clock(c.start)} a ${clock(c.end)}`).join(", ") || "Nenhuma cena"}>
      {cues.map((c) => (
        <span key={c.cue.id} className={cn("absolute inset-y-0 grid place-items-center overflow-hidden border-r-2 border-base-100 text-xs font-bold", c.end > SHOW_MAX ? "bg-error text-error-content" : c.cue.feature ? "bg-secondary text-secondary-content" : "bg-base-content/30")} style={{ left: `${(c.start / end) * 100}%`, width: `${(c.cue.seconds / end) * 100}%` }}>
          {c.cue.feature ? `R${c.cue.feature}` : ""}
        </span>
      ))}
    </div>
  );
}
function ScriptView({ data }: { data: unknown }) {
  const s = sanitizeScript(data);
  const { cues, show, stage } = scriptTimes(s);
  if (!cues.length) return <Empty>Nenhuma cena ainda.</Empty>;
  return (
    <div className="space-y-3 p-1">
      {s.theme && <p className="text-base font-bold">{s.theme}</p>}
      <CueBar script={s} />
      <p className="text-sm">
        {clock(show)} de apresentação, {clock(stage)} no palco com montagem e desmontagem.
      </p>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {["Tempo", "Cena", "Robôs", "Pessoas", "Som, luz e tela"].map((h) => (
              <th key={h} className={th}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cues.map(({ cue: c, start, end }) => (
            <tr key={c.id} className="align-top">
              <td className={cn(td, "whitespace-nowrap tabular-nums")}>
                {clock(start)} a {clock(end)}
              </td>
              <td className={cn(td, "font-semibold")}>
                {c.title || "Sem nome"}
                {c.feature > 0 && <span className="block text-[13px] font-normal">Recurso {c.feature}{s.features[c.feature - 1] && `: ${s.features[c.feature - 1]}`}</span>}
              </td>
              <td className={td}>{c.robots}</td>
              <td className={td}>{c.people}</td>
              <td className={td}>{c.media}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {s.plan && (
        <p className="whitespace-pre-line text-sm">
          <strong>Se algo falhar: </strong>
          {s.plan}
        </p>
      )}
    </div>
  );
}
function ArtScoreView({ data }: { data: unknown }) {
  const a = sanitizeArtScore(data);
  if (!startedSheets(a).length) return <Empty>Nenhuma nota ainda.</Empty>;
  const f = finalScore(a.etapa, a.sheets);
  return (
    <div className="max-w-xl p-1">
      <p className="text-sm">
        {ETAPA_LABEL[a.etapa]}. <strong>{fmtPts(f.total)}</strong> de {finalMax(a.etapa)} pontos.
      </p>
      <table className="mt-2 w-full border-collapse">
        <thead>
          <tr>
            <th className={th}>Parte</th>
            <th className={cn(th, right)}>Nota</th>
            <th className={cn(th, right)}>Vale</th>
          </tr>
        </thead>
        <tbody>
          {f.parts.map((p) => (
            <tr key={p.id}>
              <td className={td}>{p.label}</td>
              <td className={cn(td, right)}>{p.started ? `${fmtPts(p.raw)} de ${p.max}` : "–"}</td>
              <td className={cn(td, right)}>
                {fmtPts(p.weighted)} de {fmtPts(p.weightedMax)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {(["palco1", "palco2"] as const).some((id) => evaluateSheet(id, a.sheets[id]).deduction > 0) && <p className="mt-2 text-sm">Descontos no palco: {(["palco1", "palco2"] as const).map((id) => evaluateSheet(id, a.sheets[id]).deduction).join(" e ")}.</p>}
      {a.notes && <p className="mt-2 whitespace-pre-line text-sm">{a.notes}</p>}
    </div>
  );
}
