import { esc, n } from "./svg";

/**
 * Ilustrações do ThinkLab. Desenho próprio, uma gramática só: contorno de 2,5
 * na cor da tinta, dois tons escolhidos pela pessoa, canto recortado da Stage UI
 * e vista de cima ou de frente, nunca perspectiva.
 *
 * Os ids e as opções vão nos quadros salvos: não renomear.
 */
export type ArtColors = { ink: string; paper: string; a: string; aSoft: string; onA: string; b: string; bSoft: string; onB: string; metal: string };

export type ArtOption =
  | { id: string; label: string; type: "choice"; choices: { value: string; label: string }[]; default: string }
  | { id: string; label: string; type: "number"; min: number; max: number; default: number }
  | { id: string; label: string; type: "text"; max: number; default: string };

export type ArtValues = Record<string, number | string | boolean>;

export type ArtPiece = {
  id: string;
  label: string;
  group: "Robô" | "Arena" | "Equipe e projeto";
  tags?: string;
  /** Tamanho da área de desenho, em unidades da peça. */
  w: number;
  h: number;
  options?: ArtOption[];
  draw: (c: ArtColors, o: ArtValues) => string;
};

const L = (c: ArtColors) => `stroke="${c.ink}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"`;
const p = (d: string, fill: string, c: ArtColors) => `<path d="${d}" fill="${fill}" ${L(c)}/>`;
const line = (d: string, c: ArtColors) => `<path d="${d}" fill="none" ${L(c)}/>`;
const dot = (x: number, y: number, r: number, fill: string, c?: ArtColors) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${c ? ` ${L(c)}` : ""}/>`;
const box = (x: number, y: number, w: number, h: number, r = 3) =>
  `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
