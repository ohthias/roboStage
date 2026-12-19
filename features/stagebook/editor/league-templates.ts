/**
 * Modelos de documento por liga/competição.
 *
 * As ligas vêm do banco (`user_league_interests` + liga da equipe) e chegam
 * aqui como `TemplateLeague`. O tipo de modelo sai do mesmo reconhecimento
 * por código/nome usado em `league-features.ts`, com a OBR separada por
 * modalidade (Resgate × Artística). Liga sem perfil conhecido recebe os
 * modelos gerais de competição, com o nome dela.
 *
 * Para criar um modelo novo: escreva um `LeagueTemplateDef` e coloque o id
 * dele em `KIND_TEMPLATES`. Os ids são estáveis (aparecem no "/" e na home).
 * Os textos seguem os nomes das rubricas e manuais (ver `features/rubric/lib`
 * e `features/leagues/*`); números só onde o manual da temporada é estável.
 */
import type { LexicalNode } from "lexical";
import { resolveProfileKey } from "@/features/stagebook/lib/league-features";
import { columns, divider, h, highlight, list, p, quote, table, type DocTemplate } from "./templates";
import { textVar } from "./editor-colors";

export type LeagueRelation = "equipe" | "participante" | "interessado";

/** Liga ativa do usuário (ou da equipe do caderno), já pronta para o cliente. */
export type TemplateLeague = {
  id: string;
  code: string;
  name: string;
  relation: LeagueRelation;
  teamName: string | null;
  season: string | null;
};

export type LeagueTemplateKind =
  | "fll"
  | "fll-future"
  | "ftc"
  | "obr"
  | "obr-resgate"
  | "obr-artistica"
  | "generic";

export const RELATION_LABEL: Record<LeagueRelation, string> = {
  equipe: "Liga da equipe",
  participante: "Participo",
  interessado: "Acompanhando",
};

/** Temporada atual por liga, usada quando a pessoa não informou a dela. */
const DEFAULT_SEASON: Partial<Record<LeagueTemplateKind, string>> = {
  fll: "BIOGLOW",
  "fll-future": "BIOGLOW",
  ftc: "BIOBUZZ",
};

/** Nome curto da liga para os rótulos dos modelos. */
const KIND_LABEL: Record<LeagueTemplateKind, string> = {
  fll: "FLL Challenge",
  "fll-future": "FLL Future Edition",
  ftc: "FTC",
  obr: "OBR",
  "obr-resgate": "OBR Resgate",
  "obr-artistica": "OBR Artística",
  generic: "",
};

export function templateKindOf(league: { code: string; name: string }): LeagueTemplateKind {
  const profile = resolveProfileKey({ code: league.code.trim(), name: league.name.trim() });
  if (profile === "obr" || profile === "obr-resgate") {
    const text = `${league.code} ${league.name}`.toLowerCase();
    if (/art[ií]stic/.test(text)) return "obr-artistica";
    return profile;
  }
  return profile;
}

/* ---------- contexto passado para cada modelo ---------- */

type Ctx = {
  leagueName: string;
  label: string; // nome curto da liga
  season: string | null;
  teamName: string | null;
};

/** "Projeto de Inovação · BIOGLOW" */
const titled = (base: string, ctx: Ctx) => (ctx.season ? `${base} · ${ctx.season}` : base);
/** Linha de identificação no topo das páginas. */
const meta = (ctx: Ctx, extra = "Data: ____") =>
  p([ctx.teamName ? `Equipe: ${ctx.teamName}` : "Equipe: ____", ctx.label || ctx.leagueName, extra].join("   ·   "));

type LeagueTemplateDef = {
  id: string;
  title: string | ((ctx: Ctx) => string);
  description: string;
  emoji: string;
  accent: string;
  keywords: string[];
  build: (ctx: Ctx) => LexicalNode[];
};

/* ---------- FLL Challenge ---------- */

