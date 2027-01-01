import { seed as seedOf } from "@/features/torque/lib/seed.server";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openWord, sealWord } from "@/features/torque/lib/class-word.server";
import { pastWords, play, today } from "@/features/torque/lib/daily.server";
import { FIRST_DAY, dayKey, dayNumber, dayOf, msToMidnight } from "@/features/torque/lib/days";
import { isWord } from "@/features/torque/lib/dictionary.server";
import { blanks, emptyDraft, erase, missingText, moveTo, type } from "@/features/torque/lib/draft";
import { HINT, MODES, MODE_KEYS, canHint, classWordError, keyMarks, markGuess, plain, shareText, type Mode } from "@/features/torque/lib/game";
import { addResult, classId, currentStreak, dailyId, emptyStats, readProgress, saveMoves } from "@/features/torque/lib/progress";
import { lengthOf, schedule, type DayWords } from "@/features/torque/lib/schedule";
import { BATCHES, type Batch, type Entry } from "@/features/torque/lib/words";

const NOON = Date.parse(`${FIRST_DAY}T15:00:00Z`);
const DAY = 86_400_000;
const SEED = seedOf();
const ALL = BATCHES.flatMap((b) => b.words);
const m = (g: string, a: string) => markGuess(g, a).map((x) => x[0]).join("");
const firstDays = (n: number, batches: readonly Batch[] = BATCHES, seed = SEED): DayWords[] => {
  const days = schedule(batches, seed);
  return Array.from({ length: n }, () => days.next().value);
};
const names = (d: DayWords) => Object.values(d).flat().map(([w]) => w);

describe("marcas", () => {
  it("letra repetida só conta quantas vezes existe na resposta", () => {
    expect(m("torre", "robos")).toBe("mhnmm");
    expect(m("rorro", "torre")).toBe("mhhhm");
    expect(m("arara", "ganha")).toBe("nmmmh");
    expect(m("sssss", "senso")).toBe("hmmhm");
  });
  it("ignora acentos e cedilha", () => {
    expect(plain("Função")).toBe("funcao");
  });
  it("teclado guarda a melhor marca e conta a letra da dica", () => {
    expect(keyMarks(["aab", HINT], { rows: [["miss", "hit", "near"], { at: 2, letter: "c" }], solved: false })).toEqual({ a: "hit", b: "near", c: "hit" });
  });
});

describe("palavra sendo digitada", () => {
  it("dá para pular uma casa, seguir e voltar", () => {
    let d = type(emptyDraft(5), "m");
    d = moveTo(d, d.at + 1);
    for (const c of "tor") d = type(d, c);
    expect(d.cells).toEqual(["m", "", "t", "o", "r"]);
    expect(blanks(d)).toEqual([1]);
    // no fim, volta sozinho para a casa pulada
    expect(d.at).toBe(1);
    expect(missingText(d)).toBe("Falta a 2ª letra.");
    d = type(d, "o");
    expect(blanks(d)).toEqual([]);
    expect(type(d, "x")).toEqual(d);
  });
  it("apaga a casa atual ou a anterior", () => {
    const d = [..."ab"].reduce(type, emptyDraft(5));
    expect(erase(d)).toEqual({ cells: ["a", "", "", "", ""], at: 1 });
    expect(erase(moveTo(d, 0))).toEqual({ cells: ["", "b", "", "", ""], at: 0 });
    expect(erase(emptyDraft(5))).toEqual(emptyDraft(5));
    expect(missingText(d)).toBe("Faltam a 3ª, a 4ª e a 5ª letras.");
  });
});

describe("banco de palavras", () => {
  it("de 5 a 10 letras, sem repetição e com definição", () => {
    for (const [w, d] of ALL) {
      expect(plain(w), w).toMatch(/^[a-z]{5,10}$/);
      expect(d.length, w).toBeGreaterThan(10);
      expect(d.length, w).toBeLessThan(120);
      expect(plain(d).split(/[^a-z]+/), w).not.toContain(plain(w));
    }
    expect(new Set(ALL.map(([w]) => plain(w))).size).toBe(ALL.length);
  });
  it("lote publicado não muda: só a definição pode ser corrigida", () => {
    // Lote novo: acrescente a linha dele. Se uma linha antiga falhou, desfaça a mudança no lote.
    const print = BATCHES.map((b) => `${b.from} ${createHash("sha256").update(b.words.map(([w]) => w).join()).digest("hex").slice(0, 12)}`);
    expect(print).toMatchInlineSnapshot(`
      [
        "2026-12-26 7775e4f48567",
        "2026-12-26 277d1ee6481c",
      ]
    `);
  });
  it("cada liga tem palavras próprias", () => {
    for (const league of ["FLL", "FTC", "OBR"]) expect(ALL.filter((e) => e[2] === league).length, league).toBeGreaterThanOrEqual(15);
  });
});

