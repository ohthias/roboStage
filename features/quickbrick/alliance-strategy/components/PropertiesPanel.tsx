"use client";

import { ArrowRightFromLine, Bot, Flag, Repeat, Route, SquareDashed, StickyNote, Target, Trash2, UserPlus, X } from "lucide-react";
import {
  IconButton,
  InlineAlert,
  PropertyRow,
  Segmented,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolSection,
  ToolSelect,
  ToolSwitch,
  cn,
} from "@/components/stage";
import type { StrategyPhaseKey } from "@/features/leagues/ftc/lib/biobuzz";
import { ROLES, type Role } from "@/features/leagues/ftc/lib/strategy";
import type { AlliancePlan, ObjectiveKind, PhaseGoals, RobotEl, Scenario, Selection } from "../types";
import {
  ALLIANCE_HEX,
  ALLY_COLORS,
  OPPONENT_COLORS,
  clamp,
  emptyGoals,
  normAngle,
  phaseInfo,
  poseOf,
  robotAlliance,
  robotLabel,
  roleShort,
  updatePhase,
  updateScenario,
} from "../lib/model";
import { pathLength } from "../lib/playback";
import { NumberStepper, Swatches } from "./ui";

type Change = (plan: AlliancePlan) => void;

const ROLE_ORDER: Role[] = ["hive", "feed", "flower", "garden", "defense", "park", "idle"];
const OBJECTIVE_KINDS: { value: ObjectiveKind; label: string }[] = [
  { value: "score", label: "Pontuar" },
  { value: "collect", label: "Coletar" },
  { value: "park", label: "PARK" },
  { value: "defend", label: "Defender" },
  { value: "custom", label: "Outro" },
];
const GOAL_META: Record<keyof PhaseGoals, { label: string; hint: string; max: number; bool?: boolean }> = {
  leave: { label: "LEAVE", hint: "3", max: 1, bool: true },
  autoPark: { label: "PARK no AUTO", hint: "5", max: 1, bool: true },
  autoTips: { label: "TIPs no AUTO", hint: "20", max: 5 },
  tips: { label: "TIPs", hint: "20", max: 15 },
  cell: { label: "Na CELL de cima", hint: "2", max: 30 },
  flower: { label: "Em FLOWERS", hint: "2", max: 20 },
  bottomNectar: { label: "NECTAR mais baixo", hint: "5", max: 4 },
  garden: { label: "No GARDEN", hint: "1", max: 30 },
  park: { label: "PARK no fim", hint: "5", max: 1, bool: true },
};

const tilesOf = (v: number) => Math.round(v * 6 * 100) / 100;

