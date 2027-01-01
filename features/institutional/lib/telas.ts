/**
 * Telas reais das ferramentas, usadas nas molduras das páginas institucionais.
 * Foram capturadas do próprio site, com dados de exemplo. Mudou a ferramenta?
 * Capture de novo em 1280 × 800 e troque o arquivo.
 */
import { asset, type PublicFile } from "@/lib/assets";

export type Tela = { src: PublicFile; alt: string; name: string; href: string; /** Parte que fica quando a moldura corta. */ foco?: string };

export const TELAS = {
  pontuador: { src: asset("/images/telas/pontuador.webp"), alt: "Pontuador da BIOGLOW com missões marcadas e o total ao lado", name: "Pontuador da FLL", href: "/fll/score/bioglow" },
  estrategia: { src: asset("/images/telas/estrategia.webp"), alt: "Estratégia de Mesa com o tapete da BIOGLOW e as ferramentas de desenho", name: "Estratégia de Mesa", href: "/fll/quickbrick/estrategia", foco: "0% 50%" },
  arenas: { src: asset("/images/telas/arenas.webp"), alt: "Criador de Arenas da OBR com uma pista montada placa por placa", name: "Criador de Arenas", href: "/obr/quickbrick/criador-de-arenas" },
  robos: { src: asset("/images/telas/robos.webp"), alt: "Criador de Robôs com um robô em 3D sobre a linha preta", name: "Criador de Robôs", href: "/obr/quickbrick/criador-de-robos" },
  partida: { src: asset("/images/telas/partida.webp"), alt: "Cronômetro da partida da FTC correndo, com o placar das alianças", name: "Cronômetro da FTC", href: "/ftc/timers/match" },
  rubrica: { src: asset("/images/telas/rubrica.webp"), alt: "Rubrica da FLL com os critérios e o resumo da avaliação", name: "Rubrica da FLL", href: "/fll/rubric" },
  recall: { src: asset("/images/telas/recall.webp"), alt: "Recall com as áreas de avaliação para treinar", name: "Recall", href: "/fll/recall" },
  alianca: { src: asset("/images/telas/alianca.webp"), alt: "Estratégia da Aliança com os robôs posicionados na arena da FTC", name: "Estratégia da Aliança", href: "/ftc/quickbrick/alliance-strategy" },
  simulador: { src: asset("/images/telas/simulador.webp"), alt: "Simulador da OBR com blocos de programação à esquerda e a pista à direita", name: "Simulador da OBR", href: "/obr/simulador" },
  checklist: { src: asset("/images/telas/checklist.webp"), alt: "Checklist do torneio com itens marcados", name: "Checklist", href: "/fll/cheklist" },
} satisfies Record<string, Tela>;

export type TelaId = keyof typeof TELAS;
export const tela = (id: TelaId): Tela => TELAS[id];
