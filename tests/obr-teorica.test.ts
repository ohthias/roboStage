import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { quizAttempts } from "@/db/schema";
import { listarTentativas, registrarTentativa } from "@/features/leagues/obr/teorica/actions";
import { conferirEnvio } from "@/features/leagues/obr/teorica/lib/attempt";
import { NIVEIS, nivelById } from "@/features/leagues/obr/teorica/lib/teorica";
import { QUESTOES, TEMAS, questoesDoNivel } from "@/features/leagues/obr/teorica/lib/teorica-questoes";
import { embaralharAlternativas, melhoresPorNivel, montarTeste, parseHistorico, temasAReforcar } from "@/features/leagues/obr/teorica/lib/teorica-quiz";
import { SIMULADOS, simuladosDoNivel } from "@/features/leagues/obr/teorica/lib/teorica-simulados";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createUser } from "./helpers/db";

describe("banco de questões", () => {
  it("tem 30 ou mais por nível, com pelo menos 6 de cada tema e as três dificuldades", () => {
    for (const { id } of NIVEIS) {
      const qs = questoesDoNivel(id);
      expect(qs.length, `nível ${id}`).toBeGreaterThanOrEqual(30);
      for (const tema of TEMAS) expect(qs.filter((q) => q.tema === tema).length, `nível ${id} ${tema}`).toBeGreaterThanOrEqual(6);
      expect(new Set(qs.map((q) => q.dificuldade)).size, `nível ${id}`).toBe(3);
    }
  });
  it("cada questão tem 5 alternativas diferentes, uma correta, explicação e id do nível", () => {
    expect(new Set(QUESTOES.map((q) => q.id)).size).toBe(QUESTOES.length);
    expect(new Set(QUESTOES.map((q) => q.enunciado + (q.codigo ?? ""))).size).toBe(QUESTOES.length);
    for (const q of QUESTOES) {
      expect(q.id).toMatch(new RegExp(`^n${q.nivel}-\\d{2}$`));
      expect(new Set(q.opcoes.map((o) => o.trim().toLowerCase())).size, q.id).toBe(5);
      expect(q.opcoes[q.correta], q.id).toBeTruthy();
      expect(q.explicacao.length, q.id).toBeGreaterThan(10);
      expect(q.enunciado.trim(), q.id).toMatch(/[?:.”]$/);
    }
  });
  it("nenhuma posição concentra as respostas", () => {
    for (const i of [0, 1, 2, 3, 4]) expect(QUESTOES.filter((q) => q.correta === i).length / QUESTOES.length).toBeLessThan(0.4);
  });
  // Gabaritos com conta: refeitos aqui, sem olhar o índice.
  it("os resultados que dão para calcular batem com o gabarito", () => {
    let fib = [1, 1];
    for (let i = 0; i < 5; i++) fib = [fib[1], fib[0] + fib[1]];
    let meio = 100;
    while (meio > 10) meio /= 2;
    let giros = 0;
    for (let n = 10; n > 0; n -= 3) giros++;
    let laco = 0;
    for (let i = 0; i < 10; i += 3) laco += i;
    const contas: Record<string, number | string> = {
      "n0-13": 1 + 3, "n0-17": 2 - 1, "n0-18": 3 + 2, "n0-19": 8 - 3, "n1-15": 3 + 2 + 4, "n1-20": 34 + 18,
      "n2-02": 3 + 2 * 3, "n2-12": 23 % 5, "n2-19": `${3 * (20 - 5)} cm`, "n2-21": 2 * (3 + 1),
      "n3-02": `${(900 / 360) * 20} cm`, "n3-06": `${(30 / 40) * 100}%`, "n3-16": (2 * 1024) / 4, "n3-18": 1 + 2 + 3 + 4, "n3-20": giros, "n3-22": `${(240 / 8) * 5} cm`,
      "n4-01": 3 * 4 * 2, "n4-02": `${(500 * 4 * 30) / 1000} kWh`, "n4-08": fib[1], "n4-17": `${40 / 50} cm`, "n4-19": Math.min(12, 45, 7, 33, 28), "n4-21": meio, "n4-23": `${((6 / 4) * 3.6).toFixed(1)} km/h`, "n4-25": `${24 * 0.5} V`,
      "n5-01": `${12 * 0.25} V`, "n5-08": `${10 + 14 + 18 + 22 + 26} cm`, "n5-13": 4 * 3 * 2, "n5-15": `${(5 - 2) / 0.02} Ω`, "n5-17": laco, "n5-18": Math.trunc(7 / 2),
      "n5-19": `${100 + 2 * (50 - 62)} e ${100 - 2 * (50 - 62)}`, "n5-20": Math.ceil(Math.log2(1000)), "n5-21": 0b1101 & 0b0110, "n5-22": `${Math.round(2 * Math.sin(Math.PI / 6))} m`,
      "n5-23": (1 - 0.2 * 0.2).toFixed(2), "n5-24": `${100 + 200} Ω`, "n5-25": `${2 * 1.5 + 1} N`, "n5-26": `${(5 * 10 * 2) / 4} W`, "n5-27": `${Math.round((200 * 0.1 ** 2) / 2)} J`,
    };
    for (const [id, v] of Object.entries(contas)) {
      const q = QUESTOES.find((x) => x.id === id)!;
      expect(q.opcoes[q.correta], id).toBe(String(v).replace(".", ","));
    }
  });
});

