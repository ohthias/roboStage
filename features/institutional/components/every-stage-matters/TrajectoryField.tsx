"use client";

import { useEffect, useRef } from "react";
import { cn, toneVar, type Tone } from "@/components/stage";
import { useCalmMotion } from "./use-calm-motion";

/*
  Trajetórias vivas do Every Stage Matters (hero e fechamento).

  Cada movimento tem o significado que a metodologia dá a ele:
  · linhas que se conectam ...... colaboração: sinais correm pelas linhas e
                                  as ligações da etapa ativa acendem;
  · trajetórias que retornam .... iteração: um cometa percorre a linha
                                  dourada de volta ao ponto de partida;
  · pontos que se expandem ...... descoberta: um anel se abre no ponto que
                                  acende e no ponto onde o cometa chega;
  · transições entre etapas ..... evolução: a etapa ativa muda sozinha,
                                  quase sempre para a vizinha e às vezes
                                  com um salto (o caminho não é linear);
  · os pontos respiram e se aproximam do cursor. As linhas vão junto,
    porque são recalculadas a partir dos pontos a cada quadro.

  Desempenho: um único requestAnimationFrame, que só muda atributos SVG
  (nada passa pelo React a cada quadro) e para fora da tela e com a aba
  escondida.
  Sem JS, com menos movimento ou no modo leve, o desenho fica parado e
  completo. É decorativo: aria-hidden.
*/

/* ------------------------------------------------------------ geometria */

type Node = { x: number; y: number; r: number; tone: Tone; drift: number; speed: number; phase: number };

const NODES: Node[] = [
  { x: 70, y: 440, r: 9, tone: "primary", drift: 10, speed: 0.5, phase: 0 },
  { x: 170, y: 330, r: 5, tone: "ink", drift: 7, speed: 0.7, phase: 1.3 },
  { x: 300, y: 360, r: 8, tone: "secondary", drift: 9, speed: 0.45, phase: 2.1 },
  { x: 250, y: 200, r: 6, tone: "accent", drift: 8, speed: 0.6, phase: 3.4 },
  { x: 400, y: 150, r: 10, tone: "primary", drift: 11, speed: 0.4, phase: 4.2 },
  { x: 470, y: 300, r: 6, tone: "secondary", drift: 8, speed: 0.55, phase: 5.0 },
  { x: 380, y: 450, r: 7, tone: "accent", drift: 9, speed: 0.5, phase: 0.8 },
  { x: 120, y: 140, r: 4, tone: "ink", drift: 6, speed: 0.8, phase: 2.7 },
  { x: 505, y: 470, r: 4, tone: "ink", drift: 6, speed: 0.75, phase: 3.9 },
];

type Kind = "main" | "break" | "return" | "link";
/** `signal`: velocidade do sinal que corre pela linha (voltas por segundo). */
type Trail = { nodes: number[]; bends: number[]; tone: Tone; width: number; kind: Kind; signal?: number };

const TRAILS: Trail[] = [
  // trajetória principal: começa embaixo e sobe
  { nodes: [0, 1, 3, 4], bends: [0.25, -0.3, 0.3], tone: "primary", width: 3, kind: "main", signal: 0.11 },
  // segue, se interrompe no meio (o vão do tracejado)...
  { nodes: [7, 2], bends: [-0.15], tone: "secondary", width: 2.5, kind: "break" },
  // ...e continua depois
  { nodes: [2, 6, 5], bends: [0.2, 0.35], tone: "secondary", width: 2.5, kind: "main", signal: 0.15 },
  // volta ao começo: Share vira Discover
  { nodes: [4, 5, 2, 0], bends: [-0.45, -0.2, 0.25], tone: "accent", width: 2, kind: "return" },
  // ligações finas
  { nodes: [1, 2], bends: [0], tone: "ink", width: 1, kind: "link" },
  { nodes: [3, 5], bends: [0.05], tone: "ink", width: 1, kind: "link" },
  { nodes: [6, 8], bends: [0], tone: "ink", width: 1, kind: "link" },
];
const RETURN = TRAILS.findIndex((t) => t.kind === "return");
const RETURN_END = TRAILS[RETURN].nodes[TRAILS[RETURN].nodes.length - 1];

/** Ordem em que as "etapas" acendem (só os pontos coloridos). */
const STAGE_RING = [0, 3, 4, 5, 6, 2];
const STAGE_MS = 2300;
const RINGS = 4;
const COMET = 5;

