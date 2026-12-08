"use client";

import { useState } from "react";
import { Dices, Hand, PackageCheck, RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/stage/core/Button";
import { cn } from "@/components/stage/lib";
import { ChoiceGroup, LabFrame, Readout } from "@/features/leagues/obr/bug/shared/components/ui";
import { collect, confirmDelivery, makeScene, newRescue, placeInArea, release, rescueMultiplier, resetAfterFailure, type AreaColor, type Corner, type RescueState, type Victim } from "../lib/rescue";
import { SPECS, type Level } from "../lib/rules-2026";

const K = 2.6; // px por cm
const LEG = SPECS.room.areaLegCm;

const VICTIM_LABEL: Record<Victim["kind"], string> = { live: "Viva (prateada)", dead: "Morta (escura)", fake: "Imagem falsa" };
const STATUS_LABEL: Record<Victim["status"], string> = {
  floor: "no chão",
  carried: "carregada",
  placed: "na área, em contato",
  released: "liberada",
  confirmed: "resgate válido",
  rejected: "sem fator",
};

function corner(c: Corner, w: number, h: number) {
  const x = c.endsWith("W") ? 0 : w;
  const y = c.startsWith("N") ? 0 : h;
  const dx = c.endsWith("W") ? 1 : -1;
  const dy = c.startsWith("N") ? 1 : -1;
  return { pts: `${x * K},${y * K} ${(x + dx * LEG) * K},${y * K} ${x * K},${(y + dy * LEG) * K}`, cx: x + (dx * LEG) / 3, cy: y + (dy * LEG) / 3 };
}

export function RescueLab() {
  const [level, setLevel] = useState<Level>(1);
  const [size, setSize] = useState<0 | 1>(0);
  const [seed, setSeed] = useState(2026);
  const [state, setState] = useState<RescueState>(() => newRescue(makeScene(2026, 1, 0, true)));
  const [robot, setRobot] = useState<{ x: number; y: number } | null>(null);
  const s = state;
  const scene = state.scene;
  const W = scene.width;
  const H = scene.height;
  const sel = s.victims.find((v) => v.id === s.selected) ?? null;

  const commit = (next: RescueState) => setState(next);
  const restart = (nextSeed = seed, nextLevel = level, nextSize = size) => {
    setRobot(null);
    setState(newRescue(makeScene(nextSeed, nextLevel, nextSize, true)));
  };

  const entryPos = scene.entry.wall === "S" ? { x: scene.entry.at, y: H - 6 } : { x: 6, y: scene.entry.at };
  const rp = robot ?? entryPos;
  const placedOffset = (v: Victim) => s.victims.filter((x) => x.area === v.area && (x.status === "placed" || x.status === "released" || x.status === "confirmed" || x.status === "rejected")).indexOf(v) * 5;

  const posOf = (v: Victim) => {
    if (v.status === "carried") return { x: rp.x + 6, y: rp.y };
    if (v.area && v.status !== "floor") {
      const c = corner(scene.areas[v.area], W, H);
      return { x: c.cx + placedOffset(v), y: c.cy };
    }
    return { x: v.x, y: v.y };
  };

  const pick = (v: Victim) => {
    if (v.status === "floor" && v.kind !== "fake") setRobot({ x: v.x - 8, y: v.y });
    commit(collect(s, v.id));
  };
  const toArea = (area: AreaColor) => {
    if (!sel) return;
    const c = corner(scene.areas[area], W, H);
    setRobot({ x: c.cx + (scene.areas[area].endsWith("W") ? 14 : -14), y: c.cy + (scene.areas[area].startsWith("N") ? 14 : -14) });
    commit(placeInArea(s, sel.id, area));
  };

  const lastLog = s.log[s.log.length - 1];
  const entryStripe = scene.entry.wall === "S" ? { x: scene.entry.at - 12.5, y: H - 2.5, w: 25, h: 2.5 } : { x: 0, y: scene.entry.at - 12.5, w: 2.5, h: 25 };
  const exitStripe = scene.exit.wall === "N" ? { x: scene.exit.at - 12.5, y: 0, w: 25, h: 2.5 } : { x: W - 2.5, y: scene.exit.at - 12.5, w: 2.5, h: 25 };

  return (
    <LabFrame
      title="Missão de resgate"
      objective="Organize a sequência de busca, escolha o destino de cada vítima e confirme a liberação. Alterne o nível para observar a diferença de barreira."
      onReset={() => {
        setLevel(1);
        setSize(0);
        setSeed(2026);
        restart(2026, 1, 0);
      }}
      legend={`Estados explícitos, sem física de contato. Cenários sorteados com semente (atual: ${seed}). Você escolhe para aprender; na rodada, o robô decide sozinho. Manual 2026 v1.0, pp. 38–43 e 45.`}
      status={
        lastLog ? (
          <p className={cn("text-sm font-semibold", lastLog.tone === "ok" ? "text-success" : lastLog.tone === "warn" ? "text-warning" : "")} role="status">
            {lastLog.text}
          </p>
        ) : (
          <p className="text-sm text-base-content/65">Selecione uma vítima no desenho ou na lista para começar.</p>
        )
      }
      controls={
        <div className="space-y-4">
          <ChoiceGroup<Level> label="Nível" value={level} onChange={(v) => { setLevel(v); restart(seed, v, size); }} options={[{ value: 1, label: "Nível 1" }, { value: 2, label: "Nível 2" }]} />
          <ChoiceGroup<0 | 1> label="Tamanho da sala" value={size} onChange={(v) => { setSize(v); restart(seed, level, v); }} options={[{ value: 0, label: "90 × 90 cm" }, { value: 1, label: "120 × 90 cm" }]} />
          <Button tone="outline" size="sm" iconLeft={<Dices size={14} />} onClick={() => { const n = seed + 1; setSeed(n); restart(n, level, size); }}>
            Novo cenário
          </Button>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Selecionar vítima</legend>
            <ul className="space-y-1.5">
              {s.victims.map((v) => (
                <li key={v.id}>
                  <button
                    type="button"
                    aria-pressed={s.selected === v.id}
                    onClick={() => pick(v)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-tl-lg rounded-br-lg border px-2.5 py-1.5 text-left text-xs font-semibold focus-visible:outline-2 focus-visible:outline-primary",
                      s.selected === v.id ? "border-base-content bg-base-200" : "border-base-300 hover:border-primary",
                    )}
                  >
                    <span>{VICTIM_LABEL[v.kind]}</span>
                    <span className="font-mono text-[10px] text-base-content/60">{STATUS_LABEL[v.status]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </fieldset>
          <div className="grid grid-cols-2 gap-1.5">
            <Button tone="success" size="xs" disabled={sel?.status !== "carried"} onClick={() => toArea("green")}>
              Área verde
            </Button>
            <Button tone="primary" size="xs" disabled={sel?.status !== "carried"} onClick={() => toArea("red")}>
              Área vermelha
            </Button>
            <Button tone="outline" size="xs" iconLeft={<Hand size={12} />} disabled={sel?.status !== "placed"} onClick={() => sel && commit(release(s, sel.id))}>
              Liberar vítima
            </Button>
            <Button tone="ink" size="xs" iconLeft={<PackageCheck size={12} />} disabled={!(sel && (sel.status === "placed" || sel.status === "released"))} onClick={() => sel && commit(confirmDelivery(s, sel.id))}>
              Confirmar entrega
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button tone="ghost" size="xs" iconLeft={<TriangleAlert size={12} />} onClick={() => commit(resetAfterFailure(s, { x: rp.x, y: rp.y, insideRoom: true }, seed))}>
              Simular Falha de Progresso
            </Button>
            <Button tone="ghost" size="xs" iconLeft={<RotateCcw size={12} />} onClick={() => restart()}>
              Reiniciar missão
            </Button>
          </div>
          <dl>
            <Readout label="Fatores válidos" value={s.factors.length ? s.factors.map((f) => f.label).join(" · ") : "nenhum"} />
            <Readout label="Fator acumulado" value={`×${rescueMultiplier(s).toFixed(3).replace(".", ",")}`} tone="info" />
          </dl>
        </div>
      }
    >
      <div className="space-y-4">
        <svg viewBox={`-6 -6 ${W * K + 12} ${H * K + 12}`} role="img" aria-labelledby="res-t res-d" className="h-auto w-full">
          <title id="res-t">{`Sala de resgate ${W} × ${H} cm (vista superior)`}</title>
          <desc id="res-d">{`Área verde no canto ${scene.areas.green}, área vermelha no canto ${scene.areas.red}. Entrada com faixa prateada na parede ${scene.entry.wall === "S" ? "sul" : "oeste"}; saída com faixa preta na parede ${scene.exit.wall === "N" ? "norte" : "leste"}. ${s.victims.map((v) => `${VICTIM_LABEL[v.kind]}: ${STATUS_LABEL[v.status]}`).join("; ")}.`}</desc>
          <defs>
            <linearGradient id="res-silver" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#f4f4f4" />
              <stop offset="0.5" stopColor="#a9a9a9" />
              <stop offset="1" stopColor="#e2e2e2" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width={W * K} height={H * K} fill="#f3f1ea" stroke="#9a958a" strokeWidth="4" />
          {(["green", "red"] as AreaColor[]).map((a) => {
            const c = corner(scene.areas[a], W, H);
            return (
              <g key={a}>
                <polygon points={c.pts} fill={a === "green" ? "#2e9a3f" : "#d32f2f"} opacity="0.85" />
                <text
                  x={(scene.areas[a].endsWith("W") ? 3 : W - 3) * K}
                  y={(scene.areas[a].startsWith("N") ? 6 : H - 3) * K}
                  textAnchor={scene.areas[a].endsWith("W") ? "start" : "end"}
                  fontSize="9"
                  fontWeight="800"
                  fill="#fff"
                >
                  {a === "green" ? "VERDE" : "VERMELHA"}
                </text>
              </g>
            );
          })}
          <rect x={entryStripe.x * K} y={entryStripe.y * K} width={entryStripe.w * K} height={entryStripe.h * K} fill="url(#res-silver)" stroke="#888" />
          <rect x={exitStripe.x * K} y={exitStripe.y * K} width={exitStripe.w * K} height={exitStripe.h * K} fill="#141210" />
          <text x={scene.entry.wall === "S" ? entryStripe.x * K : 4 * K} y={scene.entry.wall === "S" ? (H - 5) * K : (entryStripe.y - 2) * K} fontSize="8" fill="#6b665c" fontFamily="ui-monospace, monospace">entrada (prata)</text>
          <text x={scene.exit.wall === "N" ? (exitStripe.x + 27) * K : (W - 4) * K} y={scene.exit.wall === "N" ? 7 * K : (exitStripe.y - 2) * K} textAnchor={scene.exit.wall === "N" ? "start" : "end"} fontSize="8" fill="#6b665c" fontFamily="ui-monospace, monospace">saída (preta)</text>
          {s.victims.map((v) => {
            const p = posOf(v);
            const on = s.selected === v.id;
            return (
              <g key={v.id} transform={`translate(${p.x * K} ${p.y * K})`} className="cursor-pointer" onClick={() => pick(v)}>
                {v.kind === "fake" ? (
                  <g>
                    <rect x="-9" y="-9" width="18" height="18" fill="#ffffff" stroke="#6b665c" strokeDasharray="2 2" />
                    <circle r="5" fill="#c9c9c9" />
                    <text y="16" textAnchor="middle" fontSize="7" fill="#6b665c">imagem</text>
                  </g>
                ) : (
                  <circle r={2.25 * K} fill={v.kind === "live" ? "url(#res-silver)" : "#1b1b1b"} stroke={v.status === "confirmed" ? "#4f7a2a" : v.status === "rejected" ? "#d94a2f" : "#666"} strokeWidth={v.status === "confirmed" || v.status === "rejected" ? 3 : 1} />
                )}
                {on && <circle r={2.25 * K + 5} fill="none" stroke="#fabd32" strokeWidth="2.5" />}
                {(v.status === "carried" || v.status === "placed") && <text y={-2.25 * K - 5} textAnchor="middle" fontSize="8" fill="#cf2a2a" fontWeight="800">contato</text>}
              </g>
            );
          })}
          <g transform={`translate(${rp.x * K} ${rp.y * K})`} style={{ transition: "transform 400ms" }}>
            <rect x="-14" y="-12" width="28" height="24" rx="4" fill="#cf2a2a" stroke="#141210" />
            <rect x="-6" y="-6" width="10" height="10" fill="#1e459f" />
          </g>
        </svg>
        <figure>
          <figcaption className="mb-1 font-mono text-[10px] uppercase tracking-[0.14em] text-base-content/60">Explore as áreas de resgate — vista lateral, Nível {level}</figcaption>
          <svg viewBox="0 0 320 90" role="img" aria-label={`Barreira na entrada da área: ${level === 1 ? "5 mm" : "6 cm, centro oco"}.`} className="h-auto w-full rounded-lg bg-[#fbfaf6]">
            <line x1="0" x2="320" y1="76" y2="76" stroke="#141210" strokeWidth="2" />
            <path d="M 180 76 L 320 76 L 320 74 L 180 74 Z" fill="#2e9a3f" />
            {level === 1 ? (
              <rect x="170" y="73" width="10" height="3" fill="#141210" />
            ) : (
              <g>
                <rect x="168" y="22" width="14" height="54" fill="none" stroke="#141210" strokeWidth="3" />
                <text x="190" y="40" fontSize="9" fill="#141210" fontFamily="ui-monospace, monospace">6 cm, centro oco</text>
              </g>
            )}
            {level === 1 && <text x="190" y="66" fontSize="9" fill="#141210" fontFamily="ui-monospace, monospace">barreira de 5 mm</text>}
            <circle cx="120" cy="70" r="6" fill="url(#res-silver)" stroke="#666" />
            <rect x="60" y="48" width="44" height="18" rx="3" fill="#cf2a2a" stroke="#141210" />
            <text x="8" y="16" fontSize="9" fill="#141210" fontFamily="ui-monospace, monospace">área triangular: catetos de 30 cm</text>
          </svg>
        </figure>
      </div>
    </LabFrame>
  );
}
