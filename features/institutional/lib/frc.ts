/**
 * Conteúdo da página `/frc` (FIRST Robotics Competition).
 *
 * Fontes, conferidas em 21/12/2026:
 * - firstinspires.org: programa, jogo BIOCORE, calendário, prêmios, critérios
 *   de vaga no Championship e as prévias de regras de 2027;
 * - frc-events.firstinspires.org: regionais do Brasil e equipes de 2026;
 * - manual de 2026 (REBUILT): tempos de partida, tamanho e peso.
 *
 * O manual da BIOCORE sai no kickoff (9/jan/2027). Depois dele, revise
 * `MATCH_PHASES`, `SPECS` e `RULES_NOTE`.
 */
import type { Tone } from "@/components/stage";

/* ============================================================== NÚMEROS */

export const STATS = [
  { value: 1992, label: "primeira temporada", plain: true },
  { value: 3724, label: "equipes em eventos na temporada 2026" },
  { value: 30, label: "países e regiões representados em 2026" },
  { value: 94, prefix: "+", suffix: " mil", label: "estudantes na temporada 2026" },
];

export const RULES_NOTE =
  "Tempos, tamanho e peso são da temporada 2026 (REBUILT). O manual da BIOCORE sai em 9 de janeiro de 2027 e pode mudar esses números.";

export const SPECS = [
  { label: "Peso", value: "até 52 kg, sem bumpers e bateria" },
  { label: "Contorno", value: "até 2,79 m de perímetro" },
  { label: "Motores", value: "até 18, limite novo em 2027" },
  { label: "Controlador", value: "Systemcore, no lugar do roboRIO" },
  { label: "Energia", value: "uma bateria de 12 V" },
];

/* ================================================================ ÁREAS */

export type AreaId =
  | "projeto"
  | "mecanica"
  | "eletrica"
  | "programacao"
  | "estrategia"
  | "drive-team"
  | "imagem"
  | "impacto";

export type Area = {
  id: AreaId;
  title: string;
  text: string;
  /** O que a área entrega durante a temporada. */
  output: string;
};

export const AREAS: Area[] = [
  {
    id: "projeto",
    title: "Projeto e CAD",
    text: "Depois do kickoff, a equipe testa ideias com madeira e parafuso e escolhe o que o robô vai fazer. O CAD junta tudo num modelo 3D completo antes de cortar a primeira peça.",
    output: "Modelo 3D, desenhos de fabricação e lista de materiais",
  },
  {
    id: "mecanica",
    title: "Mecânica",
    text: "Corta, usina, imprime e monta: chassi, transmissões, intake, elevadores e escaladores. Nos eventos, é quem conserta o robô entre uma partida e outra.",
    output: "Robô montado, peças reservas e manutenção no pit",
  },
  {
    id: "eletrica",
    title: "Elétrica",
    text: "Leva a energia da bateria a cada motor e liga sensores, rádio e controlador. Um fio solto para o robô no meio da partida, então organização e etiqueta contam muito.",
    output: "Painel elétrico, cabeamento e diagrama",
  },
  {
    id: "programacao",
    title: "Programação e controle",
    text: "Escreve o código em Java, C++ ou Python: direção, mecanismos, visão computacional e as rotinas do período autônomo, em que ninguém toca no controle.",
    output: "Código do robô, autônomos e painel dos pilotos",
  },
  {
    id: "estrategia",
    title: "Estratégia e scouting",
    text: "Lê o manual para decidir o que vale mais pontos. No evento, observa todas as partidas, registra dados dos outros robôs e monta a lista de parceiros para a seleção de alianças.",
    output: "Plano de jogo, dados de scouting e lista de escolha",
  },
  {
    id: "drive-team",
    title: "Drive team",
    text: "O grupo que entra na arena: quem dirige, quem opera os mecanismos, quem alimenta o jogo pela lateral e quem orienta. Treina com cronômetro, porque a partida não espera.",
    output: "Partidas jogadas em conjunto com a aliança",
  },
  {
    id: "imagem",
    title: "Imagem e captação",
    text: "Cuida da identidade, das redes, do uniforme e do pit. Também procura patrocínio e controla o orçamento: uma temporada tem inscrição, peças e viagem para pagar.",
    output: "Marca da equipe, patrocinadores e orçamento",
  },
  {
    id: "impacto",
    title: "Impacto",
    text: "Leva ciência e tecnologia para fora da oficina: escolas, eventos, novas equipes. É o trabalho que o principal prêmio da FRC reconhece.",
    output: "Projetos com a comunidade e inscrição no Impact Award",
  },
];

/* ============================================================== PARTIDA */

export type MatchPhase = {
  title: string;
  /** Segundos que faltam no relógio no começo e no fim da fase. */
  clock: [number, number];
  duration: string;
  text: string;
  tone: Tone;
};

