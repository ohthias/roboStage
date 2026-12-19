// Conteúdo da página /roboticar.
// Todos os números vêm das fontes listadas em `sources`. Ao atualizar um dado,
// atualize também a fonte e a data de consulta.

export type Source = {
  id: string;
  label: string;
  publisher: string;
  url: string;
  date: string; // data da publicação ou da consulta
};

export const sources: Source[] = [
  {
    id: "obr-invista",
    label: "OBR: números por edição (2007–2023)",
    publisher: "Olimpíada Brasileira de Robótica",
    url: "https://obr.robocup.org.br/invista/",
    date: "consultado em out. 2026",
  },
  {
    id: "robocup-eventos",
    label: "Eventos nacionais: OBR, MNR, CBR e evento Robótica",
    publisher: "RoboCup Brasil",
    url: "https://www.robocup.org.br/wp/eventos/",
    date: "consultado em out. 2026",
  },
  {
    id: "agencia-brasil-2026",
    label: "Festival SESI de Educação leva campeonato de robótica para São Paulo",
    publisher: "Agência Brasil",
    url: "https://agenciabrasil.ebc.com.br/educacao/noticia/2026-03/festival-sesi-de-educacao-leva-campeonato-de-robotica-para-sao-paulo",
    date: "6 mar. 2026",
  },
  {
    id: "sesi-festival-2026",
    label: "Festival SESI de Educação 2026",
    publisher: "SESI",
    url: "https://www.sesi.portaldaindustria.com.br/para-voce/robotica/festival-sesi-de-educacao-2026",
    date: "consultado em out. 2026",
  },
  {
    id: "robocup-2025",
    label: "RoboCup 2025 começa em Salvador",
    publisher: "Olhar Digital",
    url: "https://olhardigital.com.br/2025/07/15/pro/robocup-2025-comeca-em-salvador-nesta-terca-feira-15/",
    date: "15 jul. 2025",
  },
  {
    id: "ifr-2026",
    label: "World Robotics 2026: Five million robots now operate in factories",
    publisher: "International Federation of Robotics (IFR)",
    url: "https://ifr.org/ifr-press-releases/news/five-million-robots-now-operate-in-factories-globally",
    date: "24 set. 2026",
  },
  {
    id: "first-2025",
    label: "FIRST Annual Report 2025 (temporada 2024–2025)",
    publisher: "FIRST",
    url: "https://www.firstinspires.org/hubfs/web/about/report/annual_report_2025.pdf",
    date: "2025",
  },
];

export type Stat = {
  value: string;
  unit?: string;
  label: string;
  detail: string;
  source: string; // id em `sources`
  tone: "primary" | "secondary" | "accent";
};

export const brazilStats: Stat[] = [
  {
    value: "+1",
    unit: "milhão",
    label: "de estudantes na OBR",
    detail: "Desde a primeira edição, em 2007, com mais de 3 mil escolas e 3 mil professores.",
    source: "obr-invista",
    tone: "primary",
  },
  {
    value: "198.297",
    label: "inscrições na OBR 2023",
    detail: "Cerca de 30 vezes as 6.500 inscrições da primeira edição.",
    source: "obr-invista",
    tone: "secondary",
  },
  {
    value: "+45",
    unit: "mil",
    label: "estudantes em torneios FIRST",
    detail: "Participaram de torneios FIRST no Brasil desde 2012, quando o SESI passou a organizá-los.",
    source: "agencia-brasil-2026",
    tone: "accent",
  },
  {
    value: "244",
    label: "vagas na etapa nacional SESI 2026",
    detail: "100 na FLL, 48 na FTC, 48 na FRC e 48 no STEM Racing, com cerca de 2,3 mil estudantes.",
    source: "sesi-festival-2026",
    tone: "primary",
  },
  {
    value: "+400",
    label: "trabalhos na MNR 2023",
    detail: "Na Mostra Nacional de Robótica, do fundamental à universidade. Os melhores concorrem a bolsas do CNPq.",
    source: "robocup-eventos",
    tone: "secondary",
  },
  {
    value: "+200",
    label: "equipes na CBR 2023",
    detail: "A Competição Brasileira de Robótica reúne universitários e pesquisadores em 16 categorias.",
    source: "robocup-eventos",
    tone: "accent",
  },
  {
    value: "45",
    label: "equipes brasileiras na RoboCup 2025",
    detail: "Maior delegação do mundial em Salvador, que reuniu 40 delegações e mais de 2 mil competidores.",
    source: "robocup-2025",
    tone: "primary",
  },
  {
    value: "≈4.300",
    label: "robôs industriais instalados em 2025",
    detail: "Alta de 38% no Brasil. Só o setor automotivo instalou cerca de 2.100 (+212%).",
    source: "ifr-2026",
    tone: "secondary",
  },
];