const fllProject: LeagueTemplateDef = {
  id: "fll-projeto-inovacao",
  title: "Projeto de Inovação",
  description: "Problema, pesquisa, solução e roteiro dos 5 minutos",
  emoji: "💡",
  accent: "green",
  keywords: ["projeto", "inovação", "pesquisa", "apresentação", "rubrica", "bioglow"],
  build: (ctx) => [
    h("h1", titled("Projeto de Inovação", ctx)),
    meta(ctx),
    highlight("Organizado pelos critérios da rubrica: Identificação, Design, Criação, Iteração e Comunicação.", "green"),
    divider("solid"),
    h("h2", "Identificação"),
    p("Qual problema ligado ao tema da temporada a equipe escolheu? Escreva em uma frase."),
    h("h3", "Pesquisa"),
    table([["Fonte", "Tipo (especialista, artigo, visita…)", "O que aprendemos"], ["", "", ""], ["", "", ""]]),
    h("h2", "Design"),
    columns("1fr 1fr", [
      [h("h3", "Ideias consideradas"), list("bullet", ["Ideia 1", "Ideia 2", "Ideia 3"])],
      [h("h3", "Plano do projeto"), list("check", ["Pesquisa", "Escolha da solução", "Protótipo", "Feedback", "Apresentação"])],
    ]),
    h("h2", "Criação"),
    p("Descreva a solução escolhida, como funciona e o protótipo ou modelo que a equipe construiu."),
    h("h2", "Iteração"),
    table([["Com quem compartilhamos", "Feedback recebido", "O que mudou"], ["", "", ""], ["", "", ""]]),
    h("h2", "Comunicação"),
    h("h3", "Roteiro da apresentação (5 min)"),
    table([["Tempo", "Parte", "Quem fala"], ["0:00", "Abertura e problema", ""], ["1:00", "Pesquisa", ""], ["2:00", "Solução e protótipo", ""], ["3:30", "Feedback e impacto", ""], ["4:30", "Encerramento", ""]]),
  ],
};

const fllRobotDesign: LeagueTemplateDef = {
  id: "fll-design-robo",
  title: "Design do Robô",
  description: "Estratégia de missões, anexos, código e versões",
  emoji: "🤖",
  accent: "blue",
  keywords: ["robô", "design", "anexo", "missões", "programação", "rubrica", "engenharia"],
  build: (ctx) => [
    h("h1", titled("Design do Robô", ctx)),
    meta(ctx),
    highlight("Organizado pelos critérios da rubrica: Identificação, Design, Criação, Iteração e Comunicação.", "blue"),
    divider("solid"),
    h("h2", "Identificação: estratégia de missões"),
    table([["Missão", "Pontos", "Dificuldade", "Prioridade", "Saída"], ["", "", "", "", ""], ["", "", "", "", ""], ["", "", "", "", ""]]),
    h("h2", "Design"),
    columns("1fr 1fr", [
      [h("h3", "Base do robô"), list("bullet", ["Tração e rodas", "Sensores", "Onde encaixam os anexos"])],
      [h("h3", "Divisão de tarefas"), list("bullet", ["Construção: ____", "Programação: ____", "Testes: ____"])],
    ]),
    h("h2", "Criação"),
    table([["Anexo", "Missões", "Como funciona"], ["", "", ""], ["", "", ""]]),
    p("Programação: blocos/funções principais, uso de sensores e como a equipe evita repetir código."),
    h("h2", "Iteração: versões"),
    table([["Versão", "Data", "Mudança", "Por quê", "Resultado nos testes"], ["v1", "", "", "", ""], ["v2", "", "", "", ""]]),
    h("h2", "Comunicação"),
    list("check", ["Fotos ou vídeo do robô e dos anexos", "Trecho do código para mostrar", "Quem explica cada parte"]),
  ],
};

