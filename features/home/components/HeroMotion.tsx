"use client";

import { useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { Pause, Play } from "lucide-react";
import { useCalmMotion, useLiteMotion } from "@/features/institutional/components/every-stage-matters/use-calm-motion";

gsap.registerPlugin(useGSAP, MotionPathPlugin);

/* ------------------------------------------------------------------ */
/*  Abertura da home: uma temporada contada em 12 segundos.             */
/*                                                                      */
/*  A arena é uma grade de 4 x 4 placas, como a da OBR. Uma peça corre   */
/*  pela pista e, em cada trecho, liga uma cena: pontuar, medir,         */
/*  cronometrar e classificar. Depois sai por baixo, para a faixa preta  */
/*  da página, e a volta recomeça.                                       */
/*                                                                      */
/*  · O SVG do servidor já é a composição pronta: sem JS ou com "reduzir */
/*    movimento", ela fica assim.                                        */
/*  · Em aparelho fraco a volta é a mesma, sem a textura de papel por   */
/*    cima e sem girar as 16 placas.                                     */
/*  · Passa de 5 s, então tem botão de pausa. Para fora da tela e com a  */
/*    aba escondida.                                                     */
/* ------------------------------------------------------------------ */

const TRACK = "M100 -60V250Q100 300 150 300H450Q500 300 500 350V450Q500 500 550 500H650Q700 500 700 550V650Q700 700 650 700H350Q300 700 300 750V880";

const INK = "#1c1813";
const PAPER = "#f6f1e4";
const SAND = "#e1dcca";
const RED = "#cf2a2a";
const BLUE = "#1e459f";
const SUN = "#fabd32";

/** Placas da arena. As vazias ficam com a cor do papel. */
const TILES: [number, number, string][] = [
  [0, 0, SAND], [1, 0, INK], [2, 0, INK], [3, 0, SUN],
  [0, 1, PAPER], [1, 1, SAND], [2, 1, PAPER], [3, 1, SUN],
  [0, 2, BLUE], [1, 2, BLUE], [2, 2, SAND], [3, 2, PAPER],
  [0, 3, RED], [1, 3, PAPER], [2, 3, SAND], [3, 3, PAPER],
];
const BARS = [70, 130, 105, 190, 250];
const SCORE = 385;
const RING = 2 * Math.PI * 62;

export function HeroMotion() {
  const root = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const calm = useCalmMotion();
  const lite = useLiteMotion();
  const [paused, setPaused] = useState(false);

  useGSAP(
    () => {
      if (calm) return;
      const q = gsap.utils.selector(root);
      const count = { points: SCORE, seconds: 0 };
      const score = q("[data-score]")[0];
      const clock = q("[data-clock]")[0];
      const write = () => {
        score.textContent = String(Math.round(count.points));
        const s = Math.round(count.seconds);
        clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      };

      const tl = gsap.timeline({ repeat: -1, defaults: { ease: "power3.inOut" } });
      timeline.current = tl;

      // 1. A arena se monta de novo: a pista apaga, as placas giram no lugar.
      tl.to(q("[data-tape]"), { strokeDashoffset: -1, duration: 0.9, ease: "power2.in" }, 0)
        .to(q("[data-dash]"), { opacity: 0, duration: 0.3 }, 0.2)
        .to(q("[data-runner]"), { scale: 0, duration: 0.35, ease: "back.in(2)" }, 0)
        .to(q("[data-obstacle]"), { scale: 0, duration: 0.45, stagger: { each: 0.05, from: "random" }, ease: "back.in(1.8)", transformOrigin: "50% 50%" }, 0.1)
        .to(q("[data-bar]"), { scaleY: 0.06, duration: 0.5, stagger: 0.04, transformOrigin: "50% 100%" }, 0.3)
        .to(q("[data-light]"), { fill: "#5b5348", duration: 0.25, stagger: 0.03 }, 0.3)
        .to(q("[data-place]"), { xPercent: -130, duration: 0.5, stagger: 0.06 }, 0.3)
        .to(q("[data-ring]"), { strokeDashoffset: RING, duration: 0.5 }, 0.3)
        .to(count, { points: 0, seconds: 150, duration: 0.7, onUpdate: write }, 0.3)
        .set(q("[data-tape]"), { strokeDashoffset: 1 })
        // 2. A fita é colada no chão.
        .to(q("[data-tape]"), { strokeDashoffset: 0, duration: 1.4, ease: "power2.inOut" }, 1.75)
        .to(q("[data-dash]"), { opacity: 1, duration: 0.4 }, 2.7)
        .to(q("[data-obstacle]"), { scale: 1, duration: 0.6, stagger: { each: 0.06, from: "random" }, ease: "back.out(2.2)" }, 2.3);

      if (!lite) tl.fromTo(q("[data-tile]"), { rotation: 0 }, { rotation: 90, duration: 0.8, stagger: { each: 0.035, grid: [4, 4], from: "start" }, transformOrigin: "50% 50%", ease: "back.inOut(1.3)" }, 0.55);

      // 3. A peça percorre a pista e acende cada cena quando passa por ela.
      const run = 3;
      const lap = 7.4;
      tl.set(q("[data-runner]"), { scale: 1 }, run).fromTo(
        q("[data-runner]"),
        { motionPath: { path: q("[data-route]")[0] as unknown as SVGPathElement, align: q("[data-route]")[0], alignOrigin: [0.5, 0.5], autoRotate: true, start: 0, end: 0 } },
        { motionPath: { path: q("[data-route]")[0] as unknown as SVGPathElement, align: q("[data-route]")[0], alignOrigin: [0.5, 0.5], autoRotate: true, start: 0, end: 1 }, duration: lap, ease: "sine.inOut", immediateRender: false },
        run,
      );
      // Pontuar
      tl.to(q("[data-light]"), { fill: SUN, duration: 0.18, stagger: 0.2, ease: "none" }, run + 1.9)
        .to(count, { points: SCORE, duration: 1.3, ease: "steps(8)", onUpdate: write }, run + 1.9)
        .fromTo(q("[data-board]"), { y: 0 }, { y: -8, duration: 0.14, repeat: 3, yoyo: true, ease: "sine.inOut" }, run + 3.05);
      // Medir
      tl.to(q("[data-bar]"), { scaleY: 1, duration: 0.75, stagger: 0.11, ease: "elastic.out(1, 0.6)" }, run + 3.1);
      // Cronometrar
      tl.to(q("[data-ring]"), { strokeDashoffset: 0, duration: 2.1, ease: "none" }, run + 3.9)
        .to(count, { seconds: 0, duration: 2.1, ease: "none", onUpdate: write }, run + 3.9)
        .to(q("[data-hand]"), { rotation: "+=360", duration: 2.1, ease: "none", svgOrigin: "100 500" }, run + 3.9);
      // Classificar
      tl.to(q("[data-place]"), { xPercent: 0, duration: 0.55, stagger: 0.12, ease: "back.out(1.6)" }, run + 5.5)
        .fromTo(q("[data-crown]"), { rotation: 0 }, { rotation: 360, duration: 0.9, ease: "back.out(1.4)", transformOrigin: "50% 50%" }, run + 6.1)
        .to({}, { duration: 0.9 });

      // Entrada: a página abre com a composição pronta; a volta começa em seguida.
      tl.delay(0.7);

      const visible = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden && !root.current?.hasAttribute("data-paused") ? tl.play() : tl.pause()), { threshold: 0.15 });
      visible.observe(root.current!);
      const onHide = () => {
        if (document.hidden) tl.pause();
        else if (!root.current?.hasAttribute("data-paused")) tl.play();
      };
      document.addEventListener("visibilitychange", onHide);
      return () => {
        visible.disconnect();
        document.removeEventListener("visibilitychange", onHide);
        timeline.current = null;
      };
    },
    { scope: root, dependencies: [calm, lite], revertOnUpdate: true },
  );

  return (
    <div ref={root} data-paused={paused ? "" : undefined} className="relative h-full overflow-hidden bg-[#e1dcca]">
      <svg viewBox="0 0 800 800" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Animação: uma peça corre por uma pista preta e liga o placar, o gráfico, o cronômetro e a classificação" className="absolute inset-0 size-full font-sans">
        <defs>
          <clipPath id="hero-rank">
            <rect x="0" y="600" width="200" height="200" />
          </clipPath>
        </defs>

        {TILES.map(([c, r, fill]) => (
          <rect key={`${c}${r}`} data-tile x={c * 200} y={r * 200} width="200" height="200" fill={fill} stroke={fill} strokeWidth="1" />
        ))}
        {/* Emendas das placas */}
        <path d="M200 0V800M400 200V800M600 0V800M0 200H800M0 400H800M0 600H800" stroke={INK} strokeOpacity="0.16" strokeWidth="1.5" fill="none" />

        {/* Cantos e discos: as peças recortadas em volta da pista */}
        <g>
          <path data-obstacle d="M200 400V330A70 70 0 0 1 270 400Z" fill={BLUE} />
          <path data-obstacle d="M400 200H470A70 70 0 0 1 400 270Z" fill={RED} />
          <circle data-obstacle cx="572" cy="355" r="24" fill={BLUE} />
          <path data-obstacle d="M400 600V500A100 100 0 0 1 500 600Z" fill={RED} opacity="0.96" />
          <circle data-obstacle cx="565" cy="575" r="15" fill={SUN} />
          <path data-obstacle d="M800 600H745A55 55 0 0 0 800 655Z" fill={BLUE} />
          <rect data-obstacle x="742" y="742" width="40" height="40" fill={SUN} />
          <circle data-obstacle cx="238" cy="640" r="20" fill={SUN} />
          <path data-obstacle d="M400 800V745A55 55 0 0 1 455 800Z" fill={BLUE} />
          <circle data-obstacle cx="36" cy="160" r="18" fill={RED} />
          <path data-obstacle d="M200 0V56A56 56 0 0 1 144 0Z" fill={BLUE} />
        </g>

        {/* Placar */}
        <g data-board>
          <text x="226" y="56" fill={PAPER} fontSize="24" fontWeight="700">
            Pontos
          </text>
          <text data-score x="222" y="156" fill={PAPER} fontSize="116" fontWeight="900" letterSpacing="-5">
            {SCORE}
          </text>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} data-light x={468 + (i % 2) * 52} y={34 + Math.floor(i / 2) * 50} width="40" height="38" rx="4" fill={SUN} />
          ))}
        </g>

        {/* Gráfico */}
        <g>
          <text x="618" y="56" fill={INK} fontSize="24" fontWeight="700">
            Tentativas
          </text>
          {BARS.map((h, i) => (
            <rect key={i} data-bar x={618 + i * 28} y={372 - h} width="21" height={h} fill={i === 4 ? RED : INK} />
          ))}
          <path d="M612 373H758" stroke={INK} strokeWidth="4" />
        </g>

        {/* Cronômetro */}
        <g fill="none">
          <circle cx="100" cy="500" r="62" stroke="#fff" strokeOpacity="0.28" strokeWidth="18" />
          <circle data-ring cx="100" cy="500" r="62" stroke={SUN} strokeWidth="18" strokeDasharray={RING} strokeDashoffset="0" transform="rotate(-90 100 500)" />
          <path data-hand d="M100 500V462" stroke="#fff" strokeWidth="9" />
          <circle cx="100" cy="500" r="9" fill="#fff" />
          <text data-clock x="196" y="526" fill="#fff" fontSize="82" fontWeight="900" letterSpacing="-3">
            0:00
          </text>
          <text x="198" y="452" fill="#fff" fontSize="24" fontWeight="700">
            Round
          </text>
        </g>

        {/* Classificação */}
        <g clipPath="url(#hero-rank)">
          {[150, 112, 76].map((w, i) => (
            <rect key={w} data-place x="0" y={644 + i * 46} width={w} height="34" fill={i === 0 ? SUN : PAPER} />
          ))}
          <g data-crown>
            <rect x="140" y="741" width="40" height="40" fill={SUN} transform="rotate(45 160 761)" />
            <rect x="140" y="741" width="40" height="40" fill={SUN} />
          </g>
        </g>

        {/* A pista */}
        <g fill="none">
          <path data-route d={TRACK} stroke="none" />
          <path data-tape d={TRACK} stroke={INK} strokeWidth="78" pathLength={1} strokeDasharray="1 1" strokeDashoffset="0" />
          <path data-dash d={TRACK} stroke={PAPER} strokeWidth="5" strokeDasharray="26 20" />
        </g>

        {/* A peça */}
        <g data-runner transform="translate(500 400) rotate(90)">
          <path d="M-36 -20A12 12 0 0 1 -24 -32H36V20A12 12 0 0 1 24 32H-36Z" fill={INK} transform="translate(5 6)" opacity="0.55" />
          <path d="M-36 -20A12 12 0 0 1 -24 -32H36V20A12 12 0 0 1 24 32H-36Z" fill={RED} stroke={PAPER} strokeWidth="5" />
          <circle cx="16" cy="-12" r="6.5" fill={PAPER} />
          <circle cx="16" cy="12" r="6.5" fill={PAPER} />
          <rect x="-20" y="-9" width="18" height="18" fill={SUN} />
        </g>
      </svg>

      {/* Papel amassado e grão da Stage UI por cima: aparência de recorte impresso. */}
      <span aria-hidden className="hero-print pointer-events-none absolute inset-0" />

      {!calm && (
        <button
          type="button"
          onClick={() => {
            const next = !paused;
            setPaused(next);
            if (next) timeline.current?.pause();
            else timeline.current?.play();
          }}
          aria-label={paused ? "Continuar a animação" : "Pausar a animação"}
          className="absolute bottom-4 right-4 grid size-11 cursor-pointer place-items-center rounded-tl-lg rounded-br-lg bg-[#1c1813] text-white transition-transform hover:scale-105 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}
        </button>
      )}
    </div>
  );
}