type P = { x: number; y: number };

/** Curva suave de p a q, arqueada para o lado por `bend` (fração do comprimento). */
function segment(p: P, q: P, bend: number) {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const nx = -dy * bend;
  const ny = dx * bend;
  const f = (v: number) => v.toFixed(1);
  return `C${f(p.x + dx * 0.33 + nx)} ${f(p.y + dy * 0.33 + ny)} ${f(p.x + dx * 0.66 + nx)} ${f(p.y + dy * 0.66 + ny)} ${f(q.x)} ${f(q.y)}`;
}

function trailPath(t: Trail, pos: P[]) {
  const s = pos[t.nodes[0]];
  let d = `M${s.x.toFixed(1)} ${s.y.toFixed(1)}`;
  for (let i = 1; i < t.nodes.length; i++) d += ` ${segment(pos[t.nodes[i - 1]], pos[t.nodes[i]], t.bends[i - 1])}`;
  return d;
}

const BASE: P[] = NODES.map(({ x, y }) => ({ x, y }));
const STATIC_D = TRAILS.map((t) => trailPath(t, BASE));

const color = (tone: Tone) => (tone === "ink" ? "currentColor" : toneVar[tone]);
const dashFor = (k: Kind) =>
  k === "link" ? "0.012 0.02" : k === "break" ? "0.4 0.18 0.42 0" : k === "return" ? "0.03 0.02" : undefined;
const baseOpacity = (t: Trail) => (t.tone === "ink" ? 0.3 : t.kind === "return" ? 0.8 : 0.9);

/* ----------------------------------------------------------- componente */

