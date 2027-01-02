import { describe, expect, it } from "vitest";
import { SIMULATOR_CHALLENGES } from "@/features/leagues/obr/simulador/lib/challenges";
import { ACTIVITIES_MD, QUESTIONS_MD, modelXlsx } from "@/features/ensino/import/models";
import { activitiesFromText, findChallenge, resolveActivities } from "@/features/ensino/import/parse-activities";
import { answerOf, missing, parseQuestions } from "@/features/ensino/import/parse-questions";
import { activitiesFromSheets, questionsFromSheets } from "@/features/ensino/import/parse-sheet";
import { pagesToText, type Piece } from "@/features/ensino/import/pdf-lines";
import { readCsv, readXlsx, writeXlsx } from "@/features/ensino/import/xlsx";

const only = (text: string, wrapped = false) => {
  const r = parseQuestions(text, wrapped);
  expect(r.questions).toHaveLength(1);
  return r.questions[0];
};

describe("questões em texto", () => {
  it("lê o modelo inteiro sem nada a corrigir", () => {
    const { questions, warnings } = parseQuestions(QUESTIONS_MD);
    expect(questions.map((q) => [q.correct, q.theme, q.options.length, missing(q)])).toEqual([[1, "Robótica", 4, null], [2, "Programação", 4, null], [1, "Matemática", 3, null]]);
    expect(questions[0]).toMatchObject({ difficulty: "facil", explanation: "Ele emite um som e mede o tempo do eco.", statement: "Qual sensor mede a distância até um obstáculo?" });
    expect(questions[1].code).toBe("repita 4 vezes\n  ande 20 cm\n  vire 90 graus");
    expect(warnings).toEqual([]);
  });
  it("todos os jeitos de marcar a certa", () => {
    for (const opts of ["a) x\n*b) y\nc) z", "a) x\nb) y *\nc) z", "a) x\nb) y (correta)\nc) z", "a) x\n**b) y**\nc) z", "a) x\nb) **y**\nc) z", "- [ ] x\n- [x] y\n- [ ] z", "(A) x\n(B) y\n(C) z\nGabarito: B", "a. x\nb. y\nc. z\n**Resposta:** b)", "A) x\nB) y\nC) z\nAlternativa correta: letra B", "a) x\nb) y ✓\nc) z"]) {
      const q = only(`1) Quanto?\n${opts}`);
      expect(q, opts).toMatchObject({ options: ["x", "y", "z"], correct: 1 });
    }
  });
  it("sem gabarito não escolhe por conta própria", () => {
    const q = only("1. Quanto?\na) x\nb) y");
    expect(q.correct).toBeNull();
    expect(missing(q)).toBe("marque a certa");
    const two = only("1. Quanto?\n*a) x\n*b) y");
    expect(two.correct).toBeNull();
    expect(two.notes[0]).toMatch(/mais de uma/);
    expect(only("1. Quanto?\na) x\nb) y\nResposta: E")).toMatchObject({ correct: null, notes: [expect.stringContaining("não é nenhuma")] });
  });
  it("gabarito no fim, em lista ou tabela", () => {
    const base = "1. A?\na) x\nb) y\n\n2. B?\na) x\nb) y\n\n10. C?\na) x\nb) y\n\n";
    for (const key of ["Gabarito\n1. B  2. A  10. B", "GABARITO:\n1-B\n2-A\n10-B", "## Gabarito oficial\n| 1 | B |\n|---|---|\n| 2 | A |\n| 10 | B |", "Respostas\n1) b 2) a 10) b"]) expect(parseQuestions(base + key).questions.map((q) => q.correct), key).toEqual([1, 0, 1]);
  });
  it("lista numerada e letras soltas no enunciado não viram questão nem alternativa", () => {
    const { questions } = parseQuestions("1. Leia os passos:\n1. ligar\n2. andar\n3. parar\nO que vem depois de ligar?\na) andar\nb) parar\n\n2. Às 9 a. m. o robô parou. Por quê?\na) bateria\nb) motor");
    expect(questions).toHaveLength(2);
    expect(questions[0].statement).toBe("Leia os passos:\n1. ligar\n2. andar\n3. parar\nO que vem depois de ligar?");
    expect(questions[1]).toMatchObject({ options: ["bateria", "motor"] });
  });
  it("“Questão N”, alternativas numa linha só e texto de várias linhas do PDF", () => {
    const { questions, warnings } = parseQuestions("Colégio Exemplo\nNome: ____\nQUESTÃO 01 – O robô se-\ngue a linha\npreta.\na) sim b) não c) às vezes, quando a luz\nmuda\nQuestão 2\nQuanto é 1.5 + 1.5?\na) 3\nb) 4", true);
    expect(questions[0]).toMatchObject({ statement: "O robô segue a linha preta.", options: ["sim", "não", "às vezes, quando a luz muda"] });
    expect(questions[1]).toMatchObject({ statement: "Quanto é 1.5 + 1.5?", options: ["3", "4"] });
    expect(warnings[0]).toMatch(/2 linhas/);
  });
  it("título de seção vira tema; imagem gera aviso; HTML fica como texto", () => {
    const { questions } = parseQuestions("## Sensores\n\n1. **Observe** a figura:\n![x](a.png)\na) <b>um</b>\nb) dois\n\n## Motores\n\n2. E agora?\na) um\nb) dois");
    expect(questions.map((q) => q.theme)).toEqual(["Sensores", "Motores"]);
    expect(questions[0].notes).toEqual(["tinha uma imagem, que não é importada"]);
    expect(questions[0].options[0]).toBe("<b>um</b>");
  });
  it("resposta por letra, número ou texto", () => {
    expect(["b", "(C)", "1", "Sim", "letra A", "e", "9", ""].map((v) => answerOf(v, ["Não", "Sim", "Talvez"]))).toEqual([1, 2, 0, 1, 0, null, null, null]);
    // alternativa numérica: vale o texto, não a posição
    expect(answerOf("3", ["1", "2", "3"])).toBe(2);
    expect(answerOf("2", ["4", "2", "8"])).toBe(1);
  });
  it("arquivo sem questão, enorme ou malicioso não trava", () => {
    expect(parseQuestions("só um texto\nqualquer").questions).toEqual([]);
    const t = performance.now();
    parseQuestions("a) ".repeat(60_000));
    parseQuestions(`1. ${"*".repeat(60_000)}\na) ${"(".repeat(60_000)}\nb) x`);
    parseQuestions(Array.from({ length: 3000 }, (_, i) => `${i + 1}. P?\na) x\nb) y`).join("\n"));
    expect(performance.now() - t).toBeLessThan(4000);
  });
});

