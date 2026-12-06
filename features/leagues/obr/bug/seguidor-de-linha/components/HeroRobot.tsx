"use client";

import { useCallback, useEffect, useRef } from "react";
import { Pause, Play } from "lucide-react";
import { useAutoplay, useLoop } from "@/features/leagues/obr/bug/shared/hooks/useLoop";

const TRACK =
  "M 90 300 C 40 300 40 210 90 190 C 140 170 150 110 200 90 C 260 66 330 70 370 110 C 410 150 440 220 400 270 C 360 320 300 290 260 300 C 220 310 150 300 90 300 Z";

const SENSORS = [-12, -6, 0, 6, 12];
const LINE_HALF = 5;

/**
 * Ilustração do hero: robô Arduino visto de cima percorrendo a pista.
 * Não é simulação física — o desvio lateral é um "balanço" senoidal para
 * mostrar os sensores e a correção. Atualiza o DOM por ref (sem re-render).
 */
export function HeroRobot() {
  const [playing, setPlaying] = useAutoplay(true);
  const pathRef = useRef<SVGPathElement>(null);
  const robotRef = useRef<SVGGElement>(null);
  const sensorRefs = useRef<(SVGCircleElement | null)[]>([]);
  const arrowRef = useRef<SVGPathElement>(null);
  const state = useRef({ s: 0, t: 0 });

  const draw = useCallback(() => {
    const path = pathRef.current;
    const robot = robotRef.current;
    if (!path || !robot) return;
    const L = path.getTotalLength();
    const s = ((state.current.s % L) + L) % L;
    const p = path.getPointAtLength(s);
    const a = path.getPointAtLength((s + 2) % L);
    const b = path.getPointAtLength((s - 2 + L) % L);
    const angle = Math.atan2(a.y - b.y, a.x - b.x);
    const offset = 7 * Math.sin(state.current.t * 1.7);
    // normal à direita (SVG: y para baixo)
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    const x = p.x + nx * offset;
    const y = p.y + ny * offset;
    robot.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${((angle * 180) / Math.PI).toFixed(2)})`);
    // linha está em -offset no referencial do robô (lateral positiva = direita)
    SENSORS.forEach((lat, i) => {
      const on = Math.abs(lat * 1.4 + offset) <= LINE_HALF + 2;
      const el = sensorRefs.current[i];
      if (el) {
        el.setAttribute("fill", on ? "#fabd32" : "#3d3a36");
        el.setAttribute("data-on", on ? "1" : "0");
      }
    });
    if (arrowRef.current) {
      const dir = offset > 1.5 ? -1 : offset < -1.5 ? 1 : 0;
      arrowRef.current.setAttribute("opacity", dir === 0 ? "0" : "1");
      arrowRef.current.setAttribute("transform", `scale(1 ${dir === 1 ? -1 : 1})`);
    }
  }, []);

  useEffect(() => {
    state.current.s = 60;
    draw();
  }, [draw]);

  const { ref } = useLoop<HTMLDivElement>(playing, (dt) => {
    state.current.s += dt * 55;
    state.current.t += dt;
    draw();
  });

  return (
    <div ref={ref} className="relative">
      <svg viewBox="0 0 480 380" role="img" aria-labelledby="bug-hero-title bug-hero-desc" className="h-auto w-full">
        <title id="bug-hero-title">Robô seguidor de linha visto de cima</title>
        <desc id="bug-hero-desc">
          Um robô com placa Arduino, driver de motores, duas rodas e cinco sensores percorre uma pista preta sobre fundo branco. Os sensores
          que estão sobre a linha acendem e uma seta indica a correção.
        </desc>
        <defs>
          <pattern id="bug-hero-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#000" strokeOpacity="0.06" strokeWidth="1" />
          </pattern>
        </defs>
        {/* superfície sempre branca, também no tema escuro */}
        <rect x="10" y="20" width="460" height="340" rx="18" fill="#fbfaf6" stroke="#1b150f" strokeOpacity="0.2" />
        <rect x="10" y="20" width="460" height="340" rx="18" fill="url(#bug-hero-grid)" />
        <path ref={pathRef} d={TRACK} fill="none" stroke="#111" strokeWidth={LINE_HALF * 2} strokeLinejoin="round" />
        {/* etiquetas técnicas */}
        <g fontFamily="ui-monospace, monospace" fontSize="10" fill="#1b150f">
          <text x="24" y="44" opacity="0.55">PISTA · LINHA 1–2 cm</text>
          <text x="330" y="346" opacity="0.55">vista superior</text>
        </g>

        <g ref={robotRef}>
          <g transform="scale(1.4)">
          {/* rodas */}
          <rect x="-16" y="-27" width="22" height="8" rx="2" fill="#1b150f" />
          <rect x="-16" y="19" width="22" height="8" rx="2" fill="#1b150f" />
          {/* chassi */}
          <rect x="-24" y="-19" width="44" height="38" rx="6" fill="#cf2a2a" stroke="#1b150f" strokeWidth="1.5" />
          {/* placa Arduino */}
          <rect x="-19" y="-13" width="24" height="18" rx="2" fill="#1e459f" />
          <rect x="-17" y="-11" width="6" height="4" fill="#d9d9d9" />
          <circle cx="1" cy="-2" r="1.4" fill="#fabd32" />
          {/* driver */}
          <rect x="-19" y="7" width="12" height="8" rx="1" fill="#4f7a2a" />
          {/* bateria */}
          <rect x="-6" y="7" width="12" height="8" rx="1" fill="#e9e6dd" stroke="#1b150f" strokeWidth="0.6" />
          {/* barra de sensores */}
          <rect x="20" y="-16" width="6" height="32" rx="2" fill="#1b150f" />
          {SENSORS.map((lat, i) => (
            <circle
              key={lat}
              ref={(el) => {
                sensorRefs.current[i] = el;
              }}
              cx="23"
              cy={lat}
              r="2.3"
              fill="#3d3a36"
            />
          ))}
          {/* seta de correção (vira para o lado da linha) */}
          <path ref={arrowRef} d="M 34 0 q 10 0 12 -10 l -4 1 m 4 -1 l 2 4" fill="none" stroke="#1e459f" strokeWidth="2.2" strokeLinecap="round" opacity="0" />
          </g>
        </g>
      </svg>
      <div className="absolute bottom-3 right-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPlaying(!playing)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-tl-lg rounded-br-lg border border-base-content/15 bg-base-100/95 px-3 text-xs font-bold shadow-sm transition-colors hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
          aria-pressed={playing}
        >
          {playing ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
          {playing ? "Pausar animação" : "Reproduzir animação"}
        </button>
      </div>
    </div>
  );
}