describe("sorteio", () => {
  const days = firstDays(800);
  it("cada modo recebe palavras do seu tamanho, e o binário, duas do mesmo", () => {
    for (const d of days) {
      for (const mode of MODE_KEYS) {
        expect(d[mode]).toHaveLength(MODES[mode].words);
        for (const e of d[mode]) {
          expect(lengthOf(e)).toBeGreaterThanOrEqual(MODES[mode].min);
          expect(lengthOf(e)).toBeLessThanOrEqual(MODES[mode].max);
        }
      }
      expect(lengthOf(d.binario[0])).toBe(lengthOf(d.binario[1]));
    }
  });
  it("uma palavra descansa pelo menos duas semanas, em qualquer modo e com qualquer semente", () => {
    for (const seed of [SEED, "a", "b", "c", "d", "e"]) {
      const last = new Map<string, number>();
      firstDays(800, BATCHES, seed).forEach((d, i) => {
        const list = names(d);
        expect(new Set(list).size).toBe(list.length);
        for (const w of list) {
          if (last.has(w)) expect(i - last.get(w)!, w).toBeGreaterThan(14);
          last.set(w, i);
        }
      });
      expect(last.size).toBe(ALL.length);
    }
  });
  it("lote novo não muda nenhum dia anterior a ele, nem na segunda volta", () => {
    const extra: Entry[] = ["robotizar", "sucata", "blindagem", "motores"].map((w) => [w, "x"]);
    for (const start of [2, 90, 400]) {
      const after = firstDays(800, [...BATCHES, { from: dayOf(start), words: extra }]);
      expect(after.slice(0, start - 1).map(names)).toEqual(days.slice(0, start - 1).map(names));
      expect(new Set(after.slice(start - 1).flatMap(names))).toContain("robotizar");
    }
  });
});

describe("dia", () => {
  it("vira à meia-noite de Brasília", () => {
    expect(dayKey(Date.parse("2026-12-27T02:59:59Z"))).toBe("2026-12-26");
    expect(dayKey(Date.parse("2026-12-27T03:00:00Z"))).toBe("2026-12-27");
    expect(dayNumber("2026-12-27")).toBe(2);
    expect(dayOf(2)).toBe("2026-12-27");
    expect(msToMidnight(Date.parse("2026-12-27T02:59:00Z"))).toBe(60_000);
  });
  it("é igual para todos no mesmo dia e não entrega as palavras", () => {
    expect(today(NOON)).toEqual(today(NOON + 3_600_000));
    expect(Object.keys(today(NOON)).sort()).toEqual(["day", "lengths", "number"]);
  });
});

const [first] = firstDays(1);
const wrongFor = (mode: Mode) => {
  const answers = first[mode].map(([w]) => plain(w));
  return ALL.map(([w]) => plain(w)).filter((w) => w.length === answers[0].length && !answers.includes(w));
};
const go = (mode: unknown, moves: unknown, day: unknown = FIRST_DAY, now = NOON) => play({ mode, day, moves }, now);
const reply = (r: ReturnType<typeof play>) => {
  if (!r.ok) throw new Error(r.error);
  return r.reply;
};