const fllRobotGame: LeagueTemplateDef = {
  id: "fll-robot-game",
  title: "Plano de saídas do Robot Game",
  description: "Ordem das saídas, anexos e registro das rodadas",
  emoji: "🏁",
  accent: "orange",
  keywords: ["robot game", "saídas", "rodada", "mesa", "partida", "estratégia", "pontos"],
  build: (ctx) => [
    h("h1", titled("Plano de saídas do Robot Game", ctx)),
    meta(ctx),
    highlight("A partida dura 2:30. Some o tempo de cada saída com as trocas de anexo na base.", "orange"),
    h("h2", "Saídas"),
    table([["Saída", "Missões", "Anexo", "Pontos esperados", "Tempo", "Confiabilidade"], ["1", "", "", "", "", ""], ["2", "", "", "", "", ""], ["3", "", "", "", "", ""], ["4", "", "", "", "", ""]]),
    columns("1fr 1fr", [
      [h("h3", "Antes da rodada"), list("check", ["Bateria carregada", "Anexos na ordem das saídas", "Programas certos no robô", "Mesa conferida"])],
      [h("h3", "Plano B"), list("bullet", ["Se a saída 1 falhar: ____", "Se faltar tempo: pular ____"])],
    ]),
    h("h2", "Rodadas"),
    table([["Rodada", "Pontos", "Missões que falharam", "Causa", "Ajuste"], ["1", "", "", "", ""], ["2", "", "", "", ""], ["3", "", "", "", ""]]),
  ],
};

const fllJudging: LeagueTemplateDef = {
  id: "fll-sala-avaliacao",
  title: "Ensaio da sala de avaliação",
  description: "Core Values, evidências e perguntas para treinar",
  emoji: "🎤",
  accent: "purple",
  keywords: ["avaliação", "juízes", "core values", "valores", "entrevista", "ensaio", "perguntas"],
  build: (ctx) => [
    h("h1", "Ensaio da sala de avaliação"),
    meta(ctx),
    h("h2", "Core Values: evidências"),
    table([["Valor", "Exemplo da temporada", "Quem conta"], ["Descoberta", "", ""], ["Inovação", "", ""], ["Impacto", "", ""], ["Inclusão", "", ""], ["Trabalho em equipe", "", ""], ["Diversão", "", ""]]),
    h("h2", "Perguntas para treinar"),
    list("number", ["Como vocês dividiram o trabalho?", "Qual foi a maior dificuldade e como resolveram?", "O que mudariam se tivessem mais tempo?", "Como o robô decide quando parar?"]),
    h("h2", "O que levar"),
    list("check", ["Robô e anexos", "Protótipo ou modelo do projeto", "Caderno de engenharia", "Materiais da apresentação"]),
    quote("Feedback do ensaio: o que funcionou e o que ajustar para a próxima vez."),
  ],
};

/* ---------- FLL Future Edition ---------- */

const feProject: LeagueTemplateDef = {
  id: "fe-projeto",
  title: "Projeto",
  description: "Explorar, Idealizar, Implementar e Comunicar",
  emoji: "🧭",
  accent: "green",
  keywords: ["projeto", "trilha", "pesquisa", "apresentação", "rubrica", "future edition"],
  build: (ctx) => [
    h("h1", titled("Projeto", ctx)),
    meta(ctx),
    highlight("Organizado pela rubrica do Projeto: Explorar, Idealizar, Implementar e Comunicar.", "green"),
    h("h2", "Explorar"),
    p("Trilha escolhida e o que a equipe pesquisou sobre ela."),
    table([["Fonte", "O que aprendemos"], ["", ""], ["", ""]]),
    h("h2", "Idealizar"),
    list("bullet", ["Ideia 1", "Ideia 2", "Ideia escolhida e por quê"]),
    h("h2", "Implementar"),
    p("Como a ideia foi construída e que impacto positivo ela gera."),
    h("h2", "Comunicar"),
    table([["Tempo", "Parte", "Quem fala"], ["0:00", "Trilha e pesquisa", ""], ["2:00", "Ideia e implementação", ""], ["4:00", "Impacto e encerramento", ""]]),
  ],
};

