import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { ATTEMPTS, EMPTY_STATS, FIRST_DAY, addResult, currentStreak, dayKey, dayNumber, keyMarks, markGuess, msToMidnight, plain, sanitizeSaved, shareText } from "@/features/torque/lib/game";
import { cycleOrder, wordFor } from "@/features/torque/lib/schedule";
import { BATCHES } from "@/features/torque/lib/words";
import { isWord, play, today } from "@/features/torque/lib/daily.server";

const NOON = Date.parse(`${FIRST_DAY}T15:00:00Z`);
const DAY = 86_400_000;
const m = (g: string, a: string) => markGuess(g, a).map((x) => x[0]).join("");

describe("marcas", () => {
  it("letra repetida só conta quantas vezes existe na resposta", () => {
    expect(m("torre", "robos")).toBe("mhnmm");
    expect(m("rorro", "torre")).toBe("mhhhm");
    expect(m("arara", "ganha")).toBe("nmmmh");
    expect(m("sssss", "sensor")).toBe("hmmhm");
  });
  it("ignora acentos e cedilha", () => {
    expect(m("acoes", "ações")).toBe("hhhhh");
    expect(plain("Função")).toBe("funcao");
  });
  it("teclado guarda a melhor marca", () => {
    expect(keyMarks(["aab"], [["miss", "hit", "near"]])).toEqual({ a: "hit", b: "near" });
  });
});

describe("banco de palavras", () => {
  const all = BATCHES.flat();
  it("tem 200 ou mais, de 5 a 10 letras, sem repetição e com definição", () => {
    expect(all.length).toBeGreaterThanOrEqual(200);
    for (const [w, d] of all) {
      expect(plain(w), w).toMatch(/^[a-z]{5,10}$/);
      expect(d.length, w).toBeGreaterThan(10);
      expect(d.length, w).toBeLessThan(120);
      // a definição não pode ser só a palavra de volta
      expect(plain(d).split(/[^a-z]+/), w).not.toContain(plain(w));
    }
    expect(new Set(all.map(([w]) => plain(w))).size).toBe(all.length);
  });
  it("não repete até acabar a lista, nem logo depois", () => {
    const seen = Array.from({ length: all.length * 2 }, (_, i) => wordFor(BATCHES, i + 1, "x")[0]);
    expect(new Set(seen.slice(0, all.length)).size).toBe(all.length);
    expect(new Set(seen.slice(all.length)).size).toBe(all.length);
    for (let i = all.length; i < all.length + 30; i++) expect(seen.slice(i - 30, i)).not.toContain(seen[i]);
  });
  it("lote novo não muda os dias do primeiro", () => {
    const more = [...BATCHES, [["robotizar", "x"]] as const];
    expect(cycleOrder(more, 0, "x").slice(0, all.length)).toEqual(cycleOrder(BATCHES, 0, "x"));
  });
});

describe("dia", () => {
  it("vira à meia-noite de Brasília", () => {
    expect(dayKey(Date.parse("2026-12-27T02:59:59Z"))).toBe("2026-12-26");
    expect(dayKey(Date.parse("2026-12-27T03:00:00Z"))).toBe("2026-12-27");
    expect(dayNumber("2026-12-27")).toBe(2);
    expect(msToMidnight(Date.parse("2026-12-27T02:59:00Z"))).toBe(60_000);
  });
  it("é igual para todos no mesmo dia e não entrega a palavra", () => {
    expect(today(NOON)).toEqual(today(NOON + 3_600_000));
    expect(Object.keys(today(NOON)).sort()).toEqual(["day", "length", "number"]);
  });
});

