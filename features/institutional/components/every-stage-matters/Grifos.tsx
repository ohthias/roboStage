"use client";

import { Fragment, useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MANIFESTO } from "@/features/institutional/lib/every-stage-matters";
import { useCalmMotion, useLiteMotion } from "./use-calm-motion";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** O manifesto inteiro, em texto grande. A caneta grifa o que importa conforme a leitura desce. */
export function Grifos() {
  const root = useRef<HTMLDivElement>(null);
  const calm = useCalmMotion();
  const lite = useLiteMotion();

  useGSAP(
    () => {
      if (calm) return;
      gsap.utils.toArray<HTMLElement>(".grifo", root.current).forEach((el) => {
        gsap.fromTo(el, { backgroundSize: "0% 0.16em" }, { backgroundSize: "100% 0.16em", ease: "none", scrollTrigger: { trigger: el, start: "top 78%", end: "top 48%", scrub: lite ? true : 0.4 } });
      });
    },
    { scope: root, dependencies: [calm, lite], revertOnUpdate: true },
  );

  return (
    <div ref={root} className="max-w-5xl space-y-8 text-pretty text-2xl font-bold leading-snug tracking-tight sm:text-4xl sm:leading-[1.25]">
      {MANIFESTO.map((p) => (
        <p key={p}>
          {p.split("**").map((part, i) =>
            i % 2 ? (
              <strong key={i} className="grifo font-black">{part}</strong>
            ) : (
              <Fragment key={i}>{part}</Fragment>
            ),
          )}
        </p>
      ))}
    </div>
  );
}