const feEngineering: LeagueTemplateDef = {
  id: "fe-design-engenharia",
  title: "Design de Engenharia",
  description: "Identificar, Projetar e Criar, Iterar e Comunicar",
  emoji: "🛠️",
  accent: "blue",
  keywords: ["engenharia", "design", "robô", "iteração", "rubrica", "future edition"],
  build: (ctx) => [
    h("h1", titled("Design de Engenharia", ctx)),
    meta(ctx),
    highlight("Organizado pela rubrica de Design de Engenharia: Identificar, Projetar e Criar, Iterar e Comunicar.", "blue"),
    h("h2", "Identificar"),
    p("Onde a equipe praticou e quais pontos de melhoria encontrou nas ferramentas e na estratégia."),
    h("h2", "Projetar e Criar"),
    columns("1fr 1fr", [
      [h("h3", "Ideias de ferramentas"), list("bullet", ["…"])],
      [h("h3", "Ideias de estratégia"), list("bullet", ["…"])],
    ]),
    h("h2", "Iterar"),
    table([["Teste", "Resultado", "Melhoria feita"], ["", "", ""], ["", "", ""]]),
    h("h2", "Comunicar"),
    list("check", ["Fotos das versões", "Explicação do código", "Quem apresenta cada parte"]),
  ],
};

const feMatch: LeagueTemplateDef = {
  id: "fe-plano-partida",
  title: "Plano de partida",
  description: "Estratégia, papéis na mesa e registro das partidas",
  emoji: "🏁",
  accent: "orange",
  keywords: ["partida", "estratégia", "mesa", "rodada", "future edition"],
  build: (ctx) => [
    h("h1", titled("Plano de partida", ctx)),
    meta(ctx),
    h("h2", "Estratégia"),
    p("Objetivo da partida, ordem das tarefas e o que fazer se algo der errado."),
    h("h2", "Papéis"),
    table([["Função", "Quem"], ["Operar o robô", ""], ["Acompanhar o tempo", ""], ["Preparar a próxima tarefa", ""]]),
    h("h2", "Partidas"),
    table([["Partida", "Pontos", "O que funcionou", "Ajuste"], ["1", "", "", ""], ["2", "", "", ""], ["3", "", "", ""]]),
  ],
};

/* ---------- FTC ---------- */

const ftcPortfolio: LeagueTemplateDef = {
  id: "ftc-portfolio",
  title: "Portfólio de engenharia",
  description: "Equipe, design, controle, alcance e prêmios-alvo",
  emoji: "📘",
  accent: "orange",
  keywords: ["portfólio", "portfolio", "engenharia", "prêmios", "inspire", "think", "control", "awards"],
  build: (ctx) => [
    h("h1", titled("Portfólio de engenharia", ctx)),
    meta(ctx, "Versão: ____"),
    highlight("O portfólio é obrigatório para Inspire, Think e Control. Confira o limite de páginas no manual da temporada.", "orange"),
    h("h2", "Prêmios-alvo"),
    table([["Prêmio", "Por que temos chance", "Página do portfólio"], ["Inspire", "", ""], ["Think", "", ""], ["Control", "", ""], ["Design", "", ""], ["Connect / Reach / Sustain", "", ""]]),
    h("h2", "A equipe"),
    p("Quem somos, como nos organizamos e metas da temporada."),
    h("h2", "Processo de engenharia"),
    p("Como a equipe escolhe, testa e melhora cada mecanismo. Linke os registros de mecanismo."),
    h("h2", "Controle e programação"),
    list("bullet", ["Sensores e como são usados", "Rotinas do autônomo", "Ajudas ao piloto no TeleOp"]),
    h("h2", "Alcance e sustentabilidade"),
    table([["Ação", "Público", "Resultado"], ["", "", ""], ["", "", ""]]),
  ],
};

const ftcMechanism: LeagueTemplateDef = {
  id: "ftc-registro-mecanismo",
  title: "Registro de mecanismo",
  description: "Requisitos, opções comparadas, testes e decisão",
  emoji: "⚙️",
  accent: "blue",
  keywords: ["mecanismo", "iteração", "matriz de decisão", "teste", "cad", "engenharia"],
  build: (ctx) => [
    h("h1", "Registro de mecanismo — nome"),
    meta(ctx, "Versão: ____"),
    h("h2", "Problema e requisitos"),
    list("bullet", ["O que o mecanismo precisa fazer", "Limites (tamanho, peso, tempo de ciclo)"]),
    h("h2", "Opções comparadas"),
    table([["Critério (peso)", "Opção A", "Opção B", "Opção C"], ["Velocidade (3)", "", "", ""], ["Confiabilidade (3)", "", "", ""], ["Facilidade de construir (2)", "", "", ""], ["Total", "", "", ""]]),
    h("h2", "Testes"),
    table([["Teste", "Resultado", "Observação"], ["", "", ""], ["", "", ""]]),
    h("h2", "Decisão e próximos passos"),
    p("Opção escolhida, por quê e o que muda na próxima versão."),
  ],
};