describe("jogo no servidor", () => {
  const answer = plain(wordFor(BATCHES, 1, process.env.TORQUE_SEED || "torque")[0]);
  const wrong = BATCHES.flat().map(([w]) => plain(w)).filter((w) => w.length === answer.length && w !== answer);
  const go = (guesses: unknown, day: unknown = FIRST_DAY, now = NOON) => play({ day, guesses }, now);
  it("só mostra a resposta no fim", () => {
    for (let n = 1; n < ATTEMPTS; n++) {
      const r = go(wrong.slice(0, n));
      expect(r).toMatchObject({ ok: true, reply: { done: false, won: false } });
      expect(JSON.stringify(r)).not.toContain("answer");
    }
    expect(go(wrong.slice(0, ATTEMPTS))).toMatchObject({ ok: true, reply: { done: true, won: false, answer: { definition: expect.any(String) } } });
    expect(go([wrong[0], answer])).toMatchObject({ ok: true, reply: { done: true, won: true } });
  });
  it("recusa entrada malformada, dia futuro e palavra que não existe", () => {
    for (const bad of [null, [], ["a"], [1], Array(7).fill(wrong[0]), [wrong[0].toUpperCase()], [answer, wrong[0]]]) expect(go(bad)).toEqual({ ok: false, error: "invalid" });
    expect(go([wrong[0]], "2026-12-27")).toEqual({ ok: false, error: "day" });
    expect(go([wrong[0]], "2026-12-20")).toEqual({ ok: false, error: "day" });
    expect(go(["x".repeat(answer.length)])).toEqual({ ok: false, error: "unknown" });
    expect(play(undefined)).toMatchObject({ ok: false });
  });
  it("quem começou antes da meia-noite pode terminar", () => {
    expect(go([wrong[0]], FIRST_DAY, NOON + DAY)).toMatchObject({ ok: true });
    expect(go([wrong[0]], FIRST_DAY, NOON + 2 * DAY)).toEqual({ ok: false, error: "day" });
  });
  it("aceita palavras comuns do português", () => {
    for (const w of ["coisas", "fazendo", "casas", "amigos", "correr", "arduino", "maquinas", "jogamos"]) expect(isWord(w), w).toBe(true);
    for (const w of ["abcde", "zzzzzz", "qwerty"]) expect(isWord(w), w).toBe(false);
  });
});

describe("estatísticas e texto para compartilhar", () => {
  it("sequência conta dias seguidos e zera ao perder ou pular", () => {
    let s = addResult(EMPTY_STATS, "2026-12-26", true, 3);
    s = addResult(s, "2026-12-27", true, 4);
    expect(addResult(s, "2026-12-27", false, 6)).toBe(s);
    expect(s).toMatchObject({ played: 2, won: 2, streak: 2, best: 2, dist: [0, 0, 1, 1, 0, 0] });
    expect(currentStreak(s, "2026-12-28")).toBe(2);
    expect(currentStreak(s, "2026-12-29")).toBe(0);
    expect(addResult(s, "2026-12-30", true, 1)).toMatchObject({ streak: 1, best: 2 });
    expect(addResult(s, "2026-12-28", false, 6)).toMatchObject({ streak: 0, best: 2, won: 2 });
  });
  it("o texto não revela letras", () => {
    const t = shareText(3, [["miss", "near", "hit"]], false, "https://x/torque");
    expect(t).toBe("Torque nº 3: X/6\n\n⬛🔶🟩\n\nhttps://x/torque");
  });
  it("salvo estragado volta vazio", () => {
    expect(sanitizeSaved("x")).toEqual({ game: null, stats: EMPTY_STATS });
    expect(sanitizeSaved({ game: { day: "2026-12-26", length: 5, guesses: ["motor"], marks: [["hit"]] }, stats: { played: -1, dist: "a" } })).toEqual({ game: null, stats: EMPTY_STATS });
  });
});

it("as respostas não entram no código do navegador", () => {
  const dir = path.join(process.cwd(), "features/torque");
  const files = fs.readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f));
  for (const f of files) {
    const src = fs.readFileSync(path.join(dir, f), "utf8");
    if (/from "\.{1,2}\/(lib\/)?(words|schedule|daily\.server)"/.test(src.replace(/import type .*/g, ""))) expect(f).toMatch(/daily\.server\.ts$/);
  }
});
