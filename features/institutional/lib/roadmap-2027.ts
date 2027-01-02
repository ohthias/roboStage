/**
 * Roadmap 2027 do RoboStage (página `/roadmap`).
 *
 * Revisado a partir do que já existe na branch `feat/labtets` (a v2027.1) e
 * do calendário das ligas: a BIOGLOW (2026/27) é a última temporada da FLL;
 * a partir de agosto de 2027 entram a LEGO League, o programa K-8 da FIRST
 * (nome ainda não anunciado) e o TBR.
 * Cada item diz em que pé está. O plano conta com o ritmo real do projeto,
 * uma versão por mês, mantida por uma pessoa com a ajuda da comunidade. Por
 * isso cada ciclo fecha uma coisa já começada antes de abrir outra.
 *
 * A v2026.11 saiu do planejamento: o novo ciclo começa direto na v2027.1.
 * Ao lançar uma versão, mova `NEXT_VERSION` para a seguinte e marque o ciclo
 * como `status: "lancado"`.
 */
import type { Tone } from "@robostage/stageui";

/** Em que pé está cada coisa. */
export type ItemStatus = "pronto" | "andamento" | "planejado" | "explorando";

export const itemStatusLabel: Record<ItemStatus, string> = {
  pronto: "pronto",
  andamento: "em andamento",
  planejado: "planejado",
  explorando: "explorando",
};

export const itemStatusHint: Record<ItemStatus, string> = {
  pronto: "Já está no código da v2027.1.",
  andamento: "Começou: há código ou uma base pronta, falta terminar e integrar.",
  planejado: "Tem ciclo marcado neste ano.",
  explorando: "Ideia em estudo. Pode ficar para 2028.",
};

export type RoadmapStatus = "lancado" | "proximo" | "planejado";

export type RoadmapItem = { text: string; status: ItemStatus };

export type RoadmapCycle = {
  version: string;
  name: string;
  month: string;
  theme: string;
  text: string;
  items: RoadmapItem[];
  tone: Tone;
  status: RoadmapStatus;
};

/** Versão em preparação (contagem regressiva do /about e selo "próxima"). */
export const NEXT_VERSION = {
  version: "v2027.1",
  name: "Built to Test",
  title: "v2027.1 · Built to Test",
  /** Data prevista. Ajuste quando o dia do lançamento for fechado. */
  date: "2027-01-12T19:00:00-03:00",
};

export const cycles: RoadmapCycle[] = [
  {
    version: "v2027.1",
    name: "Built to Test",
    month: "Janeiro",
    theme: "Um novo LabTest",
    text: "Abre o ano com o que já está pronto: o LabTest vira uma ferramenta de experimento, o Engrena ganha a Bancada e o painel ganha um tour.",
    items: [
      { text: "LabTest Competitivo: protocolos por liga, CalibraBot, modo Personalizado e painéis de análise", status: "pronto" },
      { text: "Engrena com a Bancada e a Trama", status: "pronto" },
      { text: "Tour guiado do painel", status: "pronto" },
      { text: "Nova página inicial e Termos de Uso revisados", status: "pronto" },
      { text: "FRC, antes do previsto: página, pontuador, cronômetro, Cycle Test, documentos e preparação para a BIOCORE", status: "pronto" },
    ],
    tone: "primary",
    status: "proximo",
  },
  {
    version: "v2027.2",
    name: "Loud and Clear",
    month: "Fevereiro",
    theme: "Comunicar e jogar a BIOCORE",
    text: "O NECTA se renova, o Bora! transforma documentos em apresentações e a FRC, que chegou antes do previsto, recebe as regras da BIOCORE em plena temporada de construção.",
    items: [
      { text: "NECTA renovado: notícias, eventos, comunidade, tutoriais e atualizações", status: "andamento" },
      { text: "Bora!: apresentações e relatórios a partir de um documento", status: "andamento" },
      { text: "FRC: pontuador, cronômetro e arena da BIOCORE, e base para scouting", status: "planejado" },
    ],
    tone: "secondary",
    status: "planejado",
  },
  {
    version: "v2027.3",
    name: "Main Event",
    month: "Março",
    theme: "Mês de competição",
    text: "Na época das etapas nacionais, a FTC, a OBR e o ShowLive ganham recursos novos, e o ThinkLab sai da beta.",
    items: [
      { text: "FTC: novos recursos de scouting, estratégia e pontuação", status: "planejado" },
      { text: "OBR: Resgate, Artística e Teórica com novos recursos", status: "planejado" },
      { text: "ShowLive: eventos pelo painel, alianças e salas de avaliação", status: "andamento" },
      { text: "ThinkLab oficial, fora da beta", status: "andamento" },
    ],
    tone: "accent",
    status: "planejado",
  },
  {
    version: "v2027.4",
    name: "Level Up",
    month: "Abril",
    theme: "Conquistas",
    text: "Treinar, testar e documentar passa a render conquistas. A WRO entra, e o NECTA e o ShowLive melhoram com o que se aprendeu em março.",
    items: [
      { text: "Sistema de conquistas e recursos de gamificação", status: "planejado" },
      { text: "WRO: página, documentação, timers e pontuador; as mesas de 2027 entram com as regras", status: "andamento" },
      { text: "Melhorias no NECTA e no ShowLive", status: "planejado" },
    ],
    tone: "primary",
    status: "planejado",
  },
  {
    version: "v2027.5",
    name: "Pass It On",
    month: "Maio",
    theme: "Legado e aprendizagem",
    text: "A BIOGLOW é a última temporada da FLL. Maio prepara o legado dela, amplia as ferramentas técnicas e traz material de educação.",
    items: [
      { text: "Preparação do legado da FLL: temporadas, dados e ferramentas preservados", status: "planejado" },
      { text: "FRC com mais ferramentas", status: "planejado" },
      { text: "QuickDoc com novos modelos e novas ferramentas Quick", status: "planejado" },
      { text: "Anatix v1.1: novo protocolo, modos de gravação e comparação", status: "andamento" },
      { text: "Material de educação: trilhas e guias para equipes e mentores", status: "planejado" },
    ],
    tone: "secondary",
    status: "planejado",
  },
  {
    version: "v2027.6",
    name: "All Hands",
    month: "Junho",
    theme: "Equipe e eventos",
    text: "Fecha o semestre com novos recursos no ShowLive e no Engrena, os dois lugares onde a equipe passa mais tempo junta.",
    items: [
      { text: "ShowLive com novos recursos para organizadores e participantes", status: "planejado" },
      { text: "Engrena com novos recursos para projetos, metas e documentos", status: "planejado" },
    ],
    tone: "accent",
    status: "planejado",
  },
];

