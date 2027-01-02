import { L, box, cut, dot, gearPath, line, p, treads, type ArtColors, type ArtOption, type ArtPiece, type ArtValues } from "./art-kit";
import { esc, n } from "./svg";
import { measure } from "./text";
import type { NamedTone, PackId } from "@/features/thinklab/types";

/**
 * Adesivos. Mesma gramática de `art.ts`; aqui cada peça já nasce com borda
 * clara e sombra dura. Tudo é desenho próprio: nada de logo, mascote ou peça
 * oficial de competição, só os objetos do dia a dia de cada uma.
 */

/** Palavra curta que encolhe para caber. */
function word(value: unknown, x: number, y: number, max: number, size: number, fill: string, rot = 0) {
  const text = String(value ?? "").slice(0, 14);
  const s = Math.min(size, (size * max) / Math.max(1, measure(text, { size, bold: true, look: "clean" })));
  return `<text x="${n(x)}" y="${n(y + s * 0.36)}" text-anchor="middle" font-family="Roboto, Arial, sans-serif" font-weight="700" font-size="${n(s)}" fill="${fill}"${rot ? ` transform="rotate(${rot} ${n(x)} ${n(y)})"` : ""}>${esc(text)}</text>`;
}
const says = (value: string, max = 12): ArtOption => ({ id: "texto", label: "Texto", type: "text", max, default: value });
const pick = (id: string, label: string, list: [string, string][], value = list[0][0]): ArtOption => ({ id, label, type: "choice", choices: list.map(([v, l]) => ({ value: v, label: l })), default: value });

const star = (cx: number, cy: number, points: number, outer: number, inner: number) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = (Math.PI / points) * i - Math.PI / 2;
    return `${i ? "L" : "M"}${n(cx + r * Math.cos(a))} ${n(cy + r * Math.sin(a))}`;
  }).join("") + "Z";

const thin = (d: string, color: string, w = 3) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const heart = (x: number, y: number, s: number) => `M${x} ${n(y + s * 0.9)}C${n(x - s * 1.3)} ${y} ${n(x - s)} ${n(y - s * 0.9)} ${n(x - s * 0.45)} ${n(y - s * 0.8)}Q${n(x - s * 0.1)} ${n(y - s * 0.75)} ${x} ${n(y - s * 0.35)}Q${n(x + s * 0.1)} ${n(y - s * 0.75)} ${n(x + s * 0.45)} ${n(y - s * 0.8)}C${n(x + s)} ${n(y - s * 0.9)} ${n(x + s * 1.3)} ${y} ${x} ${n(y + s * 0.9)}Z`;

/** Tijolinho de montar visto de frente, com os pinos em cima. */
const bricks = (x: number, y: number, w: number, h: number, studs: number, fill: string, c: ArtColors) => {
  const step = w / studs;
  return Array.from({ length: studs }, (_, i) => p(box(n(x + step * i + step * 0.22), y - 6, n(step * 0.56), 8, 1.5), fill, c)).join("") + p(box(x, y, w, h, 2), fill, c);
};

/** Robô de competição visto de cima: chassi, rodas e o que muda de uma liga para outra. */
const chassis = (c: ArtColors, wheels: "mecanum" | "swerve", inner: string) => {
  let s = "";
  for (const [x, y] of [[8, 20], [84, 20], [8, 74], [84, 74]] as const) {
    if (wheels === "mecanum") {
      s += p(box(x, y, 18, 28, 4), c.ink, c);
      for (const t of [0.25, 0.5, 0.75]) s += `<path d="M${x + 3} ${n(y + 28 * t + (x < 40 ? 4 : -4))}L${x + 15} ${n(y + 28 * t + (x < 40 ? -4 : 4))}" stroke="${c.metal}" stroke-width="2"/>`;
    }
  }
  return s + inner;
};

type Draw = (c: ArtColors, o: ArtValues) => string;
type Row = [id: string, label: string, tags: string, w: number, h: number, draw: Draw, options?: ArtOption[]];

