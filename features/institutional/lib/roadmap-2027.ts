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
 * Em 1º/jan/2027 o que já estava pronto foi adiantado para a v2027.1: NECTA
 * (era fevereiro), OBR, ThinkLab e ShowLive (março), WRO (abril), ensino e
 * ferramentas Quick (maio). Só entra como "pronto" o que existe no código.
 *
 * A v2026.11 saiu do planejamento: o novo ciclo começa direto na v2027.1.
 * Lançada em 1º/jan/2027. Ao lançar a seguinte, troque `CURRENT_VERSION` e marque
 * o ciclo dela como `status: "lancado"`.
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
  pronto: "Já dá para usar na v2027.1.",
  andamento: "Começou: há código ou uma base pronta, falta terminar e integrar.",
  planejado: "Tem ciclo marcado neste ano.",
  explorando: "Ideia em estudo. Pode ficar para 2028.",
};

export type RoadmapStatus = "lancado" | "proximo" | "planejado";

/**
 * `era`: mês em que a entrega estava marcada antes de ser adiantada.
 * `nome` e `href`: nome curto e onde usar, para as entregas da versão que sai agora.
 */
export type RoadmapItem = { text: string; status: ItemStatus; era?: Mes; nome?: string; href?: string };

export const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho"] as const;
export type Mes = (typeof MESES)[number];

export type RoadmapCycle = {
  version: string;
  name: string;
  month: Mes;
  theme: string;
  text: string;
  items: RoadmapItem[];
  tone: Tone;
  status: RoadmapStatus;
};

/** A versão no ar. Ao lançar a próxima, troque aqui e o `status` do ciclo. */
export const CURRENT_VERSION = {
  version: "v2027.1",
  name: "Built to Test",
  title: "v2027.1 · Built to Test",
  date: "2027-01-01T12:00:00-03:00",
};