export const worldStats: Stat[] = [
  {
    value: "+853",
    unit: "mil",
    label: "estudantes em programas FIRST",
    detail: "Na temporada 2024–2025, em 114 países.",
    source: "first-2025",
    tone: "primary",
  },
  {
    value: "+650",
    unit: "mil",
    label: "na FIRST LEGO League",
    detail: "Somando Discover, Explore e Challenge, em 77 países.",
    source: "first-2025",
    tone: "accent",
  },
  {
    value: "5",
    unit: "milhões",
    label: "de robôs nas fábricas do mundo",
    detail: "Recorde em 2025, com mais de 600 mil novas instalações no ano.",
    source: "ifr-2026",
    tone: "secondary",
  },
];

// Inscrições totais na OBR por ano e cidade da etapa nacional.
// 2007 e 2008 são valores aproximados informados pela organização.
export const obrSeries: { year: number; total: number; host: string; approx?: boolean; virtual?: boolean }[] = [
  { year: 2007, total: 6500, host: "Florianópolis/SC", approx: true },
  { year: 2008, total: 12000, host: "Salvador/BA", approx: true },
  { year: 2009, total: 20544, host: "Brasília/DF" },
  { year: 2010, total: 30622, host: "São Bernardo do Campo/SP" },
  { year: 2011, total: 23704, host: "São João del Rei/MG" },
  { year: 2012, total: 29086, host: "Fortaleza/CE" },
  { year: 2013, total: 50900, host: "Fortaleza/CE" },
  { year: 2014, total: 68310, host: "São Carlos/SP" },
  { year: 2015, total: 91574, host: "Uberlândia/MG" },
  { year: 2016, total: 111287, host: "Recife/PE" },
  { year: 2017, total: 142287, host: "Curitiba/PR" },
  { year: 2018, total: 156813, host: "João Pessoa/PB" },
  { year: 2019, total: 204952, host: "Rio Grande/RS" },
  { year: 2020, total: 125527, host: "Virtual", virtual: true },
  { year: 2021, total: 163632, host: "Virtual", virtual: true },
  { year: 2022, total: 178426, host: "São Bernardo do Campo/SP" },
  { year: 2023, total: 198297, host: "Salvador/BA" },
];

export type Initiative = {
  name: string;
  region: "brasil" | "mundo";
  category: "Aprender" | "Dados" | "Ferramenta" | "Comunidade" | "Competição";
  competitions: string[];
  description: string;
  url: string;
  by: string;
  /** Aparece em "Feito no Brasil", no topo da página. */
  featured?: boolean;
};