describe("jogo no servidor", () => {
  it.each(MODE_KEYS)("%s: a resposta só sai no fim", (mode) => {
    const wrong = wrongFor(mode);
    const { rows } = MODES[mode];
    for (let n = 1; n < rows; n++) {
      const r = reply(go(mode, wrong.slice(0, n)));
      expect(r).toMatchObject({ done: false, won: false });
      expect(r).not.toHaveProperty("answers");
    }
    expect(reply(go(mode, wrong.slice(0, rows)))).toMatchObject({ done: true, won: false, answers: first[mode].map(([word, definition]) => ({ word, definition })) });
    expect(reply(go(mode, [wrong[0], ...first[mode].map(([w]) => plain(w))]))).toMatchObject({ done: true, won: true });
  });
  it("no binário, a palavra acertada para de receber linhas e não é mostrada antes da outra", () => {
    const [a] = first.binario.map(([w]) => plain(w));
    const r = reply(go("binario", [a, wrongFor("binario")[0]]));
    expect(r.boards.map((b) => [b.solved, b.rows.length])).toEqual([[true, 1], [false, 2]]);
    expect(r).toMatchObject({ done: false, won: false });
    expect(r).not.toHaveProperty("answers");
  });
  it("recusa entrada malformada, dia que não vale e palavra que não existe", () => {
    const answer = plain(first.facil[0][0]);
    const [w] = wrongFor("facil");
    for (const bad of [null, [], ["a"], [1], Array(7).fill(w), [w.toUpperCase()], [answer, w]]) expect(go("facil", bad)).toEqual({ ok: false, error: "invalid" });
    for (const mode of [undefined, "x", "toString", 1]) expect(go(mode, [w])).toEqual({ ok: false, error: "invalid" });
    expect(go("facil", [w], "2026-12-27")).toEqual({ ok: false, error: "day" });
    expect(go("facil", [w], "2026-12-20")).toEqual({ ok: false, error: "day" });
    expect(go("facil", ["x".repeat(answer.length)])).toEqual({ ok: false, error: "unknown" });
    expect(play(undefined)).toMatchObject({ ok: false });
  });
  it("quem começou antes da meia-noite pode terminar", () => {
    const [w] = wrongFor("facil");
    expect(go("facil", [w], FIRST_DAY, NOON + DAY)).toMatchObject({ ok: true });
    expect(go("facil", [w], FIRST_DAY, NOON + 2 * DAY)).toEqual({ ok: false, error: "day" });
  });
  it("aceita palavras comuns do português", () => {
    for (const w of ["coisas", "fazendo", "casas", "amigos", "correr", "arduino", "maquinas", "jogamos"]) expect(isWord(w), w).toBe(true);
    for (const w of ["abcde", "zzzzzz", "qwerty"]) expect(isWord(w), w).toBe(false);
  });
});

describe("dicas", () => {
  it.each(MODE_KEYS)("%s: gasta a linha, mostra uma letra certa por palavra e não repete", (mode) => {
    const answers = first[mode].map(([w]) => plain(w));
    const r = reply(go(mode, [HINT, HINT]));
    expect(r.done).toBe(false);
    r.boards.forEach((b, i) => {
      expect(b.rows).toHaveLength(2);
      const hints = b.rows as { at: number; letter: string }[];
      for (const h of hints) expect(answers[i][h.at]).toBe(h.letter);
      expect(hints[0].at).not.toBe(hints[1].at);
    });
    expect(reply(go(mode, [HINT, HINT]))).toEqual(r);
  });
  it("não vale na última linha", () => {
    const w = wrongFor("facil");
    expect(go("facil", [...w.slice(0, 5), HINT])).toEqual({ ok: false, error: "invalid" });
    expect(go("facil", [...w.slice(0, 4), HINT])).toMatchObject({ ok: true });
  });
  it("não entrega a última letra que falta", () => {
    const rows = [["hit", "hit", "hit", "miss", "miss"] as const].map((r) => [...r]);
    expect(canHint([{ rows, solved: false }], 1, 6, 5)).toBe(true);
    expect(canHint([{ rows: [...rows, { at: 3, letter: "a" }], solved: false }], 2, 6, 5)).toBe(false);
  });
});

describe("palavra da turma", () => {
  const word = { word: "sucatão", definition: "Robô feito com peças reaproveitadas." };
  it("o link leva a palavra cifrada", () => {
    const code = sealWord(word);
    expect(openWord(code)).toEqual(word);
    expect(sealWord(word)).not.toBe(code);
    expect(Buffer.from(code, "base64url").toString("latin1")).not.toContain("sucat");
  });
  it("recusa link alterado ou cortado", () => {
    const code = sealWord(word);
    const swapped = (code[20] === "A" ? "B" : "A") + code.slice(21);
    for (const bad of [code.slice(0, 20) + swapped, code.slice(0, -4), "", "abc", "x".repeat(2000), null, 3]) expect(openWord(bad)).toBeNull();
    expect(play({ turma: "abc", moves: ["motores"] })).toEqual({ ok: false, error: "link" });
  });
  it("joga com as mesmas regras e aceita a palavra que não está no dicionário", () => {
    const turma = sealWord(word);
    expect(reply(play({ turma, moves: ["motores", HINT] }))).toMatchObject({ done: false, won: false });
    expect(reply(play({ turma, moves: ["sucatao"] }))).toMatchObject({ done: true, won: true, answers: [word] });
  });
  it("confere palavra e definição", () => {
    expect(classWordError("Robô", "")).toMatch(/4/);
    expect(classWordError("dois termos", "")).not.toBeNull();
    expect(classWordError("arduino", "Veja em https://x.com")).not.toBeNull();
    expect(classWordError("arduino", "a".repeat(121))).not.toBeNull();
    expect(classWordError("Função", "")).toBeNull();
    // a maior palavra com a maior definição ainda cabe no link
    const big = { word: "aceleração", definition: "ç".repeat(120) };
    expect(openWord(sealWord(big))).toEqual(big);
  });
});

