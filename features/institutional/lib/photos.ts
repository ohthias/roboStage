/**
 * Fotos das páginas institucionais: robôs de competição, publicados pelas
 * próprias equipes em repositórios abertos, com licença que permite usar e
 * recortar. Ninguém aparece nas fotos.
 *
 * Crédito não substitui licença: só entra aqui foto cuja licença permite o uso.
 * Foram recortadas, reduzidas e convertidas para WebP. /licences lista cada uma.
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

const mit = (by: string, repo: string) => ({ by, license: "MIT", licenseUrl: `https://github.com/${repo}/blob/HEAD/LICENSE`, source: `https://github.com/${repo}` });
const override = mit("Tanash Garg, equipe System Override", "tanashgarg10-wq/robocup-rescue-line-open-source");
const scholar = mit("Top Scholar Engineers", "TopWRO/Top_WRO-2025-documentation");

export const PHOTOS = {
  noite: { src: asset("/images/fotos/resgate-noite.webp"), width: 1200, height: 1312, alt: "Robô de resgate com rodas brancas ilumina a linha preta no chão do laboratório", ...override },
  pista: { src: asset("/images/fotos/resgate-pista.webp"), width: 1200, height: 1600, alt: "Robô de resgate azul e preto sobre as placas de uma pista de linha, com rampas ao fundo", ...override },
  resgate: { src: asset("/images/fotos/resgate-frente.webp"), width: 1200, height: 1360, alt: "Robô de resgate de quatro rodas visto de frente, com câmera, placas e fios à mostra", ...override },
  perfil: { src: asset("/images/fotos/carro-perfil.webp"), width: 1400, height: 1271, alt: "Carro autônomo montado com peças técnicas, visto de lado, com câmera na ponta de um braço", ...scholar },
  frente: { src: asset("/images/fotos/carro-frente.webp"), width: 1204, height: 1400, alt: "Carro autônomo da WRO montado com peças técnicas, com a câmera apontada para a frente", ...scholar },
  bateria: { src: asset("/images/fotos/carro-bateria.webp"), width: 1282, height: 1400, alt: "Três pilhas presas à lateral de um carro autônomo de peças técnicas", ...scholar },
  engrenagens: {
    src: asset("/images/fotos/engrenagens-mao.webp"),
    width: 900,
    height: 1200,
    alt: "Mão aberta com engrenagens roxas recém-impressas em 3D",
    ...mit("Equipe Renkay, Robotek", "strvaeq/Robotek-WRO2026"),
  },
  rover: {
    src: asset("/images/fotos/rover.webp"),
    width: 1600,
    height: 1205,
    alt: "Rover preto de seis rodas montado por uma comunidade a partir de um projeto aberto, em uma oficina",
    by: "NASA JPL, Open Source Rover",
    license: "Apache 2.0",
    licenseUrl: "https://github.com/nasa-jpl/open-source-rover/blob/master/LICENSE.txt",
    source: "https://github.com/nasa-jpl/open-source-rover",
  },
} satisfies Record<string, Photo>;

export type PhotoId = keyof typeof PHOTOS;
