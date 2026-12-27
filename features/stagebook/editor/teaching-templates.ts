import { $createLinkNode } from "@lexical/link";
import { $createTextNode } from "lexical";
import { SIMULATOR_CHALLENGES, challengeHref, type SimulatorChallenge } from "@/features/leagues/obr/simulador/lib/challenges";
import { textVar } from "./editor-colors";
import { divider, h, highlight, list, p, table, columns } from "./template-nodes";
import type { DocTemplate } from "./templates";

export const $challengeLink = (c: Pick<SimulatorChallenge, "id" | "label">) => {
  const link = $createLinkNode(challengeHref(c), { target: "_blank", rel: "noopener" });
  link.append($createTextNode(`Abrir o desafio “${c.label}” no simulador`));
  return link;
};
const challenge = (c: SimulatorChallenge) => {
  const line = p("");
  line.append($challengeLink(c), $createTextNode(` (${c.level}): ${c.goal}`));
  return line;
};

/** Aula e plano de aula são páginas comuns do Engrena, só começam com esta estrutura. */
export const LESSON_PLAN: DocTemplate = {
  id: "plano-de-aula",
  title: "Plano de aula",
  docTitle: "Plano de aula: tema",
  description: "Objetivo, duração, materiais, etapas e avaliação",
  emoji: "🧭",
  accent: "blue",
  keywords: ["plano", "aula", "professor", "ensino", "bncc", "etapas"],
  build: () => [
    h("h2", "Objetivo"),
    p("Ao final, a turma deve conseguir…"),
    columns("1fr 1fr", [
      [h("h3", "Duração"), p("50 minutos")],
      [h("h3", "Turma"), p("Ano, quantidade de alunos e como formar os grupos")],
    ]),
    h("h2", "Materiais"),
    list("check", ["Um computador por grupo, com internet", "Robô montado ou o simulador da OBR", "Folha para anotar o que cada teste mostrou"]),
    h("h2", "Etapas"),
    table([
      ["Etapa", "Tempo", "O que o professor faz", "O que os alunos fazem"],
      ["Abertura", "5 min", "Mostra o problema do dia", "Levantam hipóteses"],
      ["Exploração", "15 min", "Circula e faz perguntas", "Testam a primeira ideia"],
      ["Prática", "20 min", "Ajuda quem travou", "Ajustam e testam de novo"],
      ["Fechamento", "10 min", "Junta o que cada grupo descobriu", "Explicam o que mudaram e por quê"],
    ]),
    h("h2", "Avaliação"),
    list("bullet", ["O que mostra que o objetivo foi alcançado", "Prova ou simulado: digite / e escolha “Prova” para ligar uma já criada"]),
    h("h2", "Depois da aula"),
    p("O que funcionou, o que mudar na próxima turma."),
  ],
};

export const LESSON: DocTemplate = {
  id: "aula",
  title: "Aula",
  docTitle: "Aula: tema",
  description: "Explicação, exemplo e desafio no simulador, para publicar aos alunos",
  emoji: "🎓",
  accent: "green",
  keywords: ["aula", "conteudo", "licao", "ensino", "simulador", "turma"],
  build: () => [
    highlight("Nesta aula você vai…", "green"),
    h("h2", "Para começar"),
    p("Uma pergunta ou situação que a turma já viveu."),
    h("h2", "Como funciona"),
    p("Explique com um exemplo. Use / para colocar imagem, código, link ou tabela."),
    divider("solid", textVar("green")),
    h("h2", "Agora é com você"),
    p("Escolha um desafio. Tudo roda no navegador, sem conta e sem robô."),
    ...SIMULATOR_CHALLENGES.map(challenge),
    h("h2", "Para pensar"),
    list("bullet", ["O que o robô fez que você não esperava?", "O que você mudou primeiro, e por quê?"]),
  ],
};

export const TEACHING_TEMPLATES: DocTemplate[] = [LESSON_PLAN, LESSON];