describe("palavras que já saíram", () => {
  it("só traz dias encerrados", () => {
    expect(pastWords(NOON)).toEqual([]);
    const days = firstDays(3);
    expect(pastWords(NOON + 2 * DAY).map((w) => w.word).sort()).toEqual(days.slice(0, 2).flatMap(names).sort());
  });
});

describe("progresso e texto para compartilhar", () => {
  it("sequência conta dias seguidos e zera ao perder ou pular", () => {
    let s = addResult(emptyStats(), "2026-12-26", true, 3);
    s = addResult(s, "2026-12-27", true, 4);
    expect(addResult(s, "2026-12-27", false, 6)).toBe(s);
    expect(s).toMatchObject({ played: 2, won: 2, streak: 2, best: 2, dist: [0, 0, 1, 1, 0, 0, 0] });
    expect(currentStreak(s, "2026-12-28")).toBe(2);
    expect(currentStreak(s, "2026-12-29")).toBe(0);
    expect(addResult(s, "2026-12-30", true, 1)).toMatchObject({ streak: 1, best: 2 });
    expect(addResult(s, "2026-12-28", false, 6)).toMatchObject({ streak: 0, best: 2, won: 2 });
  });
  it("o texto não revela letras", () => {
    const boards = [{ rows: [["miss", "near"], { at: 1, letter: "x" }, ["hit", "hit"]], solved: true }] as never;
    expect(shareText("Torque nº 3, fácil", { boards, won: true }, 3, 6, 2, "https://x/torque")).toBe("Torque nº 3, fácil: 3/6, com 1 dica\n\n⬛🟡\n💡⬜\n🟩🟩\n\nhttps://x/torque");
  });
  it("guarda os jogos em andamento e descarta os antigos", () => {
    let p = readProgress(null);
    p = saveMoves(p, dailyId("facil", "2026-12-26"), ["motor"], "2026-12-26");
    p = saveMoves(p, classId("abc"), ["motores"], "2026-12-26");
    p = saveMoves(p, dailyId("binario", "2026-12-28"), ["motor", HINT], "2026-12-28");
    expect(Object.keys(p.games)).toEqual(["turma:abc", "binario:2026-12-28"]);
    expect(readProgress(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });
  it("salvo estragado volta vazio, e a estatística da versão antiga vai para o médio", () => {
    const empty = readProgress(null);
    expect(readProgress("x")).toEqual(empty);
    expect(readProgress({ games: { a: ["1"], b: "x", c: [] }, stats: { facil: { played: -1, dist: "a" } } })).toEqual(empty);
    const old = readProgress({ game: { day: "2026-12-26" }, stats: { played: 2, won: 1, streak: 1, best: 1, dist: [0, 1, 0, 0, 0, 0], last: "2026-12-27" } });
    expect(old.stats.medio).toMatchObject({ played: 2, won: 1, dist: [0, 1, 0, 0, 0, 0, 0] });
    expect(old.stats.facil).toEqual(emptyStats());
    expect(old.games).toEqual({});
  });
});

it("as respostas não entram no código do navegador", () => {
  const dir = path.join(process.cwd(), "features/torque");
  const files = fs.readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
  for (const f of files) {
    const src = fs.readFileSync(path.join(dir, f), "utf8").replace(/import type .*/g, "");
    if (/from "\.{1,2}\/(lib\/)?(words|schedule|[\w-]+\.server)"/.test(src)) expect(f).toMatch(/(\.server|schedule)\.ts$/);
  }
});
