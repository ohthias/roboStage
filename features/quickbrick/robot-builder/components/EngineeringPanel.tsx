"use client";

import { useMemo, useState } from "react";
import { ToolButton, ToolEmpty, ToolTabs } from "@robostage/stageui";
import { ToolRange } from "@/components/kit";
import { balance, balanceFix, lift, SAFE_MARGIN, screws, SIDES, weights, type Balance, type Side } from "@/features/quickbrick/shared/lib/robot-core/engineering";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { MAX_SLOPE } from "@/features/quickbrick/shared/lib/robot-core/slope";

const mm = (v: number) => `${Math.round(v)} mm`;
const n1 = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
type Tab = "balance" | "lift" | "weight" | "screws";

/** Contas do robô real: equilíbrio, garra, peso e parafusos. */
export default function EngineeringPanel({ robot, commit, onSelect }: { robot: RobotSpec; commit: (r: RobotSpec) => void; onSelect: (id: string | null) => void }) {
  const [tab, setTab] = useState<Tab>("balance");
  return (
    <div className="flex min-h-0 flex-col">
      <ToolTabs<Tab>
        label="Engenharia"
        className="px-2"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "balance", label: "Equilíbrio" },
          { value: "lift", label: "Garra" },
          { value: "weight", label: "Peso" },
          { value: "screws", label: "Parafusos" },
        ]}
      />
      <div className="min-h-0 flex-1 overflow-auto p-3 text-sm">
        {tab === "balance" && <BalanceTab robot={robot} commit={commit} onSelect={onSelect} />}
        {tab === "lift" && <LiftTab robot={robot} />}
        {tab === "weight" && <WeightTab robot={robot} onSelect={onSelect} />}
        {tab === "screws" && <ScrewsTab robot={robot} />}
      </div>
    </div>
  );
}

const TIP: Record<Side, string> = { back: "Subindo", front: "Descendo", left: "Inclinado para a esquerda", right: "Inclinado para a direita" };
const TOWARD: Record<Side, string> = { front: "para a frente", back: "para trás", left: "para a esquerda", right: "para a direita" };

function BalanceTab({ robot, commit, onSelect }: { robot: RobotSpec; commit: (r: RobotSpec) => void; onSelect: (id: string | null) => void }) {
  const b = useMemo(() => balance(robot), [robot]);
  const fix = useMemo(() => balanceFix(robot), [robot]);
  if (!b) return <ToolEmpty title="Falta apoio" description="Com menos de três pontos no chão o robô não fica em pé. Adicione uma roda boba ou mais rodas." />;
  const gap = b.margin[b.worst];
  const title = gap <= 0 ? `Tomba ${TOWARD[b.worst]}` : gap < SAFE_MARGIN ? `Só ${mm(gap)} de folga` : `${mm(gap)} de folga`;
  return (
    <div className="flex flex-col gap-4">
      <div role="status">
        <p className={`text-2xl font-black tracking-tight ${gap <= 0 ? "text-error" : gap < SAFE_MARGIN ? "text-warning" : "text-success"}`}>{title}</p>
        <p className="mt-1 leading-relaxed text-base-content/70">{gap < SAFE_MARGIN ? `O peso cai perto da borda do apoio. O robô vira ${TOWARD[b.worst]} com facilidade.` : "O peso cai bem dentro do apoio das rodas."}</p>
      </div>
      <Support b={b} />
      {fix && (
        <div className="rounded-md border border-base-300 p-3">
          <p className="leading-relaxed">
            Leve <b>{fix.part.name || fix.def.name}</b> {`${mm(Math.abs(fix.dy))} ${fix.dy > 0 ? "para a frente" : "para trás"}: a folga passa de ${mm(SAFE_MARGIN)} na frente e atrás.`}
          </p>
          <ToolButton
            size="sm"
            className="mt-2"
            onClick={() => {
              commit({ ...robot, parts: fix.parts });
              onSelect(fix.part.id);
            }}
          >
            Mover a peça
          </ToolButton>
        </div>
      )}
      <section>
        <h3 className="mb-1 font-bold">Inclinação em que ele tomba</h3>
        <dl>
          {(["back", "front", "left", "right"] as Side[]).map((s) => (
            <Line key={s} name={TIP[s]} value={`${Math.round(b.tips[s])}°`} bad={(s === "back" || s === "front") && b.tips[s] <= MAX_SLOPE} />
          ))}
          <Line name="Freada máxima sem empinar" value={`${n1(b.brake)} m/s²`} />
          <Line name="Altura do centro de massa" value={mm(b.com.z)} />
        </dl>
        <p className="mt-2 text-xs leading-relaxed text-base-content/60">{`A rampa do manual vai até ${MAX_SLOPE}°. Conta parada, sem o embalo do robô: deixe folga.`}</p>
      </section>
    </div>
  );
}

