"use client";

/**
 * Os diagramas do robô só para ver: prévia do editor, blocos nos Documentos,
 * impressão e dossiê desenham com as mesmas peças.
 */
import { formatDay } from "@/lib/day";
import { cn } from "@robostage/stageui/lib";
import { sanitizeChecklist } from "../lib/checklist";
import { isComplete, ranking, sanitizeDecision, scoreKey, type Decision } from "../lib/decision";
import { averageOf, energyResult, sanitizeEnergy } from "../lib/energy";
import { sanitizeEvolution, trendOf, type Evolution } from "../lib/evolution";
import type { RobotDiagramKind } from "../lib";
import { partTotals, sanitizeParts } from "../lib/parts";
import { layoutProgram, sanitizeProgram, type Chart, type Shape } from "../lib/program";
import { MATCH_SECONDS, runTotals, sanitizeRuns, timeline, type Run } from "../lib/runs";
import { clock, fmt } from "../lib/shared";
import { boardOf, deviceKind, deviceName, sanitizeWiring, wiringIssues, type Device, type Wiring } from "../lib/wiring";
import { LeagueDiagramView } from "./league-views";
import { cut, Empty, MetricChart, right, td, th } from "./view-kit";

export function RobotDiagramView({ kind, data }: { kind: RobotDiagramKind; data: unknown }) {
  switch (kind) {
    case "conexoes":
      return <WiringView wiring={sanitizeWiring(data)} />;
    case "programa":
      return <ProgramView chart={layoutProgram(sanitizeProgram(data))} />;
    case "energia":
      return <EnergyView data={data} />;
    case "pecas":
      return <PartsView data={data} />;
    case "decisao":
      return <DecisionView decision={sanitizeDecision(data)} />;
    case "evolucao":
      return <EvolutionView evolution={sanitizeEvolution(data)} />;
    case "checklist":
      return <ChecklistView data={data} />;
    case "saidas":
      return <RunsView runs={sanitizeRuns(data).runs} />;
    default:
      return <LeagueDiagramView kind={kind} data={data} />;
  }
}

/* ---------------------------------------------------------------- conexões */

const BOX = { w: 190, row: 22, head: 26, gap: 14 };
// Com uma porta só, o fio sai na altura do nome.
const single = (d: Device) => deviceKind(d.kind)!.roles.length === 1;
const boxHeight = (d: Device) => (single(d) ? 34 : BOX.head + deviceKind(d.kind)!.roles.length * BOX.row + 6);