const GERAL: Row[] = [
  ["st-explosao", "Explosão", "novo destaque estrela selo", 110, 110, (c, o) => p(star(55, 55, 14, 52, 41), c.a, c) + word(o.texto, 55, 55, 68, 26, c.onA, -8), [says("NOVO")]],
  ["st-etiqueta", "Etiqueta", "destaque palavra tag", 140, 60, (c, o) => `<g transform="rotate(-3 70 30)">${p(cut(6, 8, 128, 42, 12), c.a, c)}${word(o.texto, 70, 29, 106, 26, c.onA)}</g>`, [says("Deu certo")]],
  ["st-carimbo", "Carimbo", "aprovado testado visto", 130, 74, (c, o) => `<g transform="rotate(-7 65 37)">${p(box(6, 10, 118, 54, 8), c.paper, c)}<path d="${box(12, 16, 106, 42, 5)}" fill="none" stroke="${c.a}" stroke-width="3"/>${word(o.texto, 65, 37, 92, 24, c.a)}</g>`, [says("TESTADO")]],
  ["st-fita", "Fita adesiva", "colar washi", 130, 40, (c) => `<path d="M8 10L14 6H116L122 10L118 15L124 20L118 25L122 30L116 34H14L8 30L12 25L6 20L12 15Z" fill="${c.a}" ${L(c)}/>` + [30, 50, 70, 90].map((x) => thin(`M${x} 32L${x + 12} 8`, c.onA, 2.5)).join("")],
  ["st-bit", "Bit", "mascote robô rosto emoção", 110, 112, (c, o) => {
    const eyes = o.humor === "uau" ? dot(43, 58, 7, c.b) + dot(67, 58, 7, c.b) : o.humor === "pensando" ? thin("M37 56h11M62 56h11", c.b, 4.5) : o.humor === "bravo" ? thin("M37 53l11 6M73 53l-11 6", c.b, 4.5) : thin("M37 60q6-9 12 0M61 60q6-9 12 0", c.b, 4.5);
    const mouth = o.humor === "uau" ? dot(55, 85, 6, c.ink) : o.humor === "pensando" ? line("M46 86H64", c) : o.humor === "bravo" ? line("M43 89Q55 79 67 89", c) : line("M42 82Q55 95 68 82", c);
    return line("M55 28V14", c) + dot(55, 11, 6, c.b, c) + p(box(3, 50, 13, 26, 5), c.b, c) + p(box(94, 50, 13, 26, 5), c.b, c) + p(box(13, 28, 84, 74, 20), c.a, c) + p(box(25, 43, 60, 30, 14), c.ink, c) + eyes + mouth;
  }, [pick("humor", "Humor", [["feliz", "Feliz"], ["uau", "Uau"], ["pensando", "Hmm"], ["bravo", "Bravo"]])]],
  ["st-flor", "Flor", "enfeite", 110, 110, (c) => Array.from({ length: 8 }, (_, i) => dot(55 + 33 * Math.cos((i * Math.PI) / 4), 55 + 33 * Math.sin((i * Math.PI) / 4), 16, c.a, c)).join("") + dot(55, 55, 27, c.a) + dot(55, 55, 15, c.b, c)],
  ["st-brilho", "Brilho", "estrela limpo novo", 110, 110, (c) => p("M48 8C53 40 62 49 94 54C62 59 53 68 48 100C43 68 34 59 2 54C34 49 43 40 48 8Z", c.a, c) + p("M92 6C94 17 97 20 108 22C97 24 94 27 92 38C90 27 87 24 76 22C87 20 90 17 92 6Z", c.b, c)],
  ["st-raio", "Raio", "energia rápido", 90, 110, (c) => p("M54 5L14 62H42L34 105L78 44H49Z", c.a, c)],
  ["st-estrela", "Estrela", "favorito nota", 100, 100, (c) => p(star(50, 53, 5, 46, 22), c.a, c) + thin("M34 47L42 36", c.paper, 4)],
  ["st-coracao", "Coração", "amor valores", 100, 92, (c) => p(heart(50, 46, 44), c.a, c) + thin("M20 36Q22 22 34 20", c.paper, 5)],
  ["st-fogo", "Fogo", "quente sequência", 84, 104, (c) => p("M42 4C46 24 74 34 74 66C74 88 60 100 42 100S10 88 10 66C10 52 18 46 22 34C28 40 30 44 31 50C40 42 44 24 42 4Z", c.a, c) + p("M43 52C46 64 57 68 57 80C57 91 50 96 42 96S27 91 27 80C27 70 38 66 43 52Z", c.b, c)],
  ["st-certo", "Feito", "check ok pronto", 100, 100, (c) => p(star(50, 50, 12, 47, 42), c.a, c) + thin("M31 51L44 64L70 36", c.onA, 9)],
  ["st-erro", "Não deu", "x erro falhou", 100, 100, (c) => p("M32 6H68L94 32V68L68 94H32L6 68V32Z", c.a, c) + thin("M35 35L65 65M65 35L35 65", c.onA, 9)],
  ["st-alerta", "Atenção", "cuidado risco perigo", 104, 96, (c) => p("M45 12Q52 0 59 12L97 78Q102 90 90 90H14Q2 90 7 78Z", c.a, c) + thin("M52 34V58", c.onA, 9) + dot(52, 74, 5, c.onA)],
  ["st-duvida", "Dúvida", "pergunta interrogação", 96, 104, (c) => p("M18 6H86Q90 6 90 10V60Q90 76 74 76H52L34 98V76H10Q6 76 6 72V18Q6 6 18 6Z", c.a, c) + thin("M36 32Q38 20 50 21Q62 23 60 34Q58 41 48 46V51", c.onA, 7) + dot(48, 63, 4.5, c.onA)],
  ["st-pensamento", "Pensamento", "ideia balão nuvem", 120, 100, (c) => p("M30 70C6 72 2 44 22 40C18 18 44 8 54 22C66 2 98 10 94 34C116 36 116 68 90 68C82 82 46 84 30 70Z", c.a, c) + dot(30, 84, 7, c.a, c) + dot(17, 95, 4, c.a, c)],
  ["st-medalha", "Medalha", "prêmio lugar pódio", 84, 112, (c, o) => p("M14 4H36L50 42L36 52Z", c.b, c) + p("M70 4H48L34 42L48 52Z", c.b, c) + dot(42, 76, 32, c.a, c) + dot(42, 76, 23, c.paper, c) + word(o.lugar, 42, 76, 34, 28, c.ink), [pick("lugar", "Lugar", [["1º", "1º"], ["2º", "2º"], ["3º", "3º"]])]],
  ["st-podio", "Pódio", "vencedor ranking", 130, 90, (c) => p(box(6, 48, 40, 38, 1), c.b, c) + p(box(84, 58, 40, 28, 1), c.b, c) + p(cut(44, 24, 42, 62, 8), c.a, c) + word("1", 65, 50, 30, 28, c.onA) + word("2", 25, 67, 30, 20, c.onB) + word("3", 104, 72, 30, 18, c.onB) + p(star(65, 12, 5, 10, 5), c.b, c)],
  ["st-coroa", "Coroa", "melhor recorde", 110, 84, (c) => p("M10 70L4 20L32 42L55 8L78 42L106 20L100 70Z", c.a, c) + p(box(10, 66, 90, 13, 3), c.b, c) + dot(55, 50, 5, c.b, c)],
  ["st-megafone", "Aviso", "megafone anúncio recado", 118, 96, (c) => p("M20 60L30 90H46L38 60Z", c.b, c) + p("M10 38Q4 38 4 48T10 60H36L84 84V12L36 38Z", c.a, c) + line("M36 38V60", c) + thin("M95 30L108 22M98 48H113M95 66L108 74", c.b, 5)],
  ["st-foguete", "Foguete", "lançar começar", 84, 116, (c) => p("M30 86Q42 116 54 86Z", c.b, c) + p("M22 58L6 80V94L26 84ZM62 58L78 80V94L58 84Z", c.b, c) + p("M42 4C62 20 66 44 60 86H24C18 44 22 20 42 4Z", c.a, c) + dot(42, 42, 10, c.paper, c)],
  ["st-lupa-bug", "Erro no código", "bug inseto depurar", 104, 104, (c) => line("M22 38L8 30M20 56H4M22 72L8 82M82 38L96 30M84 56H100M82 72L96 82M40 20L32 8M64 20L72 8", c) + p("M52 22C76 22 84 42 84 60S72 96 52 96S20 78 20 60S28 22 52 22Z", c.a, c) + p("M30 34Q52 8 74 34Q52 44 30 34Z", c.b, c) + line("M52 39V95", c) + dot(38, 58, 5, c.ink) + dot(66, 58, 5, c.ink) + dot(40, 76, 4, c.ink) + dot(64, 76, 4, c.ink)],
  ["st-alfinete", "Alfinete", "fixar local ponto mapa", 76, 104, (c) => p("M38 100C16 70 6 54 6 38A32 32 0 0 1 70 38C70 54 60 70 38 100Z", c.a, c) + dot(38, 38, 13, c.paper, c)],
  ["st-seta", "Seta curva", "olha aqui apontar", 116, 88, (c) => `<path d="M10 78C8 34 40 14 76 24" fill="none" stroke="${c.ink}" stroke-width="17" stroke-linecap="round"/><path d="M10 78C8 34 40 14 76 24" fill="none" stroke="${c.a}" stroke-width="11" stroke-linecap="round"/>` + p("M74 4L110 32L70 50Z", c.a, c)],
  ["st-rabisco", "Rabisco", "sublinhar onda", 140, 46, (c) => `<path d="M8 26C20 2 34 2 46 24S74 44 86 22S118 4 132 24" fill="none" stroke="${c.ink}" stroke-width="15" stroke-linecap="round"/><path d="M8 26C20 2 34 2 46 24S74 44 86 22S118 4 132 24" fill="none" stroke="${c.a}" stroke-width="9.5" stroke-linecap="round"/>`],
  ["st-cadeado", "Travado", "bloqueado cadeado seguro", 84, 100, (c) => `<path d="M22 48V30A20 20 0 0 1 62 30V48" fill="none" stroke="${c.ink}" stroke-width="13"/><path d="M22 48V30A20 20 0 0 1 62 30V48" fill="none" stroke="${c.metal}" stroke-width="7.5"/>` + p(cut(8, 44, 68, 50, 12), c.a, c) + dot(42, 64, 7, c.ink) + thin("M42 66V78", c.ink, 6)],
];