const Line = ({ name, value, bad }: { name: string; value: string; bad?: boolean }) => (
  <div className="flex justify-between gap-3 border-b border-base-300/70 py-1.5 last:border-0">
    <dt>{name}</dt>
    <dd className={`font-semibold tabular-nums ${bad ? "text-error" : ""}`}>{value}</dd>
  </div>
);

/** visto de cima: onde o robô se apoia e onde cai o peso */
function Support({ b }: { b: Balance }) {
  const xs = [...b.hull.map((p) => p.x), b.com.x];
  const ys = [...b.hull.map((p) => p.y), b.com.y];
  const pad = 26;
  const [x0, x1, y0, y1] = [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...ys) - pad, Math.max(...ys) + pad];
  const gap = b.margin[b.worst];
  const end = { x: b.com.x + (b.worst === "right" ? gap : b.worst === "left" ? -gap : 0), y: b.com.y + (b.worst === "front" ? gap : b.worst === "back" ? -gap : 0) };
  const tone = gap < SAFE_MARGIN ? "text-warning" : "text-success";
  return (
    <figure>
      <svg viewBox={`${x0} ${-y1} ${x1 - x0} ${y1 - y0}`} className="max-h-52 w-full" role="img" aria-label={`Apoio visto de cima. Folga: ${SIDES.map((s) => `${mm(b.margin[s])} ${TOWARD[s]}`).join(", ")}.`}>
        <polygon points={b.hull.map((p) => `${p.x},${-p.y}`).join(" ")} className={`${tone} fill-current stroke-current`} fillOpacity={0.14} strokeWidth={1.6} strokeLinejoin="round" />
        {b.hull.map((p, i) => (
          <circle key={i} cx={p.x} cy={-p.y} r={3.4} className="fill-base-content" />
        ))}
        <line x1={b.com.x} y1={-b.com.y} x2={end.x} y2={-end.y} className="stroke-base-content" strokeWidth={1.4} strokeDasharray="3 2.4" />
        <g transform={`translate(${b.com.x} ${-b.com.y})`}>
          <circle r={7} className="fill-base-100 stroke-base-content" strokeWidth={1.6} />
          <path d="M0 0V-7A7 7 0 0 1 7 0ZM0 0V7A7 7 0 0 1 -7 0Z" className="fill-base-content" />
        </g>
      </svg>
      <figcaption className="mt-1 text-center text-xs text-base-content/60">Visto de cima, frente para o alto. O alvo é o centro de massa.</figcaption>
    </figure>
  );
}