const ftcMatch: LeagueTemplateDef = {
  id: "ftc-estrategia-partida",
  title: "Estratégia de partida",
  description: "Autônomo, TeleOp por fases e combinado com a aliança",
  emoji: "🎮",
  accent: "purple",
  keywords: ["partida", "estratégia", "autônomo", "teleop", "aliança", "endgame"],
  build: (ctx) => [
    h("h1", titled("Estratégia de partida", ctx)),
    meta(ctx, "Partida: ____"),
    columns("1fr 1fr", [
      [h("h3", "Autônomo (0:30)"), list("check", ["Rotina escolhida", "Posição inicial", "Pontos esperados"])],
      [h("h3", "Aliança"), list("bullet", ["Parceiro: ____", "Quem faz o quê", "Como evitar choques"])],
    ]),
    h("h2", "TeleOp (2:00)"),
    table([["Fase", "Foco", "Quem"], ["2:00 → 1:00", "Ciclos", ""], ["1:00 → 0:20", "Objetivo do meio da partida", ""], ["0:20 → 0:00", "Fechamento", ""]]),
    h("h2", "Depois da partida"),
    table([["Placar", "O que funcionou", "O que ajustar"], ["", "", ""]]),
  ],
};

const ftcScouting: LeagueTemplateDef = {
  id: "ftc-scouting",
  title: "Scouting do evento",
  description: "Anotações das equipes e lista para a seleção de alianças",
  emoji: "🔭",
  accent: "teal",
  keywords: ["scouting", "alianças", "equipes", "evento", "seleção"],
  build: (ctx) => [
    h("h1", "Scouting — nome do evento"),
    meta(ctx),
    highlight("Para os números oficiais, use o Scouting da FTC no RoboStage; aqui ficam as observações da equipe.", "teal"),
    table([["Equipe", "Autônomo", "TeleOp", "Fechamento", "Confiável?", "Notas"], ["", "", "", "", "", ""], ["", "", "", "", "", ""], ["", "", "", "", "", ""]]),
    h("h2", "Lista para a seleção de alianças"),
    list("number", ["1ª escolha", "2ª escolha", "3ª escolha"]),
  ],
};

/* ---------- OBR ---------- */

const obrRescueRound: LeagueTemplateDef = {
  id: "obr-registro-rodada",
  title: "Registro de rodada (Resgate)",
  description: "Perigos do percurso, sala de resgate, falhas e pontos",
  emoji: "🛣️",
  accent: "green",
  keywords: ["resgate", "rodada", "arena", "vítimas", "checkpoint", "falhas", "percurso"],
  build: (ctx) => [
    h("h1", "Rodada de resgate — arena ____"),
    meta(ctx, "Rodada: ____"),
    h("h2", "Percurso"),
    table([["Perigo", "Quantidade", "Passou?", "Observação"], ["Gaps", "", "", ""], ["Obstáculos", "", "", ""], ["Rampas", "", "", ""], ["Lombadas", "", "", ""], ["Gangorra", "", "", ""], ["Interseções / becos", "", "", ""]]),
    h("h2", "Sala de resgate"),
    columns("1fr 1fr", [
      [h("h3", "Vítimas"), list("bullet", ["Vivas resgatadas: __", "Mortas resgatadas: __"])],
      [h("h3", "Chegada"), list("bullet", ["Chegou à saída? __", "Tempo da rodada: __"])],
    ]),
    h("h2", "Falhas"),
    table([["Onde", "O que aconteceu", "Causa provável", "Ajuste"], ["", "", "", ""], ["", "", "", ""]]),
    h("h3", "Pontos"),
    p("Total: ____   ·   Comparado com a rodada anterior: ____"),
  ],
};