export const secondHalf: { month: string; direction: string; text: string; tone: Tone }[] = [
  { month: "Jul", direction: "Transição", text: "Estabilidade e o legado da FLL fechado, pronto para a troca de programas.", tone: "primary" },
  { month: "Ago", direction: "Novas ligas", text: "LEGO League, o novo programa K-8 da FIRST e o Torneio Brasil de Robótica (TBR), conforme as regras forem publicadas.", tone: "secondary" },
  { month: "Set", direction: "Temporada FTC", text: "Nova temporada da FTC depois do kickoff: arena, pontuador e scouting.", tone: "accent" },
  { month: "Out", direction: "Dados", text: "Primeira versão do Stage.data, com os indicadores que o LabTest já calcula.", tone: "primary" },
  { month: "Nov", direction: "Equipes", text: "Gaveta: inventário de peças e equipamentos da equipe.", tone: "secondary" },
  { month: "Dez", direction: "Consolidação", text: "Retrospectiva e planejamento de 2028, incluindo Stage.dev e Encaixa!.", tone: "accent" },
];

export type RoadmapFront = { id: string; title: string; items: RoadmapItem[]; tone: Tone };

export const fronts: RoadmapFront[] = [
  {
    id: "competicoes",
    title: "Competições e modalidades",
    items: [
      { text: "FTC e OBR: ferramentas completas, com novidades em março", status: "pronto" },
      { text: "FLL: BIOGLOW é a última temporada e vira legado", status: "andamento" },
      { text: "FRC já na v2027.1, com a BIOCORE em fevereiro e mais ferramentas em maio", status: "andamento" },
      { text: "WRO: preparação para 2027 no ar, com novidades em abril", status: "andamento" },
      { text: "LEGO League e o programa K-8 da FIRST a partir de agosto", status: "planejado" },
      { text: "TBR (Torneio Brasil de Robótica) em agosto", status: "planejado" },
    ],
    tone: "primary",
  },
  {
    id: "quickbrick",
    title: "Ferramentas Quick",
    items: [
      { text: "QuickBrick Studio com simuladores de trajetória e engrenagens", status: "pronto" },
      { text: "QuickDoc com modelos prontos para imprimir", status: "pronto" },
      { text: "Novos modelos do QuickDoc e novas ferramentas Quick", status: "planejado" },
      { text: "Ferramentas reaproveitadas entre modalidades", status: "andamento" },
    ],
    tone: "secondary",
  },
  {
    id: "showlive",
    title: "ShowLive e eventos",
    items: [
      { text: "Placar ao vivo, telão, mesas de arbitragem e rubricas", status: "pronto" },
      { text: "Eventos criados pelo painel do RoboStage", status: "andamento" },
      { text: "Novos recursos em março, abril e junho", status: "planejado" },
      { text: "Playoffs e seleção de alianças", status: "planejado" },
    ],
    tone: "accent",
  },
  {
    id: "labtest",
    title: "LabTest e Anatix",
    items: [
      { text: "Competitivo no lugar do Runs, com protocolos por liga", status: "pronto" },
      { text: "Análise de consistência, destaques e comparação de estratégias", status: "pronto" },
      { text: "Anatix v1.1 integrado às tentativas", status: "andamento" },
      { text: "Replay e exportação em CSV e JSON", status: "explorando" },
    ],
    tone: "primary",
  },
  {
    id: "engrena",
    title: "Engrena e produtividade",
    items: [
      { text: "Documentos, Kanban, metas, Diário e Legado", status: "pronto" },
      { text: "Bancada e Trama no Engrena", status: "pronto" },
      { text: "Bora! para apresentações e relatórios", status: "andamento" },
      { text: "ThinkLab oficial, fora da beta", status: "andamento" },
      { text: "Novos recursos do Engrena em junho", status: "planejado" },
    ],
    tone: "secondary",
  },
  {
    id: "ecossistema",
    title: "Comunidade e ecossistema",
    items: [
      { text: "NECTA com cinco tipos de publicação", status: "andamento" },
      { text: "Conquistas e gamificação", status: "planejado" },
      { text: "Material de educação, primeiro passo do OpenLab", status: "planejado" },
      { text: "Stage.data e Gaveta no segundo semestre", status: "planejado" },
      { text: "Stage.dev e Encaixa!: APIs primeiro, plugins depois", status: "explorando" },
    ],
    tone: "accent",
  },
];