const FLL: Row[] = [
  ["fll-base", "Área de lançamento", "base saída launch", 110, 110, (c) => p("M6 104V10A94 94 0 0 1 100 104Z", c.a, c) + `<path d="M18 104V24A80 80 0 0 1 86 104" fill="none" stroke="${c.onA}" stroke-width="3" stroke-dasharray="9 7"/>` + treads(24, 72, 8, 22, c) + treads(58, 72, 8, 22, c) + p(cut(32, 66, 26, 32, 6), c.b, c) + dot(45, 78, 4, c.paper, c)],
  ["fll-bloco", "Blocos", "tijolo peça montar modelo", 120, 90, (c) => bricks(10, 56, 100, 28, 4, c.a, c) + bricks(35, 28, 50, 28, 2, c.b, c)],
  ["fll-anexo", "Anexo", "attachment troca rápido braço", 120, 90, (c) => p(cut(6, 34, 46, 50, 9), c.metal, c) + [44, 58, 72].map((y) => dot(29, y, 4.5, c.paper, c)).join("") + thin("M58 58H68", c.b, 5) + p("M76 40H100L112 16H122V8H96L82 32H76Z", c.a, c) + p(box(76, 40, 14, 40, 2), c.a, c) + dot(83, 50, 3.5, c.paper, c) + dot(83, 70, 3.5, c.paper, c)],
  ["fll-disco", "Disco de precisão", "token ficha pontos", 96, 96, (c, o) => dot(48, 48, 43, c.a, c) + `<circle cx="48" cy="48" r="33" fill="none" stroke="${c.onA}" stroke-width="3" stroke-dasharray="6 6"/>` + word(o.pontos, 48, 48, 42, 32, c.onA), [{ id: "pontos", label: "Número", type: "text", max: 3, default: "6" }]],
  ["fll-valores", "Core Values", "valores respeito time mãos", 116, 100, (c) => { const hand = (r: number, f: string) => `<g transform="rotate(${r} 58 52)">${p("M46 100V66Q38 60 40 48L46 46L48 54V28Q51 24 54 28V46V22Q58 18 61 22V46V27Q65 23 68 28V50V36Q72 32 75 37V60Q74 72 68 76V100Z", f, c)}</g>`; return hand(-118, "#d9a273") + hand(118, "#6e4428") + hand(0, "#a86c42") + p(heart(58, 56, 13), c.a, c); }],
  ["fll-inovacao", "Projeto de inovação", "pesquisa solução ideia peça quebra-cabeça", 110, 110, (c) => p("M8 40H36C28 24 36 10 48 10S68 24 60 40H88V64C102 58 108 66 108 76S98 92 88 86V106H8V84C24 90 32 84 32 74S24 58 8 64Z", c.a, c) + p("M58 52C48 52 42 59 42 67C42 74 48 77 49 84H67C68 77 74 74 74 67C74 59 68 52 58 52Z", c.b, c) + line("M51 91H65", c)],
  ["fll-rubrica", "Sala dos juízes", "avaliação apresentação rubrica porta", 104, 106, (c) => p(cut(12, 6, 80, 96, 14), c.a, c) + p(box(26, 20, 52, 26, 3), c.paper, c) + [36, 52, 68].map((x, i) => p(star(x, 33, 5, 7, 3.3), i < 2 ? c.b : c.paper, c)).join("") + dot(80, 64, 5, c.b, c) + thin("M30 62H58M30 76H50", c.onA, 4)],
  ["fll-cracha", "Crachá", "identidade voluntário competidor", 84, 112, (c, o) => thin("M24 4L38 34M60 4L46 34", c.b, 8) + p(cut(8, 32, 68, 74, 11), c.paper, c) + p("M8 58V43Q8 32 19 32H74Q76 32 76 34V58Z", c.a, c) + p(box(34, 27, 16, 9, 3), c.metal, c) + word(o.texto, 42, 46, 56, 14, c.onA) + dot(42, 74, 9, "#d9a273", c) + p("M26 98Q28 85 42 85T58 98Z", c.b, c), [says("EQUIPE", 10)]],
];