function LiftTab({ robot }: { robot: RobotSpec }) {
  const [grams, setGrams] = useState(80);
  const l = lift(robot, grams);
  if (!l) return <ToolEmpty title="Sem garra para calcular" description="Adicione uma garra ou pá em Garras e atuadores. No LEGO, ela também precisa de um motor." />;
  const level = l.use > 1 ? "text-error" : l.use > 0.5 ? "text-warning" : "text-success";
  return (
    <div className="flex flex-col gap-4">
      <div role="status">
        <p className={`text-2xl font-black tracking-tight ${level}`}>{l.use > 1 ? "Não levanta" : l.use > 0.5 ? "Levanta no esforço" : "Levanta com folga"}</p>
        <p className="mt-1 leading-relaxed text-base-content/70">{`Pede ${Math.round(l.use * 100)}% da força de ${l.motor}. Até metade, ele trabalha sem esquentar.`}</p>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="flex justify-between">
          Peso da carga <b className="tabular-nums">{`${grams} g`}</b>
        </span>
        <ToolRange min={10} max={400} step={10} value={grams} aria-valuetext={`${grams} gramas`} onChange={(e) => setGrams(Number(e.target.value))} />
      </label>
      <div className="relative h-3 bg-base-300/70" aria-hidden>
        <div className={`h-full bg-current ${level}`} style={{ width: `${Math.min(100, l.use * 100)}%` }} />
        <span className="absolute -inset-y-1 left-1/2 w-0.5 bg-base-content" />
      </div>
      <dl>
        <Line name="Força pedida" value={`${n1(l.need)} N·cm`} />
        <Line name="Força do motor travado" value={`${n1(l.stall)} N·cm`} />
        <Line name="Carga recomendada" value={`até ${l.safeGrams} g`} />
      </dl>
      <p className="text-xs leading-relaxed text-base-content/60">Pior caso: garra esticada na horizontal, com a carga na ponta e sem engrenagens. Pese a vítima do seu evento.</p>
    </div>
  );
}

function WeightTab({ robot, onSelect }: { robot: RobotSpec; onSelect: (id: string) => void }) {
  const list = weights(robot);
  const top = list[0]?.grams || 1;
  return (
    <>
      <p className="mb-2 text-2xl font-black tracking-tight">{`${Math.round(robot.mass)} g`}</p>
      <ul>
        {list.map((w) => (
          <li key={w.ref}>
            <button type="button" className="block w-full py-1.5 text-left hover:bg-base-200 focus-visible:outline-2 focus-visible:outline-primary" onClick={() => onSelect(robot.parts.find((p) => p.ref === w.ref)!.id)}>
              <span className="flex justify-between gap-2">
                <span className="truncate">{`${w.n > 1 ? `${w.n}× ` : ""}${w.name}`}</span>
                <span className="shrink-0 tabular-nums">{`${n1(w.grams)} g`}</span>
              </span>
              <span className="mt-1 block h-1.5 bg-base-300/70" aria-hidden>
                <span className="block h-full bg-primary" style={{ width: `${(w.grams / top) * 100}%` }} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs leading-relaxed text-base-content/60">Sem cabos nem parafusos. Peso baixo e perto das rodas com motor ajuda a subir a rampa.</p>
    </>
  );
}

function ScrewsTab({ robot }: { robot: RobotSpec }) {
  const list = screws(robot);
  if (!list.length) return <ToolEmpty title="Nenhum parafuso" description="No LEGO, os pinos e eixos já são peças da montagem. Em robôs de chapa, os parafusos aparecem aqui." />;
  return (
    <>
      <ul>
        {list.map((s) => (
          <li key={s.size} className="border-b border-base-300/70 py-2 last:border-0">
            <span className="flex justify-between gap-2 font-semibold">
              <span>{`Parafuso ${s.size}`}</span>
              <span className="tabular-nums">{`${s.screws}×`}</span>
            </span>
            <span className="block text-xs leading-relaxed text-base-content/65">{`${s.nuts ? `Com ${s.nuts} porcas. ` : ""}${s.where}.`}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs leading-relaxed text-base-content/60">Estimativa para chapa de 3 mm. A lista de peças e a planilha também trazem estes parafusos. Confira a furação da sua peça antes de comprar.</p>
    </>
  );
}