const obrSensors: LeagueTemplateDef = {
  id: "obr-calibracao-sensores",
  title: "Calibração de sensores",
  description: "Leituras por cor, luz do local e ajustes do seguidor",
  emoji: "🎚️",
  accent: "yellow",
  keywords: ["sensores", "calibração", "cor", "pid", "seguidor de linha", "verde", "prata"],
  build: (ctx) => [
    h("h1", "Calibração de sensores"),
    meta(ctx, "Local: ____"),
    p("Iluminação do local: ____   ·   Bateria: ____"),
    table([["Sensor", "Branco", "Preto", "Verde", "Prata / faixa"], ["Esquerdo", "", "", "", ""], ["Centro", "", "", "", ""], ["Direito", "", "", "", ""]]),
    h("h2", "Ajustes do seguidor de linha"),
    table([["Parâmetro", "Antes", "Depois", "Efeito"], ["Kp", "", "", ""], ["Ki", "", "", ""], ["Kd", "", "", ""], ["Velocidade base", "", "", ""]]),
    list("check", ["Leituras conferidas no local da prova", "Valores salvos no código"]),
  ],
};

const obrRobotSheet: LeagueTemplateDef = {
  id: "obr-ficha-robo",
  title: "Ficha técnica do robô",
  description: "Controlador, sensores, motores e versões",
  emoji: "📋",
  accent: "blue",
  keywords: ["ficha", "robô", "hardware", "sensores", "motores", "versões"],
  build: (ctx) => [
    h("h1", "Ficha técnica do robô"),
    meta(ctx),
    table([["Item", "Descrição"], ["Controlador", ""], ["Linguagem / ambiente", ""], ["Sensores", ""], ["Motores", ""], ["Garra / mecanismo de resgate", ""], ["Bateria", ""]]),
    h("h2", "Versões"),
    table([["Versão", "Data", "Mudança", "Motivo"], ["v1", "", "", ""], ["v2", "", "", ""]]),
  ],
};

const obrTheory: LeagueTemplateDef = {
  id: "obr-estudo-teorica",
  title: "Estudo para a prova teórica",
  description: "Assuntos, provas antigas e dúvidas",
  emoji: "📝",
  accent: "pink",
  keywords: ["teórica", "prova", "estudo", "questões", "provas anteriores"],
  build: (ctx) => [
    h("h1", "Estudo para a prova teórica"),
    meta(ctx, "Nível: ____"),
    h("h2", "Assuntos"),
    list("check", ["Assunto 1", "Assunto 2", "Assunto 3"]),
    h("h2", "Provas anteriores"),
    table([["Ano", "Acertos", "Assuntos que errei"], ["", "", ""], ["", "", ""]]),
    h("h2", "Dúvidas para tirar"),
    list("bullet", ["…"]),
  ],
};

const obrArtScript: LeagueTemplateDef = {
  id: "obr-artistica-roteiro",
  title: "Roteiro da apresentação",
  description: "Cenas, tempos, robôs e recursos no palco",
  emoji: "🎭",
  accent: "purple",
  keywords: ["artística", "roteiro", "cenas", "palco", "apresentação", "música"],
  build: (ctx) => [
    h("h1", "Roteiro da apresentação"),
    meta(ctx, "Tema: ____"),
    highlight("Apresentação de 1:30 a 5:00 e até 7:00 de palco, com montagem e desmontagem. Cada reinício custa 3 pontos.", "purple"),
    h("h2", "Cenas"),
    table([["Cena", "Início", "Robô", "Ação", "Recurso", "Música / sinal"], ["1", "0:00", "", "", "", ""], ["2", "", "", "", "", ""], ["3", "", "", "", "", ""]]),
    h("h2", "Montagem e desmontagem"),
    list("check", ["Ordem de entrada no palco", "Quem liga cada robô", "Quem retira cenário e robôs"]),
    h("h2", "Ensaios"),
    table([["Data", "Duração", "Reinícios", "O que ajustar"], ["", "", "", ""]]),
  ],
};

