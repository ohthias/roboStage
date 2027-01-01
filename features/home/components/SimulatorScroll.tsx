"use client";

import { useRef } from "react";
import Image from "next/image";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ButtonLink, cn } from "@robostage/stageui";
import { useCalmMotion, useLiteMotion } from "@/features/institutional/components/every-stage-matters/use-calm-motion";
import { SIM_FRAMES, simFrame } from "../lib/sim-frames";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const STEPS = [
  { title: "Programe", text: "Com blocos ou C++" },
  { title: "Solte na pista", text: "Curvas, rampas e checkpoints" },
  { title: "Confira os pontos", text: "Pela súmula da OBR" },
];

/** Onde o robô está na largura do quadro. Em tela estreita, a câmera vai com ele. */
const ROBOT_X: [number, number][] = [[0, 0.13], [16, 0.37], [22, 0.39], [34, 0.56], [42, 0.72], [52, 0.74], [64, 0.82]];
const robotX = (frame: number) => {
  const i = Math.max(1, ROBOT_X.findIndex(([f]) => f >= frame));
  const [f0, x0] = ROBOT_X[i - 1];
  const [f1, x1] = ROBOT_X[i];
  return x0 + ((x1 - x0) * (frame - f0)) / (f1 - f0);
};

/**
 * A rolagem dirige o robô: os quadros são uma corrida de verdade do Simulador da
 * OBR, desenhados em um canvas conforme a posição na página. A cena fica presa
 * enquanto a corrida acontece.
 *
 * Os quadros só baixam quando a seção está perto: todos, metade em tela pequena e
 * um terço em aparelho fraco, que também desenha em resolução menor. Com "reduzir
 * movimento", fica o último quadro, sem prender a tela.
 */
export function SimulatorScroll() {
  const root = useRef<HTMLElement>(null);
  const calm = useCalmMotion();
  const lite = useLiteMotion();

  useGSAP(
    () => {
      if (calm) return;
      const el = root.current!;
      const canvas = el.querySelector("canvas")!;
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) return;
      const steps = gsap.utils.toArray<HTMLElement>("[data-step]", el);
      const fills = gsap.utils.toArray<HTMLElement>("[data-fill]", el);
      const stride = lite ? 3 : window.innerWidth < 768 ? 2 : 1;
      const frames: (HTMLImageElement | undefined)[] = [];
      const run = { frame: 0 };
      let drawn: HTMLImageElement | undefined;

      const draw = (force = false) => {
        const want = Math.round(run.frame / stride) * stride;
        // O quadro pedido ou o mais perto que já chegou.
        let img: HTMLImageElement | undefined;
        for (let d = 0; d <= SIM_FRAMES && !img; d += stride) img = frames[want - d] ?? frames[want + d];
        // Em tela estreita a câmera anda mesmo sem trocar de quadro.
        if (!img || (img === drawn && !force && canvas.width > canvas.height)) return;
        drawn = img;
        const { width: w, height: h } = canvas;
        const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        const iw = img.naturalWidth * s;
        const ih = img.naturalHeight * s;
        const x = gsap.utils.clamp(w - iw, 0, w / 2 - robotX(run.frame) * iw);
        ctx.drawImage(img, x, (h - ih) * 0.62, iw, ih);
      };

      const size = () => {
        const r = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5);
        canvas.width = Math.round(r.width * dpr);
        canvas.height = Math.round(r.height * dpr);
        draw(true);
      };
      const ro = new ResizeObserver(size);
      ro.observe(canvas);

      const io = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          io.disconnect();
          for (let i = 0; i < SIM_FRAMES; i += stride) {
            const img = new window.Image();
            img.src = simFrame(i);
            img.decode().then(
              () => {
                frames[i] = img;
                draw();
              },
              () => {},
            );
          }
        },
        { rootMargin: "120% 0px" },
      );
      io.observe(el);

      const paint = (p: number) => {
        steps.forEach((s, i) => s.toggleAttribute("data-on", p >= [0, 0.14, 0.82][i]));
        fills.forEach((f, i) => gsap.set(f, { scaleX: gsap.utils.clamp(0, 1, i === 0 ? p / 0.14 : (p - 0.14) / 0.68) }));
      };
      paint(0);

      gsap.to(run, {
        frame: SIM_FRAMES - 1,
        ease: "none",
        onUpdate: () => draw(),
        scrollTrigger: { trigger: el, start: "top top+=64", end: "bottom bottom", scrub: lite ? true : 0.5, onUpdate: (t) => paint(t.progress) },
      });
      return () => {
        ro.disconnect();
        io.disconnect();
      };
    },
    { scope: root, dependencies: [calm, lite], revertOnUpdate: true },
  );

  return (
    <section ref={root} id="simulador" aria-labelledby="simulador-titulo" className={cn("relative scroll-mt-16 bg-[#988d7b] text-[#16120d]", !calm && "h-[340svh]")}>
      <div className="sticky top-16 flex h-[calc(100svh-4rem)] min-h-[34rem] flex-col overflow-hidden">
        <div className="absolute inset-0">
          <Image src={simFrame(SIM_FRAMES - 1)} alt="Simulador da OBR: o robô percorre a linha preta até a faixa vermelha de chegada" fill sizes="100vw" className="object-cover object-[92%_62%]" />
          <canvas aria-hidden className={cn("absolute inset-0 size-full", calm && "hidden")} />
        </div>
        <div className="relative px-6 pt-10 sm:pt-14">
          <div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-x-12 gap-y-5">
            <h2 id="simulador-titulo" className="stage-display max-w-2xl text-balance text-4xl leading-[0.98] sm:text-6xl">
              Role a página e veja o robô seguir a linha
            </h2>
            <ButtonLink href="/obr/simulador" size="lg" className="shrink-0">
              Programar um robô
            </ButtonLink>
          </div>
        </div>
        <div className="relative mt-auto bg-(--stage-night) px-6 text-white">
          <ol className="mx-auto flex max-w-7xl items-center gap-3 py-4 sm:gap-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className={cn("flex items-center gap-3 sm:gap-6", i < 2 && "flex-1")}>
                <span data-step data-on={calm ? "" : undefined} className="group/step max-w-28 sm:max-w-none">
                  <span className="block text-sm font-black leading-5 transition-colors duration-200 group-data-on/step:text-accent sm:text-lg">{s.title}</span>
                  <span className="hidden text-sm text-white/80 sm:block">{s.text}</span>
                </span>
                {i < 2 && (
                  <span aria-hidden className="relative h-[3px] min-w-3 flex-1 overflow-hidden bg-white/25">
                    <span data-fill className={cn("absolute inset-0 origin-left bg-accent", !calm && "scale-x-0")} />
                  </span>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
