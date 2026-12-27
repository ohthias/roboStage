/**
 * Peças Technic e System em medidas de verdade: a forma vem da biblioteca LDraw
 * (`scripts/lego-parts.json`), e o peso, do volume da malha em ABS. As cores e as
 * quantidades são as do conjunto 45678 (SPIKE Prime); quantidade 0 é peça de fora dele.
 */
import type { PartDef, PartLook } from "./catalog";

const AZURE = "#36aebf";
const MAGENTA = "#923978";
const YELLOW = "#f2cd37";
const BLACK = "#1b2a34";
const GREY = "#a0a5a9";
const WHITE = "#f4f4f4";
const RED = "#c91a09";
const BLUE = "#0055bf";
const GREEN = "#237841";
const TAN = "#e4cd9e";
const CLEAR = "#dfeaf0";
const SILVER = "#9ca3a8";

/** nome falado de cada cor */
export const COLOR_NAME: Readonly<Record<string, string>> = { [AZURE]: "azul-turquesa", [MAGENTA]: "magenta", [YELLOW]: "amarelo", [BLACK]: "preto", [GREY]: "cinza", [WHITE]: "branco", [RED]: "vermelho", [BLUE]: "azul", [GREEN]: "verde", [TAN]: "bege", [CLEAR]: "transparente", [SILVER]: "prata" };