/** Relógio de 2026: 2min30 no total. */
export const MATCH_PHASES: MatchPhase[] = [
  {
    title: "Autônomo",
    clock: [150, 130],
    duration: "20 segundos",
    text: "Ninguém encosta nos controles. Os robôs seguem só o código: leem a arena com câmeras e sensores, saem da posição inicial e já marcam pontos.",
    tone: "accent",
  },
  {
    title: "Teleoperado",
    clock: [130, 30],
    duration: "1 minuto e 40",
    text: "Os pilotos assumem. As alianças coletam as peças do jogo, pontuam, defendem e combinam quem faz o quê, com seis robôs dividindo a mesma arena.",
    tone: "primary",
  },
  {
    title: "Fim de jogo",
    clock: [30, 0],
    duration: "30 segundos finais",
    text: "É a hora do que vale mais no fim. Em 2026, os robôs escalavam uma torre para ganhar pontos extras. O desafio muda a cada temporada.",
    tone: "secondary",
  },
];

/* ============================================================== TORNEIO */

export const EVENT_STEPS = [
  {
    title: "Pit e inspeção",
    text: "Cada equipe tem um espaço de trabalho, o pit. O robô só joga depois de passar pela inspeção de peso, tamanho e segurança. Os juízes visitam os pits para conversar com os estudantes.",
  },
  {
    title: "Classificatórias",
    text: "As alianças de três equipes são sorteadas e mudam a cada partida: quem é adversário agora pode ser parceiro na próxima. Vitórias e objetivos do jogo rendem pontos de ranking.",
  },
  {
    title: "Seleção de alianças",
    text: "As oito primeiras viram capitãs e escolhem, ao vivo, duas parceiras cada. É aqui que o scouting faz diferença.",
  },
  {
    title: "Playoffs",
    text: "As oito alianças disputam em dupla eliminação: perder uma vez leva para a chave de baixo, perder duas encerra o caminho. A última de pé vence o evento.",
  },
];

export type SeasonDate = {
  /** ISO com fuso; `end` fecha o período. */
  start: string;
  end?: string;
  when: string;
  title: string;
  text: string;
  place?: string;
  brazil?: boolean;
};

export const SEASON: SeasonDate[] = [
  {
    start: "2027-01-09T14:00:00-03:00",
    when: "9 jan",
    title: "Kickoff da BIOCORE",
    text: "O jogo é revelado para o mundo todo ao mesmo tempo, às 14h de Brasília. A construção começa.",
    place: "Transmissão ao vivo",
  },
  {
    start: "2027-02-20T09:00:00-03:00",
    when: "20 fev",
    title: "Week Zero",
    text: "Primeiras partidas de teste, antes dos eventos oficiais.",
  },
  {
    start: "2027-03-04T09:00:00-03:00",
    end: "2027-03-07T18:00:00-03:00",
    when: "4 a 7 mar",
    title: "Regional SESI Indaiatuba",
    text: "Vagas para 35 equipes.",
    place: "Indaiatuba, SP",
    brazil: true,
  },
  {
    start: "2027-03-18T09:00:00-03:00",
    end: "2027-03-21T18:00:00-03:00",
    when: "18 a 21 mar",
    title: "Festival SESI de Robótica",
    text: "O maior dos três: 46 equipes no Centro de Convenções Salvador.",
    place: "Salvador, BA",
    brazil: true,
  },
  {
    start: "2027-03-29T09:00:00-04:00",
    end: "2027-04-01T18:00:00-04:00",
    when: "29 mar a 1 abr",
    title: "Regional Mato Grosso",
    text: "Vagas para 33 equipes.",
    place: "Cuiabá, MT",
    brazil: true,
  },
  {
    start: "2027-04-28T09:00:00-05:00",
    end: "2027-05-01T18:00:00-05:00",
    when: "28 abr a 1 mai",
    title: "FIRST Championship",
    text: "O mundial, com cerca de 600 equipes.",
    place: "Houston, EUA",
  },
];

/* ============================================================== PRÊMIOS */

export type AwardGroup = "equipe" | "robo" | "pessoas" | "arena";

export const AWARD_GROUPS: { id: AwardGroup; label: string }[] = [
  { id: "equipe", label: "Equipe" },
  { id: "robo", label: "Robô" },
  { id: "pessoas", label: "Pessoas" },
  { id: "arena", label: "Arena" },
];

export type Award = {
  name: string;
  text: string;
  group: AwardGroup;
  /** Prêmio com inscrição: prazo da temporada 2027. */
  deadline?: string;
};

/** O prêmio principal ganha um quadro só dele. */
export const TOP_AWARD = {
  name: "FIRST Impact Award",
  text: "O mais importante da FRC. Vai para a equipe que serve de modelo para as outras e muda a comunidade onde está. Não depende do placar.",
  detail: "A inscrição da temporada 2027 vai até 11 de fevereiro. Em 2027 ele passa a ser o primeiro prêmio de equipe anunciado, na abertura dos playoffs.",
};

