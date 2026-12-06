"use client";

import { useState } from "react";
import { Pause, Play, StepForward } from "lucide-react";
import { Button } from "@/components/stage/core/Button";
import { ChoiceGroup, LabFrame, RangeField, Readout } from "@/features/leagues/obr/bug/shared/components/ui";
import { useLoop } from "@/features/leagues/obr/bug/shared/hooks/useLoop";
import { evaluateBump, passageClearance, rampForces, seesawTilt } from "../lib/mechanics";
import { SPECS } from "../lib/rules-2026";

const fmt = (v: number, d = 1) => v.toFixed(d).replace(".", ",");
const INK = "#141210";

/** Animação 0…1 com play/pause/passo e reinício. */
function useScrub(seconds: number) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const { ref } = useLoop<HTMLDivElement>(playing, (dt) =>
    setT((x) => {
      const n = x + dt / seconds;
      if (n >= 1) {
        setPlaying(false);
        return 1;
      }
      return n;
    }),
  );
  const toggle = () => {
    if (!playing && t >= 1) setT(0);
    setPlaying(!playing);
  };
  const reset = () => {
    setPlaying(false);
    setT(0);
  };
  return { t, setT, playing, toggle, reset, ref };
}

type ScrubControls = { t: number; playing: boolean; toggle: () => void; setT: (f: (v: number) => number) => void };

function PlayControls({ scrub, step = true }: { scrub: ScrubControls; step?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button tone="ink" size="sm" iconLeft={scrub.playing ? <Pause size={14} /> : <Play size={14} />} aria-pressed={scrub.playing} onClick={scrub.toggle}>
        {scrub.playing ? "Pausar" : "Reproduzir"}
      </Button>
      {step && (
        <Button tone="outline" size="sm" iconLeft={<StepForward size={14} />} disabled={scrub.playing || scrub.t >= 1} onClick={() => scrub.setT((v) => Math.min(1, v + 0.1))}>
          Passo a passo
        </Button>
      )}
    </div>
  );
}

/* ================================================================ LOMBADA */

const BUMP0 = { bump: 0.8, wheel: 5, clearance: 0.6, sensors: true };