const RESGATE: Row[] = [
  ["obr-chegada", "Chegada", "ladrilho fita vermelha fim", 96, 96, (c) => p(box(4, 4, 88, 88, 2), c.paper, c) + `<path d="M48 92V50" stroke="${c.ink}" stroke-width="8"/><path d="M5.3 48H90.7" stroke="#c8332c" stroke-width="9"/>`],
  ["obr-verde", "Marca verde", "interseção virar retorno beco", 96, 96, (c, o) => p(box(4, 4, 88, 88, 2), c.paper, c) + `<path d="M48 5V91M5 48H91" stroke="${c.ink}" stroke-width="8"/>` + (o.lado !== "direita" ? `<path d="M26 54H42V70H26Z" fill="#4f9d3a"/>` : "") + (o.lado !== "esquerda" ? `<path d="M54 54H70V70H54Z" fill="#4f9d3a"/>` : ""), [pick("lado", "Lado", [["esquerda", "Esq."], ["direita", "Dir."], ["dois", "Dois"]])]],
  ["obr-lombada", "Lombada", "redutor velocidade speed bump", 116, 76, (c) => p("M14 60L30 14H102L86 60Z", c.paper, c) + `<path d="M52 59L68 15" stroke="${c.ink}" stroke-width="8"/>` + p("M20 44L24 32Q60 22 98 32L94 44Q58 34 20 44Z", c.a, c)],
  ["obr-gangorra", "Gangorra", "seesaw balanço rampa", 120, 76, (c) => p("M48 68L60 40L72 68Z", c.b, c) + `<g transform="rotate(-14 60 38)">${p(box(6, 32, 108, 12, 2), c.a, c)}<path d="M14 38H106" stroke="${c.ink}" stroke-width="3.5"/></g>` + line("M4 69H116", c)],
  ["obr-tijolo", "Obstáculo", "tijolo desviar", 110, 80, (c) => p("M10 32L34 12H102L78 32Z", c.a, c) + p("M78 32L102 12V50L78 70Z", c.b, c) + p(box(10, 32, 68, 38, 1), c.a, c) + [26, 44, 62].map((x) => dot(x, 51, 5.5, c.ink)).join("")],
  ["obr-sala", "Sala de resgate", "área zona evacuação vítimas", 116, 96, (c) => p(box(6, 6, 104, 84, 2), c.paper, c) + p("M7 7H46L7 44Z", "#4f9d3a", c) + p("M109 89H70L109 52Z", "#c8332c", c) + dot(56, 40, 7, c.metal, c) + dot(78, 34, 7, c.metal, c) + dot(44, 66, 7, c.ink, c) + `<path d="M16 90V78" stroke="${c.ink}" stroke-width="7"/>`],
  ["obr-passagem", "Passagem", "portal gate arco", 104, 90, (c) => p("M22 84V22H82V84Z", c.paper, c) + p("M10 84V18Q10 8 20 8H84Q94 8 94 18V84H80V24H24V84Z", c.a, c) + `<path d="M52 84V44" stroke="${c.ink}" stroke-width="7" stroke-dasharray="14 8"/>` + line("M4 85H100", c)],
  ["obr-seguidor", "Seguidor de linha", "sensores robô curva", 104, 116, (c) => `<path d="M52 42C52 20 86 28 86 4" fill="none" stroke="${c.ink}" stroke-width="8"/>` + treads(10, 54, 14, 42, c) + treads(80, 54, 14, 42, c) + p(cut(24, 38, 56, 70, 12), c.a, c) + p(box(20, 28, 64, 13, 3), c.b, c) + [30, 41, 52, 63, 74].map((x) => dot(x, 34.5, 3, c.ink)).join("") + p(cut(38, 60, 28, 26, 5), c.paper, c) + line("M44 68H60M44 77H54", c)],
  ["obr-falha", "Falha de progresso", "lack recomeçar reinício", 100, 100, (c) => `<path d="M80 50A31 31 0 1 1 66 24" fill="none" stroke="${c.ink}" stroke-width="17" stroke-linecap="round"/><path d="M80 50A31 31 0 1 1 66 24" fill="none" stroke="${c.a}" stroke-width="11" stroke-linecap="round"/>` + p("M60 4L90 22L62 42Z", c.a, c)],
];