describe("planilha", () => {
  it("o modelo baixado volta igual", async () => {
    const { questions } = questionsFromSheets(await readXlsx(await modelXlsx("questions")));
    expect(questions.map((q) => [q.correct, q.options.length, q.theme, missing(q)])).toEqual([[1, 4, "Robótica", null], [2, 3, "Programação", null]]);
    expect(questions[1].code).toBe("repita 4 vezes\n  ande 20 cm\n  vire 90 graus");
    const acts = resolveActivities(activitiesFromSheets(await readXlsx(await modelXlsx("activities"))));
    expect(acts.map((a) => [a.title, a.challenges.map((c) => c.id), a.unknown])).toEqual([["Seguir a primeira linha", ["iniciante"], []], ["Subir a rampa", ["intermediaria"], []]]);
    expect(acts[0].markdown).toContain("1. Abra o desafio e rode o programa pronto.\n2. Mude");
  });
  it("aceita título em cima, outra ordem e outros nomes de coluna", () => {
    const { questions } = questionsFromSheets([{ name: "x", rows: [["Prova do 8º ano"], [], ["Gabarito", "Pergunta", "Alternativa A", "Alternativa B", "Assunto"], ["Quatro", "2+2?", "Três", "Quatro", "Matemática"], ["", "", "", ""], ["Z", "3+3?", "Seis", "Sete", ""]] }]);
    expect(questions).toMatchObject([{ statement: "2+2?", correct: 1, theme: "Matemática" }, { correct: null, theme: "Geral", notes: [expect.stringContaining("Z")] }]);
  });
  it("texto formatado, acentos, células vazias e aba oculta", async () => {
    const data = await writeXlsx([{ name: "Q", widths: [10], rows: [["Enunciado", "A", "B", "C"], ["<a> & “ç”", "", "x"]] }]);
    expect((await readXlsx(data))[0].rows[1]).toEqual(["<a> & “ç”", "", "x"]);
    await expect(readXlsx(new TextEncoder().encode("não é zip"))).rejects.toThrow(/planilha/);
  });
  it("CSV do Excel em português, com aspas e quebra de linha", () => {
    const { questions } = questionsFromSheets([readCsv('\uFEFFEnunciado;A;B;Correta\r\n"Diz ""oi"";\r\nque é?";sim;não;A\r\n')]);
    expect(questions).toMatchObject([{ statement: 'Diz "oi";\nque é?', options: ["sim", "não"], correct: 0 }]);
  });
});