export function BumpLab() {
  const [s, setS] = useState(BUMP0);
  const { t: st, setT, playing, toggle, reset: resetScrub, ref: scrubRef } = useScrub(3);
  const controls: ScrubControls = { t: st, setT, playing, toggle };
  const r = evaluateBump({ bumpCm: s.bump, wheelDiameterCm: s.wheel, clearanceCm: s.clearance });
  const K = 10; // px/cm
  const ground = 120;
  const base = 12; // cm entre eixos
  const xRobot = 40 + st * 190; // px
  const bumpX = 230; // px (centro da lombada)
  const bumpW = 4 * K;
  const heightAt = (px: number) => {
    const dx = Math.abs(px - bumpX);
    return dx > bumpW / 2 ? 0 : r.bumpCm * K * Math.cos((dx / (bumpW / 2)) * (Math.PI / 2));
  };
  const rearX = xRobot;
  const frontX = xRobot + base * K;
  const rWheel = (s.wheel / 2) * K;
  const yRear = ground - heightAt(rearX) - rWheel;
  const yFront = ground - heightAt(frontX) - rWheel;
  const ang = (Math.atan2(yFront - yRear, frontX - rearX) * 180) / Math.PI;
  const verdictLabel = r.verdict === "contact" ? "Contato geométrico possível" : r.verdict === "variable" ? "Distância variável do sensor" : "Sem interferência geométrica no modelo";

  return (
    <LabFrame
      title="Seu robô consegue passar?"
      objective="Altere a altura do detrito, o diâmetro das rodas e a altura livre do chassi. Observe a representação lateral e identifique possíveis regiões de contato."
      onReset={() => {
        setS(BUMP0);
        resetScrub();
      }}
      legend="Avaliação ilustrativa; torque, tração, flexão e geometria real podem alterar o resultado."
      status={<p className="text-sm font-semibold" aria-live="polite">{verdictLabel}{r.wheelBlocked ? " — a lombada é maior que o raio da roda." : ""}</p>}
      controls={
        <div ref={scrubRef} className="space-y-4">
          <RangeField label="Altura da lombada (0–1 cm)" value={s.bump} min={0} max={SPECS.bump.maxHeightCm} step={0.1} onChange={(v) => setS({ ...s, bump: v })} format={(v) => `${fmt(v)} cm`} />
          <RangeField label="Diâmetro da roda" value={s.wheel} min={2} max={9} step={0.5} onChange={(v) => setS({ ...s, wheel: v })} format={(v) => `${fmt(v)} cm`} tone="secondary" />
          <RangeField label="Vão livre" value={s.clearance} min={0.2} max={3} step={0.1} onChange={(v) => setS({ ...s, clearance: v })} format={(v) => `${fmt(v)} cm`} tone="accent" />
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
            Mostrar sensores
            <input type="checkbox" className="toggle toggle-sm toggle-primary" checked={s.sensors} onChange={(e) => setS({ ...s, sensors: e.target.checked })} />
          </label>
          <PlayControls scrub={controls} step={false} />
          <dl>
            <Readout label="Contato do chassi" value={r.chassisContact ? "possível" : "não no modelo"} tone={r.chassisContact ? "bad" : "ok"} />
            <Readout label="Sensor–piso" value={`${fmt(r.sensorRange[0])} a ${fmt(r.sensorRange[1])} cm`} tone="info" />
          </dl>
        </div>
      }
    >
      <svg viewBox="0 0 420 140" role="img" aria-labelledby="bump-t bump-d" className="h-auto w-full rounded-xl bg-[#fbfaf6]">
        <title id="bump-t">Robô passando por uma lombada (vista lateral)</title>
        <desc id="bump-d">{`Lombada de ${fmt(r.bumpCm)} cm, roda de ${fmt(s.wheel)} cm, vão livre de ${fmt(s.clearance)} cm. ${verdictLabel}.`}</desc>
        <line x1="0" x2="400" y1={ground} y2={ground} stroke={INK} strokeWidth="2" />
        <path d={`M ${bumpX - bumpW / 2} ${ground} Q ${bumpX} ${ground - r.bumpCm * K * 2} ${bumpX + bumpW / 2} ${ground} Z`} fill="#ffffff" stroke={INK} />
        <g transform={`translate(${rearX} ${yRear}) rotate(${ang})`}>
          {/* chassi: parte de baixo à altura do vão livre */}
          <rect x={-rWheel * 0.6} y={rWheel - s.clearance * K - 30} width={base * K + rWheel * 1.2} height={30} rx="4" fill={r.chassisContact ? "#d94a2f" : "#cf2a2a"} stroke={INK} />
          {s.sensors && <rect x={base * K + rWheel * 0.6 - 4} y={rWheel - s.clearance * K - 2} width="6" height="6" fill="#fabd32" stroke={INK} />}
          <circle cx="0" cy="0" r={rWheel} fill="#3d3a36" stroke={INK} />
          <circle cx={base * K} cy="0" r={rWheel} fill="#3d3a36" stroke={INK} />
        </g>
      </svg>
    </LabFrame>
  );
}

/* ================================================================== RAMPA */

const RAMP0 = { angle: 20, mass: 1.2, mu: 0.6, forces: true, dir: "up" as "up" | "down" };