const ARTISTICA: Row[] = [
  ["art-palco", "Palco", "cortina teatro apresentação", 130, 104, (c) => p(box(10, 12, 110, 70, 2), c.ink, c) + p("M42 82L52 40H78L88 82Z", c.b, c) + p("M10 12H46Q44 48 24 60Q26 74 24 82H10Z", c.a, c) + p("M120 12H84Q86 48 106 60Q104 74 106 82H120Z", c.a, c) + p("M6 6H124V18Q117 28 109 18Q102 28 94 18Q87 28 79 18Q72 28 65 18Q58 28 51 18Q43 28 36 18Q28 28 21 18Q13 28 6 18Z", c.a, c) + p(box(4, 82, 122, 16, 2), c.metal, c)],
  ["art-refletor", "Refletor", "luz holofote iluminação", 100, 112, (c) => `<path d="M26 58L8 108H92L62 48Z" fill="${c.b}" fill-opacity=".45"/>` + line("M46 8V22", c) + p(box(28, 3, 36, 8, 2), c.metal, c) + `<g transform="rotate(-18 46 40)">${p(cut(24, 20, 46, 36, 9), c.a, c)}${p(box(20, 54, 54, 9, 3), c.b, c)}</g>`],
  ["art-nota", "Música", "nota som trilha", 88, 100, (c) => p("M32 18L78 8V72H68V32L42 38V84H32Z", c.a, c) + `<g ${L(c)} fill="${c.a}"><ellipse cx="28" cy="84" rx="16" ry="12"/><ellipse cx="64" cy="73" rx="16" ry="12"/></g>`],
  ["art-mascaras", "Máscaras", "teatro personagem drama", 124, 100, (c) => `<g transform="rotate(9 88 56)">${p("M62 26Q88 36 114 26V60Q112 88 88 94Q64 88 62 60Z", c.b, c)}${thin("M74 52q6 6 12 0M92 52q6 6 12 0", c.onB, 4)}${thin("M76 78Q88 66 100 78", c.onB, 4.5)}</g><g transform="rotate(-8 38 44)">${p("M10 10Q38 20 66 10V46Q64 76 38 84Q12 76 10 46Z", c.a, c)}${thin("M20 36q6-8 13 0M43 36q6-8 13 0", c.onA, 4)}${p("M22 52Q38 60 54 52Q52 70 38 71Q24 70 22 52Z", c.onA, c)}</g>`],
  ["art-robo", "Robô artista", "dança figurino cartola", 104, 124, (c) => line("M20 70L6 48M84 70L98 88M42 104V118M62 104V118", c) + dot(6, 46, 5, c.b, c) + dot(98, 90, 5, c.b, c) + p(box(32, 114, 16, 8, 3), c.ink, c) + p(box(56, 114, 16, 8, 3), c.ink, c) + p(cut(20, 64, 64, 42, 11), c.a, c) + p("M52 74L38 66V84ZM52 74L66 66V84Z", c.b, c) + p(box(26, 32, 52, 30, 9), c.paper, c) + dot(43, 47, 4, c.ink) + dot(61, 47, 4, c.ink) + p(box(34, 6, 36, 24, 2), c.ink, c) + p(box(24, 27, 56, 7, 3), c.ink, c) + `<path d="M35.5 22H68.5" stroke="${c.a}" stroke-width="6"/>`],
  ["art-claquete", "Cena", "claquete roteiro ensaio", 112, 100, (c, o) => `<g transform="rotate(-10 10 34)">${p(box(8, 18, 96, 18, 2), c.ink, c)}${[20, 42, 64, 86].map((x) => `<path d="M${x} 34L${x + 9} 20" stroke="${c.paper}" stroke-width="8"/>`).join("")}</g>` + p(cut(8, 38, 96, 56, 12), c.a, c) + word(o.texto, 56, 66, 78, 26, c.onA), [says("Cena 1", 9)]],
  ["art-caixa", "Caixa de som", "áudio volume", 84, 112, (c) => p(cut(8, 6, 68, 100, 13), c.a, c) + dot(42, 32, 13, c.ink, c) + dot(42, 32, 5, c.metal) + dot(42, 74, 23, c.ink, c) + dot(42, 74, 13, c.metal, c) + dot(42, 74, 5, c.ink)],
  ["art-telao", "Telão", "projeção vídeo tela cenário", 126, 100, (c) => p(cut(6, 8, 114, 70, 13), c.ink, c) + p(cut(14, 16, 98, 54, 8), c.a, c) + p("M54 30L78 43L54 56Z", c.onA, c) + line("M40 78L30 96M86 78L96 96", c)],
  ["art-tinta", "Cenário", "pintura pincel cor arte", 116, 100, (c) => p("M56 10C90 6 110 28 106 52C104 68 86 66 78 64C68 62 64 70 70 78C76 88 66 94 52 92C24 90 6 74 6 50C6 26 28 12 56 10Z", c.metal, c) + dot(32, 38, 8.5, c.a, c) + dot(56, 27, 8.5, c.b, c) + dot(82, 36, 8.5, "#4f7a2a", c) + dot(27, 62, 8.5, c.ink, c)],
];