/** Canto recortado: arredonda só o alto à esquerda e o baixo à direita. */
const cut = (x: number, y: number, w: number, h: number, r = 10) =>
  `M${x + r} ${y}H${x + w - 2}Q${x + w} ${y} ${x + w} ${y + 2}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + 2}Q${x} ${y + h} ${x} ${y + h - 2}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;

export function gearPath(cx: number, cy: number, r: number, teeth: number) {
  const inner = r * (1 - Math.min(0.2, 2.2 / teeth));
  const step = (Math.PI * 2) / teeth;
  let d = "";
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    const pts: [number, number][] = [
      [inner, a - step * 0.3],
      [r, a - step * 0.17],
      [r, a + step * 0.17],
      [inner, a + step * 0.3],
    ];
    d += pts.map(([rad, ang], k) => `${i || k ? "L" : "M"}${n(cx + Math.cos(ang) * rad)} ${n(cy + Math.sin(ang) * rad)}`).join("");
  }
  return `${d}Z`;
}

const treads = (x: number, y: number, w: number, h: number, c: ArtColors) =>
  p(box(x, y, w, h, 4), c.ink, c) + [0.25, 0.5, 0.75].map((t) => `<path d="M${x + 2} ${n(y + h * t)}h${w - 4}" stroke="${c.metal}" stroke-width="1.6"/>`).join("");

export const ART: ArtPiece[] = [
  {
    id: "robo",
    label: "Robô de cima",
    group: "Robô",
    tags: "robot base fll obr ftc rodas garra",
    w: 120,
    h: 130,
    options: [
      { id: "rodas", label: "Rodas", type: "choice", default: "2", choices: [{ value: "2", label: "2" }, { value: "4", label: "4" }, { value: "esteira", label: "Esteira" }] },
      { id: "frente", label: "Frente", type: "choice", default: "garra", choices: [{ value: "nada", label: "Livre" }, { value: "garra", label: "Garra" }, { value: "pa", label: "Pá" }] },
      { id: "sensores", label: "Sensores", type: "number", min: 0, max: 4, default: 2 },
    ],
    draw: (c, o) => {
      let s = "";
      if (o.rodas === "esteira") s += treads(8, 40, 17, 78, c) + treads(95, 40, 17, 78, c);
      else if (o.rodas === "4") for (const y of [42, 90]) s += treads(10, y, 15, 27, c) + treads(95, y, 15, 27, c);
      else s += treads(8, 62, 16, 38, c) + treads(96, 62, 16, 38, c);
      if (o.frente === "garra") s += p("M46 38V24L30 14L33 5L52 14V38Z", c.b, c) + p("M74 38V24L90 14L87 5L68 14V38Z", c.b, c);
      if (o.frente === "pa") s += line("M44 36V20M76 36V20", c) + p("M18 8H102L96 22H24Z", c.b, c);
      s += p(cut(24, 36, 72, 84, 14), c.a, c);
      s += p(cut(38, 62, 44, 34, 7), c.paper, c);
      // Tela do hub: a matriz de luz, com o coração do RoboStage no lugar de um rosto.
      const lit = new Set([6, 8, 10, 11, 12, 13, 14, 16, 17, 18, 22]);
      for (let i = 0; i < 25; i++) s += `<rect x="${50 + (i % 5) * 4.2}" y="${69 + Math.floor(i / 5) * 4.2}" width="3" height="3" rx=".6" fill="${lit.has(i) ? c.a : c.metal}" fill-opacity="${lit.has(i) ? 1 : 0.45}"/>`;
      s += line("M40 108H80", c);
      const k = Number(o.sensores) || 0;
      for (let i = 0; i < k; i++) {
        const x = 60 + (i - (k - 1) / 2) * 16;
        s += p(box(x - 6, 42, 12, 11, 2), c.ink, c) + dot(x, 47.5, 2.6, c.b);
      }
      return s;
    },
  },
  {
    id: "robo-lado",
    label: "Robô de lado",
    group: "Robô",
    tags: "robot perfil lateral",
    w: 130,
    h: 100,
    options: [{ id: "braco", label: "Braço", type: "choice", default: "alto", choices: [{ value: "nada", label: "Sem" }, { value: "baixo", label: "Baixo" }, { value: "alto", label: "Alto" }] }],
    draw: (c, o) => {
      let s = "";
      if (o.braco === "alto") s += p("M74 40L104 10L111 17L82 47Z", c.b, c) + p("M102 6L122 6L122 14L114 24L102 16Z", c.b, c);
      if (o.braco === "baixo") s += p("M78 44L108 58L104 67L74 53Z", c.b, c) + p("M102 56L124 62V72H100Z", c.b, c);
      s += p(cut(16, 42, 78, 34, 12), c.a, c) + p(cut(28, 24, 42, 22, 7), c.paper, c) + line("M36 35H62", c);
      s += dot(78, 46, 5, c.paper, c) + p(box(90, 66, 12, 12, 2), c.ink, c) + dot(96, 78, 2.4, c.b);
      for (const [x, r] of [[34, 18], [80, 12]] as const) s += dot(x, 94 - r, r, c.ink, c) + dot(x, 94 - r, r * 0.55, c.metal) + dot(x, 94 - r, 2.4, c.ink);
      return s;
    },
  },
  {
    id: "hub",
    label: "Hub",
    group: "Robô",
    tags: "controlador spike cérebro cerebro",
    w: 100,
    h: 80,
    draw: (c) => {
      let s = "";
      for (const y of [16, 34, 52]) s += p(box(4, y, 12, 12, 2), c.b, c) + p(box(84, y, 12, 12, 2), c.b, c);
      s += p(cut(14, 6, 72, 68, 12), c.a, c) + p(cut(26, 14, 48, 36, 7), c.paper, c);
      for (let i = 0; i < 25; i++) s += `<rect x="${37 + (i % 5) * 5.4}" y="${19 + Math.floor(i / 5) * 5.4}" width="4" height="4" rx=".8" fill="${[5, 6, 8, 9, 12, 16, 17, 18].includes(i) ? c.a : c.metal}"/>`;
      return s + dot(50, 62, 6, c.paper, c) + line("M34 62h-6M66 62h6", c);
    },
  },
  {
    id: "motor",
    label: "Motor",
    group: "Robô",
    tags: "atuador rotação",
    w: 110,
    h: 70,
    draw: (c) =>
      line("M14 35C4 35 4 58 -2 58", c) +
      p(cut(14, 14, 58, 42, 9), c.a, c) +
      line("M26 14V56M36 14V56", c) +
      dot(80, 35, 24, c.paper, c) +
      dot(80, 35, 14, c.b, c) +
      `<path d="M80 28v14M73 35h14" stroke="${c.ink}" stroke-width="4" stroke-linecap="butt"/>`,
  },
  {
    id: "roda",
    label: "Roda",
    group: "Robô",
    tags: "pneu",
    w: 80,
    h: 80,
    draw: (c) => {
      let s = p(gearPath(40, 40, 37, 28), c.ink, c) + dot(40, 40, 24, c.a, c);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        s += dot(40 + Math.cos(a) * 15, 40 + Math.sin(a) * 15, 3.6, c.ink);
      }
      return s + dot(40, 40, 6, c.paper, c);
    },
  },
  {
    id: "engrenagem",
    label: "Engrenagem",
    group: "Robô",
    tags: "gear dentes transmissão",
    w: 90,
    h: 90,
    options: [{ id: "dentes", label: "Dentes", type: "number", min: 8, max: 40, default: 16 }],
    draw: (c, o) => {
      const t = Number(o.dentes) || 16;
      let s = p(gearPath(45, 45, 42, t), c.a, c);
      if (t >= 14) for (let i = 0; i < 4; i++) s += dot(45 + Math.cos((i * Math.PI) / 2 + Math.PI / 4) * 21, 45 + Math.sin((i * Math.PI) / 2 + Math.PI / 4) * 21, 5, c.paper, c);
      return s + dot(45, 45, 9, c.paper, c) + `<path d="M45 40v10M40 45h10" stroke="${c.ink}" stroke-width="3"/>`;
    },
  },
  {
    id: "sensor-cor",
    label: "Sensor de cor",
    group: "Robô",
    tags: "luz linha refletância",
    w: 90,
    h: 90,
    draw: (c) =>
      `<path d="M31 50L16 84H74L59 50Z" fill="${c.bSoft}"/>` +
      `<path d="M31 50L16 84M59 50L74 84" fill="none" stroke="${c.b}" stroke-width="2" stroke-dasharray="4 4"/>` +
      p(cut(22, 8, 46, 42, 10), c.a, c) + dot(45, 31, 12, c.paper, c) + dot(45, 31, 5, c.ink) + line("M8 85H82", c),
  },
  {
    id: "sensor-distancia",
    label: "Sensor de distância",
    group: "Robô",
    tags: "ultrassônico ultrassom obstáculo",
    w: 120,
    h: 70,
    draw: (c) =>
      p(cut(6, 8, 40, 54, 10), c.a, c) + dot(28, 23, 9.5, c.paper, c) + dot(28, 23, 3, c.ink) + dot(28, 47, 9.5, c.paper, c) + dot(28, 47, 3, c.ink) +
      [0, 1, 2].map((i) => `<path d="M${58 + i * 16} ${25 - i * 6}Q${68 + i * 18} 35 ${58 + i * 16} ${45 + i * 6}" fill="none" stroke="${c.b}" stroke-width="3" stroke-linecap="round"/>`).join(""),
  },
  {
    id: "garra",
    label: "Garra",
    group: "Robô",
    tags: "pinça atuador anexo",
    w: 90,
    h: 100,
    draw: (c) =>
      p("M34 50L14 34L20 8L32 12L28 30L44 42Z", c.a, c) + p("M56 50L76 34L70 8L58 12L62 30L46 42Z", c.a, c) + p(cut(28, 48, 34, 28, 7), c.b, c) + dot(38, 56, 4.5, c.paper, c) + dot(52, 56, 4.5, c.paper, c) + p(box(38, 76, 14, 20, 2), c.metal, c),
  },
  {
    id: "bateria",
    label: "Bateria",
    group: "Robô",
    tags: "energia carga",
    w: 100,
    h: 60,
    options: [{ id: "carga", label: "Carga (%)", type: "number", min: 0, max: 100, default: 70 }],
    draw: (c, o) => {
      const v = Math.max(0, Math.min(100, Number(o.carga) || 0));
      return p(box(88, 20, 8, 20, 2), c.ink, c) + p(cut(6, 8, 82, 44, 9), c.paper, c) + (v ? `<path d="${cut(13, 15, n(Math.max(10, 68 * (v / 100))), 30, 4)}" fill="${c.a}"/>` : "");
    },
  },
  {
    id: "viga",
    label: "Viga",
    group: "Robô",
    tags: "peça technic furos",
    w: 140,
    h: 26,
    options: [{ id: "furos", label: "Furos", type: "number", min: 3, max: 15, default: 7 }],
    draw: (c, o) => {
      const k = Math.max(3, Number(o.furos) || 7);
      const step = 136 / k;
      const r = Math.min(11, step / 2);
      return p(box(2, 13 - r, 136, r * 2, r), c.a, c) + Array.from({ length: k }, (_, i) => dot(2 + step * (i + 0.5), 13, r * 0.48, c.paper, c)).join("");
    },
  },
  {
    id: "mesa",
    label: "Mesa",
    group: "Arena",
    tags: "tapete fll campo arena",
    w: 150,
    h: 90,
    draw: (c) =>
      p(box(3, 3, 144, 84, 3), c.metal, c) + p(box(11, 11, 128, 68, 1), c.paper, c) + p("M11 79V47A32 32 0 0 1 43 79Z", c.a, c) + p("M139 79V47A32 32 0 0 0 107 79Z", c.b, c) +
      `<path d="M46 62C62 40 66 26 88 28S112 46 128 24" fill="none" stroke="${c.ink}" stroke-width="3.5"/>` + p(box(58, 14, 15, 11, 2), c.a, c) + p(box(92, 50, 13, 13, 2), c.b, c),
  },
  {
    id: "pista",
    label: "Ladrilho de linha",
    group: "Arena",
    tags: "obr resgate linha preta seguidor",
    w: 90,
    h: 90,
    options: [
      { id: "tipo", label: "Caminho", type: "choice", default: "curva", choices: [{ value: "reta", label: "Reta" }, { value: "curva", label: "Curva" }, { value: "cruz", label: "Cruz" }, { value: "gap", label: "Falha" }] },
      { id: "verde", label: "Marca verde", type: "choice", default: "nao", choices: [{ value: "nao", label: "Não" }, { value: "sim", label: "Sim" }] },
    ],
    draw: (c, o) => {
      const s = `stroke="${c.ink}" stroke-width="7" fill="none"`;
      const way = o.tipo === "reta" ? `<path d="M45 3V87" ${s}/>` : o.tipo === "cruz" ? `<path d="M45 3V87M3 45H87" ${s}/>` : o.tipo === "gap" ? `<path d="M45 3V30M45 60V87" ${s}/>` : `<path d="M45 87C45 60 60 45 87 45" ${s}/>`;
      return p(box(3, 3, 84, 84, 2), c.paper, c) + way + (o.verde === "sim" ? `<rect x="${o.tipo === "curva" ? 52 : 50}" y="${o.tipo === "curva" ? 62 : 50}" width="15" height="15" fill="#4f9d3a"/>` : "");
    },
  },
  {
    id: "rampa",
    label: "Rampa",
    group: "Arena",
    tags: "subida inclinação",
    w: 120,
    h: 70,
    draw: (c) => p("M4 64L78 20H116V64Z", c.a, c) + line("M78 20V64", c) + `<path d="M32 56L68 34.5M88 31H106" fill="none" stroke="${c.paper}" stroke-width="3" stroke-linecap="round" stroke-dasharray="9 8"/>`,
  },
  {
    id: "vitima",
    label: "Vítimas",
    group: "Arena",
    tags: "bola esfera resgate prata preta",
    w: 100,
    h: 60,
    draw: (c) => dot(28, 36, 20, c.metal, c) + dot(72, 36, 20, c.ink, c) + `<path d="M17 31A12 12 0 0 1 26 23M61 31A12 12 0 0 1 70 23" fill="none" stroke="${c.paper}" stroke-width="3" stroke-linecap="round"/>`,
  },
  {
    id: "bandeira",
    label: "Bandeira",
    group: "Arena",
    tags: "chegada objetivo marco",
    w: 80,
    h: 100,
    draw: (c) => p("M16 12C34 2 46 22 70 12V48C46 58 34 38 16 48Z", c.a, c) + line("M16 6V94", c) + p(box(4, 90, 24, 7, 2), c.ink, c),
  },
  {
    id: "alvo",
    label: "Alvo",
    group: "Arena",
    tags: "meta precisão",
    w: 90,
    h: 90,
    draw: (c) => dot(42, 48, 36, c.a, c) + dot(42, 48, 24, c.paper, c) + dot(42, 48, 12, c.a, c) + line("M42 48L74 16", c) + p("M70 20L72 6L84 3L82 13L88 18L78 22Z", c.b, c),
  },
  {
    id: "cone",
    label: "Obstáculo",
    group: "Arena",
    tags: "cone desvio",
    w: 80,
    h: 80,
    draw: (c) => p("M33 8H47L62 66H18Z", c.a, c) + `<path d="M27.5 35H52.5L56.5 50H23.5Z" fill="${c.paper}" ${L(c)}/>` + p(box(6, 64, 68, 10, 3), c.b, c),
  },
  {
    id: "pessoa",
    label: "Pessoa",
    group: "Equipe e projeto",
    tags: "integrante estudante técnico usuário persona",
    w: 80,
    h: 100,
    options: [
      { id: "cabelo", label: "Cabelo", type: "choice", default: "curto", choices: [{ value: "curto", label: "Curto" }, { value: "longo", label: "Longo" }, { value: "crespo", label: "Crespo" }, { value: "coque", label: "Coque" }] },
      { id: "pele", label: "Pele", type: "choice", default: "3", choices: [{ value: "1", label: "1" }, { value: "2", label: "2" }, { value: "3", label: "3" }, { value: "4", label: "4" }] },
    ],
    draw: (c, o) => {
      const skin = ({ "1": "#f3cfae", "2": "#d9a273", "3": "#a86c42", "4": "#6e4428" } as Record<string, string>)[String(o.pele)] ?? "#a86c42";
      const hair = "#2a1f1a";
      const back = o.cabelo === "longo" ? p("M20 34C20 8 60 8 60 34V66H20Z", hair, c) : o.cabelo === "crespo" ? [[24, 26], [32, 15], [48, 15], [56, 26], [40, 12]].map(([x, y]) => dot(x, y, 12, hair, c)).join("") + dot(40, 26, 19, hair) : o.cabelo === "coque" ? dot(40, 8, 7, hair, c) : "";
      return back + p("M8 98C8 72 24 64 40 64S72 72 72 98Z", c.a, c) + p("M32 52H48V66Q40 74 32 66Z", skin, c) + dot(40, 38, 18, skin, c) +
        (o.cabelo === "crespo" ? p("M23 32C28 20 52 20 57 32C46 27 34 27 23 32Z", hair, c) : p("M22 36C18 14 62 10 58 36C54 28 48 26 42 27C36 30 28 28 22 36Z", hair, c)) +
        `<path d="M40 74V98" stroke="${c.ink}" stroke-width="2.5"/>` + p(cut(48, 80, 13, 10, 3), c.b, c);
    },
  },
  {
    id: "equipe",
    label: "Equipe",
    group: "Equipe e projeto",
    tags: "time grupo integrantes",
    w: 130,
    h: 80,
    draw: (c) => {
      const one = (x: number, y: number, skin: string, shirt: string) => p(`M${x - 22} 78C${x - 22} ${y + 26} ${x - 10} ${y + 20} ${x} ${y + 20}S${x + 22} ${y + 26} ${x + 22} 78Z`, shirt, c) + dot(x, y, 13, skin, c) + p(`M${x - 13} ${y - 1}C${x - 14} ${y - 18} ${x + 14} ${y - 18} ${x + 13} ${y - 1}C${x + 6} ${y - 7} ${x - 6} ${y - 7} ${x - 13} ${y - 1}Z`, "#2a1f1a", c);
      return one(28, 30, "#d9a273", c.b) + one(102, 30, "#6e4428", c.b) + one(65, 22, "#a86c42", c.a);
    },
  },
  {
    id: "balao",
    label: "Fala",
    group: "Equipe e projeto",
    tags: "balão comentário entrevista",
    w: 110,
    h: 84,
    draw: (c) => p("M16 6H102Q106 6 106 10V48Q106 60 94 60H46L26 78V60H8Q4 60 4 56V18Q4 6 16 6Z", c.a, c) + `<path d="M20 25H86M20 41H64" stroke="${c.onA}" stroke-width="4" stroke-linecap="round"/>`,
  },
  {
    id: "caderno",
    label: "Caderno",
    group: "Equipe e projeto",
    tags: "engenharia portfólio diário documento",
    w: 84,
    h: 100,
    draw: (c) => p(cut(14, 5, 64, 90, 12), c.a, c) + p(cut(28, 20, 38, 24, 6), c.paper, c) + line("M36 29H58M36 36H50", c) + [18, 34, 50, 66, 82].map((y) => p(box(6, y - 3, 16, 6, 3), c.metal, c)).join(""),
  },
  {
    id: "notebook",
    label: "Computador",
    group: "Equipe e projeto",
    tags: "programação código laptop",
    w: 120,
    h: 84,
    draw: (c) => p(cut(18, 6, 84, 58, 9), c.a, c) + p(box(26, 14, 68, 42, 2), c.ink, c) + `<path d="M34 24H52M42 32H70M42 40H60M34 48H46" stroke="${c.metal}" stroke-width="3.5" stroke-linecap="round"/><path d="M58 24H76" stroke="${c.b}" stroke-width="3.5" stroke-linecap="round"/>` + p("M6 64H114L108 77H12Z", c.metal, c),
  },
  {
    id: "prancheta",
    label: "Prancheta",
    group: "Equipe e projeto",
    tags: "checklist avaliação rubrica juiz",
    w: 80,
    h: 100,
    draw: (c) => p(cut(6, 12, 68, 84, 11), c.a, c) + p(box(15, 22, 50, 65, 2), c.paper, c) + p(cut(26, 5, 28, 15, 5), c.metal, c) + [38, 54, 70].map((y, i) => (i < 2 ? `<path d="M21 ${y}l4 4l7-8" fill="none" stroke="${c.b}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>` : p(box(22, y - 4, 9, 9, 1), c.paper, c)) + line(`M39 ${y}H58`, c)).join(""),
  },
  {
    id: "cronometro",
    label: "Cronômetro",
    group: "Equipe e projeto",
    tags: "tempo round 2:30",
    w: 90,
    h: 104,
    options: [{ id: "tempo", label: "Tempo", type: "text", max: 5, default: "2:30" }],
    draw: (c, o) => p(box(37, 4, 16, 12, 2), c.b, c) + p("M70 22L78 14L84 20L77 28Z", c.b, c) + dot(45, 60, 40, c.a, c) + dot(45, 60, 30, c.paper, c) + `<text x="45" y="67" text-anchor="middle" font-family="Roboto, Arial, sans-serif" font-weight="700" font-size="20" fill="${c.ink}">${esc(String(o.tempo ?? "2:30").slice(0, 5))}</text>` + [0, 1, 2, 3].map((i) => `<path d="M45 33v5" stroke="${c.ink}" stroke-width="2.5" transform="rotate(${i * 90} 45 60)"/>`).join(""),
  },
  {
    id: "trofeu",
    label: "Troféu",
    group: "Equipe e projeto",
    tags: "prêmio premiação vitória",
    w: 90,
    h: 100,
    draw: (c) => line("M24 18H8C8 36 16 44 28 46M66 18H82C82 36 74 44 62 46", c) + p("M22 8H68V34C68 50 58 60 45 60S22 50 22 34Z", c.a, c) + p("M40 60H50V76H40Z", c.a, c) + p(cut(24, 76, 42, 18, 6), c.b, c) + `<path d="M31 18V34" stroke="${c.paper}" stroke-width="4" stroke-linecap="round"/>`,
  },
  {
    id: "ideia",
    label: "Ideia",
    group: "Equipe e projeto",
    tags: "lâmpada inovação solução",
    w: 80,
    h: 100,
    draw: (c) => p("M40 8C20 8 10 22 10 38C10 54 24 58 27 72H53C56 58 70 54 70 38C70 22 60 8 40 8Z", c.a, c) + `<path d="M30 40L36 48L40 38L44 48L50 40M40 50V71" fill="none" stroke="${c.onA}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` + p("M28 72H52V84L46 92H34L28 84Z", c.metal, c) + line("M28 79H52", c),
  },
  {
    id: "lupa",
    label: "Pesquisa",
    group: "Equipe e projeto",
    tags: "lupa investigar buscar",
    w: 96,
    h: 96,
    draw: (c) => p("M58 66L66 58L92 82L82 92Z", c.b, c) + dot(38, 38, 32, c.a, c) + dot(38, 38, 22, c.paper, c) + `<path d="M26 36A13 13 0 0 1 38 26" fill="none" stroke="${c.a}" stroke-width="4" stroke-linecap="round"/>`,
  },
  {
    id: "chave",
    label: "Conserto",
    group: "Equipe e projeto",
    tags: "ferramenta manutenção montagem oficina",
    w: 96,
    h: 96,
    draw: (c) => p("M90 22C94 40 78 52 62 46L28 82C22 90 8 84 10 72C11 69 12 67 14 66L50 34C46 18 58 4 74 8L62 20L64 32L76 34Z", c.a, c) + dot(20, 75, 4.5, c.paper, c),
  },
  {
    id: "escola",
    label: "Escola",
    group: "Equipe e projeto",
    tags: "comunidade prédio local",
    w: 130,
    h: 90,
    draw: (c) => p("M42 42L65 22L88 42V86H42Z", c.a, c) + p(box(6, 48, 38, 38, 1), c.paper, c) + p(box(86, 48, 38, 38, 1), c.paper, c) + [14, 28, 94, 108].map((x) => p(box(x, 57, 8, 11, 1), c.bSoft, c)).join("") + p(cut(57, 64, 16, 22, 5), c.b, c) + dot(65, 48, 6.5, c.paper, c) + line("M65 22V6", c) + p("M65 6L82 10L65 15Z", c.b, c) + line("M2 86H128", c),
  },
  {
    id: "planta",
    label: "Meio ambiente",
    group: "Equipe e projeto",
    tags: "natureza sustentabilidade broto",
    w: 84,
    h: 96,
    draw: (c) => line("M42 64V30", c) + p("M42 44C20 44 12 30 12 14C32 14 42 26 42 44Z", c.a, c) + p("M42 34C42 18 54 8 72 8C72 26 62 36 42 34Z", c.a, c) + p("M18 62H66L60 90H24Z", c.b, c) + p(box(14, 58, 56, 10, 3), c.b, c),
  },
];

const BY_ID = new Map(ART.map((a) => [a.id, a]));
export const artPiece = (id: unknown) => (typeof id === "string" ? BY_ID.get(id) : undefined);

/** Opções salvas → só o que a peça conhece, dentro dos limites. */
export function artValues(piece: ArtPiece, raw: unknown): ArtValues {
  const given = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(
    (piece.options ?? []).map((o) => {
      const v = given[o.id];
      if (o.type === "number") return [o.id, typeof v === "number" && Number.isFinite(v) ? Math.max(o.min, Math.min(o.max, Math.round(v))) : o.default];
      if (o.type === "text") return [o.id, typeof v === "string" ? v.slice(0, o.max) : o.default];
      return [o.id, o.choices.some((c) => c.value === v) ? (v as string) : o.default];
    }),
  );
}