export const cycles: RoadmapCycle[] = [
  {
    version: "v2027.1",
    name: "Built to Test",
    month: "Janeiro",
    theme: "Um novo LabTest, e o que era para depois",
    text: "O LabTest vira uma ferramenta de experimento. Junto com ele saiu o que ficou pronto antes da hora.",
    items: [
      { nome: "LabTest Competitivo", text: "Protocolos por liga, CalibraBot, modo Personalizado, painéis de análise e relatório em PDF e CSV.", status: "pronto", href: "/labtest" },
      { nome: "FRC", text: "Página, pontuador de três temporadas, cronômetro, Cycle Test, documentos e preparação para a BIOCORE.", status: "pronto", href: "/frc" },
      { nome: "WRO", text: "Página, documentos, cronômetros e pontuador, com Future Engineers e RoboSports.", status: "pronto", era: "Abril", href: "/wro" },
      { nome: "OBR", text: "Simulador do Resgate em blocos e C++, Central da Artística e 183 questões da Teórica com simulados.", status: "pronto", era: "Março", href: "/obr" },
      { nome: "ThinkLab", text: "Refeito e fora da beta: texto vira diagrama, com gráficos, adesivos e desenho à mão.", status: "pronto", era: "Março", href: "/engrena" },
      { nome: "ShowLive", text: "Seleção de alianças e salas de avaliação com rubricas.", status: "pronto", era: "Março", href: "/showlive" },
      { nome: "NECTA", text: "Notícias, eventos, comunidade, tutoriais e atualizações em uma página, com calendário.", status: "pronto", era: "Fevereiro", href: "/news" },
      { nome: "Ensino", text: "Provas, simulados, planos e aulas com slides, para aplicar por código ou publicar por link.", status: "pronto", era: "Maio", href: "/recursos" },
      { nome: "Criador de Robôs", text: "Monte o robô em 2D e 3D com peças reais e use o mesmo robô na arena, no simulador e no palco.", status: "pronto", era: "Maio", href: "/obr/quickbrick/criador-de-robos" },
      { nome: "Engrena", text: "Bancada, Trama e tour guiado do painel.", status: "pronto", href: "/engrena" },
      { nome: "Torque", text: "Um jogo de palavras de robótica por dia, igual para todo mundo.", status: "pronto", href: "/torque" },
      { nome: "Central de Segurança", text: "Denúncia com protocolo, histórico da conta e autorização do responsável para menores de 12 anos.", status: "pronto", href: "/legal/seguranca" },
      { nome: "Fios, chapas e sala da equipe", text: "No Criador de Robôs: ligação dos fios, chapas sob medida, arquivos para laser e impressora 3D e salas para montar em grupo. Seguem melhorando nas próximas versões.", status: "pronto", href: "/obr/quickbrick/criador-de-robos" },
    ],
    tone: "primary",
    status: "lancado",
  },
  {
    version: "v2027.2",
    name: "Loud and Clear",
    month: "Fevereiro",
    theme: "Comunicar e jogar a BIOCORE",
    text: "As regras da BIOCORE saem em 9 de janeiro. Depois de conferidas, entram nas ferramentas da FRC, em plena temporada de construção.",
    items: [
      { text: "FRC: pontuador, cronômetro e arena da BIOCORE, e base para scouting", status: "planejado" },
      { text: "Bora!: apresentações e relatórios a partir de um documento", status: "andamento" },
      { text: "Criador de Robôs: primeiras melhorias em fios, chapas e sala da equipe", status: "planejado" },
    ],
    tone: "secondary",
    status: "planejado",
  },
  {
    version: "v2027.3",
    name: "Main Event",
    month: "Março",
    theme: "Mês de competição",
    text: "Na época das etapas nacionais, a FTC ganha recursos novos e o evento do ShowLive passa a nascer no painel.",
    items: [
      { text: "FTC: novos recursos de scouting, estratégia e pontuação", status: "planejado" },
      { text: "ShowLive: eventos criados pelo painel do RoboStage", status: "andamento" },
    ],
    tone: "accent",
    status: "planejado",
  },
  {
    version: "v2027.4",
    name: "Level Up",
    month: "Abril",
    theme: "Conquistas",
    text: "Treinar, testar e documentar passa a render conquistas. O NECTA e o ShowLive melhoram com o que se aprendeu em março.",
    items: [
      { text: "Sistema de conquistas e recursos de gamificação", status: "planejado" },
      { text: "WRO: regras de 2027 da RoboMission, da Future Innovators e da RoboSports, conforme a publicação", status: "planejado" },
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
    text: "A BIOGLOW é a última temporada da FLL. Maio prepara o legado dela e amplia as ferramentas técnicas.",
    items: [
      { text: "Preparação do legado da FLL: temporadas, dados e ferramentas preservados", status: "planejado" },
      { text: "FRC com mais ferramentas", status: "planejado" },
      { text: "QuickDoc com novos modelos", status: "planejado" },
      { text: "Anatix v1.1: novo protocolo, modos de gravação e comparação", status: "andamento" },
      { text: "Guias para equipes e mentores, a partir das aulas que já existem", status: "planejado" },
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

/** A versão que sai agora, o resto do semestre e o que foi adiantado, do mês mais perto ao mais longe. */
export const [agora, ...depois] = cycles;
export const adiantados = agora.items
  .filter((i): i is RoadmapItem & { era: Mes; nome: string } => !!i.era && !!i.nome)
  .sort((a, b) => MESES.indexOf(a.era) - MESES.indexOf(b.era));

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
      { text: "FTC e OBR: ferramentas completas; a FTC ganha mais em março", status: "pronto" },
      { text: "FLL: BIOGLOW é a última temporada e vira legado", status: "andamento" },
      { text: "FRC já na v2027.1, com a BIOCORE em fevereiro e mais ferramentas em maio", status: "andamento" },
      { text: "WRO completa já na v2027.1; as regras de 2027 que faltam entram em abril", status: "pronto" },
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
      { text: "Criador de Robôs, com o mesmo robô na arena, no simulador e no palco", status: "pronto" },
      { text: "Novos modelos do QuickDoc em maio", status: "planejado" },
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
      { text: "Seleção de alianças e salas de avaliação", status: "pronto" },
      { text: "Mais recursos em abril e junho", status: "planejado" },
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
      { text: "Relatório em PDF e CSV", status: "pronto" },
      { text: "Replay das tentativas", status: "explorando" },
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
      { text: "ThinkLab refeito, fora da beta", status: "pronto" },
      { text: "Novos recursos do Engrena em junho", status: "planejado" },
    ],
    tone: "secondary",
  },
  {
    id: "ecossistema",
    title: "Comunidade e ecossistema",
    items: [
      { text: "NECTA com cinco tipos de publicação e calendário", status: "pronto" },
      { text: "Provas, simulados, planos e aulas", status: "pronto" },
      { text: "Conquistas e gamificação", status: "planejado" },
      { text: "Guias para equipes e mentores, primeiro passo do OpenLab", status: "planejado" },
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
      { name: "Firmar a v2027.1", goal: "Corrigir o que as equipes encontrarem no que acabou de sair." },
      { name: "Temporadas em andamento", goal: "BIOCORE nas ferramentas da FRC em fevereiro; FTC pronta para março." },
      { name: "Fim da FLL", goal: "Legado preservado e LEGO League, K-8 da FIRST e TBR em agosto." },
    ],
  },
  {
    level: "P1",
    items: [
      { name: "Bora!", goal: "Apresentações e relatórios das equipes." },
      { name: "ShowLive", goal: "Evento criado sem sair do painel." },
      { name: "WRO", goal: "Regras de 2027, começando pela RoboMission." },
    ],
  },
  {
    level: "P2",
    items: [
      { name: "Conquistas", goal: "Gamificação que valoriza o processo, não só o placar." },
      { name: "QuickDoc e Anatix", goal: "Mais modelos e telemetria." },
      { name: "Guias", goal: "Material para equipes e mentores." },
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