export const structuralProjects: { title: string; text: string }[] = [
  { title: "StageUI", text: "O site e o painel já usam o design system. Em 2027, manter a consistência em cada tela nova." },
  { title: "Arquitetura modular", text: "O código já está organizado por funcionalidade. Falta separar melhor o que é de cada modalidade." },
  { title: "Sistema de competições", text: "Com a FLL saindo e quatro ligas entrando, cadastrar uma competição precisa ser simples. O LabTest já tem esse registro; a ideia é levar para o resto." },
  { title: "Experiência de equipes", text: "Dashboard, Engrena e ferramentas contando a mesma história da equipe." },
  { title: "Dados compartilhados", text: "Testes, telemetria e competições alimentando as mesmas análises." },
  { title: "Segurança e infraestrutura", text: "Permissões, migrações revisadas, estabilidade, desempenho e privacidade." },
  { title: "Comunidade open source", text: "Documentação em dia e um caminho claro para quem quer contribuir." },
];

export const priorities: { level: "P0" | "P1" | "P2" | "P3"; items: { name: string; goal: string }[] }[] = [
  {
    level: "P0",
    items: [
      { name: "Lançar a v2027.1", goal: "LabTest Competitivo e Engrena estáveis, com o banco migrado." },
      { name: "Temporadas em andamento", goal: "BIOCORE nas ferramentas da FRC em fevereiro; FTC e OBR prontas para março." },
      { name: "Fim da FLL", goal: "Legado preservado e LEGO League, K-8 da FIRST e TBR em agosto." },
    ],
  },
  {
    level: "P1",
    items: [
      { name: "NECTA e Bora!", goal: "Comunicação da comunidade e apresentações das equipes." },
      { name: "ShowLive e ThinkLab", goal: "Eventos pelo painel e ThinkLab fora da beta." },
      { name: "WRO", goal: "Primeiras ferramentas, começando pelo RoboMission." },
    ],
  },
  {
    level: "P2",
    items: [
      { name: "Conquistas", goal: "Gamificação que valoriza o processo, não só o placar." },
      { name: "QuickDoc, Quick e Anatix", goal: "Mais modelos, ferramentas e telemetria." },
      { name: "Material de educação", goal: "Trilhas e guias para equipes e mentores." },
    ],
  },
  {
    level: "P3",
    items: [
      { name: "Stage.data e Gaveta", goal: "Segundo semestre, depois da troca de ligas." },
      { name: "Stage.dev e Encaixa!", goal: "APIs primeiro, plugins depois. Candidatos a 2028." },
    ],
  },
];

export const indicators: { label: string; value: string }[] = [
  { label: "Adoção", value: "Usuários ativos por modalidade e ferramenta" },
  { label: "Retenção", value: "Equipes que voltam à plataforma" },
  { label: "Engajamento", value: "Testes, documentos e atividades criados" },
  { label: "Qualidade", value: "Bugs, estabilidade e desempenho" },
  { label: "Ritmo", value: "Versões lançadas no mês planejado" },
  { label: "Comunidade", value: "Contribuições e sugestões recebidas" },
  { label: "Integração", value: "Fluxos que passam por mais de um módulo" },
];

export const positioning: { when: string; text: string; tone: Tone }[] = [
  { when: "Antes", text: "Ferramentas para ajudar equipes em competições de robótica.", tone: "secondary" },
  { when: "Agora", text: "Uma plataforma para organizar, desenvolver, experimentar e acompanhar projetos de robótica.", tone: "primary" },
  { when: "Futuro", text: "Um ecossistema aberto, integrado e construído com a comunidade.", tone: "accent" },
];
