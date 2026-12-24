"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import Image from "next/image";

import { asset } from "@/lib/assets";
import { cn, isLowPower, prefersReducedMotion } from "@/components/stage";
import { robotStore, useRobotState, type SceneId } from "./robot-store";

/**
 * O `<html>` do site vem com `data-motion="full"`, então a Stage UI ignora o
 * pedido do sistema. Aqui há movimento grande, preso à rolagem: quem pede
 * menos movimento vê o robô parado, já na pose de cada seção.
 */
const calm = () => prefersReducedMotion() || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * RobotSlot — lugar reservado para o robô. O canvas fixo se encaixa nele; aqui
 * fica só a caixa, a descrição para leitores de tela, o arrastar para girar e
 * a imagem parada (enquanto o 3D carrega, no hero, ou quando não há WebGL).
 */
export function RobotSlot({
  scene,
  label,
  poster = false,
  className,
}: {
  scene: SceneId;
  /** O que o robô está mostrando neste ponto. */
  label: string;
  /** Mostra a imagem parada já no HTML do servidor. */
  poster?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const status = useRobotState((s) => s.status);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    robotStore.slots.set(scene, el);
    return () => {
      robotStore.slots.delete(scene);
    };
  }, [scene]);

  const start = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const { drag } = robotStore;
    const el = e.currentTarget;
    let { clientX: x, clientY: y } = e;
    drag.active = true;
    el.setPointerCapture(e.pointerId);
    const move = (ev: globalThis.PointerEvent) => {
      drag.yaw += (ev.clientX - x) * 0.009;
      drag.pitch = Math.max(-0.3, Math.min(0.8, drag.pitch + (ev.clientY - y) * 0.004));
      x = ev.clientX;
      y = ev.clientY;
    };
    const end = () => {
      drag.active = false;
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  };

  return (
    <div
      ref={ref}
      role="img"
      aria-label={label}
      onPointerDown={start}
      className={cn("relative cursor-grab touch-pan-y select-none active:cursor-grabbing", className)}
    >
      {(status === "failed" || (poster && status === "loading")) && (
        <Image
          src={asset("/images/competitions/frc/robo.webp")}
          alt=""
          fill
          priority={poster}
          draggable={false}
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="scale-[1.34] object-contain"
        />
      )}
    </div>
  );
}

/** RobotCompanion — o canvas fixo e as etiquetas. Um por página. */
export function RobotCompanion() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const lines = useRef<SVGSVGElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    void import("./robot-engine")
      .then(({ startRobotEngine }) => {
        if (cancelled || !canvas.current || !labels.current || !lines.current) return;
        stop = startRobotEngine({
          canvas: canvas.current,
          labels: Array.from(labels.current.children) as HTMLElement[],
          lines: Array.from(lines.current.querySelectorAll("path")),
          lite: isLowPower(),
          calm,
        });
      })
      .catch(() => robotStore.set({ status: "failed" }));
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      <canvas ref={canvas} className="invisible absolute left-0 top-0 origin-top-left" />
      <svg ref={lines} className="absolute inset-0 size-full">
        {Array.from({ length: 5 }, (_, i) => (
          <path key={i} fill="none" stroke="var(--color-base-content)" strokeWidth={1.5} />
        ))}
      </svg>
      <div ref={labels}>
        {Array.from({ length: 5 }, (_, i) => (
          <span
            key={i}
            className="stage-corner-sm invisible absolute left-0 top-0 max-w-[46vw] whitespace-nowrap bg-base-content px-2 py-1 text-[11px] font-bold text-base-100 sm:text-xs"
          />
        ))}
      </div>
    </div>
  );
}