/** Placa no meio, dispositivos dos dois lados e um fio por porta. */
export function WiringView({ wiring: w }: { wiring: Wiring }) {
  if (!w.devices.length) return <Empty>Nenhum dispositivo ligado ainda.</Empty>;
  const board = boardOf(w.board);
  const bad = new Set(wiringIssues(w).flatMap((i) => (i.level === "error" ? [i.id] : [])));
  const order = new Map(board.ports.map((p, i) => [p.id, i]));
  const first = (d: Device) => Math.min(999, ...Object.values(d.pins).map((p) => order.get(p) ?? 999));
  const sorted = [...w.devices].sort((a, b) => first(a) - first(b));
  const total = sorted.reduce((h, d) => h + boxHeight(d) + BOX.gap, 0);
  const sides: [Device[], Device[]] = [[], []];
  let sum = 0;
  for (const d of sorted) {
    sides[sum < total / 2 ? 0 : 1].push(d);
    sum += boxHeight(d) + BOX.gap;
  }
  const height = Math.max(...sides.map((s) => s.reduce((h, d) => h + boxHeight(d) + BOX.gap, 0)), 120) + 44;
  const width = 700;
  const bx = 262;
  const bw = width - bx * 2;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full text-base-content" role="img" aria-label={`${board.name}: ${sorted.map((d) => `${deviceName(d)} em ${Object.values(d.pins).filter(Boolean).join(", ") || "nenhuma porta"}`).join("; ")}`}>
      <rect x={bx} y={6} width={bw} height={height - 12} rx={10} className="fill-secondary" />
      <text x={width / 2} y={26} textAnchor="middle" fontSize={12} fontWeight={700} className="fill-secondary-content">
        {cut(board.name.split(" ou ")[0], 26)}
      </text>
      {sides.map((list, side) => {
        let y = 38;
        return list.map((d) => {
          const top = y;
          const kind = deviceKind(d.kind)!;
          y += boxHeight(d) + BOX.gap;
          const x = side ? width - BOX.w - 4 : 4;
          return (
            <g key={d.id}>
              <rect x={x} y={top} width={BOX.w} height={boxHeight(d)} rx={6} className="fill-base-100 stroke-base-content/50" strokeWidth={1.2} />
              <text x={x + 10} y={top + (single(d) ? 21.5 : 17)} fontSize={13} fontWeight={700} className="fill-base-content">
                {cut(deviceName(d), 24)}
              </text>
              {kind.roles.map((r, i) => {
                const ry = single(d) ? top + 17 : top + BOX.head + i * BOX.row + 9;
                const port = d.pins[r.id];
                const wrong = bad.has(`dup-${port}`) || bad.has(`cap-${d.id}-${r.id}`) || bad.has(`none-${d.id}-${r.id}`);
                const [a, b] = side ? [bx + bw, x] : [x + BOX.w, bx];
                return (
                  <g key={r.id}>
                    <text x={side ? x + 10 : x + BOX.w - 10} y={ry + 4} fontSize={12} textAnchor={side ? "start" : "end"} className="fill-base-content">
                      {single(d) ? "" : r.label}
                    </text>
                    {port && (
                      <>
                        <line x1={a} x2={b} y1={ry} y2={ry} strokeWidth={wrong ? 3 : 2} strokeDasharray={wrong ? "5 4" : undefined} className={wrong ? "stroke-error" : "stroke-base-content/60"} />
                        <text x={side ? bx + bw - 8 : bx + 8} y={ry + 4} fontSize={12} fontWeight={700} textAnchor={side ? "end" : "start"} className="fill-secondary-content">
                          {port}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}
            </g>
          );
        });
      })}
    </svg>
  );
}

/* ---------------------------------------------------------------- programa */

const SHAPE: Record<Shape["kind"], string> = {
  inicio: "fill-base-content",
  fim: "fill-base-content",
  acao: "fill-base-100 stroke-base-content/70",
  esperar: "fill-secondary/15 stroke-secondary",
  decisao: "fill-accent/25 stroke-accent",
  repetir: "fill-primary/10 stroke-primary",
};
function outline(s: Shape) {
  const { x, y, w, h } = s;
  if (s.kind === "decisao") return `M${x + w / 2} ${y} L${x + w} ${y + h / 2} L${x + w / 2} ${y + h} L${x} ${y + h / 2} Z`;
  if (s.kind === "repetir") return `M${x + 12} ${y} H${x + w - 12} L${x + w} ${y + h / 2} L${x + w - 12} ${y + h} H${x + 12} L${x} ${y + h / 2} Z`;
  if (s.kind === "esperar") return `M${x + 12} ${y} H${x + w} L${x + w - 12} ${y + h} H${x} Z`;
  const r = s.kind === "acao" ? 5 : h / 2;
  return `M${x + r} ${y} H${x + w - r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h - r} A${r} ${r} 0 0 1 ${x + w - r} ${y + h} H${x + r} A${r} ${r} 0 0 1 ${x} ${y + h - r} V${y + r} A${r} ${r} 0 0 1 ${x + r} ${y} Z`;
}
/** Triângulo na ponta, na direção do último trecho. */
function tip(points: [number, number][]) {
  const [[ax, ay], [bx, by]] = points.slice(-2);
  const [dx, dy] = [Math.sign(bx - ax), Math.sign(by - ay)];
  return dx ? `M${bx} ${by} l${-7 * dx} -4 v8 Z` : `M${bx} ${by} l-4 ${-7 * (dy || 1)} h8 Z`;
}
export function ProgramView({ chart, active }: { chart: Chart; active?: string | null }) {
  return (
    <svg viewBox={`0 0 ${chart.width} ${chart.height}`} style={{ maxWidth: chart.width * 1.15 }} className="mx-auto h-auto w-full" role="img" aria-label={`Fluxograma com ${chart.shapes.length - 2} passos`}>
      {chart.edges.map((e, i) => (
        <g key={i} className="fill-base-content/80 stroke-base-content/80">
          <polyline points={e.points.map((p) => p.join(",")).join(" ")} fill="none" strokeWidth={1.6} />
          {e.arrow && <path d={tip(e.points)} stroke="none" />}
        </g>
      ))}
      {chart.edges.map(
        (e, i) =>
          e.label && (
            <text key={i} x={e.label.x} y={e.label.y} fontSize={12} fontWeight={600} textAnchor={e.label.text === "sim" ? "end" : "start"} className="fill-base-content">
              {e.label.text}
            </text>
          ),
      )}
      {chart.shapes.map((s) => (
        <g key={s.id}>
          <path d={outline(s)} strokeWidth={active === s.id ? 3 : 1.6} className={SHAPE[s.kind]} />
          <text textAnchor="middle" fontSize={13} className={s.kind === "inicio" || s.kind === "fim" ? "fill-base-100 font-semibold" : "fill-base-content"}>
            {s.lines.map((l, i) => (
              <tspan key={i} x={s.x + s.w / 2} y={s.y + s.h / 2 + (i - (s.lines.length - 1) / 2) * 16 + 4.5}>
                {l}
              </tspan>
            ))}
          </text>
        </g>
      ))}
    </svg>
  );
}

/* ----------------------------------------------------------------- energia */

export function EnergyView({ data }: { data: unknown }) {
  const e = sanitizeEnergy(data);
  const r = energyResult(e);
  if (!e.consumers.length) return <Empty>Nenhum consumo cadastrado ainda.</Empty>;
  const list = [...e.consumers].sort((a, b) => averageOf(b) - averageOf(a));
  const top = averageOf(list[0]) || 1;
  return (
    <div className="p-1">
      <p className="mb-3 text-sm">
        {e.battery.name}, {fmt(e.battery.mah, 0)} mAh, {fmt(e.battery.volts)} V. <strong>{r.minutes === null ? "Sem consumo." : `Dura cerca de ${fmt(r.minutes, 0)} min.`}</strong> Pico de {fmt(r.peak / 1000)} A.
      </p>
      <ul className="space-y-1.5">
        {list.map((c) => (
          <li key={c.id} className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm">
            <span className="truncate">
              {c.qty > 1 && `${c.qty}× `}
              {c.name || "Sem nome"}
            </span>
            <span className="h-3 rounded-r-sm bg-secondary" style={{ width: `${Math.max(1, (averageOf(c) / top) * 100)}%` }} />
            <span className={right}>{fmt(averageOf(c), 0)} mA</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------- peças */

export function PartsView({ data, limit }: { data: unknown; limit?: number }) {
  const p = sanitizeParts(data);
  const t = partTotals(p);
  if (!p.parts.length) return <Empty>Lista vazia.</Empty>;
  const shown = limit ? p.parts.slice(0, limit) : p.parts;
  return (
    <div>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={th}>Peça</th>
            <th className={cn(th, right)}>Usa</th>
            <th className={cn(th, right)}>Falta</th>
            <th className={cn(th, right)}>Massa</th>
            <th className={cn(th, right)}>Custo</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((x) => (
            <tr key={x.id}>
              <td className={td}>{x.name || x.code || "Sem nome"}</td>
              <td className={cn(td, right)}>{x.qty}</td>
              <td className={cn(td, right)}>{Math.max(0, x.qty - x.have) || ""}</td>
              <td className={cn(td, right)}>{x.mass ? `${fmt(x.qty * x.mass)} g` : ""}</td>
              <td className={cn(td, right)}>{x.price ? money(x.qty * x.price) : ""}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-bold">
            <td className="px-2 py-1.5 text-sm">Total</td>
            <td className={cn("px-2 text-sm", right)}>{t.pieces}</td>
            <td className={cn("px-2 text-sm", right)}>{t.missing || ""}</td>
            <td className={cn("px-2 text-sm", right)}>{t.mass ? `${fmt(t.mass)} g` : ""}</td>
            <td className={cn("px-2 text-sm", right)}>{t.price ? money(t.price) : ""}</td>
          </tr>
        </tfoot>
      </table>
      {shown.length < p.parts.length && <p className="px-2 pt-2 text-sm text-base-content/75">E mais {p.parts.length - shown.length} tipos de peça.</p>}
    </div>
  );
}
export const money = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/* ----------------------------------------------------------------- decisão */

export function DecisionBars({ decision: d }: { decision: Decision }) {
  return (
    <ol className="space-y-2.5">
      {ranking(d).map((r, i) => (
        <li key={r.option.id} className="text-sm">
          <span className="flex justify-between gap-3">
            <span className={cn("min-w-0 truncate", i === 0 && "font-bold")}>{r.option.name || "Sem nome"}</span>
            <span className="font-semibold tabular-nums">{fmt(r.value, 0)}%</span>
          </span>
          <span className="mt-1 block h-2.5 rounded-sm bg-base-300">
            <span className={cn("block h-full rounded-sm", i === 0 ? "bg-secondary" : "bg-base-content/45")} style={{ width: `${r.value}%` }} />
          </span>
        </li>
      ))}
    </ol>
  );
}
export function DecisionView({ decision: d }: { decision: Decision }) {
  if (!d.options.length || !d.criteria.length) return <Empty>Sem opções ou critérios ainda.</Empty>;
  return (
    <div className="space-y-4 p-1">
      {d.question && <p className="text-base font-bold">{d.question}</p>}
      <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="Notas">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={th}>Critério (peso)</th>
              {d.options.map((o) => (
                <th key={o.id} className={cn(th, right)}>
                  {o.name || "Sem nome"}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.criteria.map((c) => (
              <tr key={c.id}>
                <td className={td}>
                  {c.name || "Sem nome"} ({c.weight})
                </td>
                {d.options.map((o) => (
                  <td key={o.id} className={cn(td, right)}>
                    {d.scores[scoreKey(o.id, c.id)] ?? "–"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <DecisionBars decision={d} />
      {d.reason && (
        <p className="whitespace-pre-line text-sm">
          <strong>{isComplete(d) ? `Escolha: ${ranking(d)[0].option.name}. ` : ""}</strong>
          {d.reason}
        </p>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- evolução */

export function EvolutionView({ evolution: e }: { evolution: Evolution }) {
  const withData = e.metrics.filter((m) => trendOf(e, m));
  if (!withData.length) return <Empty>Nenhuma medida anotada ainda.</Empty>;
  const changes = e.entries.filter((x) => x.change);
  return (
    <div className="space-y-4 p-1">
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
        {withData.map((m) => (
          <MetricChart key={m.id} evolution={e} metric={m} />
        ))}
      </div>
      {changes.length > 0 && (
        <ul className="space-y-1 text-sm">
          {changes.map((x) => (
            <li key={x.id}>
              <strong>{x.label}</strong>
              {x.date && `, ${formatDay(x.date, { day: "numeric", month: "short", year: "numeric" }).replace(/\./g, "")}`}: {x.change}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- checklist */

export function ChecklistView({ data }: { data: unknown }) {
  const c = sanitizeChecklist(data);
  if (!c.groups.length) return <Empty>Lista vazia.</Empty>;
  return (
    <div className="grid gap-x-8 gap-y-4 p-1 sm:grid-cols-2">
      {c.groups.map((g) => (
        <div key={g.id} className="break-inside-avoid">
          <p className="text-sm font-bold">{g.title || "Sem nome"}</p>
          <ul className="mt-1 space-y-1 text-sm">
            {g.items.map((i) => (
              <li key={i.id} className="flex gap-2">
                <span className="mt-0.5 size-3.5 shrink-0 rounded-[3px] border-[1.5px] border-current" aria-hidden />
                {i.text}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ saídas */

/** Os 2:30 em escala: saída cheia, troca de anexo listrada, sobra vazia. */
export function RunBar({ runs }: { runs: Run[] }) {
  const line = timeline(runs);
  const end = Math.max(MATCH_SECONDS, line.at(-1)?.end ?? 0);
  const pct = (s: number) => `${(s / end) * 100}%`;
  return (
    <div className="relative h-12 overflow-hidden rounded-md bg-base-300/60" role="img" aria-label={line.map((l) => `${l.run.name || "Saída"} de ${clock(l.start)} a ${clock(l.end)}`).join(", ")}>
      {line.map((l, i) => (
        <span key={l.run.id}>
          {l.start > l.from && <span className="absolute inset-y-0 bg-[repeating-linear-gradient(135deg,var(--color-base-content)_0_2px,transparent_2px_6px)] opacity-40" style={{ left: pct(l.from), width: pct(l.start - l.from) }} />}
          <span className={cn("absolute inset-y-0 grid place-items-center overflow-hidden border-r-2 border-base-100 px-1 text-xs font-bold", l.fits ? "bg-secondary text-secondary-content" : "bg-error text-error-content")} style={{ left: pct(l.start), width: pct(l.run.seconds) }}>
            {i + 1}
          </span>
        </span>
      ))}
      {end > MATCH_SECONDS && <span className="absolute inset-y-0 w-0.5 bg-base-content" style={{ left: pct(MATCH_SECONDS) }} />}
    </div>
  );
}
export function RunsView({ runs }: { runs: Run[] }) {
  if (!runs.length) return <Empty>Nenhuma saída planejada ainda.</Empty>;
  const t = runTotals(runs);
  return (
    <div className="space-y-3 p-1">
      <RunBar runs={runs} />
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={th}>Saída</th>
            <th className={cn(th, right)}>Relógio</th>
            <th className={cn(th, right)}>Pontos</th>
            <th className={cn(th, right)}>Acerto</th>
          </tr>
        </thead>
        <tbody>
          {timeline(runs).map((l, i) => (
            <tr key={l.run.id}>
              <td className={td}>
                {i + 1}. {l.run.name || "Sem nome"}
                {(l.run.missions || l.run.operator) && <span className="block text-[13px] text-base-content/80">{[l.run.missions, l.run.operator && `com ${l.run.operator}`].filter(Boolean).join(", ")}</span>}
              </td>
              {/* O relógio da mesa conta para trás. */}
              <td className={cn(td, right)}>{l.fits ? `${clock(MATCH_SECONDS - l.start)} a ${clock(MATCH_SECONDS - l.end)}` : "não cabe"}</td>
              <td className={cn(td, right)}>{l.run.points}</td>
              <td className={cn(td, right)}>{l.run.rate}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm">
        {clock(t.seconds)} de 2:30. {fmt(t.expected, 0)} pontos esperados, {fmt(runs.reduce((s, r) => s + r.points, 0), 0)} se tudo der certo.
      </p>
    </div>
  );
}