const FTC: Row[] = [
  ["ftc-robo", "Robô mecanum", "chassi 18 polegadas intake", 110, 122, (c) => chassis(c, "mecanum", p(cut(26, 16, 58, 90, 12), c.a, c) + p(box(28, 6, 54, 12, 5), c.b, c) + thin("M38 12H72", c.onB, 3) + p(box(37, 30, 9, 58, 2), c.metal, c) + p(box(64, 30, 9, 58, 2), c.metal, c) + p(cut(44, 62, 22, 28, 5), c.paper, c) + line("M50 70H60M50 78H60", c))],
  ["ftc-mecanum", "Roda mecanum", "omnidirecional rolete lado", 92, 100, (c) => p(box(14, 8, 64, 84, 10), c.metal, c) + [6, 28, 50, 72].map((y) => p(`M20 ${y + 16}Q18 ${y + 8} 26 ${y + 4}L64 ${y - 8 + 6}Q74 ${y - 2} 72 ${y + 6}Q70 ${y + 11} 64 ${y + 13}L30 ${y + 24}Q22 ${y + 25} 20 ${y + 16}Z`, c.a, c)).join("")],
  ["ftc-controle", "Controle", "gamepad joystick driver teleop", 128, 92, (c) => p("M34 16H94Q112 16 118 42L125 74Q126 88 113 86Q104 85 96 66H32Q24 85 15 86Q2 88 3 74L10 42Q16 16 34 16Z", c.a, c) + thin("M34 32V48M26 40H42", c.onA, 6) + [[92, 31], [101, 40], [83, 40], [92, 49]].map(([x, y]) => dot(x, y, 4, c.b, c)).join("") + dot(48, 58, 9, c.ink, c) + dot(80, 58, 9, c.ink, c) + p(box(56, 26, 16, 9, 2), c.paper, c)],
  ["ftc-campo", "Campo", "tapete 6 por 6 ladrilhos arena", 112, 112, (c) => p(box(4, 4, 104, 104, 3), c.metal, c) + [1, 2, 3, 4, 5].map((i) => `<path d="M${n(4 + i * 17.33)} 6V106M6 ${n(4 + i * 17.33)}H106" stroke="${c.ink}" stroke-opacity=".35" stroke-width="1.5"/>`).join("") + thin("M8 10V102", "#cf2a2a", 6) + thin("M104 10V102", "#1e459f", 6) + p(cut(26, 62, 20, 20, 4), c.a, c) + p(cut(68, 28, 20, 20, 4), c.b, c) + `<path d="M46 72C62 72 60 38 66 38" fill="none" stroke="${c.ink}" stroke-width="3" stroke-dasharray="6 5"/>`],
  ["ftc-elevador", "Elevador linear", "slide trilho extensão", 84, 122, (c) => p(box(10, 44, 16, 72, 2), c.metal, c) + p(box(28, 24, 14, 70, 2), c.a, c) + p(box(44, 6, 12, 66, 2), c.metal, c) + p("M56 10H76V28H68V20H56Z", c.b, c) + [54, 70, 86, 102].map((y) => dot(18, y, 3.2, c.paper, c)).join("") + p(box(4, 112, 66, 8, 2), c.ink, c)],
  ["ftc-tablet", "Driver Station", "celular tablet telemetria init", 108, 82, (c) => p(cut(5, 5, 98, 72, 12), c.a, c) + p(box(15, 14, 70, 54, 2), c.ink, c) + dot(34, 41, 13, c.b, c) + p("M30 33L42 41L30 49Z", c.onB, { ...c, ink: "none" }) + thin("M56 30H76M56 41H70M56 52H76", c.metal, 4) + dot(94, 41, 4, c.paper, c)],
  ["ftc-portfolio", "Portfólio", "caderno engenharia páginas prêmio", 100, 108, (c) => `<g transform="rotate(7 50 54)">${p(box(18, 10, 70, 90, 2), c.metal, c)}</g>` + p(cut(10, 8, 70, 92, 12), c.a, c) + p(box(20, 22, 50, 24, 2), c.paper, c) + thin("M26 40L36 32L44 37L62 27", c.b, 3.5) + thin("M22 60H66M22 72H58M22 84H64", c.onA, 4)],
  ["ftc-marcador", "Marcador visual", "tag câmera visão localização", 100, 116, (c) => p(box(8, 6, 84, 84, 2), c.paper, c) + `<path d="M18 16H82V80H18Z" fill="${c.ink}"/><path d="M28 26H39V37H28ZM50 26H72V37H61V48H50ZM28 48H39V70H28ZM50 59H61V70H50ZM61 48H72V59H61Z" fill="${c.paper}"/>` + thin("M22 104H78", c.a, 6) + dot(22, 104, 5, c.a, c) + dot(78, 104, 5, c.a, c)],
];

