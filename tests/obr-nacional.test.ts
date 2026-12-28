import { describe, expect, it } from "vitest";
import { breakdown, emptyRound } from "@/features/leagues/obr/score/lib/scoring";
import { roundScore } from "@/features/leagues/obr/bug/desafios/lib/score";
import { initialRoundTimer, roundTimerReducer } from "@/features/leagues/obr/score/lib/roundTimer";
import { nationalGains, nationalResult, sanitizeNational, summarizeNational } from "@/features/quickbrick/obr-resgate/lib/national-score";
import { planIssues, plannedSeconds, sanitizePlan, summarizePlan } from "@/features/quickbrick/obr-resgate/lib/round-plan";
import { diagramAllowed, isExclusiveDiagram } from "@/features/quickbrick/notebook/lib/notebook";

describe("Pontuador na etapa Nacional", () => {
  const full = { startTile: true, falhas: 1, chegada: true, tempo: 400, hazards: { ...emptyRound().hazards, gaps: 3, gangorras: 1 }, vivasVerde: 2, mortasVermelha: 1 };
  it("dá o mesmo total que as regras do manual, em qualquer combinação de vítimas", () => {
    for (const vivasVerde of [0, 1, 2])
      for (const mortasVermelha of [0, 1])
        for (const surpresa of [false, true]) {
          const b = breakdown({ ...emptyRound("nacional"), ...full, vivasVerde, mortasVermelha, surpresa });
          const m = roundScore({ path: 5 + 30 + 20, failures: 1, finishValid: true, livesValid: vivasVerde, deadValid: !!mortasVermelha, surpriseValid: surpresa });
          expect(b.total).toBe(m.total);
        }
  });
  it("8 minutos, sem valor para área trocada; a Regional não muda", () => {
    expect(breakdown({ ...emptyRound("nacional"), ...full }).tempo).toBe(400);
    expect(breakdown({ ...emptyRound("nacional"), ...full, chegada: false }).tempo).toBe(480);
    expect(breakdown({ ...emptyRound("nacional"), ...full, vivasVerde: 0, mortasVermelha: 0, invertidas: 2 }).multiplier).toBe(1);
    expect(breakdown({ ...emptyRound(), ...full, vivasVerde: 0, mortasVermelha: 1, invertidas: 1 }).multiplier).toBeCloseTo(1.43);
    expect(emptyRound()).not.toHaveProperty("etapa");
  });
  it("o cronômetro da Nacional é um só e não desconta desistência", () => {
    let t = roundTimerReducer(initialRoundTimer(), { type: "SET_ETAPA", etapa: "nacional" });
    expect(t.timeLeft).toBe(480);
    t = roundTimerReducer(t, { type: "START" });
    expect([t.phase, t.timeLeft]).toEqual(["round", 480]);
    expect(roundTimerReducer(t, { type: "GIVE_UP" })).toBe(t);
    expect(roundTimerReducer(initialRoundTimer(), { type: "START" })).toMatchObject({ phase: "calibration", timeLeft: 120 });
  });
});

describe("Nota da Nacional", () => {
  const s = sanitizeNational({ rounds: [{ points: 300, seconds: 400 }, { points: 500, seconds: 420 }, { points: 200, seconds: 480 }], technical: 50, poster: 18, report: { equipe: 12, hardware: 24, codigo: 12, desafios: 0, evolucao: 0 }, best: 1000 });
  it("soma as duas maiores, normaliza pela melhor do nível e aplica os pesos", () => {
    const r = nationalResult(s);
    expect(r).toMatchObject({ arena: 850, dropped: 2, reference: 1000, report: 48, seconds: 1300 });
    // 850 × 0,8 + (18/36 × 1000) × 0,1 + (48/96 × 1000) × 0,1
    expect(r.final).toBeCloseTo(780);
  });
  it("a referência nunca fica abaixo da própria equipe, e o que falta aparece em ordem", () => {
    expect(nationalResult({ ...s, best: 100 }).reference).toBe(850);
    const g = nationalGains(s);
    expect(g[0].id).toBe("poster");
    expect(g.map((x) => x.points)).toEqual([...g.map((x) => x.points)].sort((a, b) => b - a));
    expect(g.find((x) => x.id === "desafios")!.points).toBeCloseTo(25);
    expect(g.some((x) => x.id === "equipe")).toBe(false);
  });
  it("aceita dados quebrados", () => {
    expect(nationalResult(sanitizeNational({ rounds: "x", poster: 99, report: { equipe: -4 }, best: NaN })).final).toBe(0);
    expect(sanitizeNational({ poster: 99 }).poster).toBe(36);
    expect(summarizeNational(null)).toBe("Nenhuma rodada lançada");
  });
});

describe("Plano de Rodada", () => {
  it("acusa o que o manual não aceita", () => {
    const p = sanitizePlan({ order: ["morta", "viva", "viva"], seconds: { calibracao: 200, ida: 200, sala: 200, volta: 100 }, recovery: [] });
    expect(plannedSeconds(p)).toBe(700);
    expect(planIssues(p).filter((i) => i.level === "error").map((i) => i.id)).toEqual(["tempo", "ordem", "falha"]);
  });
  it("o plano padrão cabe nos 8 minutos e lixo vira o padrão", () => {
    const p = sanitizePlan({ order: ["viva", "viva", "viva"], search: "drone", checks: ["alca", "nada"], skipAfter: 1 });
    expect(plannedSeconds(p)).toBeLessThanOrEqual(480);
    expect(p).toMatchObject({ order: ["viva", "viva", "morta"], search: "faixas", checks: ["alca"], skipAfter: 3 });
    expect(planIssues(p).some((i) => i.level === "error")).toBe(false);
    expect(summarizePlan({})).toContain("7:30 de 8:00");
  });
  it("os dois são exclusivos da OBR Resgate", () => {
    for (const k of ["plano-rodada", "nota-nacional"] as const) {
      expect(isExclusiveDiagram(k, "obr-resgate")).toBe(true);
      expect(diagramAllowed(k, "fll")).toBe(false);
    }
  });
});
