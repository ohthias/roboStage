/**
 * Fotos das páginas institucionais. Todas vêm de projetos abertos, com licença
 * que permite usar com crédito. Foram recortadas, reduzidas e convertidas para
 * WebP. /licences lista cada uma; ao trocar uma foto, atualize a entrada aqui.
 */
import { asset, type PublicFile } from "@/lib/assets";

export type Photo = {
  src: PublicFile;
  width: number;
  height: number;
  alt: string;
  by: string;
  license: string;
  licenseUrl: string;
  source: string;
};

const CC = { license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" };
const pi = (repo: string) => ({ by: "Raspberry Pi Foundation", source: `https://github.com/raspberrypilearning/${repo}`, ...CC });
const ftc = {
  by: "FTC Docs",
  source: "https://github.com/FIRST-Tech-Challenge/ftcdocs",
  license: "BSD 3-Clause",
  licenseUrl: "https://github.com/FIRST-Tech-Challenge/ftcdocs/blob/main/LICENSE",
};

export const PHOTOS = {
  pista: {
    src: asset("/images/fotos/pista-alvik.webp"),
    width: 1920,
    height: 1080,
    alt: "Duas pessoas colocam robôs pequenos sobre uma pista de papel preto montada na mesa",
    by: "Arduino",
    source: "https://github.com/arduino/docs-content",
    ...CC,
  },
  plotter: { src: asset("/images/fotos/plotter.webp"), width: 1800, height: 1012, alt: "Máquina de desenhar feita com peças técnicas segura um lápis sobre papel quadriculado", ...pi("lego-plotter") },
  traco: { src: asset("/images/fotos/traco.webp"), width: 1600, height: 1200, alt: "Linha verde irregular riscada por uma máquina em papel quadriculado", ...pi("lego-plotter") },
  sensores: { src: asset("/images/fotos/sensores-linha.webp"), width: 1800, height: 1350, alt: "Dois sensores de linha ligados por fios a um robô de papelão com rodas", ...pi("rpi-python-line-following") },
  cabos: { src: asset("/images/fotos/cabos.webp"), width: 1800, height: 1350, alt: "Sensores de linha e fios coloridos separados sobre uma base de corte verde", ...pi("rpi-python-line-following") },
  placas: { src: asset("/images/fotos/placas-maos.webp"), width: 1800, height: 1350, alt: "Quatro mãos juntam duas placas amarelas de montar", ...pi("lego-robot-face") },
  montagem: { src: asset("/images/fotos/montagem-maos.webp"), width: 1600, height: 1200, alt: "Mão encaixa uma mangueira flexível em uma placa amarela de montar", ...pi("lego-robot-face") },
  carrinho: { src: asset("/images/fotos/carrinho.webp"), width: 1095, height: 1035, alt: "Carrinho programável feito com peças coloridas sobre piso de madeira", ...pi("lego-robot-car") },
  protoboard: { src: asset("/images/fotos/protoboard.webp"), width: 1500, height: 1314, alt: "Placa de prototipagem, LEDs, resistores e fios sobre uma mesa de madeira", ...pi("lego-data-dash") },
  motor: { src: asset("/images/fotos/motor-mesa.webp"), width: 1800, height: 1012, alt: "Motor ligado a uma placa de controle sobre uma base de corte roxa", ...pi("lego-game-controller") },
  estacao: { src: asset("/images/fotos/estacao-ftc.webp"), width: 1000, height: 563, alt: "Bancada de pilotos de uma equipe da FTC, com dois controles e a tela do robô", ...ftc },
  arena: { src: asset("/images/fotos/estacao-box.webp"), width: 1000, height: 563, alt: "Controles de uma equipe da FTC no chão, ao lado da arena", ...ftc },
} satisfies Record<string, Photo>;

export type PhotoId = keyof typeof PHOTOS;