const WRO: Row[] = [
  ["wro-carro", "Carro autônomo", "future engineers veículo direção", 120, 90, (c) => p(cut(8, 38, 104, 34, 11), c.a, c) + p("M30 38L42 16H78L94 38Z", c.paper, c) + line("M60 16V38", c) + p(box(52, 4, 20, 12, 4), c.b, c) + dot(62, 10, 3, c.ink) + dot(32, 72, 14, c.ink, c) + dot(32, 72, 6, c.metal) + dot(88, 72, 14, c.ink, c) + dot(88, 72, 6, c.metal) + p(box(104, 46, 8, 9, 2), c.b, c)],
  ["wro-pilares", "Pilares", "verde vermelho sinal obstáculo lado", 100, 100, (c) => p("M58 12L68 6H92L82 12ZM82 12L92 6V72L82 78Z", "#4f9d3a", c) + p(box(58, 12, 24, 66, 1), "#4f9d3a", c) + p("M10 24L20 18H44L34 24ZM34 24L44 18V84L34 90Z", "#c8332c", c) + p(box(10, 24, 24, 66, 1), "#c8332c", c)],
  ["wro-cubos", "Cubos coloridos", "robomission objeto cor", 110, 96, (c) => { const cube = (x: number, y: number, f: string) => p(`M${x} ${y + 10}L${x + 20} ${y}L${x + 40} ${y + 10}V${y + 34}L${x + 20} ${y + 45}L${x} ${y + 34}Z`, f, c) + line(`M${x} ${y + 10}L${x + 20} ${y + 21}L${x + 40} ${y + 10}M${x + 20} ${y + 21}V${y + 45}`, c); return cube(35, 4, c.b) + cube(12, 44, c.a) + cube(58, 44, "#4f7a2a"); }],
  ["wro-mesa", "Tapete da missão", "robomission mesa campo largada", 130, 84, (c) => p(box(4, 6, 122, 72, 2), c.metal, c) + p(box(11, 13, 108, 58, 1), c.paper, c) + p(box(16, 46, 24, 20, 1), c.a, c) + `<path d="M28 46V28H100V56H64" fill="none" stroke="${c.ink}" stroke-width="5"/>` + [54, 70, 86].map((x, i) => p(box(x, 18, 9, 9, 1), i === 1 ? "#4f7a2a" : i ? c.b : c.a, c)).join("") + p(box(96, 56, 16, 11, 1), c.b, c)],
  ["wro-sinal", "Regra surpresa", "surprise rule envelope novidade", 112, 92, (c) => p(cut(6, 24, 100, 62, 11), c.a, c) + p("M14 24L56 58L98 24Z", c.b, c) + p(star(56, 26, 10, 24, 17), c.paper, c) + word("?", 56, 26, 20, 26, c.ink)],
  ["wro-tenis", "Tênis de robôs", "robosports bola dupla", 116, 92, (c) => p(box(4, 60, 108, 24, 2), "#4f7a2a", c) + p(box(55, 34, 6, 42, 1), c.paper, c) + p(cut(12, 40, 30, 28, 6), c.a, c) + p(cut(74, 40, 30, 28, 6), c.b, c) + [20, 34, 82, 96].map((x) => dot(x, 70, 6, c.ink, c)).join("") + dot(48, 16, 9, "#ee8a2b", c) + dot(78, 22, 7, "#8a4fb0", c) + thin("M24 26Q32 14 36 14", c.metal, 3.5)],
  ["wro-estande", "Estande", "future innovators feira projeto apresentação", 116, 104, (c, o) => p(box(12, 28, 92, 70, 1), c.paper, c) + p(box(6, 66, 104, 34, 2), c.b, c) + p("M4 10H112V26Q105 36 98 26Q91 36 83 26Q76 36 69 26Q62 36 55 26Q48 36 40 26Q33 36 25 26Q18 36 11 26L4 26Z", c.a, c) + thin("M28 46L40 54L52 44M66 44H90M66 54H82", c.ink, 3) + word(o.texto, 58, 83, 88, 20, c.onB), [says("Projeto", 12)]],
  ["wro-globo", "Final mundial", "globo mundo internacional viagem", 100, 112, (c) => p("M30 96H70L76 108H24Z", c.b, c) + dot(50, 50, 43, c.a, c) + `<g fill="none" stroke="${c.onA}" stroke-width="3"><ellipse cx="50" cy="50" rx="18" ry="41"/><path d="M9 50H91M15 28Q50 40 85 28M15 72Q50 60 85 72"/></g>`],
];

const FRC: Row[] = [
  ["frc-robo", "Robô com bumper", "chassi aliança número swerve", 116, 116, (c, o) => p(box(6, 6, 104, 104, 9), c.a, c) + p(box(21, 21, 74, 74, 3), c.metal, c) + [[30, 30], [86, 30], [30, 86], [86, 86]].map(([x, y]) => dot(x, y, 8, c.ink, c) + `<path d="M${x} ${y - 4}V${y + 4}" stroke="${c.metal}" stroke-width="3"/>`).join("") + p(cut(42, 34, 32, 48, 7), c.b, c) + word(o.numero, 58, 101.5, 60, 13, c.onA) + word(o.numero, 58, 14.5, 60, 13, c.onA), [{ id: "numero", label: "Número da equipe", type: "text", max: 5, default: "0000" }]],
  ["frc-swerve", "Módulo swerve", "roda direção tração", 96, 116, (c) => p(box(22, 4, 22, 30, 4), c.ink, c) + p(box(52, 4, 22, 30, 4), c.ink, c) + p(cut(8, 32, 80, 22, 7), c.metal, c) + p(gearPath(48, 62, 25, 18), c.b, c) + p("M30 58H66V88H58V72H38V88H30Z", c.metal, c) + p(box(36, 68, 24, 44, 9), c.a, c) + [78, 88, 98].map((y) => line(`M38 ${y}H58`, c)).join("")],
  ["frc-estacao", "Estação de pilotos", "driver station vidro aliança", 130, 100, (c) => p(box(6, 6, 118, 52, 2), c.bSoft, c) + line("M45 6V58M85 6V58", c) + p(cut(6, 56, 118, 38, 9), c.a, c) + [24, 65, 106].map((x) => p(box(x - 13, 62, 26, 15, 2), c.ink, c) + dot(x, 85, 4, c.b, c)).join("")],
  ["frc-bateria", "Bateria 12 V", "energia elétrica pesada", 100, 92, (c) => p(box(18, 10, 16, 14, 2), "#c8332c", c) + p(box(66, 10, 16, 14, 2), c.ink, c) + p(cut(6, 22, 88, 64, 11), c.a, c) + p(box(16, 38, 68, 32, 3), c.paper, c) + word("12 V", 50, 54, 58, 24, c.ink) + thin("M26 3H42M58 3H74", c.metal, 5)],
  ["frc-oculos", "Óculos de proteção", "segurança pit EPI", 126, 74, (c) => p("M16 18H54Q62 18 63 26Q64 18 72 18H110Q118 18 116 30L112 50Q110 62 98 62H82Q72 62 68 52L63 42L58 52Q54 62 44 62H28Q16 62 14 50L10 30Q8 18 16 18Z", c.a, c) + p("M22 27H52Q50 52 42 53H30Q23 53 22 46Z", c.bSoft, c) + p("M104 27H74Q76 52 84 53H96Q103 53 104 46Z", c.bSoft, c) + line("M9 28L2 20M117 28L124 20", c)],
  ["frc-pit", "Pit", "box oficina ferramentas bancada", 124, 104, (c, o) => p(box(10, 24, 104, 76, 1), c.paper, c) + p(cut(4, 6, 116, 26, 9), c.a, c) + word(o.texto, 62, 19, 100, 18, c.onA) + p(box(18, 66, 88, 8, 1), c.metal, c) + line("M24 74V98M100 74V98", c) + p(cut(30, 46, 28, 20, 5), c.b, c) + thin("M72 40V58M84 40V58M96 40V58", c.ink, 4) + p(box(66, 38, 36, 5, 1), c.metal, c), [says("PIT 12", 9)]],
  ["frc-alianca", "Aliança", "três robôs seleção parceria", 126, 84, (c) => [[24, 48], [102, 48], [63, 34]].map(([x, y]) => p(box(x - 20, y - 20, 40, 44, 5), c.a, c) + p(box(x - 12, y - 11, 24, 26, 2), c.metal, c) + dot(x, y + 2, 6, c.b, c)).join("") + thin("M20 80H106", c.a, 5)],
  ["frc-torcida", "Torcida", "bandeira arquibancada spirit festa", 116, 104, (c, o) => line("M22 22V100", c) + p("M22 10C44 -2 62 24 104 10V60C62 74 44 48 22 60Z", c.a, c) + `<g transform="rotate(-2 62 36)">${word(o.texto, 63, 35, 70, 22, c.onA)}</g>` + dot(22, 9, 5, c.b, c) + p(star(96, 86, 5, 13, 6), c.b, c) + p(star(66, 88, 5, 8, 4), c.b, c), [says("VAI!", 8)]],
];

