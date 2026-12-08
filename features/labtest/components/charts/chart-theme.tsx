"use client";

// ---------------------------------------------------------------------------
// Tema dos gráficos do LabTest, alinhado à Stage UI.
//
// - Superfície, texto, eixos e grade vêm dos tokens do daisyUI ativo (claro ou
//   escuro), convertidos para hex/rgba: SVGs com var() não sobrevivem ao
//   html2canvas na exportação em PDF.
// - As cores das séries NÃO são mais os tokens de status (success, warning,
//   error): elas repetiam tons quase iguais (vermelho primário × erro, amarelo
//   × aviso). Agora são duas paletas categóricas fixas, uma por modo, que
//   partem das cores da marca e passam no validador de paleta (faixa de
//   luminosidade, croma, separação para daltonismo entre vizinhas e contraste).
//   Ordem fixa, nunca reciclada: 0 vermelho, 1 azul, 2 âmbar, 3 magenta,
//   4 verde, 5 ciano, 6 laranja, 7 verde-água.
// - `status` (bom / atenção / crítico) fica reservado para estado e
//   `sequential` para magnitude (mapas de calor).
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from "react";

export interface ChartTheme {
  /** Cores categóricas (identidade), na ordem fixa. */
  series: string[];
  /** Matiz única para magnitude (mapas de calor, intensidade). */
  sequential: string;
  /** Estados reservados — sempre com rótulo ou ícone ao lado. */
  status: { good: string; warning: string; critical: string };
  grid: string;
  axis: string;
  text: string;
  surface: string;
  mode: "light" | "dark";
}

/** Validada contra a superfície clara (#fdfcf8). O âmbar (2) pede rótulo/tabela ao lado. */
export const SERIES_LIGHT = ["#cf2a2a", "#3b63c6", "#c48a10", "#a8479a", "#4f8a2e", "#2f9bc4", "#e0672a", "#0f9488"];
/** Validada contra a superfície escura (#1d1a17). */
export const SERIES_DARK = ["#e04444", "#6b8fe0", "#c68c24", "#c46bb6", "#6fb04a", "#3fa3cd", "#e2763e", "#2fb5a6"];

const FALLBACK: ChartTheme = {
  series: SERIES_LIGHT,
  sequential: "#1e459f",
  status: { good: "#4f7a2a", warning: "#e5a52f", critical: "#d94a2f" },
  grid: "rgba(27,21,15,0.08)",
  axis: "rgba(27,21,15,0.55)",
  text: "#1b150f",
  surface: "#fdfcf8",
  mode: "light",
};

/** Especificação das marcas (igual em todos os gráficos do LabTest). */
export const CHART_MARKS = {
  /** Espessura das linhas. */
  line: 2,
  /** Raio do ponto (≥ 8px de diâmetro) e do ponto ativo no hover. */
  dot: 4,
  activeDot: 6,
  /** Anel da cor da superfície em volta de pontos e entre fatias/segmentos. */
  ring: 2,
  /** Cantos arredondados só na ponta da barra (base reta no eixo). */
  barRadius: 4,
  /** Preenchimento de área. */
  areaOpacity: 0.14,
  /** Fonte dos eixos e rótulos. */
  tick: 11,
  label: 10,
} as const;

function toRgb(value: string): [number, number, number] | null {
  if (!value) return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = "#000";
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

const hex = (rgb: [number, number, number]) => `#${rgb.map((n) => n.toString(16).padStart(2, "0")).join("")}`;

/** Luminância relativa (WCAG) para decidir se a superfície é clara ou escura. */
const luminance = ([r, g, b]: [number, number, number]) => {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};

function readTheme(el: HTMLElement): ChartTheme {
  const style = getComputedStyle(el);
  const read = (token: string) => toRgb(style.getPropertyValue(token).trim());
  const readHex = (token: string, fallback: string) => {
    const rgb = read(token);
    return rgb ? hex(rgb) : fallback;
  };

  const content = read("--color-base-content");
  const surface = read("--color-base-100");
  const mode = surface && luminance(surface) < 0.2 ? "dark" : "light";

  return {
    series: mode === "dark" ? SERIES_DARK : SERIES_LIGHT,
    sequential: readHex("--color-secondary", FALLBACK.sequential),
    status: {
      good: readHex("--color-success", FALLBACK.status.good),
      warning: readHex("--color-warning", FALLBACK.status.warning),
      critical: readHex("--color-error", FALLBACK.status.critical),
    },
    // Grade e eixos recessivos: o dado é que chama atenção.
    grid: content ? `rgba(${content.join(",")},${mode === "dark" ? 0.12 : 0.08})` : FALLBACK.grid,
    axis: content ? `rgba(${content.join(",")},0.55)` : FALLBACK.axis,
    text: content ? hex(content) : FALLBACK.text,
    surface: surface ? hex(surface) : FALLBACK.surface,
    mode,
  };
}

export function useChartTheme() {
  const ref = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState<ChartTheme>(FALLBACK);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const next = readTheme(el);
      setTheme((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };

    update();

    const observer = new MutationObserver(update);
    const options = { attributes: true, attributeFilter: ["data-theme", "class"] };
    observer.observe(document.documentElement, options);
    const scope = el.closest("[data-theme]");
    if (scope && scope !== document.documentElement) observer.observe(scope, options);

    return () => observer.disconnect();
  }, []);

  return { ref, theme };
}
