"use client";

import { useState, type ReactNode } from "react";
import { Check, Flag, Plus, RotateCcw, Timer as TimerIcon, Trash2, X } from "lucide-react";
import {
  Button,
  IconButton,
  PillChoice,
  ScoreBar,
  Segmented,
  Sparkle,
  Starburst,
  Stepper,
  ToolButton,
  ToolInput,
  cn,
} from "@robostage/stageui";
import {
  FINISH_MAX,
  FINISH_PENALTY,
  HAZARD_DEFS,
  MAX_MORTAS,
  MAX_VIVAS,
  START_TILE_POINTS,
  breakdown,
  checkpointRate,
  emptyRound,
  formatTime,
  roundSeconds,
} from "@/features/leagues/obr/score/lib/scoring";
import type { Etapa, Round } from "@/features/leagues/obr/score/lib/types";
import {
  OBR_CALIBRATION_SECONDS,
  OBR_CHECKPOINT_PENALTY,
  formatClock,
  useObrRoundTimer,
} from "@/features/leagues/obr/score/lib/roundTimer";
import { OpenInQuickDoc } from "@/features/quickdoc/components/OpenInQuickDoc";
import RoundTimer from "./RoundTimer";

const ATTEMPTS = [
  { value: 1, label: "1ª", rate: 5 },
  { value: 2, label: "2ª", rate: 3 },
  { value: 3, label: "3ª", rate: 1 },
  { value: 4, label: "4ª+", rate: 0 },
];

const fmtMult = (m: number) => m.toFixed(3).replace(/0+$/, "").replace(/\.$/, "").replace(".", ",");