export const AWARDS: Award[] = [
  { group: "equipe", name: "Engineering Inspiration", text: "Fez a escola e a comunidade respeitarem e gostarem mais de engenharia." },
  { group: "equipe", name: "Rookie All-Star", text: "Equipe estreante que já trabalha como uma grande parceria." },
  { group: "equipe", name: "Rising All-Star", text: "Equipe jovem, ou que se renovou muito, e que não desistiu diante das dificuldades." },
  { group: "equipe", name: "Gracious Professionalism", text: "Exemplo de respeito, ajuda e espírito esportivo dentro e fora da arena." },
  { group: "equipe", name: "Team Spirit", text: "Entusiasmo e trabalho em equipe que contagiam o evento." },
  { group: "equipe", name: "Team Sustainability", text: "Práticas que mantêm a equipe viva por muitos anos, com pessoas, recursos e planeta em conta." },
  { group: "equipe", name: "Imagery", text: "Identidade visual que une robô, uniforme e pit." },
  { group: "equipe", name: "Digital Animation", text: "Animação que conta uma história sobre tecnologia e sociedade.", deadline: "até 12 jan" },
  { group: "equipe", name: "Judges' Award", text: "Reconhece um esforço único que não cabe em nenhum outro prêmio." },
  { group: "robo", name: "Autonomous", text: "Autônomo confiável e de alto desempenho, partida após partida." },
  { group: "robo", name: "Innovation in Control", text: "Solução inovadora de controle: elétrica, mecânica ou software." },
  { group: "robo", name: "Excellence in Engineering", text: "Projeto em que todos os componentes trabalham bem juntos." },
  { group: "robo", name: "Industrial Design", text: "Equilíbrio entre forma, função e estética." },
  { group: "robo", name: "Quality", text: "Robô robusto, do conceito à fabricação." },
  { group: "robo", name: "Creativity", text: "Ideia criativa e planejada que melhora a estratégia de jogo." },
  { group: "pessoas", name: "FIRST Leadership Award", text: "Estudantes que lideram pelo exemplo. É o antigo Dean's List.", deadline: "até 4 fev" },
  { group: "pessoas", name: "Woodie Flowers Finalist", text: "Mentor ou mentora que ensina bem e fortalece a equipe. Quem inscreve são os estudantes.", deadline: "até 4 fev" },
  { group: "pessoas", name: "Volunteer of the Year", text: "Pessoa ou organização que faz os eventos acontecerem." },
  { group: "arena", name: "Winner", text: "A aliança que vence os playoffs." },
  { group: "arena", name: "Finalist", text: "A aliança que chega à final." },
];

/* ============================================================ ROBOSTAGE */

export const FRC_MONTH = "2027";

export const READY_FOR_FTC = [
  { title: "QuickScout", text: "Scouting de eventos e equipes da FTC.", href: "/ftc/scouting" },
  { title: "Estratégia de aliança", text: "Desenhe a partida na arena com a aliança.", href: "/ftc/quickbrick/alliance-strategy" },
  { title: "QuickDoc", text: "Documentos prontos para imprimir.", href: "/ftc/docs/quickdoc" },
];

export const FAQ = [
  {
    title: "Quem pode participar?",
    content:
      "Estudantes de 14 a 18 anos, em geral do ensino médio, com a orientação de mentores adultos. As equipes podem ser de escolas, institutos ou da comunidade.",
  },
  {
    title: "Qual é a diferença para a FTC?",
    content:
      "Na FTC, os robôs são menores e as partidas têm duas equipes por aliança. Na FRC, o robô chega a mais de 50 kg, são três equipes por aliança, a arena é quase do tamanho de uma quadra de vôlei e o jogo novo sai em janeiro, a poucas semanas das competições.",
  },
  {
    title: "O que é uma aliança?",
    content:
      "Três equipes que jogam juntas contra outras três. A cor do bumper mostra de que lado o robô está: vermelho ou azul. Nas classificatórias a aliança muda a cada partida; nos playoffs ela é fixa.",
  },
  {
    title: "Como uma equipe brasileira chega ao mundial?",
    content:
      "Cada regional rende pontos por classificação, seleção de alianças, playoffs e prêmios. Nos eventos fora dos EUA, as quatro equipes com mais pontos que ainda não têm vaga vão direto para Houston. As outras entram numa lista mundial, a Regional Pool, que distribui vagas toda semana.",
  },
  {
    title: "Precisa saber programar ou soldar para entrar?",
    content:
      "Não. As equipes ensinam quem chega, e há áreas que não mexem com o robô, como captação, imagem e impacto.",
  },
];