const obrArtFeatures: LeagueTemplateDef = {
  id: "obr-artistica-recursos",
  title: "Recursos escolhidos",
  description: "Os 4 recursos: funcionamento, justificativa e integração",
  emoji: "🧩",
  accent: "teal",
  keywords: ["artística", "recursos", "entrevista", "juízes", "sensores", "locomoção"],
  build: (ctx) => [
    h("h1", "Recursos escolhidos"),
    meta(ctx),
    p("Marque os 4 recursos da apresentação:"),
    list("check", ["Locomoção", "Detecção ou desvio de obstáculos", "Interação robô com cenário ou humanos", "Manipulação (pegar/agarrar)", "Reconhecimento visual / áudio", "Localização e mapeamento"]),
    h("h2", "Para cada recurso"),
    table([["Recurso", "Funcionamento", "Justificativa", "Integração na apresentação"], ["", "", "", ""], ["", "", "", ""], ["", "", "", ""], ["", "", "", ""]]),
  ],
};

const obrArtInterview: LeagueTemplateDef = {
  id: "obr-artistica-entrevista",
  title: "Ensaio da entrevista",
  description: "O que levar, perguntas e quem responde",
  emoji: "🎤",
  accent: "pink",
  keywords: ["artística", "entrevista", "juízes", "perguntas", "ensaio"],
  build: (ctx) => [
    h("h1", "Ensaio da entrevista"),
    meta(ctx),
    h("h2", "O que levar"),
    list("check", ["Robôs e cenário", "Fotos e vídeos dos testes", "Código para mostrar", "Diário de desenvolvimento"]),
    h("h2", "Perguntas para treinar"),
    table([["Pergunta", "Quem responde", "Pronto?"], ["Como os recursos se integram na apresentação?", "", ""], ["O que é autônomo e o que depende de vocês?", "", ""], ["Qual foi a maior dificuldade?", "", ""]]),
    quote("Feedback do ensaio: o que ficou claro e o que precisa de exemplo."),
  ],
};

/* ---------- liga sem perfil ---------- */

const genericPlan: LeagueTemplateDef = {
  id: "liga-plano-competicao",
  title: (ctx) => `Plano da competição · ${ctx.leagueName}`,
  description: "Datas, regras-chave, metas e preparação",
  emoji: "🏆",
  accent: "orange",
  keywords: ["competição", "plano", "regras", "datas", "metas"],
  build: (ctx) => [
    h("h1", titled(`Plano da competição · ${ctx.leagueName}`, ctx)),
    meta(ctx),
    h("h2", "Datas"),
    table([["Etapa", "Data", "Local"], ["", "", ""], ["", "", ""]]),
    h("h2", "Regras-chave"),
    list("bullet", ["Regra que mais afeta o robô", "Pontuação", "Penalidades"]),
    h("h2", "Metas da equipe"),
    list("check", ["Meta 1", "Meta 2"]),
  ],
};

const genericTraining: LeagueTemplateDef = {
  id: "liga-registro-treino",
  title: "Registro de treino",
  description: "Objetivo, testes feitos e próximos ajustes",
  emoji: "🏋️",
  accent: "green",
  keywords: ["treino", "testes", "ajustes", "sessão"],
  build: (ctx) => [
    h("h1", "Treino de __/__"),
    meta(ctx, "Presentes: ____"),
    h("h2", "Objetivo do treino"),
    p("O que queremos testar ou melhorar hoje."),
    h("h2", "Testes"),
    table([["Teste", "Resultado", "Observação"], ["", "", ""], ["", "", ""]]),
    h("h2", "Próximos ajustes"),
    list("check", ["Ajuste 1 — responsável", "Ajuste 2 — responsável"]),
  ],
};

/* ---------- catálogo ---------- */

const DEFS: LeagueTemplateDef[] = [
  fllProject, fllRobotDesign, fllRobotGame, fllJudging,
  feProject, feEngineering, feMatch,
  ftcPortfolio, ftcMechanism, ftcMatch, ftcScouting,
  obrRescueRound, obrSensors, obrRobotSheet, obrTheory,
  obrArtScript, obrArtFeatures, obrArtInterview,
  genericPlan, genericTraining,
];
const BY_ID = new Map(DEFS.map((d) => [d.id, d]));

