"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useCalmMotion } from "@/features/institutional/components/every-stage-matters/use-calm-motion";
import { MESES, adiantados } from "@/features/institutional/lib/roadmap-2027";

gsap.registerPlugin(useGSAP);

const col = (m: (typeof MESES)[number]) => MESES.indexOf(m);

/**
 * As entregas adiantadas: cada peça sai do mês em que estava marcada e anda até
 * janeiro, uma vez, quando a página abre. O contorno fica no mês antigo.
 */
export function Adiantados() {
  const root = useRef<HTMLDivElement>(null);
  const calm = useCalmMotion();

  useGSAP(
    () => {
      if (calm) return;
      const width = root.current!.querySelector("[data-trilho]")!.clientWidth / MESES.length;
      gsap.timeline({ delay: 0.5 }).from("[data-peca]", {
        x: (_, el: HTMLElement) => width * Number(el.dataset.peca),
        duration: (_, el: HTMLElement) => 0.55 + Number(el.dataset.peca) * 0.16,
        ease: "power3.inOut",
        stagger: 0.13,
      });
      gsap.from("[data-rastro]", { scaleX: 0, transformOrigin: "right center", delay: 0.55, duration: 0.9, ease: "power2.inOut", stagger: 0.13 });
    },
    { scope: root, dependencies: [calm], revertOnUpdate: true },
  );

  return (
    <figure ref={root} className="m-0 rounded-tl-[2.5rem] rounded-br-[2.5rem] bg-secondary p-6 text-secondary-content sm:p-9">
      <figcaption className="text-xl font-black tracking-tight sm:text-2xl">Estas entregas estavam marcadas para depois</figcaption>
      <table className="mt-6 w-full table-fixed border-collapse text-left">
        <thead>
          <tr>
            <th scope="col" className="w-[38%] pb-3 font-bold">Entrega</th>
            <th scope="col" className="pb-3 font-bold">
              <span className="sr-only">Mês em que estava marcada</span>
              <span aria-hidden className="grid grid-cols-6 text-center text-sm">
                {MESES.map((m) => (
                  <span key={m}>{m.slice(0, 3).toLowerCase()}</span>
                ))}
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {adiantados.map((i) => {
            const at = col(i.era);
            return (
              <tr key={i.nome} className="border-t border-current/30">
                <th scope="row" className="py-3.5 pr-3 text-base font-bold leading-tight sm:text-lg">{i.nome}</th>
                <td className="p-0">
                  <span className="sr-only">Era {i.era.toLowerCase()}, agora janeiro</span>
                  <span aria-hidden data-trilho className="relative grid h-8 grid-cols-6 items-center">
                    <span data-rastro className="absolute h-0 border-t-2 border-dashed border-current/70" style={{ left: "8.33%", width: `${(at / 6) * 100}%` }} />
                    <span className="relative mx-auto size-6 rounded-tl-lg rounded-br-lg border-2 border-dashed border-current bg-secondary" style={{ gridColumn: at + 1, gridRow: 1 }} />
                    <span data-peca={at} className="relative mx-auto size-7 rounded-tl-lg rounded-br-lg bg-accent" style={{ gridColumn: 1, gridRow: 1 }} />
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </figure>
  );
}
