/**
 * Troca de tema em "bolha": o tema novo nasce como um círculo no botão que
 * foi clicado e cresce até cobrir a tela inteira.
 *
 * Usa a View Transitions API: o navegador tira uma foto da página no tema
 * antigo, aplica o novo e revela a foto nova com um clip-path circular
 * (estilos em stage.css, seção "Troca de tema em bolha").
 *
 * Sem animação, a troca é instantânea, como antes:
 *   · navegador sem `document.startViewTransition` (Firefox antigo);
 *   · menos movimento (mesma regra de prefersReducedMotion() em core/Motion.tsx:
 *     data-motion="off", ou o sistema pede reduce sem data-motion="full");
 *   · modo leve (<html data-perf="lite">), em aparelhos fracos.
 */

type Origin = { x: number; y: number };

const DURATION = 620;
/* Sai rápido do botão e desacelera no fim, como uma bolha que se espalha. */
const EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

function shouldAnimate(): boolean {
  if (typeof document === "undefined" || typeof document.startViewTransition !== "function") return false;
  const html = document.documentElement;
  if (html.dataset.perf === "lite") return false;
  if (html.dataset.motion === "off") return false;
  if (html.dataset.motion === "full") return true;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Centro do elemento clicado (também serve para quem usa o teclado). */
export function originOf(el: Element | null | undefined): Origin {
  if (!el) return { x: window.innerWidth / 2, y: 0 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/**
 * Aplica `apply()` (que muda o data-theme) com a bolha saindo de `origin`.
 * Devolve quando a troca terminou (ou imediatamente, sem animação).
 */
export async function switchThemeWithBubble(apply: () => void, origin: Origin): Promise<void> {
  if (!shouldAnimate()) {
    apply();
    return;
  }

  const html = document.documentElement;
  // Raio até o canto mais distante: a bolha sempre cobre a tela toda.
  const radius = Math.hypot(
    Math.max(origin.x, window.innerWidth - origin.x),
    Math.max(origin.y, window.innerHeight - origin.y),
  );

  html.dataset.themeTransition = "bubble";
  const transition = document.startViewTransition(async () => {
    apply();
    // Uma tarefa para o React redesenhar o que observa o tema (o ícone do
    // botão, via MutationObserver) antes da foto do tema novo. Não usar
    // requestAnimationFrame aqui: a renderização fica pausada durante este
    // callback, o rAF só dispararia no tempo limite (~4 s) e a transição
    // seria pulada.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  });

  try {
    await transition.ready;
    const { x, y } = origin;
    html.animate(
      {
        clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
      },
      { duration: DURATION, easing: EASING, pseudoElement: "::view-transition-new(root)" },
    );
    await transition.finished;
  } catch {
    // Transição pulada (outra começou, aba oculta etc.): o tema já foi aplicado.
  } finally {
    delete html.dataset.themeTransition;
  }
}