type Row = [id: string, design: string, name: string, look: PartLook, size: [number, number, number], mass: number, colors: string[], kit: number];
const ROWS: Row[] = [
  ["viga-2", "43857", "Viga 2 furos", "beam", [8, 16, 8], 0.42, [AZURE], 4],
  ["viga-3", "32523", "Viga 3 furos", "beam", [8, 24, 8], 0.68, [YELLOW], 8],
  ["viga-5", "32316", "Viga 5 furos", "beam", [8, 40, 8], 1.2, [MAGENTA], 5],
  ["viga-7", "32524", "Viga 7 furos", "beam", [8, 56, 8], 1.72, [AZURE], 7],
  ["viga-9", "40490", "Viga 9 furos", "beam", [8, 72, 8], 2.24, [BLACK], 5],
  ["viga-11", "32525", "Viga 11 furos", "beam", [8, 88, 8], 2.76, [MAGENTA], 5],
  ["viga-13", "41239", "Viga 13 furos", "beam", [8, 104, 8], 3.27, [AZURE], 4],
  ["viga-15", "32278", "Viga 15 furos", "beam", [8, 120, 8], 3.79, [BLACK], 6],
  ["angulo-45", "32009", "Viga dupla de 45°", "beam", [40, 72, 8], 2.93, [BLACK], 5],
  ["angulo-53-3x7", "32271", "Viga de 53° com 3 e 7 furos", "beam", [20, 64, 8], 2.31, [YELLOW], 4],
  ["angulo-53-4x4", "32348", "Viga de 53° com 4 e 4 furos", "beam", [26.4, 45.6, 8], 1.79, [BLACK], 5],
  ["quadro-5x7", "64179", "Quadro 5 × 7", "frame", [40, 56, 8], 5.48, [BLACK], 2],
  ["quadro-7x11", "39794", "Quadro 7 × 11", "frame", [56, 88, 8], 9.29, [MAGENTA], 2],
  ["quadro-11x15", "39790", "Quadro 11 × 15", "frame", [88, 120, 8], 14.02, [AZURE], 2],
  ["placa-base", "39369", "Placa-base 11 × 19", "frame", [88, 152, 8], 56.18, [YELLOW], 2],
  ["angulo-2x4", "32140", "Viga em L 2 × 4", "angle", [16, 32, 8], 1.21, [YELLOW], 5],
  ["angulo-3x5", "32526", "Viga em L 3 × 5", "angle", [24, 40, 8], 1.7, [AZURE], 5],
  ["te-3x3", "60484", "Viga em T 3 × 3", "tee", [24, 24, 8], 1.16, [BLACK], 5],
  ["painel-3x11", "15458", "Painel 3 × 11", "panel", [24, 88, 8], 5.82, [BLACK], 2],
  ["painel-curvo", "11954", "Painel curvo 3 × 11", "panel", [16, 88, 23.6], 7.2, [AZURE], 2],
  ["rampa-1x2", "85984", "Rampa 1 × 2", "panel", [8, 16, 6.2], 0.37, [YELLOW], 4],
  ["curva-2x3", "24309", "Curva 2 × 3", "panel", [16, 24, 9.6], 1.42, [YELLOW], 4],
  ["curva-2x6", "44126", "Curva 2 × 6", "panel", [16, 48, 9.6], 3.1, [BLACK], 4],
  ["asa-esq", "41750", "Asa curva 3 × 8 esquerda", "panel", [24, 64, 20.8], 3.8, [AZURE], 1],
  ["asa-dir", "41749", "Asa curva 3 × 8 direita", "panel", [24, 64, 20.8], 3.8, [AZURE], 1],
  ["parabrisa", "41751", "Cobertura curva 6 × 8", "panel", [48, 64, 20.8], 4.94, [AZURE], 1],
  ["painel-5x11", "64782", "Painel 5 × 11", "panel", [40, 88, 8], 7.73, [WHITE], 0],
  ["h-3x5", "14720", "Quadro em H 3 × 5", "brick", [24, 40, 8], 1.81, [GREY], 4],
  ["bloco-3x3", "39793", "Bloco de encaixe 3 × 3", "brick", [24, 24, 8], 2.16, [BLACK, MAGENTA], 14],
  ["bloco-1x3", "32184", "Bloco 1 × 3 com dois eixos", "brick", [8, 24, 8], 0.61, [WHITE], 4],
  ["bloco-pinos", "48989", "Bloco 3 furos com 4 pinos", "brick", [8, 24, 24], 1.42, [GREY], 12],
  ["bloco-pinos-90", "55615", "Bloco de 90° com 4 pinos", "brick", [8, 32, 32], 2.17, [GREY], 4],
  ["conector-1", "32013", "Conector angular 1", "brick", [8, 15.6, 7.2], 0.38, [GREY], 5],
  ["conector-2", "32034", "Conector angular 2 (180°)", "brick", [8, 24, 7.2], 0.72, [BLACK], 5],
  ["conector-4", "32192", "Conector angular 4 (135°)", "brick", [8, 23, 14.6], 0.68, [WHITE], 5],
  ["conector-6", "32014", "Conector angular 6 (90°)", "brick", [8, 15.6, 15.6], 0.61, [YELLOW], 5],
  ["cremalheira", "64781", "Cremalheira 13", "brick", [8, 104, 8], 2.7, [BLACK], 2],
  ["direcao", "32005", "Braço de direção 6", "brick", [8, 48, 4.8], 0.48, [BLACK], 3],
  ["dente", "41669", "Dente 1 × 3", "brick", [7.2, 22.8, 8], 0.52, [WHITE], 2],
  ["tijolo-2x4", "39789", "Tijolo 2 × 4", "brick", [16, 32, 9.6], 2.86, [BLUE, GREEN, MAGENTA, RED, YELLOW], 15],
  ["placa-2x16", "4282", "Placa 2 × 16", "brick", [16, 128, 3.2], 5.71, [MAGENTA], 2],
  ["placa-2x8", "3738", "Placa 2 × 8", "brick", [16, 64, 3.2], 2.64, [BLACK], 4],
  ["clipe-cabo", "49283", "Clipe para cabo", "brick", [7.2, 8, 15.2], 0.36, [BLUE, GREEN, MAGENTA, AZURE, RED, YELLOW], 17],
  ["tijolo-1x6", "3894", "Tijolo Technic 1 × 6", "brick", [8, 48, 9.6], 2.32, [GREY], 0],
  ["eixo-2", "32062", "Eixo 2 com ranhuras", "axle", [4.8, 16, 4.8], 0.19, [RED], 12],
  ["eixo-3", "4519", "Eixo 3", "axle", [4.8, 24, 4.8], 0.31, [YELLOW], 10],
  ["eixo-4", "3705", "Eixo 4", "axle", [4.8, 32, 4.8], 0.41, [BLACK], 4],
  ["eixo-5", "32073", "Eixo 5", "axle", [4.8, 40, 4.8], 0.52, [GREY], 6],
  ["eixo-7", "44294", "Eixo 7", "axle", [4.8, 56, 4.8], 0.72, [YELLOW], 6],
  ["eixo-8", "3707", "Eixo 8", "axle", [4.8, 64, 4.8], 0.83, [BLACK], 6],
  ["eixo-9", "60485", "Eixo 9", "axle", [4.8, 72, 4.8], 0.93, [GREY], 6],
  ["eixo-11", "23948", "Eixo 11", "axle", [4.8, 88, 4.8], 1.14, [YELLOW], 3],
  ["pino", "2780", "Pino com atrito", "pin", [6.4, 16, 6.2], 0.19, [BLACK], 72],
  ["pino-3", "6558", "Pino longo com atrito", "pin", [6.4, 24, 6.2], 0.29, [BLUE], 14],
  ["pino-eixo", "3749", "Pino com eixo, sem atrito", "pin", [6.4, 16, 6.4], 0.2, [TAN], 30],
  ["pino-eixo-longo", "18651", "Pino longo com eixo 2", "pin", [6.4, 24, 6.4], 0.32, [BLACK], 15],
  ["pino-bucha", "32054", "Pino longo com bucha", "pin", [7.2, 24, 7.2], 0.32, [GREY], 10],
  ["pino-furo", "87082", "Pino longo com furo no meio", "pin", [7.2, 24, 8], 0.54, [GREY], 2],
  ["pino-esfera", "6628", "Pino com esfera", "pin", [6.4, 15.2, 6.4], 0.25, [BLACK], 6],
  ["luva-pino", "62462", "Luva para pino", "pin", [7.2, 16, 7.2], 0.32, [YELLOW], 2],
  ["mangueira", "57539", "Mangueira flexível", "pin", [5, 152, 5], 1.5, [SILVER], 2],
  ["soquete-esfera", "39370", "Soquete da esfera 3 × 5", "standoff", [22.4, 39.2, 34.8], 3.72, [AZURE], 1],
  ["esfera", "52629", "Esfera de 19 mm", "standoff", [19.2, 19.2, 19.2], 3.85, [WHITE], 1],
  ["luva-eixo", "59443", "Luva para eixo", "standoff", [6.8, 16, 7], 0.36, [WHITE], 3],
  ["luva-flexivel", "45590", "Luva flexível dupla", "standoff", [8, 15.2, 7.2], 0.51, [BLACK], 6],
  ["bucha", "6590", "Bucha", "standoff", [8, 7.2, 7.2], 0.13, [GREY], 10],
  ["polia", "4185a", "Polia para correia", "standoff", [4, 24, 24], 0.83, [BLACK], 2],
  ["pneu-polia", "2815", "Pneu da polia", "standoff", [3.2, 30.4, 30.4], 0.83, [BLACK], 2],
  ["aro-18", "56903", "Aro de roda 18 × 8", "standoff", [8, 16.8, 16.8], 1.08, [WHITE], 3],
  ["pneu-24", "61254", "Pneu 24 × 7", "standoff", [7.2, 23.7, 23.7], 1.3, [BLACK], 3],
  ["prato", "44375b", "Prato 6 × 6 transparente", "standoff", [48, 48, 8], 2.76, [CLEAR], 2],
  ["tijolo-redondo", "3941", "Tijolo redondo 2 × 2", "standoff", [16, 16, 9.6], 1.21, [WHITE], 6],
  ["placa-redonda", "4032b", "Placa redonda 2 × 2 com eixo", "standoff", [16, 16, 3.2], 0.52, [AZURE], 6],
  ["azulejo-1x1", "98138", "Azulejo redondo 1 × 1", "standoff", [8, 8, 3.2], 0.13, [BLACK, WHITE], 12],
  ["azulejo-redondo", "14769", "Azulejo redondo 2 × 2", "standoff", [16, 16, 3.2], 0.42, [WHITE], 2],
  ["azulejo-furo", "15535", "Azulejo 2 × 2 com furo", "standoff", [16, 16, 3.2], 0.39, [BLACK], 4],
  ["placa-pino", "18674", "Placa redonda com um pino", "standoff", [16, 16, 3.2], 0.43, [WHITE], 2],
  ["elastico", "85546", "Elástico", "standoff", [34.5, 1.5, 34.5], 0.2, [YELLOW], 4],
  ["engrenagem-12", "32270", "Engrenagem 12 dentes", "gear", [8, 14, 14], 0.75, [BLACK], 3],
  ["engrenagem-20", "18575", "Engrenagem 20 dentes", "gear", [8, 22, 22], 1.26, [TAN], 3],
  ["engrenagem-28", "46372", "Engrenagem 28 dentes", "gear", [8, 30, 30], 2.27, [GREY], 3],
  ["engrenagem-36", "32498", "Engrenagem 36 dentes", "gear", [8, 38, 38], 3.7, [BLACK], 3],
  ["engrenagem-8", "3647", "Engrenagem 8 dentes", "gear", [8, 10, 10], 0.23, [GREY], 0],
  ["engrenagem-16", "4019", "Engrenagem 16 dentes", "gear", [8, 18, 18], 0.82, [GREY], 0],
  ["engrenagem-24", "3648b", "Engrenagem 24 dentes", "gear", [8, 26, 26], 1.18, [GREY], 0],
  ["engrenagem-40", "3649", "Engrenagem 40 dentes", "gear", [8, 42, 42], 3.51, [GREY], 0],
];

export const LEGO_PARTS: PartDef[] = ROWS.map(([id, design, name, look, size, mass, colors, kit]) => ({
  id: `lego-${id}`,
  name,
  group: "technic",
  system: "lego",
  look,
  size,
  mass,
  color: colors[0],
  colors,
  approx: true,
  design,
  kit,
}));