export default function Pontuador() {
  const [r, setR] = useState<Round>(emptyRound);
  const patch = (p: Partial<Round>) => setR((cur) => ({ ...cur, ...p }));
  const timer = useObrRoundTimer();
  const etapa: Etapa = r.etapa ?? "regional";
  const nacional = etapa === "nacional";
  const limite = roundSeconds(etapa);
  // tempo real corrido no round (sem penalidades), limitado ao tempo da etapa
  const timerElapsed = Math.min(limite, timer.state.elapsed);
  const hasTimerTime = timerElapsed > 0;
  const b = breakdown(r);
  const mm = Math.floor(r.tempo / 60);
  const ss = r.tempo % 60;
  const resetScore = () => setR(emptyRound(etapa));
  // o que foi marcado na arena continua: mudam o tempo e a conta das vítimas
  const changeEtapa = (next: Etapa) => {
    setR((cur) => ({ ...cur, etapa: next, invertidas: next === "nacional" ? 0 : cur.invertidas, tempo: cur.chegada ? Math.min(cur.tempo, roundSeconds(next)) : roundSeconds(next) }));
    timer.dispatch({ type: "SET_ETAPA", etapa: next });
  };
  const victims = r.vivasVerde + r.mortasVermelha + r.invertidas;

  return (
    <main id="conteudo" className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-28 pt-8 lg:pb-12">
      <ScoreHero etapa={etapa} />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segmented<Etapa>
          label="Etapa da competição"
          value={etapa}
          onChange={changeEtapa}
          options={[
            { value: "regional", label: "Regional e Estadual" },
            { value: "nacional", label: "Nacional" },
          ]}
        />
        <p className="text-sm text-base-content/65">
          {nacional ? "Manual Nacional 2026: 8 minutos com a calibração, e a vítima morta só conta depois das duas vivas." : "Manual Regional e Estadual 2026: 2 minutos de calibração e 5 de rodada."}
        </p>
      </div>

      <RoundTimer
        timer={timer}
        falhas={r.falhas}
        onFalha={() => setR((cur) => ({ ...cur, falhas: cur.falhas + 1 }))}
        onResetScore={resetScore}
      />

      <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-6">
          {/* ================================================ 01 PERIGOS */}
          <ScoreSection
            index="01"
            title="Perigos do trajeto"
            description="Cada perigo pontua uma vez por direção do percurso. Tentativas seguintes não somam pontos."
            points={b.hazards}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {HAZARD_DEFS.map((d) => {
                const n = r.hazards[d.key];
                return (
                  <CountTile
                    key={d.key}
                    label={d.label}
                    hint={d.hint}
                    value={n}
                    onChange={(v) => patch({ hazards: { ...r.hazards, [d.key]: v } })}
                    gained={d.points * n}
                    muted={d.points === 0}
                  />
                );
              })}
            </div>
          </ScoreSection>

          {/* ============================================= 02 CHECKPOINTS */}
          <ScoreSection
            index="02"
            title="Checkpoints"
            description="Ao alcançar um checkpoint, registre os ladrilhos percorridos desde o anterior e em qual tentativa ele foi superado."
            points={b.start + b.checkpoints}
          >
            <CheckTile
              checked={r.startTile}
              onChange={(v) => patch({ startTile: v })}
              label="Superou o ladrilho de início"
              detail={`+${START_TILE_POINTS} pts`}
            />

            <ul aria-label="Pontos por ladrilho em cada tentativa" className="mt-4 flex flex-wrap gap-2">
              {ATTEMPTS.map((a) => (
                <li key={a.value} className="rounded-tl-md rounded-br-md border border-dashed border-base-300 px-2.5 py-1 font-mono text-[11px] text-base-content/60">
                  {a.label} tentativa = <span className="font-bold text-base-content">{a.rate}</span>/ladrilho
                </li>
              ))}
            </ul>

            <ol className="mt-4 space-y-3">
              {r.checkpoints.map((c, i) => {
                const gained = c.tiles * checkpointRate(c.attempt);
                const update = (p: Partial<typeof c>) =>
                  patch({ checkpoints: r.checkpoints.map((x, j) => (j === i ? { ...x, ...p } : x)) });
                return (
                  <li
                    key={i}
                    className={cn(
                      "rounded-tl-xl rounded-br-xl border bg-base-200/50 p-3 transition-colors sm:p-4",
                      gained > 0 ? "border-secondary/40" : "border-base-300",
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                      <span className="grid h-9 min-w-14 place-items-center rounded-tl-lg rounded-br-lg bg-secondary px-2 font-mono text-sm font-bold tracking-wider text-secondary-content">
                        CP {i + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="stage-label text-base-content/55">Ladrilhos</span>
                        <Stepper value={c.tiles} max={60} onChange={(n) => update({ tiles: n })} label={`Ladrilhos até o checkpoint ${i + 1}`} />
                      </div>
                      <span className="ml-auto stage-display text-xl tabular-nums text-secondary">+{gained}</span>
                      <IconButton
                        label={`Remover checkpoint ${i + 1}`}
                        icon={<Trash2 />}
                        variant="danger"
                        onClick={() => patch({ checkpoints: r.checkpoints.filter((_, j) => j !== i) })}
                      />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="stage-label mr-1 text-base-content/55">Superado na</span>
                      <PillChoice
                        size="sm"
                        tone="secondary"
                        label={`Tentativa do checkpoint ${i + 1}`}
                        value={c.attempt}
                        onChange={(v) => update({ attempt: v })}
                        options={ATTEMPTS.map((a) => ({ value: a.value, label: `${a.label} · ${a.rate}/ladr.` }))}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>

            {r.checkpoints.length === 0 && (
              <p className="mt-4 rounded-tl-xl rounded-br-xl border border-dashed border-base-300 px-4 py-5 text-center text-sm text-base-content/55">
                Nenhum checkpoint registrado ainda.
              </p>
            )}

            <Button
              tone="outline"
              size="sm"
              iconLeft={<Plus size={16} />}
              className="mt-4"
              onClick={() => patch({ checkpoints: [...r.checkpoints, { tiles: 1, attempt: 1 }] })}
            >
              Checkpoint alcançado
            </Button>
          </ScoreSection>

          {/* ================================================= 03 RESGATE */}
          <ScoreSection
            index="03"
            title="Resgate de vítimas"
            description="Cada vítima resgatada multiplica a pontuação base. O multiplicador final é o produto de todos."
            points={b.multiplier === 1 ? "×1" : `×${fmtMult(b.multiplier)}`}
            scored={b.multiplier > 1}
            tone="secondary"
          >
            <div className={cn("grid gap-3", nacional ? "sm:grid-cols-2" : "sm:grid-cols-3")}>
              <CountTile
                label="Viva na área verde"
                hint={`×1,3 · há ${MAX_VIVAS} vivas`}
                value={r.vivasVerde}
                max={MAX_VIVAS}
                onChange={(n) => patch({ vivasVerde: n })}
                gained={r.vivasVerde ? `×${fmtMult(Math.pow(1.3, r.vivasVerde))}` : 0}
                tone="success"
              />
              <CountTile
                label="Morta na área vermelha"
                hint={nacional ? "×1,3 · só depois das duas vivas" : `×1,3 · há ${MAX_MORTAS} morta`}
                value={r.mortasVermelha}
                max={MAX_MORTAS}
                onChange={(n) => patch({ mortasVermelha: n })}
                gained={r.mortasVermelha && !(nacional && r.vivasVerde < MAX_VIVAS) ? "×1,3" : 0}
                tone="primary"
              />
              {!nacional && (
              <CountTile
                label="Na área invertida"
                hint="×1,1 · viva ou morta"
                value={r.invertidas}
                max={Math.max(r.invertidas, 3 - (r.vivasVerde + r.mortasVermelha))}
                onChange={(n) => patch({ invertidas: n })}
                gained={r.invertidas ? `×${fmtMult(Math.pow(1.1, r.invertidas))}` : 0}
                tone="secondary"
              />
              )}
            </div>
            {nacional && r.mortasVermelha > 0 && r.vivasVerde < MAX_VIVAS && (
              <p className="mt-3 text-sm text-error">A morta foi entregue antes das duas vivas: não multiplica.</p>
            )}
            <p className="mt-3 font-mono text-[11px] text-base-content/50">
              {victims}/3 vítimas na sala de resgate
            </p>
            <div className="mt-4">
              <CheckTile
                checked={r.surpresa}
                onChange={(v) => patch({ surpresa: v })}
                label="Desafio Surpresa demonstrado"
                description={nacional ? "Sorteado 30 minutos antes de cada rodada. É opcional." : "Só na fase Estadual, na 2ª e na 3ª rodada."}
                detail="×1,5"
                tone="accent"
              />
            </div>
          </ScoreSection>

          {/* ================================================= 04 CHEGADA */}
          <ScoreSection
            index="04"
            title="Chegada, falhas e tempo"
            description={`O ladrilho de chegada vale ${FINISH_MAX} pts, menos ${FINISH_PENALTY} por falha de progresso.`}
            points={b.chegada}
          >
            <CountTile
              label="Falhas de progresso"
              hint={`−${FINISH_PENALTY} pts no ladrilho de chegada, cada`}
              value={r.falhas}
              max={99}
              onChange={(n) => patch({ falhas: n })}
              gained={r.falhas ? `−${Math.min(FINISH_MAX, r.falhas * FINISH_PENALTY)}` : 0}
              tone="warning"
            />

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <CheckTile
                checked={r.chegada}
                onChange={(v) =>
                  patch({
                    chegada: v,
                    desistiu: v ? false : r.desistiu,
                    // usa o tempo do cronômetro, se ele foi usado
                    ...(v && hasTimerTime ? { tempo: timerElapsed } : {}),
                  })
                }
                label="Parou na faixa de chegada"
                description="Na faixa vermelha do ladrilho de chegada por 5 s ou mais."
                detail={`${FINISH_MAX} − ${FINISH_PENALTY} × falhas`}
                tone="success"
                icon={<Flag size={16} />}
              />
              <CheckTile
                checked={r.desistiu}
                onChange={(v) => {
                  patch({ desistiu: v, chegada: v ? false : r.chegada });
                  // fim da rodada anunciado: para o cronômetro
                  if (v) timer.dispatch({ type: "FINISH" });
                }}
                label="Capitão anunciou o fim da rodada"
                description={`O tempo considerado passa a ser ${formatTime(limite)}.`}
                tone="ink"
                icon={<X size={16} />}
              />
            </div>

            <fieldset
              disabled={!r.chegada}
              className="mt-4 rounded-tl-xl rounded-br-xl border border-base-300 bg-base-200/50 p-4 disabled:opacity-60"
            >
              <legend className="stage-label px-1 text-base-content/55">Tempo de execução</legend>
              <div className="flex flex-wrap items-center gap-2">
                <ToolInput
                  type="number"
                  inputMode="numeric"
                  aria-label="Minutos"
                  min={0}
                  max={limite / 60}
                  suffix="min"
                  className="w-24"
                  value={mm}
                  onChange={(e) => patch({ tempo: Math.min(limite, Number(e.target.value) * 60 + ss) })}
                />
                <ToolInput
                  type="number"
                  inputMode="numeric"
                  aria-label="Segundos"
                  min={0}
                  max={59}
                  suffix="s"
                  className="w-24"
                  value={ss}
                  onChange={(e) =>
                    patch({ tempo: Math.min(limite, mm * 60 + Math.min(59, Number(e.target.value))) })
                  }
                />
                {hasTimerTime && (
                  <ToolButton icon={<TimerIcon />} onClick={() => patch({ tempo: timerElapsed })} title="Preencher com o tempo corrido no cronômetro">
                    Usar cronômetro ({formatTime(timerElapsed)})
                  </ToolButton>
                )}
              </div>
              <p className="mt-3 text-xs leading-5 text-base-content/55">
                {`Sem chegada, com desistência ou passando dos ${limite / 60} minutos, o tempo usado no desempate é o máximo (${formatTime(limite)}).`}
              </p>
            </fieldset>
          </ScoreSection>
        </div>

        {/* ================================================== RESUMO */}
        <aside aria-label="Resumo da pontuação" className="h-fit lg:sticky lg:top-[calc(var(--stage-nav-h)+8rem)]">
          <Summary b={b} onReset={resetScore} />
          <OpenInQuickDoc make={(m) => m.openScoredRound(r)} className="mt-6 w-full">
            Registrar esta rodada no QuickDoc
          </OpenInQuickDoc>
        </aside>
      </div>

      {/* total sempre visível no celular */}
      <div className="sticky bottom-4 z-20 lg:hidden">
        <ScoreBar total={b.total} onReset={resetScore} className="mx-auto max-w-3xl" />
      </div>
    </main>
  );
}

/* ================================================================ HERO */

function ScoreHero({ etapa }: { etapa: Etapa }) {
  const facts = etapa === "nacional" ? [
    { value: formatClock(roundSeconds(etapa)), label: "com a calibração" },
    { value: "3", label: "rodadas, valem as 2 maiores" },
  ] : [
    { value: formatClock(OBR_CALIBRATION_SECONDS), label: "calibração" },
    { value: formatClock(roundSeconds(etapa)), label: "round" },
    { value: `−${formatClock(OBR_CHECKPOINT_PENALTY)}`, label: "por desistência" },
  ];
  return (
    <header className="stage-paper relative isolate overflow-hidden rounded-tl-[2rem] rounded-br-[2rem] border border-base-300 bg-base-100 shadow-[8px_8px_0_0_var(--color-secondary)]">
      <Starburst size={64} tone="accent" motion="spin" className="pointer-events-none absolute right-6 top-6 hidden md:inline-grid" />
      <Sparkle size={26} tone="primary" motion="float" className="pointer-events-none absolute bottom-6 right-24 hidden md:inline-block" />
      <div className="flex flex-col gap-6 px-6 py-8 sm:flex-row sm:items-center sm:px-10">
        <div className="min-w-0">
          <p className="stage-kicker text-base-content/45">/ PONTUADOR OBR · MODALIDADE PRÁTICA RESGATE</p>
          <h1 className="stage-display mt-2 text-4xl sm:text-5xl">
            Rodada de{" "}
            <span className="inline-block -rotate-1 bg-primary px-3 py-1 italic text-primary-content">Resgate</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-base-content/65 sm:text-base">
            Marque o que o robô superou na arena. Perigos, checkpoints e chegada formam a base, e cada vítima resgatada
            multiplica o resultado.
          </p>
          <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
            {facts.map((f) => (
              <div key={f.label} className="flex items-baseline gap-1.5">
                <dd className="stage-display text-lg tabular-nums">{f.value}</dd>
                <dt className="stage-label text-base-content/50">{f.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </header>
  );
}

/* ============================================================ SEÇÃO */

function ScoreSection({
  index,
  title,
  description,
  points,
  scored,
  tone = "primary",
  children,
}: {
  index: string;
  title: string;
  description?: string;
  points: number | string;
  scored?: boolean;
  tone?: "primary" | "secondary";
  children: ReactNode;
}) {
  const on = scored ?? (typeof points === "number" ? points > 0 : false);
  const id = `obr-sec-${index}`;
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "stage-paper relative rounded-tl-[1.5rem] rounded-br-[1.5rem] border bg-base-100 p-5 transition-[border-color,box-shadow] duration-300 sm:p-6",
        on
          ? tone === "secondary"
            ? "border-secondary/40 shadow-[4px_4px_0_0_var(--color-secondary)]"
            : "border-primary/40 shadow-[4px_4px_0_0_var(--color-primary)]"
          : "border-base-300",
      )}
    >
      <div className="absolute -right-3 -top-5 transition-transform duration-300" style={{ rotate: on ? "8deg" : "0deg" }}>
        <Starburst size={62} tone={on ? "accent" : "paper"} shadow={false}>
          <span className="text-lg leading-none" aria-label={`${points} pontos nesta seção`}>
            {points}
            {typeof points === "number" && <span className="block text-[0.5rem] tracking-widest">PTS</span>}
          </span>
        </Starburst>
      </div>

      <header className="flex items-start gap-3 pr-14">
        <span className="grid h-10 min-w-12 shrink-0 place-items-center rounded-tl-lg rounded-br-lg bg-base-content px-2 font-mono text-sm font-bold tracking-wider text-base-100">
          {index}
        </span>
        <div className="min-w-0">
          <h2 id={id} className="text-lg font-black uppercase leading-tight tracking-tight sm:text-xl">
            {title}
          </h2>
          {description && <p className="mt-1 max-w-prose text-sm leading-6 text-base-content/60">{description}</p>}
        </div>
      </header>

      <div className="mt-5">{children}</div>
    </section>
  );
}

/* ========================================================= PEÇAS */

type TileTone = "primary" | "secondary" | "success" | "warning" | "accent" | "ink";

const tileOn: Record<TileTone, string> = {
  primary: "border-primary/50 bg-primary/[0.05]",
  secondary: "border-secondary/50 bg-secondary/[0.05]",
  success: "border-success/50 bg-success/[0.06]",
  warning: "border-warning/60 bg-warning/[0.08]",
  accent: "border-accent bg-accent/[0.12]",
  ink: "border-base-content/50 bg-base-content/[0.04]",
};

const tileText: Record<TileTone, string> = {
  primary: "text-primary",
  secondary: "text-secondary",
  success: "text-success",
  warning: "text-[color-mix(in_oklab,var(--color-warning)_60%,var(--color-base-content))]",
  accent: "text-[color-mix(in_oklab,var(--color-accent)_50%,var(--color-base-content))]",
  ink: "text-base-content",
};

/** Item contável (perigo, vítima, falha) com Stepper e o ganho ao lado. */
function CountTile({
  label,
  hint,
  value,
  onChange,
  max = 99,
  gained,
  muted,
  tone = "primary",
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (n: number) => void;
  max?: number;
  gained: number | string;
  muted?: boolean;
  tone?: TileTone;
}) {
  const on = value > 0;
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-tl-xl rounded-br-xl border p-3.5 transition-colors",
        on && !muted ? tileOn[tone] : "border-base-300 bg-base-100",
      )}
    >
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold leading-snug [overflow-wrap:anywhere]">{label}</p>
          {hint && <p className="mt-0.5 text-xs text-base-content/55">{hint}</p>}
        </div>
        <span
          className={cn(
            "stage-display shrink-0 text-lg tabular-nums transition-opacity",
            on && !muted ? tileText[tone] : "opacity-0",
          )}
          aria-hidden={!on || muted}
        >
          {typeof gained === "number" ? `+${gained}` : gained}
        </span>
      </div>
      <div>
        <Stepper value={value} max={max} onChange={onChange} label={label} />
      </div>
    </div>
  );
}

/** Sim/Não em um toque (ladrilho de início, chegada, desafio surpresa…). */
function CheckTile({
  checked,
  onChange,
  label,
  description,
  detail,
  tone = "primary",
  icon,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  detail?: string;
  tone?: TileTone;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "group flex w-full items-start gap-3 rounded-tl-xl rounded-br-xl border p-3.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        checked ? tileOn[tone] : "border-base-300 bg-base-100 hover:border-base-content/30",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-7 shrink-0 place-items-center rounded-tl-md rounded-br-md border transition-all",
          checked
            ? "stage-shadow-sm -translate-y-px border-transparent bg-base-content text-base-100"
            : "border-base-300 bg-base-100 text-transparent group-hover:text-base-content/25",
        )}
      >
        {checked ? (icon ?? <Check size={16} strokeWidth={3} />) : <Check size={16} strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold leading-snug">{label}</span>
        {description && <span className="mt-0.5 block text-xs leading-5 text-base-content/55">{description}</span>}
      </span>
      {detail && (
        <span className={cn("shrink-0 font-mono text-xs font-bold", checked ? tileText[tone] : "text-base-content/45")}>{detail}</span>
      )}
    </button>
  );
}

/* ========================================================= RESUMO */

function Summary({ b, onReset }: { b: ReturnType<typeof breakdown>; onReset: () => void }) {
  const rows = [
    { label: "Perigos do trajeto", value: b.hazards },
    { label: "Ladrilho de início", value: b.start },
    { label: "Checkpoints", value: b.checkpoints },
    { label: "Ladrilho de chegada", value: b.chegada },
  ];
  return (
    <div className="stage-paper overflow-hidden rounded-tl-[1.5rem] rounded-br-[1.5rem] border border-base-300 bg-base-100 shadow-[8px_8px_0_0_var(--stage-shadow)]">
      <div className="stage-night stage-texture relative px-5 pb-5 pt-4">
        <p className="stage-kicker opacity-70">/ PONTUAÇÃO</p>
        <p className="stage-display mt-1 text-6xl leading-none text-accent tabular-nums" aria-live="polite">
          {b.total}
        </p>
        <p className="mt-2 text-xs opacity-75">
          Tempo considerado <span className="font-mono font-bold">{formatTime(b.tempo)}</span>
        </p>
      </div>

      <dl className="divide-y divide-dashed divide-base-300 px-5">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <dt className="text-base-content/70">{row.label}</dt>
            <dd className={cn("font-mono font-bold tabular-nums", row.value === 0 && "text-base-content/35")}>{row.value}</dd>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 py-2.5 text-sm">
          <dt className="font-black">Base</dt>
          <dd className="font-mono font-black tabular-nums">{b.base}</dd>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 py-2.5 text-sm">
            <dt className="text-base-content/70">Multiplicador</dt>
            <dd className={cn("font-mono font-bold tabular-nums", b.multiplier > 1 ? "text-secondary" : "text-base-content/35")}>
              ×{fmtMult(b.multiplier)}
            </dd>
          {b.multiplierParts.length > 0 && (
            <dd className="mt-2 flex w-full flex-wrap gap-1.5">
              {b.multiplierParts.map((p) => (
                <span key={p} className="rounded-tl-md rounded-br-md bg-secondary/10 px-2 py-0.5 text-[11px] font-semibold text-secondary">
                  {p}
                </span>
              ))}
            </dd>
          )}
        </div>
      </dl>

      <div className="flex items-center justify-between gap-3 border-t border-base-300 bg-base-200/50 px-5 py-3">
        <p className="text-[11px] leading-4 text-base-content/55">Arredondado para cima ao inteiro mais próximo.</p>
        <ToolButton icon={<RotateCcw />} variant="ghost" onClick={onReset}>
          Zerar
        </ToolButton>
      </div>
    </div>
  );
}

