/* ------------------------------------------------------------------ */
/*  Modo leve — script de boot (roda no <head>, antes da 1ª pintura).  */
/*                                                                     */
/*  Decide entre <html data-perf="lite"> e data-perf="full" sem        */
/*  esperar o React: assim o aparelho fraco já pinta a página sem      */
/*  textura, desfoque e enfeites animados, em vez de pintar tudo e     */
/*  "desligar" depois.                                                 */
/*                                                                     */
/*  Sem "use client" e sem imports: é só uma string, segura para o     */
/*  layout de servidor (app/layout.tsx).                               */
/* ------------------------------------------------------------------ */

/** localStorage: "lite" | "full" | ausente (= automático). */
export const PERF_STORAGE_KEY = "stage:perf";
/** sessionStorage: "lite" quando o teste de quadros da sessão achou o aparelho lento. */
export const PERF_PROBE_KEY = "stage:perf:probe";

/**
 * Serializa string para uso seguro dentro de script inline em HTML.
 * Além do JSON.stringify, escapa caracteres que podem quebrar o contexto
 * de <script> ou o parser JS em algumas situações.
 */
function toSafeInlineJsString(value: string): string {
  return JSON.stringify(value).replace(/[<>/\u2028\u2029]/g, (ch) => {
    switch (ch) {
      case "<":
        return "\\u003C";
      case ">":
        return "\\u003E";
      case "/":
        return "\\u002F";
      case "\u2028":
        return "\\u2028";
      case "\u2029":
        return "\\u2029";
      default:
        return ch;
    }
  });
}

/**
 * Regras do automático (qualquer uma liga o modo leve):
 * - economia de dados ligada ou rede 2g;
 * - até 2 GB de RAM (`navigator.deviceMemory`) ou até 2 núcleos;
 * - até 4 GB de RAM **e** até 4 núcleos (celulares de entrada);
 * - o teste de quadros desta sessão já marcou o aparelho como lento
 *   (`PerfProbe`, para navegadores que não expõem RAM, como Safari/Firefox).
 */
export const PERF_BOOT_SCRIPT = `(function(){try{var d=document.documentElement,k=${toSafeInlineJsString(
  PERF_STORAGE_KEY,
)},p=null,l=false,s="auto";try{p=localStorage.getItem(k)}catch(e){}if(p==="lite"||p==="full"){l=p==="lite";s="user"}else{var n=navigator,c=n.connection||{},m=n.deviceMemory||0,h=n.hardwareConcurrency||0;l=!!(c.saveData||/(^|-)2g$/.test(c.effectiveType||"")||(m&&m<=2)||(h&&h<=2)||(m&&m<=4&&h&&h<=4));try{if(sessionStorage.getItem(${toSafeInlineJsString(
  PERF_PROBE_KEY,
)})==="lite"){l=true;s="probe"}}catch(e){}}d.setAttribute("data-perf",l?"lite":"full");d.setAttribute("data-perf-source",s)}catch(e){}})();`;