export function RampLab() {
  const [s, setS] = useState(RAMP0);
  const r = rampForces(s.angle, s.mass, s.mu);
  const a = (s.angle * Math.PI) / 180;
  const L = 260;
  const x0 = 50;
  const y0 = 170;
  const x1 = x0 + L * Math.cos(a);
  const y1 = y0 - L * Math.sin(a);
  const t = 0.55;
  const cx = x0 + (x1 - x0) * t;
  const cy = y0 + (y1 - y0) * t;
  const scale = 70 / Math.max(0.1, s.mass * 9.81); // o peso sempre com 70 px; componentes proporcionais
  const along = s.dir === "up" ? 1 : -1;

  return (
    <LabFrame
      title="Bancada de inclinação"
      objective="Modifique o ângulo, a massa e a aderência estimada. Observe as componentes do peso e compare o esforço idealizado necessário para subir."
      onReset={() => setS(RAMP0)}
      legend="Não é uma previsão do torque ou da capacidade de subida do seu robô; parte da carga pode estar fora das rodas motrizes. F∥ = m·g·sen(θ), N = m·g·cos(θ), limite idealizado μ·N, com g = 9,81 m/s²."
      status={
        <p className="text-sm font-semibold" aria-live="polite">
          {r.holds ? "No modelo, o atrito idealizado consegue equilibrar a componente paralela." : "No modelo, a componente paralela supera o limite idealizado de atrito: as rodas tendem a patinar."}
          {!r.withinRule && <span className="block text-warning">Acima de 25° ± 1°: fora do limite do manual (p. 31).</span>}
        </p>
      }
      controls={
        <div className="space-y-4">
          <RangeField label="Inclinação (°)" value={s.angle} min={0} max={30} step={1} onChange={(v) => setS({ ...s, angle: v })} format={(v) => `${v}°`} />
          <RangeField label="Massa (kg)" value={s.mass} min={0.3} max={3} step={0.1} onChange={(v) => setS({ ...s, mass: v })} format={(v) => `${fmt(v)} kg`} tone="secondary" />
          <RangeField label="Coeficiente de atrito estimado" value={s.mu} min={0.1} max={1.2} step={0.05} onChange={(v) => setS({ ...s, mu: v })} format={(v) => fmt(v, 2)} tone="accent" />
          <ChoiceGroup<"up" | "down"> label="Sentido" value={s.dir} onChange={(v) => setS({ ...s, dir: v })} options={[{ value: "up", label: "Subida" }, { value: "down", label: "Descida" }]} />
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
            Mostrar forças
            <input type="checkbox" className="toggle toggle-sm toggle-primary" checked={s.forces} onChange={(e) => setS({ ...s, forces: e.target.checked })} />
          </label>
          <dl>
            <Readout label="Componente paralela do peso" value={`${fmt(r.parallelN, 2)} N`} />
            <Readout label="Normal estimada" value={`${fmt(r.normalN, 2)} N`} />
            <Readout label="Limite idealizado de atrito" value={`${fmt(r.frictionLimitN, 2)} N`} tone={r.holds ? "ok" : "bad"} />
          </dl>
        </div>
      }
    >
      <svg viewBox="0 0 360 200" role="img" aria-labelledby="ramp-t ramp-d" className="h-auto w-full rounded-xl bg-[#fbfaf6]">
        <title id="ramp-t">Robô numa rampa (vista lateral)</title>
        <desc id="ramp-d">{`Rampa de ${s.angle}°, massa ${fmt(s.mass)} kg, atrito ${fmt(s.mu, 2)}. Paralela ${fmt(r.parallelN, 2)} N; normal ${fmt(r.normalN, 2)} N; limite de atrito ${fmt(r.frictionLimitN, 2)} N.`}</desc>
        <path d={`M ${x0} ${y0} L ${x1} ${y1} L ${x1} ${y0} Z`} fill="#e9e6dd" stroke={INK} />
        <text x={x0 + 34} y={y0 - 6} fontSize="10" fill={INK} fontFamily="ui-monospace, monospace">{`${s.angle}°`}</text>
        <g transform={`translate(${cx} ${cy}) rotate(${-s.angle})`}>
          <rect x="-26" y="-24" width="52" height="18" rx="3" fill="#cf2a2a" stroke={INK} />
          <circle cx="-16" cy="-5" r="5" fill="#3d3a36" />
          <circle cx="16" cy="-5" r="5" fill="#3d3a36" />
          <path d={`M ${along * 30} -15 l ${along * 10} 0 m ${-along * 4} -4 l ${along * 4} 4 l ${-along * 4} 4`} stroke="#1e459f" strokeWidth="2" fill="none" />
        </g>
        {s.forces && (
          <g strokeWidth="2.2" fill="none">
            {/* peso */}
            <line x1={cx} y1={cy - 14} x2={cx} y2={cy - 14 + s.mass * 9.81 * scale} stroke={INK} />
            {/* paralela (rampa abaixo) */}
            <line x1={cx} y1={cy - 14} x2={cx - r.parallelN * scale * Math.cos(a)} y2={cy - 14 + r.parallelN * scale * Math.sin(a)} stroke="#d94a2f" />
            {/* normal */}
            <line x1={cx} y1={cy - 14} x2={cx - r.normalN * scale * Math.sin(a)} y2={cy - 14 - r.normalN * scale * Math.cos(a)} stroke="#1e459f" />
            <text x={cx + 4} y={cy - 14 + s.mass * 9.81 * scale} fontSize="9" fill={INK} stroke="none">m·g</text>
            <text x={cx - r.parallelN * scale * Math.cos(a) - 4} y={cy - 6 + r.parallelN * scale * Math.sin(a)} fontSize="9" fill="#d94a2f" stroke="none" textAnchor="end">F∥</text>
            <text x={cx - r.normalN * scale * Math.sin(a) - 4} y={cy - 18 - r.normalN * scale * Math.cos(a)} fontSize="9" fill="#1e459f" stroke="none" textAnchor="end">N</text>
          </g>
        )}
      </svg>
    </LabFrame>
  );
}

/* =============================================================== GANGORRA */

const SEE0 = { pos: -0.8, com: 0, pivot: true };