export function TrajectoryField({ className }: { className?: string }) {
  const calm = useCalmMotion();

  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const sceneRef = useRef<SVGGElement>(null);
  const paths = useRef<(SVGPathElement | null)[]>([]);
  const dots = useRef<(SVGCircleElement | null)[]>([]);
  const halos = useRef<(SVGCircleElement | null)[]>([]);
  const sigGlow = useRef<(SVGCircleElement | null)[]>([]);
  const sigCore = useRef<(SVGCircleElement | null)[]>([]);
  const comet = useRef<(SVGCircleElement | null)[]>([]);
  const rings = useRef<(SVGCircleElement | null)[]>([]);

  useEffect(() => {
    const root = rootRef.current;
    const svg = svgRef.current;
    const scene = sceneRef.current;
    if (!root || !svg || !scene || calm) return;

    // cópias locais dos refs: o cleanup usa as mesmas
    const P = paths.current.slice();
    const D = dots.current.slice();
    const H = halos.current.slice();
    const SG = sigGlow.current.slice();
    const SC = sigCore.current.slice();
    const C = comet.current.slice();
    const R = rings.current.slice();

    const n = NODES.length;
    const pos: P[] = BASE.map((p) => ({ ...p }));
    const pull = BASE.map(() => ({ x: 0, y: 0 }));
    const glow = new Array<number>(n).fill(0);
    const lit = new Array<number>(TRAILS.length).fill(0);
    const sig = TRAILS.map((_, i) => (i * 0.37) % 1);
    const ringState = Array.from({ length: RINGS }, () => ({ node: 0, t: 1 }));
    let ringNext = 0;
    let flow = 0;
    let cometT = 0;
    let stage = 0;
    let stageClock = 0;
    let pointer: P | null = null;
    const par = { x: 0, y: 0 };
    let parTarget = { x: 0, y: 0 };
    let time = 0;
    let last = 0;
    let frame = 0;
    let visible = false;

    const set = (el: Element | null | undefined, attr: string, v: number | string) =>
      el?.setAttribute(attr, typeof v === "number" ? v.toFixed(2) : v);

    const burst = (node: number) => {
      ringState[ringNext] = { node, t: 0 };
      ringNext = (ringNext + 1) % RINGS;
    };

    const pickNext = () => {
      // quase sempre a vizinha; às vezes um salto
      if (Math.random() < 0.25) {
        let j = stage;
        while (j === stage) j = Math.floor(Math.random() * STAGE_RING.length);
        return j;
      }
      return (stage + 1) % STAGE_RING.length;
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60);
      last = now;
      time += dt;
      const ease = (k: number) => Math.min(1, dt * k);

      /* evolução: a etapa ativa muda */
      stageClock += dt * 1000;
      if (stageClock > STAGE_MS) {
        stageClock = 0;
        stage = pickNext();
        burst(STAGE_RING[stage]);
      }
      const active = STAGE_RING[stage];

      /* pontos: respiração + atração do cursor */
      for (let i = 0; i < n; i++) {
        const b = NODES[i];
        let tx = 0;
        let ty = 0;
        if (pointer) {
          const dx = pointer.x - b.x;
          const dy = pointer.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 170) {
            const k = 0.22 * (1 - dist / 170);
            tx = dx * k;
            ty = dy * k;
          }
        }
        pull[i].x += (tx - pull[i].x) * ease(5);
        pull[i].y += (ty - pull[i].y) * ease(5);
        const w = time * b.speed + b.phase;
        pos[i].x = b.x + Math.sin(w) * b.drift + pull[i].x;
        pos[i].y = b.y + Math.cos(w * 0.8) * b.drift * 0.8 + pull[i].y;

        glow[i] += ((i === active ? 1 : 0) - glow[i]) * ease(4);
        set(D[i], "cx", pos[i].x);
        set(D[i], "cy", pos[i].y);
        set(D[i], "r", b.r * (1 + 0.4 * glow[i]));
        set(H[i], "cx", pos[i].x);
        set(H[i], "cy", pos[i].y);
        set(H[i], "opacity", glow[i] * 0.22);
      }

      /* colaboração: as linhas seguem os pontos e as da etapa ativa acendem */
      flow -= dt * 0.04;
      TRAILS.forEach((t, i) => {
        const el = P[i];
        if (!el) return;
        el.setAttribute("d", trailPath(t, pos));
        lit[i] += ((t.nodes.includes(active) ? 1 : 0) - lit[i]) * ease(4);
        const ink = t.tone === "ink";
        set(el, "stroke-opacity", baseOpacity(t) * (0.55 + 0.45 * lit[i]) + (ink ? 0.25 * lit[i] : 0));
        set(el, "stroke-width", t.width + lit[i] * (ink ? 0.6 : 1.2));
        if (t.kind === "return") el.style.strokeDashoffset = flow.toFixed(4);

        // sinal correndo pela linha
        if (t.signal) {
          sig[i] = (sig[i] + dt * t.signal * (1 + lit[i])) % 1;
          const p = el.getPointAtLength(sig[i] * el.getTotalLength());
          const fade = Math.sin(Math.PI * sig[i]); // nasce e some nas pontas
          set(SG[i], "cx", p.x);
          set(SG[i], "cy", p.y);
          set(SG[i], "opacity", 0.3 * fade);
          set(SC[i], "cx", p.x);
          set(SC[i], "cy", p.y);
          set(SC[i], "opacity", fade);
        }
      });

      /* iteração: o cometa volta ao ponto de partida */
      const ret = P[RETURN];
      if (ret) {
        const prev = cometT;
        cometT = (cometT + dt * 0.09) % 1;
        if (cometT < prev) burst(RETURN_END); // chegou: nova descoberta
        const len = ret.getTotalLength();
        const fadeIn = Math.min(1, Math.sin(Math.PI * cometT) * 3);
        C.forEach((c, k) => {
          const tt = cometT - k * 0.018;
          if (tt < 0) return set(c, "opacity", 0);
          const p = ret.getPointAtLength(tt * len);
          set(c, "cx", p.x);
          set(c, "cy", p.y);
          set(c, "opacity", (1 - k / COMET) * fadeIn);
        });
      }

      /* descoberta: anéis que se abrem */
      ringState.forEach((s, k) => {
        const el = R[k];
        if (!el) return;
        if (s.t >= 1) return set(el, "opacity", 0);
        s.t = Math.min(1, s.t + dt / 1.4);
        const e = 1 - Math.pow(1 - s.t, 3);
        const b = NODES[s.node];
        set(el, "cx", pos[s.node].x);
        set(el, "cy", pos[s.node].y);
        set(el, "r", b.r * (1.2 + 3.6 * e));
        set(el, "stroke", color(b.tone));
        set(el, "opacity", 0.7 * (1 - e));
      });

      /* a cena toda segue de leve o cursor e gira um pouco com a rolagem */
      const rect = root.getBoundingClientRect();
      const scroll = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height)));
      par.x += (parTarget.x - par.x) * ease(3);
      par.y += (parTarget.y - par.y) * ease(3);
      scene.setAttribute(
        "transform",
        `translate(${(par.x * 10).toFixed(2)} ${(par.y * 10 - scroll * 40).toFixed(2)}) rotate(${(scroll * 8).toFixed(2)} 280 300)`,
      );

      if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    };

    const start = () => {
      if (!frame && visible && !document.hidden) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
    };
    const stop = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };

    burst(STAGE_RING[0]);

    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible) start();
        else stop();
      },
      { rootMargin: "100px 0px" },
    );
    io.observe(root);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);

    const fine = window.matchMedia("(pointer: fine)").matches;
    const onPointer = (e: PointerEvent) => {
      parTarget = { x: (e.clientX / window.innerWidth - 0.5) * 2, y: (e.clientY / window.innerHeight - 0.5) * 2 };
      const m = svg.getScreenCTM();
      if (!m) return;
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      pointer = { x: pt.x, y: pt.y };
    };
    const onLeave = () => {
      pointer = null;
      parTarget = { x: 0, y: 0 };
    };
    if (fine) {
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }

    return () => {
      stop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      if (fine) {
        window.removeEventListener("pointermove", onPointer);
        document.documentElement.removeEventListener("pointerleave", onLeave);
      }
      // volta ao desenho parado (ex.: a pessoa ligou "menos movimento" agora)
      scene.removeAttribute("transform");
      TRAILS.forEach((t, i) => {
        const el = P[i];
        if (!el) return;
        el.setAttribute("d", STATIC_D[i]);
        el.setAttribute("stroke-opacity", String(baseOpacity(t)));
        el.setAttribute("stroke-width", String(t.width));
        el.style.strokeDashoffset = "";
      });
      NODES.forEach((b, i) => {
        D[i]?.setAttribute("cx", String(b.x));
        D[i]?.setAttribute("cy", String(b.y));
        D[i]?.setAttribute("r", String(b.r));
        H[i]?.setAttribute("opacity", "0");
      });
      [...SG, ...SC, ...C, ...R].forEach((el) => el?.setAttribute("opacity", "0"));
    };
  }, [calm]);

  return (
    <div ref={rootRef} aria-hidden="true" className={cn("pointer-events-none select-none", className)}>
      <svg ref={svgRef} viewBox="0 0 560 560" className="h-full w-full overflow-visible" fill="none">
        <g ref={sceneRef}>
          {/* linhas */}
          {TRAILS.map((t, i) => (
            <path
              key={i}
              ref={(el) => {
                paths.current[i] = el;
              }}
              d={STATIC_D[i]}
              pathLength={1}
              stroke={color(t.tone)}
              strokeOpacity={baseOpacity(t)}
              strokeWidth={t.width}
              strokeLinecap="round"
              strokeDasharray={dashFor(t.kind)}
            />
          ))}

          {/* anéis de descoberta */}
          {Array.from({ length: RINGS }, (_, k) => (
            <circle
              key={`ring-${k}`}
              ref={(el) => {
                rings.current[k] = el;
              }}
              cx={0}
              cy={0}
              r={0}
              strokeWidth={1.5}
              opacity={0}
            />
          ))}

          {/* brilho da etapa ativa + pontos */}
          {NODES.map((b, i) => (
            <g key={i}>
              <circle
                ref={(el) => {
                  halos.current[i] = el;
                }}
                cx={b.x}
                cy={b.y}
                r={b.r * 2.4}
                fill={color(b.tone)}
                opacity={0}
              />
              <circle
                ref={(el) => {
                  dots.current[i] = el;
                }}
                cx={b.x}
                cy={b.y}
                r={b.r}
                fill={color(b.tone)}
                fillOpacity={b.tone === "ink" ? 0.55 : 1}
              />
            </g>
          ))}

          {/* sinais (colaboração): brilho largo + núcleo */}
          {TRAILS.map((t, i) =>
            t.signal ? (
              <g key={`sig-${i}`} fill={color(t.tone)}>
                <circle
                  ref={(el) => {
                    sigGlow.current[i] = el;
                  }}
                  cx={0}
                  cy={0}
                  r={9}
                  opacity={0}
                />
                <circle
                  ref={(el) => {
                    sigCore.current[i] = el;
                  }}
                  cx={0}
                  cy={0}
                  r={3.5}
                  opacity={0}
                />
              </g>
            ) : null,
          )}

          {/* cometa da volta (iteração) */}
          {Array.from({ length: COMET }, (_, k) => (
            <circle
              key={`comet-${k}`}
              ref={(el) => {
                comet.current[k] = el;
              }}
              cx={0}
              cy={0}
              r={4.5 - k * 0.7}
              fill="var(--color-accent)"
              opacity={0}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