/** Modelos de cada tipo de liga, na ordem em que aparecem. */
export const KIND_TEMPLATES: Record<LeagueTemplateKind, string[]> = {
  fll: ["fll-projeto-inovacao", "fll-design-robo", "fll-robot-game", "fll-sala-avaliacao"],
  "fll-future": ["fe-projeto", "fe-design-engenharia", "fe-plano-partida"],
  ftc: ["ftc-portfolio", "ftc-registro-mecanismo", "ftc-estrategia-partida", "ftc-scouting"],
  "obr-resgate": ["obr-registro-rodada", "obr-calibracao-sensores", "obr-ficha-robo", "obr-estudo-teorica"],
  "obr-artistica": ["obr-artistica-roteiro", "obr-artistica-recursos", "obr-artistica-entrevista", "obr-estudo-teorica"],
  // OBR sem modalidade no nome: as duas práticas e a teórica.
  obr: ["obr-registro-rodada", "obr-artistica-roteiro", "obr-artistica-recursos", "obr-estudo-teorica"],
  generic: ["liga-plano-competicao", "liga-registro-treino"],
};

export type LeagueTemplateGroup = {
  league: TemplateLeague;
  kind: LeagueTemplateKind;
  label: string;
  season: string | null;
  templates: DocTemplate[];
};

const RELATION_ORDER: Record<LeagueRelation, number> = { equipe: 0, participante: 1, interessado: 2 };

function toTemplate(def: LeagueTemplateDef, ctx: Ctx, kind: LeagueTemplateKind, leagueId: string): DocTemplate {
  const title = typeof def.title === "function" ? def.title(ctx) : def.title;
  return {
    // Os modelos gerais se repetem em cada liga sem perfil: o id leva a liga.
    id: kind === "generic" ? `liga-${leagueId}-${def.id}` : `liga-${def.id}`,
    title,
    docTitle: kind === "generic" ? title : titled(title, ctx),
    description: def.description,
    emoji: def.emoji,
    accent: def.accent,
    group: ctx.label || ctx.leagueName,
    keywords: [...def.keywords, ctx.leagueName.toLowerCase(), ctx.label.toLowerCase(), ...(ctx.season ? [ctx.season.toLowerCase()] : [])],
    build: () => def.build(ctx),
  };
}

/**
 * Agrupa os modelos por liga ativa: liga da equipe primeiro, depois as que a
 * pessoa participa e as que acompanha. Uma liga repetida (mesmo id) aparece
 * uma vez; um modelo compartilhado (ex.: prova teórica nas duas OBR) aparece
 * só no primeiro grupo.
 */
export function leagueTemplateGroups(leagues: readonly TemplateLeague[]): LeagueTemplateGroup[] {
  const seenLeagues = new Set<string>();
  const seenDefs = new Set<string>();
  const groups: LeagueTemplateGroup[] = [];
  const ordered = [...leagues].sort((a, b) => RELATION_ORDER[a.relation] - RELATION_ORDER[b.relation]);

  for (const league of ordered) {
    if (seenLeagues.has(league.id)) continue;
    seenLeagues.add(league.id);
    const kind = templateKindOf(league);
    const name = league.name.trim() || league.code.trim();
    const ctx: Ctx = {
      leagueName: name,
      label: KIND_LABEL[kind] || name,
      season: league.season?.trim() || DEFAULT_SEASON[kind] || null,
      teamName: league.teamName?.trim() || null,
    };
    const templates = KIND_TEMPLATES[kind]
      .filter((id) => kind === "generic" || !seenDefs.has(id))
      .map((id) => {
        seenDefs.add(id);
        return toTemplate(BY_ID.get(id)!, ctx, kind, league.id);
      });
    if (templates.length) groups.push({ league, kind, label: ctx.label, season: ctx.season, templates });
  }
  return groups;
}

/** Cor de destaque do grupo (borda/kicker da liga). */
export function leagueAccent(kind: LeagueTemplateKind) {
  const hue = { fll: "red", "fll-future": "green", ftc: "orange", obr: "green", "obr-resgate": "green", "obr-artistica": "purple", generic: "gray" }[kind];
  return textVar(hue);
}
