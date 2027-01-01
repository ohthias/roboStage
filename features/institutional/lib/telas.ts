/**
 * Telas reais das ferramentas, usadas nas molduras das páginas institucionais.
 * Foram capturadas do site, do painel e do ShowLive, com equipes e números de
 * exemplo. Mudou a ferramenta? Capture de novo em 16:10 e troque o arquivo.
 *
 * As do painel e as do ShowLive levam à página que explica a ferramenta, porque
 * a tela em si pede conta.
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

  /* Painel (com conta) */
  bancada: { src: asset("/images/telas/bancada.webp"), alt: "Bancada do painel: o teste em andamento, o que está esperando e os próximos dias", name: "Bancada", href: "/equipe" },
  equipe: { src: asset("/images/telas/equipe-hoje.webp"), alt: "Página da equipe com o treino em andamento, as tarefas da pessoa e a agenda", name: "Página da equipe", href: "/equipe" },
  escala: { src: asset("/images/telas/escala.webp"), alt: "Sessão de treino com a escala de funções por rodada e a lista de presença", name: "Sessão de treino", href: "/equipe" },
  metas: { src: asset("/images/telas/metas.webp"), alt: "Metas da temporada com critérios, prazo e progresso", name: "Metas da equipe", href: "/equipe" },
  labNovo: { src: asset("/images/telas/labtest-novo.webp"), alt: "Criação de um teste no LabTest, com a escolha entre Competitivo, CalibraBot e Personalizado", name: "Novo teste", href: "/labtest" },
  labLeitura: { src: asset("/images/telas/labtest-leitura.webp"), alt: "Leitura do teste no LabTest: a garra com elástico melhorou a pontuação média", name: "Leitura do teste", href: "/labtest" },
  labFll: { src: asset("/images/telas/labtest-fll.webp"), alt: "Análise de uma saída da FLL: indicadores e gráfico da pontuação em 15 tentativas", name: "LabTest na FLL", href: "/labtest" },
  labVersoes: { src: asset("/images/telas/labtest-versoes.webp"), alt: "Tabela por missão e comparação entre a garra antiga e a garra com elástico", name: "Versões do robô", href: "/labtest" },
  labObr: { src: asset("/images/telas/labtest-obr.webp"), alt: "Pontuação de seis rodadas da OBR Resgate, com melhor nota, média e multiplicador", name: "LabTest na OBR", href: "/labtest" },
  labFalhas: { src: asset("/images/telas/labtest-falhas.webp"), alt: "Mapa de calor da arena da OBR com os ladrilhos onde o robô falhou", name: "Mapa de falhas", href: "/labtest" },
  labFtc: { src: asset("/images/telas/labtest-ftc.webp"), alt: "Evolução da pontuação do autônomo da FTC em dez tentativas", name: "LabTest na FTC", href: "/labtest" },
  labExecutar: { src: asset("/images/telas/labtest-executar.webp"), alt: "Registro de um autônomo da FTC com cronômetro de 30 segundos e objetivos para marcar", name: "Registrar rotina", href: "/labtest" },
  anatix: { src: asset("/images/telas/anatix.webp"), alt: "Sessão gravada no Anatix: erro da linha e correção do PID no tempo, distribuição e correlação", name: "Painel do Anatix", href: "/anatix" },
  documento: { src: asset("/images/telas/documento.webp"), alt: "Página sobre a garra com elástico, com motivo, testes e próximos passos", name: "Documentos", href: "/engrena" },
  modelos: { src: asset("/images/telas/modelos.webp"), alt: "Modelos de documento da FLL: projeto de inovação, design do robô e plano de saídas", name: "Modelos de página", href: "/engrena" },
  kanban: { src: asset("/images/telas/kanban.webp"), alt: "Quadro Kanban com tarefas por responsável, prioridade e prazo", name: "Kanban", href: "/engrena" },
  agenda: { src: asset("/images/telas/agenda.webp"), alt: "Calendário do mês com treinos, ensaios, reuniões e prazos de tarefas", name: "Calendário", href: "/engrena" },
  thinklab: { src: asset("/images/telas/thinklab.webp"), alt: "Diagrama de causa e efeito no ThinkLab sobre a saída que o robô erra", name: "ThinkLab", href: "/engrena" },
  decisao: { src: asset("/images/telas/decisao.webp"), alt: "Registro de decisão com contexto, alternativas e justificativa", name: "Registro de decisão", href: "/engrena" },
  trama: { src: asset("/images/telas/trama.webp"), alt: "Mapa que liga o projeto aos testes, documentos, decisões e metas", name: "Trama", href: "/engrena" },
  diario: { src: asset("/images/telas/diario.webp"), alt: "Diário da equipe com calendário de registros e o que foi resolvido no mês", name: "Diário de bordo", href: "/engrena" },
  slHub: { src: asset("/images/telas/showlive-hub.webp"), alt: "Hub do ShowLive com a rodada atual, as notas lançadas e o que falta fazer", name: "Hub do evento", href: "/showlive" },
  slNotas: { src: asset("/images/telas/showlive-notas.webp"), alt: "Súmulas de doze equipes, com as notas de cada round e a melhor", name: "Pontuações", href: "/showlive" },
  slPartidas: { src: asset("/images/telas/showlive-partidas.webp"), alt: "Cronograma e resultados das partidas entre alianças vermelha e azul", name: "Partidas", href: "/showlive" },
  slAvaliacao: { src: asset("/images/telas/showlive-avaliacao.webp"), alt: "Cronograma das salas de avaliação com horário, sala e situação de cada equipe", name: "Salas de avaliação", href: "/showlive" },
  slVisual: { src: asset("/images/telas/showlive-visual.webp"), alt: "Editor do telão com temas prontos e prévia ao lado", name: "Creator", href: "/showlive" },
  telaoFll: { src: asset("/images/telas/showlive-telao.webp"), alt: "Telão de um regional da FLL com a classificação, três rounds e cronômetro", name: "Telão da FLL", href: "/showlive" },
  telaoObr: { src: asset("/images/telas/showlive-telao-obr.webp"), alt: "Telão da OBR Resgate com as notas por rodada e a soma das duas melhores", name: "Telão da OBR", href: "/showlive" },
  telaoFtc: { src: asset("/images/telas/showlive-telao-ftc.webp"), alt: "Telão da FTC com o último resultado entre alianças e as próximas partidas", name: "Telão da FTC", href: "/showlive" },
} satisfies Record<string, Tela>;

export type TelaId = keyof typeof TELAS;
export const tela = (id: TelaId): Tela => TELAS[id];
