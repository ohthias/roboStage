"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCalmMotion, useLiteMotion } from "@/features/institutional/components/every-stage-matters/use-calm-motion";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * O movimento de rolagem das páginas institucionais, em um lugar só. Procura as
 * marcas dentro de <main id="conteudo"> e liga cada uma a um gatilho do GSAP:
 *
 *   data-moldura   a tela assenta na base, de torta e menor para o lugar
 *   data-revela    a cor original da foto entra sobre a versão impressa
 *   data-aproxima  a foto se afasta devagar dentro da caixa
 *   data-titulo    as linhas do título sobem, uma vez
 *   data-linhas    as linhas de uma lista entram em sequência, uma vez
 *
 *   data-palco     a tela grande do topo deita e levanta até ficar de frente
 *
 * Tudo fica visível sem JS. Com "reduzir movimento", nada anima e as fotos
 * impressas já aparecem com a cor original. Em aparelho fraco, tudo anima sem a
 * suavização e sem `clip-path`: só `transform` e `opacity`, que a placa de vídeo
 * faz sozinha.
 */
export function Movimento() {
  const calm = useCalmMotion();
  const lite = useLiteMotion();

  useGSAP(
    () => {
      const page = document.getElementById("conteudo");
      if (!page) return;
      const q = gsap.utils.selector(page);
      if (calm) {
        gsap.set(q("[data-revela]"), { clipPath: "inset(0 0% 0 0)" });
        return;
      }

      /** Aparelho fraco segue a rolagem direto, sem calcular a suavização a cada quadro. */
      const soft = (s: number) => (lite ? true : s);

      q("[data-palco]").forEach((el) => {
        gsap.fromTo(el, { rotationX: 16, scale: 0.94, transformPerspective: 1400 }, { rotationX: 0, scale: 1, ease: "none", scrollTrigger: { trigger: el, start: "top 75%", end: "top 18%", scrub: soft(0.5) } });
      });

      q("[data-moldura]").forEach((el) => {
        const turn = Number((el as HTMLElement).dataset.moldura) || 0;
        gsap.fromTo(
          el,
          { yPercent: 16, rotation: turn * 3.2, scale: 0.86 },
          { yPercent: 0, rotation: turn, scale: 1, ease: "power2.out", scrollTrigger: { trigger: el.parentElement, start: "top 98%", end: "center 55%", scrub: soft(0.7) } },
        );
      });

      q("[data-revela]").forEach((el) => {
        const scrollTrigger = { trigger: el, start: "top 72%", end: "center 42%", scrub: soft(0.4) };
        if (lite) gsap.fromTo(el, { clipPath: "inset(0 0% 0 0)", opacity: 0 }, { opacity: 1, ease: "none", scrollTrigger });
        else gsap.fromTo(el, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", ease: "none", scrollTrigger });
      });

      q("[data-aproxima]").forEach((el) => {
        gsap.fromTo(el.querySelectorAll("img"), { scale: 1.16 }, { scale: 1, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom 35%", scrub: soft(0.6) } });
      });

      // Uma vez só, e apenas o que ainda está abaixo da dobra: nada some da tela ao carregar.
      const below = (el: Element) => el.getBoundingClientRect().top > window.innerHeight * 0.92;
      q("[data-titulo]")
        .filter(below)
        .forEach((el) => {
          gsap.from(el, { y: 46, ...(lite ? { opacity: 0 } : { clipPath: "inset(0 0 100% 0)" }), duration: 0.8, ease: "power4.out", clearProps: "transform,clipPath,opacity", scrollTrigger: { trigger: el, start: "top 90%", once: true } });
        });
      q("[data-linhas]")
        .filter(below)
        .forEach((el) => {
          gsap.from(el.children, { x: -26, opacity: 0, duration: 0.5, stagger: 0.07, ease: "power3.out", clearProps: "transform,opacity", scrollTrigger: { trigger: el, start: "top 86%", once: true } });
        });
    },
    { dependencies: [calm, lite], revertOnUpdate: true },
  );

  return null;
}