/** Onde a cor quer dizer alguma coisa. As outras alternam as cores da Stage UI. */
const TONES: Record<string, [NamedTone, NamedTone]> = {
  "st-explosao": ["yellow", "red"], "st-carimbo": ["red", "yellow"], "st-bit": ["gray", "yellow"], "st-raio": ["yellow", "red"], "st-estrela": ["yellow", "red"], "st-coracao": ["red", "yellow"],
  "st-fogo": ["red", "yellow"], "st-certo": ["green", "yellow"], "st-erro": ["red", "yellow"], "st-alerta": ["yellow", "red"], "st-duvida": ["blue", "yellow"], "st-pensamento": ["sky", "yellow"],
  "st-medalha": ["yellow", "red"], "st-podio": ["yellow", "blue"], "st-coroa": ["yellow", "red"], "st-lupa-bug": ["red", "ink"], "st-alfinete": ["red", "yellow"], "st-cadeado": ["yellow", "red"], "st-flor": ["red", "yellow"],
  "fll-bloco": ["red", "blue"], "fll-valores": ["red", "yellow"], "fll-disco": ["red", "yellow"], "fll-base": ["blue", "red"], "obr-gangorra": ["yellow", "red"], "obr-tijolo": ["red", "red"], "obr-passagem": ["yellow", "red"], "obr-falha": ["red", "yellow"],
  "obr-lombada": ["gray", "red"], "obr-seguidor": ["blue", "yellow"], "art-palco": ["red", "yellow"], "art-refletor": ["ink", "yellow"], "art-caixa": ["blue", "yellow"], "art-telao": ["sky", "yellow"], "art-claquete": ["yellow", "red"],
  "ftc-robo": ["blue", "yellow"], "ftc-campo": ["red", "blue"], "ftc-controle": ["blue", "yellow"], "ftc-portfolio": ["green", "yellow"], "wro-carro": ["blue", "yellow"], "wro-cubos": ["red", "yellow"], "wro-globo": ["sky", "yellow"], "wro-sinal": ["yellow", "red"],
  "frc-robo": ["red", "yellow"], "frc-bateria": ["ink", "yellow"], "frc-oculos": ["yellow", "red"], "frc-alianca": ["blue", "yellow"], "frc-torcida": ["red", "yellow"], "frc-estacao": ["blue", "yellow"],
};

const pack = (rows: Row[], id: PackId, group: string): ArtPiece[] => rows.map(([key, label, tags, w, h, draw, options]) => ({ id: key, label, group, pack: id, sticker: true, ...(TONES[key] ? { tones: TONES[key] } : {}), tags, w, h, draw, ...(options ? { options } : {}) }));

export const PACK_LABEL: Record<PackId, string> = { geral: "Gerais", fll: "FLL", "obr-resgate": "OBR Resgate", "obr-artistica": "OBR Artística", ftc: "FTC", wro: "WRO", frc: "FRC" };

export const STICKERS: ArtPiece[] = [
  ...pack(GERAL, "geral", PACK_LABEL.geral),
  ...pack(FLL, "fll", PACK_LABEL.fll),
  ...pack(RESGATE, "obr-resgate", PACK_LABEL["obr-resgate"]),
  ...pack(ARTISTICA, "obr-artistica", PACK_LABEL["obr-artistica"]),
  ...pack(FTC, "ftc", PACK_LABEL.ftc),
  ...pack(WRO, "wro", PACK_LABEL.wro),
  ...pack(FRC, "frc", PACK_LABEL.frc),
];