export default function PropertiesPanel({
  plan,
  scenario,
  phase,
  selection,
  onSelect,
  onChange,
  onAddOpponent,
  onRemoveRobot,
  onCarryForward,
}: {
  plan: AlliancePlan;
  scenario: Scenario;
  phase: StrategyPhaseKey;
  selection: Selection;
  onSelect: (s: Selection) => void;
  onChange: Change;
  onAddOpponent: () => void;
  onRemoveRobot: (id: string) => void;
  onCarryForward: () => void;
}) {
  const ph = scenario.phases[phase];
  const info = phaseInfo(phase);
  const set = (fn: (p: typeof ph) => typeof ph) => onChange(updatePhase(plan, phase, fn));
  const robotOptions = scenario.robots.map((r) => (
    <option key={r.id} value={r.id}>
      {robotLabel(r)}
      {r.side === "opponent" ? " (adversário)" : ""}
    </option>
  ));
  const setDuration = (id: string, duration: number) => set((p) => ({ ...p, paths: p.paths.map((x) => (x.id === id ? { ...x, duration } : x)) }));
  const remove = (key: "paths" | "objectives" | "cycles" | "regions" | "drawings" | "notes", id: string) => {
    set((p) => ({ ...p, [key]: (p[key] as { id: string }[]).filter((x) => x.id !== id) }));
    onSelect(null);
  };

  /* ---------------------------------------------------- nada selecionado */
  if (!selection) {
    return (
      <div className="space-y-3">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-[15px] font-bold">{info.label}</h3>
            <ToolBadge tone={info.official ? "primary" : "ink"}>{info.official ? "fase oficial" : `planejamento · ${info.period}`}</ToolBadge>
          </div>
          <p className="mt-0.5 font-mono text-[11px] text-base-content/55">
            {info.time} · {info.seconds}s · {info.drivers ? "pilotos no controle" : "sem pilotos"}
          </p>
        </div>
        <ToolSection title="Robôs nesta fase">
          <ul className="space-y-1">
            {scenario.robots.map((r) => {
              const role = ph.roles[r.id] ?? "idle";
              const duty = ph.duties[r.id];
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => onSelect({ kind: "robot", id: r.id })}
                    className="flex w-full items-start gap-2 rounded-md border border-base-300 px-2 py-1.5 text-left transition-colors hover:border-base-content/25 focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span className="mt-0.5 size-3 shrink-0 rounded-sm border border-black/40" style={{ background: ALLIANCE_HEX[robotAlliance(r, plan)], boxShadow: `inset -4px 0 0 ${r.color}` }} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-semibold">{robotLabel(r)}</span>
                        {r.side === "opponent" && <ToolBadge>adv.</ToolBadge>}
                        <ToolBadge tone="secondary" className="ml-auto">
                          {roleShort(role)}
                        </ToolBadge>
                      </span>
                      {duty && <span className="line-clamp-2 text-[11px] text-base-content/55">{duty}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {scenario.robots.filter((r) => r.side === "opponent").length < 2 && (
            <ToolButton size="xs" variant="ghost" icon={<UserPlus />} onClick={onAddOpponent}>
              Adicionar robô adversário
            </ToolButton>
          )}
        </ToolSection>
        {phase !== "final" && (
          <ToolButton size="sm" icon={<ArrowRightFromLine />} onClick={onCarryForward} className="w-full">
            Levar posições finais para a próxima fase
          </ToolButton>
        )}
        <InlineAlert type="info">
          Escolha uma ferramenta à esquerda e toque na arena. Selecione um robô para definir função, metas e responsabilidades.
        </InlineAlert>
      </div>
    );
  }

  /* --------------------------------------------------------- robô */
  if (selection.kind === "robot") {
    const r = scenario.robots.find((x) => x.id === selection.id);
    if (!r) return null;
    const pose = poseOf(scenario, phase, r.id, plan.alliance);
    const goals = { ...emptyGoals(), ...(ph.goals[r.id] ?? {}) };
    const path = ph.paths.find((p) => p.robotId === r.id);
    const setRobot = (patch: Partial<RobotEl>) => onChange(updateScenario(plan, (s) => ({ ...s, robots: s.robots.map((x) => (x.id === r.id ? { ...x, ...patch } : x)) })));
    const setGoal = (k: keyof PhaseGoals, v: number | boolean) => set((p) => ({ ...p, goals: { ...p.goals, [r.id]: { ...goals, [k]: v } } }));
    const setPose = (patch: Partial<typeof pose>) => set((p) => ({ ...p, poses: { ...p.poses, [r.id]: { ...pose, ...patch } } }));
    return (
      <div className="space-y-2">
        <Header icon={<Bot />} title={robotLabel(r)} subtitle={r.side === "opponent" ? "Robô adversário" : `Robô da aliança ${plan.alliance === "red" ? "vermelha" : "azul"}`} onClose={() => onSelect(null)} />
        <ToolSection title="Identificação">
          <PropertyRow label="Equipe nº">
            <ToolInput value={r.team} inputMode="numeric" placeholder="12345" onChange={(e) => setRobot({ team: e.target.value.replace(/\D/g, "").slice(0, 6) })} className="font-mono" />
          </PropertyRow>
          <PropertyRow label="Nome">
            <ToolInput value={r.name} maxLength={40} placeholder="Nome da equipe" onChange={(e) => setRobot({ name: e.target.value })} />
          </PropertyRow>
          <PropertyRow label="Cor da trajetória">
            <Swatches label="Cor secundária" value={r.color} onChange={(c) => setRobot({ color: c })} colors={r.side === "ally" ? [...ALLY_COLORS, "#06b6d4", "#ec4899"] : [...OPPONENT_COLORS, "#78716c"]} />
          </PropertyRow>
        </ToolSection>

        <ToolSection title={`Posição em ${info.short}`}>
          <div className="grid grid-cols-3 gap-1.5">
            <label className="text-[11px] text-base-content/55">
              X (tiles)
              <ToolInput type="number" step={0.1} min={0} max={6} value={tilesOf(pose.x)} onChange={(e) => setPose({ x: clamp(Number(e.target.value) / 6, 0, 1) })} />
            </label>
            <label className="text-[11px] text-base-content/55">
              Y (tiles)
              <ToolInput type="number" step={0.1} min={0} max={6} value={tilesOf(pose.y)} onChange={(e) => setPose({ y: clamp(Number(e.target.value) / 6, 0, 1) })} />
            </label>
            <label className="text-[11px] text-base-content/55">
              Direção
              <ToolInput type="number" step={15} value={Math.round(normAngle(pose.theta))} suffix="°" onChange={(e) => setPose({ theta: normAngle(Number(e.target.value)) })} />
            </label>
          </div>
          <input
            type="range"
            min={-180}
            max={180}
            step={5}
            value={Math.round(normAngle(pose.theta))}
            onChange={(e) => setPose({ theta: Number(e.target.value) })}
            aria-label="Girar robô"
            className="range range-xs range-primary w-full"
          />
          <p className="text-[11px] text-base-content/45">Teclado: setas movem, [ e ] giram, Shift acelera.</p>
        </ToolSection>

        <ToolSection title={`Função em ${info.short}`}>
          <div role="radiogroup" aria-label="Função do robô" className="grid grid-cols-4 gap-1">
            {ROLE_ORDER.map((role) => {
              const on = (ph.roles[r.id] ?? "idle") === role;
              return (
                <button
                  key={role}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  title={ROLES[role].hint}
                  onClick={() => set((p) => ({ ...p, roles: { ...p.roles, [r.id]: role } }))}
                  className={cn(
                    "h-8 truncate rounded-md border px-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                    on ? "border-primary/40 bg-primary/10 text-primary" : "border-base-300 hover:border-base-content/30",
                  )}
                >
                  {ROLES[role].short === "—" ? "Livre" : ROLES[role].short}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-base-content/50">{ROLES[ph.roles[r.id] ?? "idle"].hint}</p>
          <label className="block text-[11px] font-semibold text-base-content/60">
            Responsabilidade nesta fase
            <textarea
              value={ph.duties[r.id] ?? ""}
              maxLength={400}
              rows={2}
              placeholder="Ex.: coleta pela esquerda e lança na CELL de cima"
              onChange={(e) => set((p) => ({ ...p, duties: { ...p.duties, [r.id]: e.target.value } }))}
              className="mt-1 w-full resize-y rounded-md border border-base-300 bg-base-100 px-2.5 py-1.5 text-[13px] font-normal text-base-content focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </label>
        </ToolSection>

        {r.side === "ally" && info.goals.length > 0 && (
          <ToolSection title={`Metas em ${info.short}`}>
            {info.goals.map((k) => {
              const m = GOAL_META[k];
              return m.bool ? (
                <ToolSwitch key={k} label={`${m.label} · ${m.hint} pts`} checked={Boolean(goals[k])} onChange={(v) => setGoal(k, v)} />
              ) : (
                <NumberStepper key={k} label={m.label} hint={`${m.hint} pts`} value={Number(goals[k])} max={m.max} onChange={(v) => setGoal(k, v)} />
              );
            })}
            <p className="text-[11px] text-base-content/45">Os pontos vêm só das metas — mover o robô na arena não pontua.</p>
          </ToolSection>
        )}

        {path ? (
          <ToolSection title="Trajetória nesta fase">
            <PathDuration duration={path.duration} max={info.seconds} onChange={(v) => setDuration(path.id, v)} />
            <ToolButton size="xs" variant="danger" icon={<Trash2 />} onClick={() => remove("paths", path.id)}>
              Apagar trajetória
            </ToolButton>
          </ToolSection>
        ) : (
          <p className="text-[11px] text-base-content/50">
            Sem trajetória em {info.short}. Use a ferramenta <b>Trajetória</b> e arraste a partir do robô.
          </p>
        )}

        <ToolSection title="Dimensões">
          <div className="grid grid-cols-2 gap-1.5">
            <label className="text-[11px] text-base-content/55">
              Comprimento
              <ToolInput type="number" min={6} max={30} value={r.w} suffix="pol" onChange={(e) => setRobot({ w: clamp(Number(e.target.value), 6, 30) })} />
            </label>
            <label className="text-[11px] text-base-content/55">
              Largura
              <ToolInput type="number" min={6} max={30} value={r.h} suffix="pol" onChange={(e) => setRobot({ h: clamp(Number(e.target.value), 6, 30) })} />
            </label>
          </div>
          {(r.w > 18 || r.h > 18) && <p className="text-[11px] text-warning">Acima de 18 pol só depois da largada (expansão).</p>}
        </ToolSection>

        <ToolSection title="Observações para os pilotos">
          <textarea
            value={r.notes}
            maxLength={600}
            rows={2}
            onChange={(e) => setRobot({ notes: e.target.value })}
            aria-label="Observações"
            className="w-full resize-y rounded-md border border-base-300 bg-base-100 px-2.5 py-1.5 text-[13px] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </ToolSection>
        {r.side === "opponent" && (
          <ToolButton size="xs" variant="danger" icon={<Trash2 />} onClick={() => onRemoveRobot(r.id)}>
            Remover adversário
          </ToolButton>
        )}
      </div>
    );
  }

  /* ---------------------------------------------------- trajetória */
  if (selection.kind === "path") {
    const p = ph.paths.find((x) => x.id === selection.id);
    if (!p) return null;
    return (
      <div className="space-y-2">
        <Header icon={<Route />} title="Trajetória" subtitle={`${p.points.length} pontos · ${tilesOf(pathLength(p.points))} tiles`} onClose={() => onSelect(null)} />
        <PropertyRow label="Robô">
          <ToolSelect value={p.robotId} onChange={(e) => set((x) => ({ ...x, paths: x.paths.filter((pp) => pp.robotId !== e.target.value || pp.id === p.id).map((pp) => (pp.id === p.id ? { ...pp, robotId: e.target.value } : pp)) }))}>
            {robotOptions}
          </ToolSelect>
        </PropertyRow>
        <PathDuration duration={p.duration} max={info.seconds} onChange={(v) => setDuration(p.id, v)} />
        <p className="text-[11px] text-base-content/50">Arraste os pontos para ajustar. Duplo clique na linha cria um ponto; duplo clique num ponto remove.</p>
        <div className="flex flex-wrap gap-1.5">
          <ToolButton size="xs" icon={<Repeat />} onClick={() => set((x) => ({ ...x, paths: x.paths.map((pp) => (pp.id === p.id ? { ...pp, points: [...pp.points].reverse() } : pp)) }))}>
            Inverter sentido
          </ToolButton>
          <ToolButton size="xs" variant="danger" icon={<Trash2 />} onClick={() => remove("paths", p.id)}>
            Apagar
          </ToolButton>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------ objetivo */
  if (selection.kind === "objective") {
    const o = ph.objectives.find((x) => x.id === selection.id);
    if (!o) return null;
    const upd = (patch: Partial<typeof o>) => set((x) => ({ ...x, objectives: x.objectives.map((it) => (it.id === o.id ? { ...it, ...patch } : it)) }));
    return (
      <div className="space-y-2">
        <Header icon={<Target />} title="Objetivo" subtitle="Ação ou destino prioritário" onClose={() => onSelect(null)} />
        <PropertyRow label="Texto">
          <ToolInput value={o.label} maxLength={80} onChange={(e) => upd({ label: e.target.value })} data-autofocus />
        </PropertyRow>
        <PropertyRow label="Tipo">
          <ToolSelect value={o.kind} onChange={(e) => upd({ kind: e.target.value as ObjectiveKind })}>
            {OBJECTIVE_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </ToolSelect>
        </PropertyRow>
        <PropertyRow label="Prioridade">
          <Segmented label="Prioridade" value={String(o.priority) as "1" | "2" | "3"} onChange={(v) => upd({ priority: Number(v) as 1 | 2 | 3 })} options={[{ value: "1", label: "1ª" }, { value: "2", label: "2ª" }, { value: "3", label: "3ª" }]} />
        </PropertyRow>
        <PropertyRow label="Robô">
          <ToolSelect value={o.robotId ?? ""} onChange={(e) => upd({ robotId: e.target.value || null })}>
            <option value="">Aliança</option>
            {robotOptions}
          </ToolSelect>
        </PropertyRow>
        <ToolButton size="xs" variant="danger" icon={<Trash2 />} onClick={() => remove("objectives", o.id)}>
          Apagar
        </ToolButton>
      </div>
    );
  }

  /* --------------------------------------------------------- ciclo */
  if (selection.kind === "cycle") {
    const c = ph.cycles.find((x) => x.id === selection.id);
    if (!c) return null;
    const upd = (patch: Partial<typeof c>) => set((x) => ({ ...x, cycles: x.cycles.map((it) => (it.id === c.id ? { ...it, ...patch } : it)) }));
    return (
      <div className="space-y-2">
        <Header icon={<Repeat />} title="Ciclo" subtitle="Movimento repetitivo entre dois pontos" onClose={() => onSelect(null)} />
        <PropertyRow label="Texto">
          <ToolInput value={c.label} maxLength={60} onChange={(e) => upd({ label: e.target.value })} />
        </PropertyRow>
        <NumberStepper label="Repetições" value={c.reps} max={30} onChange={(v) => upd({ reps: Math.max(1, v) })} />
        <PropertyRow label="Robô">
          <ToolSelect value={c.robotId ?? ""} onChange={(e) => upd({ robotId: e.target.value || null })}>
            <option value="">Aliança</option>
            {robotOptions}
          </ToolSelect>
        </PropertyRow>
        <ToolButton size="xs" variant="danger" icon={<Trash2 />} onClick={() => remove("cycles", c.id)}>
          Apagar
        </ToolButton>
      </div>
    );
  }

  /* -------------------------------------------------------- região */
  if (selection.kind === "region") {
    const g = ph.regions.find((x) => x.id === selection.id);
    if (!g) return null;
    const upd = (patch: Partial<typeof g>) => set((x) => ({ ...x, regions: x.regions.map((it) => (it.id === g.id ? { ...it, ...patch } : it)) }));
    return (
      <div className="space-y-2">
        <Header icon={<SquareDashed />} title="Região" subtitle="Área de atuação" onClose={() => onSelect(null)} />
        <PropertyRow label="Texto">
          <ToolInput value={g.label} maxLength={60} onChange={(e) => upd({ label: e.target.value })} />
        </PropertyRow>
        <PropertyRow label="Robô">
          <ToolSelect value={g.robotId ?? ""} onChange={(e) => upd({ robotId: e.target.value || null })}>
            <option value="">Aliança</option>
            {robotOptions}
          </ToolSelect>
        </PropertyRow>
        <ToolButton size="xs" variant="danger" icon={<Trash2 />} onClick={() => remove("regions", g.id)}>
          Apagar
        </ToolButton>
      </div>
    );
  }

  /* ------------------------------------------------------ anotação */
  if (selection.kind === "note") {
    const n = ph.notes.find((x) => x.id === selection.id);
    if (!n) return null;
    return (
      <div className="space-y-2">
        <Header icon={<StickyNote />} title="Anotação" subtitle="Instrução na arena" onClose={() => onSelect(null)} />
        <textarea
          value={n.text}
          maxLength={300}
          rows={4}
          aria-label="Texto da anotação"
          data-autofocus
          autoFocus
          onFocus={(e) => n.text === "Nova anotação" && e.currentTarget.select()}
          onChange={(e) => set((x) => ({ ...x, notes: x.notes.map((it) => (it.id === n.id ? { ...it, text: e.target.value } : it)) }))}
          className="w-full resize-y rounded-md border border-base-300 bg-base-100 px-2.5 py-1.5 text-[13px] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        <ToolButton size="xs" variant="danger" icon={<Trash2 />} onClick={() => remove("notes", n.id)}>
          Apagar
        </ToolButton>
      </div>
    );
  }

  /* -------------------------------------------------------- desenho */
  return (
    <div className="space-y-2">
      <Header icon={<Flag />} title="Marcação livre" onClose={() => onSelect(null)} />
      <ToolButton size="xs" variant="danger" icon={<Trash2 />} onClick={() => remove("drawings", selection.id)}>
        Apagar
      </ToolButton>
    </div>
  );
}

function Header({ icon, title, subtitle, onClose }: { icon: React.ReactNode; title: string; subtitle?: string; onClose: () => void }) {
  return (
    <div className="flex items-start gap-2 pb-1">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-base-200 text-base-content/70 [&>svg]:size-4">{icon}</span>
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-[14px] font-bold">{title}</h3>
        {subtitle && <p className="truncate text-[11px] text-base-content/55">{subtitle}</p>}
      </div>
      <IconButton size="xs" label="Fechar propriedades" icon={<X />} onClick={onClose} />
    </div>
  );
}

function PathDuration({ duration, max, onChange }: { duration: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-[11px] font-semibold text-base-content/60">
      Duração estimada: <span className="font-mono text-base-content">{duration.toFixed(1)} s</span>
      <input
        type="range"
        min={0.5}
        max={Math.max(max, 5)}
        step={0.5}
        value={Math.min(duration, Math.max(max, 5))}
        aria-label="Duração estimada da trajetória"
        onChange={(e) => onChange(Number(e.target.value))}
        className="range range-xs range-primary mt-1 w-full"
      />
    </label>
  );
}