export function SeesawLab() {
  const [s, setS] = useState(SEE0);
  const { t: st, setT, playing, toggle, reset: resetScrub, ref: scrubRef } = useScrub(4);
  const controls: ScrubControls = { t: st, setT, playing, toggle };
  const pos = st > 0 ? -0.9 + st * 1.8 : s.pos;
  const tilt = seesawTilt(pos, s.com);
  const half = 130;
  const cx = 180;
  const cy = 120;

  return (
    <LabFrame
      title="Equilíbrio em movimento"
      objective="Mova a posição do robô ao longo da plataforma e compare a posição do centro de massa em relação ao pivô. Reproduza uma travessia ilustrativa."
      onReset={() => {
        setS(SEE0);
        resetScrub();
      }}
      legend="Representação qualitativa do equilíbrio; não calcula a dinâmica real da plataforma nem o movimento de um robô específico. Inclinação aproximada do manual: 20° ± 2°."
      status={
        <p className="text-sm font-semibold" aria-live="polite">
          {tilt.side === "level" ? "Centro de massa sobre o pivô: a plataforma está na transição." : `Centro de massa ${tilt.side === "left" ? "antes" : "depois"} do pivô: a plataforma pende para ${tilt.side === "left" ? "o lado de entrada" : "o lado de saída"}.`}
        </p>
      }
      controls={
        <div ref={scrubRef} className="space-y-4">
          <RangeField label="Posição do robô" value={Math.round(pos * 100) / 100} min={-0.9} max={0.9} step={0.05} onChange={(v) => { resetScrub(); setS({ ...s, pos: v }); }} format={(v) => (v < 0 ? `${fmt(-v * 100, 0)}% antes do pivô` : v > 0 ? `${fmt(v * 100, 0)}% depois do pivô` : "sobre o pivô")} />
          <RangeField label="Centro de massa relativo" value={s.com} min={-0.3} max={0.3} step={0.05} onChange={(v) => setS({ ...s, com: v })} format={(v) => (v === 0 ? "no meio do robô" : v > 0 ? "mais à frente" : "mais atrás")} tone="secondary" hint="Bateria alta ou estrutura comprida mudam onde fica o centro de massa." />
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
            Mostrar pivô
            <input type="checkbox" className="toggle toggle-sm toggle-primary" checked={s.pivot} onChange={(e) => setS({ ...s, pivot: e.target.checked })} />
          </label>
          <PlayControls scrub={controls} />
          <dl>
            <Readout label="Inclinação ilustrativa" value={`${fmt(Math.abs(tilt.angleDeg), 0)}°`} />
          </dl>
        </div>
      }
    >
      <svg viewBox="0 0 360 200" role="img" aria-labelledby="see-t see-d" className="h-auto w-full rounded-xl bg-[#fbfaf6]">
        <title id="see-t">Gangorra (vista lateral)</title>
        <desc id="see-d">{`Robô a ${fmt(pos * 100, 0)}% da meia-plataforma; centro de massa em ${fmt(tilt.com * 100, 0)}%. Inclinação ${fmt(tilt.angleDeg, 0)}°.`}</desc>
        <line x1="0" x2="360" y1="180" y2="180" stroke={INK} strokeWidth="2" />
        <path d={`M ${cx - 16} 180 L ${cx} ${cy + 4} L ${cx + 16} 180 Z`} fill={s.pivot ? "#1e459f" : "#b9b3a6"} />
        <g transform={`rotate(${tilt.angleDeg} ${cx} ${cy})`} style={{ transition: "transform 200ms" }}>
          <rect x={cx - half} y={cy - 4} width={half * 2} height={8} fill="#e9e6dd" stroke={INK} />
          <line x1={cx - half} x2={cx + half} y1={cy - 4} y2={cy - 4} stroke={INK} strokeWidth="2" />
          <g transform={`translate(${cx + pos * half} ${cy - 4})`}>
            <rect x="-24" y="-20" width="48" height="14" rx="3" fill="#cf2a2a" stroke={INK} />
            <circle cx="-14" cy="-5" r="5" fill="#3d3a36" />
            <circle cx="14" cy="-5" r="5" fill="#3d3a36" />
            <circle cx={s.com * half} cy="-13" r="4" fill="#fabd32" stroke={INK} />
          </g>
        </g>
        <text x="8" y="16" fontSize="10" fill={INK} fontFamily="ui-monospace, monospace">● centro de massa</text>
      </svg>
    </LabFrame>
  );
}

/* =============================================================== PASSAGEM */

const PASS0 = { rw: 20, rh: 18, ow: 25, oh: 25, margin: true };