describe("texto do PDF", () => {
  const line = (text: string, x: number, y: number, w = text.length * 5): Piece => ({ text, x, y, width: w, height: 10 });
  it("junta pedaços da linha, respeita parágrafos e tira cabeçalho e número de página", () => {
    const page = (n: number, body: Piece[]) => ({ width: 600, height: 800, pieces: [line("Escola Exemplo", 40, 780), line(`Página ${n}`, 280, 20), ...body] });
    const text = pagesToText([page(1, [line("1.", 40, 700, 10), line("Quanto", 55, 700), line("é?", 90, 701), line("a) um", 40, 685), line("b) dois", 40, 670), line("Resposta: B", 40, 640)]), page(2, [line("2. E?", 40, 700), line("a) x", 40, 685), line("b) y", 40, 670)])]);
    expect(text).toBe("1. Quanto é?\na) um\nb) dois\n\nResposta: B\n2. E?\na) x\nb) y");
  });
  it("lê duas colunas na ordem certa", () => {
    const pieces = Array.from({ length: 12 }, (_, i) => [line(`esq${i}`, 40, 700 - i * 15), line(`dir${i}`, 320, 700 - i * 15)]).flat();
    const text = pagesToText([{ width: 600, height: 800, pieces: [line("Um título que atravessa a página toda bem no meio", 150, 740, 300), ...pieces] }]);
    expect(text.replace(/\n+/g, " ").split(" ").slice(-24)).toEqual([...Array.from({ length: 12 }, (_, i) => `esq${i}`), ...Array.from({ length: 12 }, (_, i) => `dir${i}`)]);
  });
});

describe("atividades do simulador", () => {
  it("cada título vira uma, com o desafio ligado", () => {
    const a = resolveActivities(activitiesFromText(ACTIVITIES_MD, "x.md"));
    expect(a.map((x) => [x.title, x.challenges.map((c) => c.id)])).toEqual([["Seguir a primeira linha", ["iniciante"]], ["Subir a rampa", ["intermediaria"]]]);
    expect(a[0].markdown).not.toMatch(/Desafio:/);
    expect(a[0].markdown).toContain("## Objetivo");
  });
  it("sem título usa o nome do arquivo; desafio que não existe é avisado", () => {
    expect(resolveActivities(activitiesFromText("Faça o robô andar.\nDesafio: labirinto", "aula_de-robo.pdf"))).toEqual([{ title: "aula de robo", markdown: "Faça o robô andar.", challenges: [], unknown: ["labirinto"] }]);
    expect(activitiesFromText("", "x.md")).toEqual([]);
  });
  it("acha o desafio por nome, nível ou endereço", () => {
    for (const c of SIMULATOR_CHALLENGES) for (const v of [c.id, c.label, `https://www.robostage.com.br/obr/simulador?arena=ex:${c.id}`, `${c.label} (${c.level})`]) expect(findChallenge(v)?.id, v).toBe(c.id);
    // só o nível: vale a primeira pista dele, como nas aulas importadas antes de haver mais de uma
    expect(["Iniciante", "Intermediária", "Avançada"].map((l) => findChallenge(l)?.id)).toEqual(["iniciante", "intermediaria", "avancada"]);
    expect(findChallenge("pista intermediário")?.id).toBe("intermediaria");
    expect(findChallenge("xadrez")).toBeNull();
  });
});