describe("simulados prontos", () => {
  it("todo nível tem, com o tamanho oficial, temas iguais e sem repetir entre si", () => {
    for (const { id } of NIVEIS) {
      const s = simuladosDoNivel(id);
      expect(s.length).toBeGreaterThan(0);
      const ids = s.flatMap((x) => x.questoes);
      expect(new Set(ids).size).toBe(ids.length);
      for (const x of s) {
        expect(x.questoes).toHaveLength(nivelById(id).questoes);
        for (const tema of TEMAS) expect(x.questoes.filter((q) => QUESTOES.find((y) => y.id === q)!.tema === tema)).toHaveLength(nivelById(id).questoes / 5);
      }
    }
  });
  it("a prova sai na mesma ordem para todos", () => {
    const s = SIMULADOS[0];
    for (const seed of [1, 99]) expect(montarTeste({ nivel: s.nivel, modo: "simulado", fixas: s.questoes, seed }).map((q) => q.id)).toEqual(s.questoes);
  });
});

describe("correção e histórico", () => {
  const nivel3 = questoesDoNivel(3);
  it("embaralhar guarda o caminho de volta para a ordem original", () => {
    const q = nivel3.find((x) => x.id === "n3-15")!;
    const m = embaralharAlternativas(q, 7);
    expect(m.ordem![m.correta]).toBe(q.correta);
    expect(m.opcoes.map((_, i) => q.opcoes[m.ordem![i]])).toEqual(m.opcoes);
  });
  it("o servidor corrige sozinho e recusa o que não faz sentido", () => {
    const [a, b, c] = nivel3;
    const r = conferirEnvio({ nivel: 3, modo: "treino", respostas: { [a.id]: a.correta, [b.id]: (b.correta + 1) % 5, [c.id]: null }, acertos: 99 });
    expect(r).toMatchObject({ acertos: 1, total: 3, brancos: 1, erradas: [b.id, c.id] });
    for (const ruim of [null, {}, { nivel: 9, modo: "treino", respostas: { [a.id]: 0 } }, { nivel: 3, modo: "x", respostas: { [a.id]: 0 } }, { nivel: 3, modo: "treino", respostas: {} }, { nivel: 3, modo: "treino", respostas: { "n4-01": 0 } }, { nivel: 3, modo: "treino", respostas: { [a.id]: 7 } }])
      expect(conferirEnvio(ruim)).toBeNull();
    // simulado incompleto não conta como simulado pronto
    expect(conferirEnvio({ nivel: 3, modo: "simulado", simulado: "n3-s1", respostas: { [a.id]: 0 } })?.simulado).toBeNull();
  });
  it("histórico antigo do navegador, sem nota, não vira 0%", () => {
    const list = parseHistorico(JSON.stringify([{ nivel: 3, modo: "treino", data: "2026-01-01" }]));
    expect(melhoresPorNivel(list)).toEqual({});
  });
  it("aponta o tema mais fraco do nível", () => {
    const t = (acertos: number) => ({ nivel: 3 as const, modo: "treino" as const, acertos: 0, total: 0, pct: 0, data: "", porTema: [{ tema: "Matemática" as const, acertos, total: 5 }, { tema: "Ciências" as const, acertos: 5, total: 5 }] });
    expect(temasAReforcar([t(1), t(3)], 3)[0]).toEqual({ tema: "Matemática", pct: 40, total: 10 });
    expect(temasAReforcar([t(1)], 4)).toEqual([]);
  });
});

describe("histórico na conta", () => {
  beforeAll(applySchema);
  it("sem login devolve null e não grava; com login, cada um vê só o seu", async () => {
    const s = simuladosDoNivel(3)[0];
    const envio = { nivel: 3 as const, modo: "simulado" as const, simulado: s.id, respostas: Object.fromEntries(s.questoes.map((id) => [id, QUESTOES.find((q) => q.id === id)!.correta])), segundos: 600 };
    actAs(null);
    expect(await listarTentativas()).toBeNull();
    await expect(call(registrarTentativa(envio))).rejects.toThrow();
    await createUser("q_ana");
    await createUser("q_bia");
    actAs("q_ana");
    expect(await call(registrarTentativa(envio))).toMatchObject([{ nivel: 3, pct: 100, simulado: s.id, tempo: 600 }]);
    actAs("q_bia");
    expect(await listarTentativas()).toEqual([]);
    expect(await db.select().from(quizAttempts).where(eq(quizAttempts.userId, "q_ana"))).toHaveLength(1);
  });
});