export function ClearanceLab() {
  const [s, setS] = useState(PASS0);
  const r = passageClearance(s.rw, s.rh, s.ow, s.oh);
  const K = 6;
  const gx = 180;
  const gy = 190;

  return (
    <LabFrame
      title="Gabarito de passagem"
      objective="Compare a largura e a altura externas do robô com a abertura. Observe a margem geométrica de cada lado."
      onReset={() => setS(PASS0)}
      legend="Gabarito apenas geométrico, incluindo protuberâncias (alça, sensores, garras). A abertura oficial tem pelo menos 25 × 25 cm; isso não é um tamanho máximo legal do robô."
      status={
        <p className="text-sm font-semibold" aria-live="polite">
          {r.fits
            ? "Dimensões inferiores indicam possibilidade geométrica, não garantia de travessia: desalinhamento, inclinação e partes móveis podem interferir."
            : "Dimensões superiores à abertura impedem a passagem nesse modelo."}
          {r.openingBelowRule && <span className="block text-warning">Abertura menor que o mínimo do manual (25 × 25 cm).</span>}
        </p>
      }
      controls={
        <div className="space-y-4">
          <RangeField label="Largura do robô" value={s.rw} min={10} max={32} step={0.5} onChange={(v) => setS({ ...s, rw: v })} format={(v) => `${fmt(v)} cm`} />
          <RangeField label="Altura do robô" value={s.rh} min={8} max={32} step={0.5} onChange={(v) => setS({ ...s, rh: v })} format={(v) => `${fmt(v)} cm`} />
          <RangeField label="Largura da abertura" value={s.ow} min={20} max={32} step={0.5} onChange={(v) => setS({ ...s, ow: v })} format={(v) => `${fmt(v)} cm`} tone="secondary" />
          <RangeField label="Altura da abertura" value={s.oh} min={20} max={32} step={0.5} onChange={(v) => setS({ ...s, oh: v })} format={(v) => `${fmt(v)} cm`} tone="secondary" />
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
            Mostrar margem
            <input type="checkbox" className="toggle toggle-sm toggle-primary" checked={s.margin} onChange={(e) => setS({ ...s, margin: e.target.checked })} />
          </label>
          <dl>
            <Readout label="Margem de cada lado" value={`${fmt(r.marginSideCm)} cm`} tone={r.marginSideCm > 0 ? "ok" : "bad"} />
            <Readout label="Margem acima" value={`${fmt(r.marginTopCm)} cm`} tone={r.marginTopCm > 0 ? "ok" : "bad"} />
          </dl>
        </div>
      }
    >
      <svg viewBox="0 0 360 210" role="img" aria-labelledby="pass-t pass-d" className="h-auto w-full rounded-xl bg-[#fbfaf6]">
        <title id="pass-t">Passagem vista de frente</title>
        <desc id="pass-d">{`Robô de ${fmt(s.rw)} × ${fmt(s.rh)} cm diante de abertura de ${fmt(s.ow)} × ${fmt(s.oh)} cm. ${r.fits ? "Cabe no modelo geométrico." : "Não cabe no modelo geométrico."}`}</desc>
        <line x1="0" x2="360" y1={gy} y2={gy} stroke={INK} strokeWidth="2" />
        {/* três peças de madeira laranja */}
        <rect x={gx - (s.ow / 2) * K - 18} y={gy - s.oh * K - 14} width={s.ow * K + 36} height="14" fill="#f08a24" stroke="#8a4a10" />
        <rect x={gx - (s.ow / 2) * K - 18} y={gy - s.oh * K} width="18" height={s.oh * K} fill="#f08a24" stroke="#8a4a10" />
        <rect x={gx + (s.ow / 2) * K} y={gy - s.oh * K} width="18" height={s.oh * K} fill="#f08a24" stroke="#8a4a10" />
        <rect x={gx - (s.rw / 2) * K} y={gy - s.rh * K} width={s.rw * K} height={s.rh * K} rx="6" fill={r.fits ? "#cf2a2a" : "#d94a2f"} fillOpacity="0.85" stroke={INK} />
        {s.margin && (
          <g fontFamily="ui-monospace, monospace" fontSize="9" fill="#1e459f">
            <text x={gx - (s.rw / 2) * K - 4} y={gy - s.rh * K / 2} textAnchor="end">{fmt(r.marginSideCm)}</text>
            <text x={gx + (s.rw / 2) * K + 4} y={gy - s.rh * K / 2}>{fmt(r.marginSideCm)}</text>
            <text x={gx + 4} y={gy - s.rh * K - 4}>{fmt(r.marginTopCm)} cm</text>
          </g>
        )}
      </svg>
    </LabFrame>
  );
}