// Iniciativas feitas por equipes (ou ex-integrantes) para ajudar outras equipes.
export const initiatives: Initiative[] = [
  // FTC
  {
    name: "Game Manual 0 (gm0)",
    region: "mundo",
    category: "Aprender",
    competitions: ["ftc"],
    description: "Guia aberto para equipes novatas e veteranas: mecanismos, drivetrains, eletrônica e software. Escrito por alunos, mentores e ex-alunos de dezenas de equipes.",
    url: "https://game-manual-0.readthedocs.io/",
    by: "Comunidade FTC (alunos e ex-alunos de várias equipes)",
  },
  {
    name: "Road Runner",
    region: "mundo",
    category: "Ferramenta",
    competitions: ["ftc"],
    description: "Biblioteca de planejamento de trajetórias para o autônomo, com perfis de movimento e um quickstart pronto para o SDK da FTC.",
    url: "https://acme-robotics.gitbook.io/road-runner",
    by: "ACME Robotics (FTC 8367)",
  },
  {
    name: "FTC Dashboard",
    region: "mundo",
    category: "Ferramenta",
    competitions: ["ftc"],
    description: "Painel web para ver a telemetria em gráficos e ajustar constantes (como as de PID) com o robô ligado, sem recompilar o código.",
    url: "https://github.com/acmerobotics/ftc-dashboard",
    by: "ACME Robotics (FTC 8367)",
  },
  {
    name: "Pedro Pathing",
    region: "mundo",
    category: "Ferramenta",
    competitions: ["ftc"],
    description: "Seguidor de trajetórias com curvas de Bézier e correção de desvios em tempo real, para autônomos rápidos e consistentes.",
    url: "https://pedro-pathing.github.io/Docs/docs/pedro",
    by: "Scott's Bots (FTC 10158)",
  },
  {
    name: "FTCScout",
    region: "mundo",
    category: "Dados",
    competitions: ["ftc"],
    description: "Resultados e estatísticas de todas as equipes e eventos da FTC, com OPR por fase da partida e API aberta.",
    url: "https://ftcscout.org/",
    by: "Ex-alunos da equipe X Drive (FTC 16321)",
  },
  {
    name: "SolversLib",
    region: "mundo",
    category: "Ferramenta",
    competitions: ["ftc"],
    description: "Biblioteca de código aberto para robôs da FTC. A equipe também publica o CAD, o código e os portfólios de engenharia.",
    url: "https://ftc-23511.github.io/website/resources",
    by: "Seattle Solvers (FTC 23511)",
  },
  {
    name: "OpenVault",
    region: "mundo",
    category: "Comunidade",
    competitions: ["ftc"],
    description: "Acervo aberto com CAD (Onshape e STEP), código e portfólios de equipes da FTC, para encurtar o caminho de quem está começando.",
    url: "https://alpinerobotics25710.github.io/AlpineRoboticsWebsite/pages/openvault.html",
    by: "Alpine Robotics (FTC 25710)",
  },
  {
    name: "Telemark",
    region: "mundo",
    category: "Aprender",
    competitions: ["ftc"],
    description: "Curso de Java para FTC feito por alunos, com 95 lições e simulador no navegador que roda o ciclo de vida de uma OpMode.",
    url: "https://sharpfacerobotics.github.io/telemark",
    by: "Sharpface Robotics",
  },
  {
    name: "virtual_robot",
    region: "mundo",
    category: "Ferramenta",
    competitions: ["ftc"],
    description: "Simulador 2D para treinar programação de OpModes em Java sem robô. Acompanha o livro gratuito \"Learn Java for FTC\".",
    url: "https://github.com/Beta8397/virtual_robot",
    by: "Beta8397",
  },

  // FLL
  {
    name: "PrimeLessons",
    region: "mundo",
    category: "Aprender",
    competitions: ["fll"],
    description: "Lições gratuitas de programação do SPIKE Prime, do básico ao avançado, com projetos de bases de robô.",
    url: "https://www.primelessons.org",
    by: "Sanjay e Arvind Seshan (ex-equipe FLL Not the Droids You Are Looking For)",
  },
  {
    name: "FLLTutorials",
    region: "mundo",
    category: "Aprender",
    competitions: ["fll"],
    description: "Material aberto sobre estratégia do Robot Game, design do robô, Core Values, Projeto de Inovação e preparação para a avaliação.",
    url: "https://www.flltutorials.com",
    by: "Sanjay e Arvind Seshan (ex-equipe FLL Not the Droids You Are Looking For)",
  },
  {
    name: "EV3Lessons",
    region: "mundo",
    category: "Aprender",
    competitions: ["fll"],
    description: "Lições de programação do EV3 em níveis iniciante, intermediário e avançado. Útil para equipes que ainda usam o kit.",
    url: "https://www.ev3lessons.com",
    by: "Sanjay e Arvind Seshan (ex-equipe FLL Not the Droids You Are Looking For)",
  },
  // FLL — Brasil
  {
    name: "Pontuador FLL Super Powered",
    region: "brasil",
    category: "Ferramenta",
    competitions: ["fll"],
    description: "App de celular com pontuador do Robot Game, cronômetro oficial e modo de tela dividida para pontuar e cronometrar ao mesmo tempo. Feito para a temporada SUPERPOWERED (2022/23).",
    url: "https://play.google.com/store/apps/details?id=br.com.legotunes.superpowered",
    by: "Equipe Lego Tunes",
  },
  {
    name: "Fx4 e Robocopa",
    region: "brasil",
    category: "Comunidade",
    competitions: ["fll", "ftc"],
    description: "Programa que leva robótica a jovens, principalmente de escolas públicas, com kits, material didático e mentorias semanais. Tem uma competição própria, a Robocopa, e já atendeu mais de 1.300 jovens.",
    url: "https://www.institutoamigosdroids.ong.br",
    by: "Instituto Amigos Droids (Belo Horizonte/MG)",
    featured: true,
  },
  {
    name: "Transicionando da FLL para a FTC",
    region: "brasil",
    category: "Aprender",
    competitions: ["fll", "ftc"],
    description: "Guia em português para equipes que vão sair da FLL e entrar na FTC: como montar a equipe, o robô e o jogo, e o que muda entre as duas competições.",
    url: "https://docs.stemos.com.br/books/transicionando-da-fll-para-a-ftc",
    by: "The Moment Makers (FTC 19502), traduzido pela Justice FTC Team (21036, Goiânia/GO)",
    featured: true,
  },
  {
    name: "FIRST em Libras",
    region: "brasil",
    category: "Aprender",
    competitions: ["fll"],
    description: "Glossário de termos de robótica em Libras para ensinar robótica a crianças e adolescentes surdos.",
    url: "https://noticias.portaldaindustria.com.br/noticias/robotica/como-preservar-nossa-historia-robotiquers-apresentam-solucoes-inspiradas-para-arqueologia/",
    by: "Equipe Fúria do Norte (SESI Marabá/PA)",
    featured: true,
  },
];

export const SUGGEST_URL =
  "https://github.com/ohthias/roboStage/issues/new?title=Roboticar%3A%20sugest%C3%A3o%20de%20iniciativa";