import { Logo } from "../layout/Brand";

/* ------------------------------------------------------------------ */
/*  Preloader — tela de abertura do primeiro carregamento do site.       */
/*                                                                       */
/*  Minimalista: a marca RoboStage sobe e uma barra fina corre embaixo.  */
/*  Só HTML + CSS (componente de servidor): aparece na 1ª pintura, sem   */
/*  esperar o React hidratar.                                            */
/*                                                                       */
/*  Quem decide se aparece é o PRELOADER_BOOT_SCRIPT, no <head>:         */
/*  · 1ª abertura da sessão  → <html data-preloader="show">, e vira      */
/*    "done" no evento load (fica no mínimo 600 ms, no máximo 4 s);      */
/*  · recarregar / voltar na mesma aba → "skip" (some antes de pintar);  */
/*  · robôs de busca e Lighthouse → "skip".                              */
/*  Navegação entre páginas não remonta o layout raiz: nunca reaparece.  */
/*                                                                       */
/*  Rede de segurança: sem JS, o <noscript> esconde; se o script falhar, */
/*  o CSS some com a tela aos 8 s (stage.css → "Preloader").             */
/*                                                                       */
/*  O nó não é removido do DOM (o React é dono dele): só fica invisível  */
/*  e sem cliques, então a hidratação não reclama.                       */
/* ------------------------------------------------------------------ */

/** sessionStorage: marcado na 1ª abertura da aba. */
export const PRELOADER_STORAGE_KEY = "stage:preloaded";

/** Tempo mínimo na tela (evita piscar) e máximo (página pesada não prende). */
const MIN_MS = 600;
const MAX_MS = 4000;

const UNSAFE_SCRIPT_CHAR_MAP: Record<string, string> = {
  "<": "\\u003C",
  ">": "\\u003E",
  "/": "\\u002F",
  "\\": "\\\\",
  "\b": "\\b",
  "\f": "\\f",
  "\n": "\\n",
  "\r": "\\r",
  "\t": "\\t",
  "\0": "\\0",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
};

function escapeUnsafeScriptChars(value: string) {
  return value.replace(/[<>\/\\\b\f\n\r\t\0\u2028\u2029]/g, (char) => UNSAFE_SCRIPT_CHAR_MAP[char] ?? char);
}

export const PRELOADER_BOOT_SCRIPT = `(function(){var d=document.documentElement,a="data-preloader";function set(v){d.setAttribute(a,v)}try{if(/bot|crawl|spider|slurp|lighthouse|pagespeed/i.test(navigator.userAgent)){set("skip");return}var k=${escapeUnsafeScriptChars(
  JSON.stringify(PRELOADER_STORAGE_KEY),
)},s=null;try{s=sessionStorage.getItem(k)}catch(e){}if(s){set("skip");return}try{sessionStorage.setItem(k,"1")}catch(e){}set("show");var t=Date.now(),f=false;function end(){if(f)return;f=true;setTimeout(function(){set("done")},Math.max(0,${MIN_MS}-(Date.now()-t)))}if(document.readyState==="complete")end();else window.addEventListener("load",end,{once:true});setTimeout(end,${MAX_MS})}catch(e){set("done")}})();`;

export function Preloader({ label = "Carregando o RoboStage" }: { label?: string }) {
  return (
    <div
      id="stage-preloader"
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[100] grid place-items-center bg-base-100 px-6"
    >
      <span className="sr-only">{label}</span>

      {/* Duas camadas: a de fora sobe na saída (transição), a de dentro sobe
          na entrada (animação com fill "both", que travaria o transform). */}
      <div data-preloader-mark aria-hidden>
        <div className="flex flex-col items-center gap-5 motion-safe:animate-rise">
          <Logo logoSize="4xl" className="sm:text-5xl" />

          {/* Trilha com canto recortado da marca; a barra corre e volta. */}
          <span className="stage-corner-sm relative block h-1 w-28 overflow-hidden bg-base-content/10">
            <span className="absolute inset-y-0 left-0 w-2/5 bg-primary motion-safe:[animation:stage-loader-sweep_1.2s_var(--ease-in-out)_infinite] motion-reduce:w-full motion-reduce:opacity-70" />
          </span>
        </div>
      </div>

      <noscript>
        <style>{"#stage-preloader{display:none}"}</style>
      </noscript>
    </div>
  );
}
