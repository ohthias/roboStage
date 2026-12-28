import { describe, expect, it } from "vitest";
import { buildSchedule, DEFAULT_SCHEDULE, parseTeams, rankTeams, rankingCsv, toMinutes, type RankInput } from "@/features/leagues/obr/artistica/lib/event";
import { ETAPA_SHEETS, SHEETS, biggestGains, disagreements, evaluateSheet, finalMax, finalScore, sheetCriteria, type Draft, type SheetId, type SheetSet } from "@/features/leagues/obr/artistica/lib/sheets";
import { emptyState, eventFile, mergeTeam, newEvent, newProject, nextStep, readEventFile, readTeamFile, sanitizeState, teamFile } from "@/features/leagues/obr/artistica/lib/store";
import { artisticaReducer, artisticaSummary, initialArt } from "@/features/timers/lib/artistica";
import { buildNavModel, isLinkActive } from "@/features/leagues/shared/lib/nav-model";
import { obrRules } from "@/features/quickbrick/stage-map/lib/rules";
import { defaultShow } from "@/features/quickbrick/stage-map/lib/model";
import { STAGE_PRESETS } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { verifyStage } from "@/features/quickbrick/shared/lib/stage-core/verify";

/** Ficha com `total` pontos distribuídos pelos critérios de nota. */
function sheet(id: SheetId, total: number, extra: Record<string, number> = {}): Draft {
  let left = total;
  const points: Record<string, number> = {};
  for (const c of SHEETS[id].criteria) {
    if (c.kind !== "score") continue;
    points[c.id] = Math.min(left, c.max!);
    left -= points[c.id];
  }
  return { points: { ...points, ...extra }, notes: {} };
}

describe("fichas da Artística 2026", () => {
  it("os critérios de nota somam o máximo de cada ficha", () => {
    for (const s of Object.values(SHEETS)) expect(s.criteria.filter((c) => c.kind === "score").reduce((n, c) => n + c.max!, 0)).toBe(s.max);
  });

  it("dá o mesmo resultado do exemplo do pontuador oficial da Nacional", () => {
    const sheets: SheetSet = {
      video: sheet("video", 80), poster: sheet("poster", 70), entrevista: sheet("entrevista", 90, { sustentabilidade: 10 }),
      palco1: sheet("palco1", 75), palco2: sheet("palco2", 85), stand: sheet("stand", 5),
    };
    expect(finalScore("nacional", sheets).total).toBe(98.5);
  });

  it("dá o mesmo resultado dos exemplos do manual da Estadual, p. 41", () => {
    const team = (interview: number, stage: number, extra: number) =>
      finalScore("estadual", { entrevista: sheet("entrevista", interview, { sustentabilidade: extra }), palco1: sheet("palco1", stage) }).total;
    expect([team(90, 80, 2), team(70, 30, 0), team(60, 30, 5)]).toEqual([86, 46, 47]);
  });

  it("a sustentabilidade vale até 5 na Estadual e até 10 na Nacional", () => {
    const e = { entrevista: sheet("entrevista", 80, { sustentabilidade: 10 }), palco1: sheet("palco1", 90) };
    expect(finalScore("estadual", e).total).toBe(80 * 0.4 + 90 * 0.6 + 5);
    expect(sheetCriteria("entrevista", "estadual").find((c) => c.id === "sustentabilidade")?.max).toBe(5);
    expect(sheetCriteria("entrevista", "nacional").find((c) => c.id === "sustentabilidade")?.max).toBe(10);
  });

  it("tudo no máximo chega ao teto da etapa", () => {
    for (const etapa of ["nacional", "estadual"] as const) {
      const all = Object.fromEntries(ETAPA_SHEETS[etapa].map((id) => [id, sheet(id, SHEETS[id].max, id === "entrevista" ? { sustentabilidade: 10 } : {})]));
      expect(finalScore(etapa, all).total).toBe(finalMax(etapa));
    }
  });

  it("desconta 3 por ocorrência e zera abaixo de 1:30", () => {
    const d = sheet("palco1", 60, { reinicios: 1, intervencoes: 2, excesso: 1 });
    expect(evaluateSheet("palco1", d)).toMatchObject({ total: 48, deduction: 12 });
    expect(evaluateSheet("palco1", { ...d, belowMinimum: true })).toMatchObject({ total: 0, complete: true });
  });

  it("sem nota não é o mesmo que zero", () => {
    expect(evaluateSheet("poster", { points: { descricao: 0 }, notes: {} })).toMatchObject({ filled: 1, complete: false });
    expect(biggestGains("nacional", {})).toEqual([]);
  });

  it("aponta o que mais rende na nota final, com o peso da etapa", () => {
    const gains = biggestGains("nacional", { video: sheet("video", 0), palco1: sheet("palco1", 40) });
    // Interação: 20 pontos perdidos × 0,4 = 8. Vídeo: 30 × 0,15 = 4,5.
    expect(gains[0]).toMatchObject({ sheet: "palco1", criterion: { id: "interacao" }, gain: 8 });
  });

  it("compara equipe e técnico só onde os dois avaliaram", () => {
    const gaps = disagreements("nacional", { palco1: sheet("palco1", 100) }, { palco1: { points: { impacto: 15, interacao: 29 }, notes: {} } });
    expect(gaps.map((g) => g.criterion.id)).toEqual(["impacto"]);
  });
});

describe("classificação", () => {
  const team = (id: string, sheets: SheetSet, nivel: "1" | "2" = "1"): RankInput => ({ id, name: id, nivel, sheets });

  it("desempata pela soma dos palcos, depois pelos descontos, e mantém o empate real", () => {
    const rows = rankTeams("nacional", "1", [
      team("a", { palco1: sheet("palco1", 80) }),
      team("b", { palco1: sheet("palco1", 80), palco2: sheet("palco2", 10) }),
      team("c", { palco1: sheet("palco1", 83, { reinicios: 1 }) }),
      team("d", { palco1: sheet("palco1", 80) }),
      team("outro nível", { palco1: sheet("palco1", 100) }, "2"),
    ]);
    expect(rows.map((r) => [r.team.id, r.position, r.tied])).toEqual([["b", 1, false], ["a", 2, true], ["d", 2, true], ["c", 4, false]]);
  });

  it("equipes sem nota não aparecem como empate", () => {
    expect(rankTeams("nacional", "1", [team("a", {}), team("b", {})]).some((r) => r.tied)).toBe(false);
  });

  it("a planilha não executa fórmula vinda do nome da equipe", () => {
    const csv = rankingCsv("nacional", rankTeams("nacional", "1", [team('=HYPERLINK("x");1', {})]));
    expect(csv).toContain(`"'=HYPERLINK(""x"");1"`);
  });

  it("lê a lista de equipes colada", () => {
    expect(parseTeams("Alfa\n Beta; 2 \n\nGama, nível 1\nRobô 2", "1")).toEqual([
      { name: "Alfa", nivel: "1" }, { name: "Beta", nivel: "2" }, { name: "Gama", nivel: "1" }, { name: "Robô 2", nivel: "1" },
    ]);
  });
});

describe("cronograma", () => {
  for (const n of [1, 2, 3, 7, 16, 40])
    for (const rooms of [1, 3])
      it(`${n} equipe(s) e ${rooms} sala(s): sem choque de palco, sala, equipe ou pausa`, () => {
        const cfg = { ...DEFAULT_SCHEDULE, rooms };
        const slots = buildSchedule(Array.from({ length: n }, (_, i) => `t${i}`), cfg);
        expect(slots).toHaveLength(n * 3);
        const b0 = toMinutes(cfg.breakStart);
        for (const s of slots) expect(s.end <= b0 || s.start >= b0 + cfg.breakMin).toBe(true);
        for (let i = 0; i < slots.length; i++)
          for (let j = i + 1; j < slots.length; j++) {
            const [a, b] = [slots[i], slots[j]];
            const sameTeam = a.teamId === b.teamId;
            const samePlace = a.kind === "entrevista" ? b.kind === "entrevista" && a.room === b.room : b.kind !== "entrevista";
            const gap = sameTeam ? cfg.gapMin : 0;
            if (sameTeam || samePlace) expect(a.end + gap <= b.start || b.end + gap <= a.start).toBe(true);
          }
      });
});

describe("dados e arquivos", () => {
  it("descarta o que não é esperado", () => {
    expect(sanitizeState(null)).toEqual(emptyState());
    const s = sanitizeState({ projects: [{ id: "<x>", name: 5, features: ["locomocao", "locomocao", "x"], self: { palco1: { points: { impacto: 999, reinicios: -4, hack: 3 } } } }] });
    expect(s.projects[0]).toMatchObject({ name: "", features: ["locomocao"], self: { palco1: { points: { impacto: 30, reinicios: 0 } } } });
    expect(s.projects[0].id).toMatch(/^\w+$/);
    expect(s.currentId).toBe(s.projects[0].id);
  });

  it("vai e volta por arquivo, e recusa o arquivo errado", () => {
    const p = { ...newProject("Circo Elétrico", "1", "nacional"), self: { palco1: sheet("palco1", 50) } };
    expect(readTeamFile(teamFile(p))).toEqual(p);
    const e = newEvent("Etapa", "2027-06-12", "estadual");
    expect(readEventFile(eventFile(e))).toEqual(e);
    expect(() => readTeamFile(eventFile(e))).toThrow();
    expect(() => readTeamFile("{")).toThrow();
  });

  it("cada lado só recebe o que é do outro", () => {
    const base = newProject("X", "1", "nacional");
    const team = { ...base, name: "X nova", self: { poster: sheet("poster", 50) } };
    const coach = { ...base, coach: { poster: sheet("poster", 30) }, coachNote: "treinar" };
    expect(mergeTeam(coach, team, "tecnico")).toMatchObject({ name: "X nova", self: team.self, coach: coach.coach, coachNote: "treinar" });
    expect(mergeTeam(team, coach, "competidor")).toMatchObject({ name: "X nova", self: team.self, coach: coach.coach, coachNote: "treinar" });
  });

  it("o próximo passo segue a ordem: recursos, ensaio, limpar descontos, ficha", () => {
    const p = newProject("X", "1", "nacional");
    expect(nextStep(p, 3).action).toBe("recursos");
    const f = { ...p, features: ["locomocao", "obstaculos", "interacao", "manipulacao"] as typeof p.features };
    expect(nextStep(f, 3).action).toBe("ensaio");
    const run = { id: "r", at: 1, showSec: 120, stageSec: 300, restarts: 1, interventions: 0, overtime: 0 };
    expect(nextStep({ ...f, rehearsals: [run] }, 3).title).toContain("descontos");
    expect(nextStep({ ...f, rehearsals: [{ ...run, restarts: 0 }] }, 3).action).toBe("ficha");
  });
});

describe("cronômetro de palco", () => {
  const play = (showMs: number) => {
    let s = artisticaReducer(initialArt(), { type: "CALL", now: 0 });
    s = artisticaReducer(s, { type: "START_SHOW", now: 0 });
    return artisticaReducer(s, { type: "TICK", now: 3_000 + showMs });
  };

  it("conta reinícios, intervenções e só blocos completos de 10 s", () => {
    let s = play(5 * 60_000 + 19_000);
    s = artisticaReducer(s, { type: "RESTART" });
    s = artisticaReducer(s, { type: "INTERVENTION" });
    expect(artisticaSummary(s)).toMatchObject({ overtimeBlocks: 1, penalty: 9 });
    expect(artisticaSummary(artisticaReducer(s, { type: "UNDO_INTERVENTION" })).penalty).toBe(6);
  });

  it("o reinício zera as intervenções de antes, e desfazer o reinício as traz de volta", () => {
    let s = play(100_000);
    s = artisticaReducer(s, { type: "INTERVENTION" });
    s = artisticaReducer(s, { type: "RESTART" });
    expect(artisticaSummary(s)).toMatchObject({ interventions: 0, penalty: 3 });
    expect(artisticaSummary(artisticaReducer(s, { type: "UNDO_RESTART" }))).toMatchObject({ interventions: 1, penalty: 3 });
  });

  it("não cobra duas vezes o mesmo atraso", () => {
    // 7:30 de show passa 2:30 do show e 33 s do palco: vale o maior.
    expect(artisticaSummary(play(7.5 * 60_000)).overtimeBlocks).toBe(15);
  });
});

describe("QuickBrick da Artística", () => {
  it("os palcos da Estadual e da Nacional são reconhecidos como oficiais", () => {
    for (const id of ["obr-empty", "obr-nacional"]) expect(verifyStage(STAGE_PRESETS.find((p) => p.id === id)!.build()).some((c) => c.id === "size")).toBe(false);
    expect(verifyStage(STAGE_PRESETS.find((p) => p.id === "rehearsal")!.build()).some((c) => c.id === "size")).toBe(true);
  });

  it("o excesso de tempo só desconta blocos completos", () => {
    const doc = defaultShow();
    doc.scenes[0].duration = 319;
    doc.participants = [{ id: "r1", kind: "robot-mobile", name: "R1" } as (typeof doc.participants)[number]];
    expect(obrRules(doc).find((r) => r.id === "max")?.detail).toContain("−3 pts");
  });
});

describe("menu da OBR", () => {
  it("o Criador de cenas acende só o menu Artística", () => {
    const { entries } = buildNavModel("obr");
    expect(isLinkActive("/obr/quickbrick/mapa-de-palco", "/obr/quickbrick", entries)).toBe(false);
    expect(isLinkActive("/obr/quickbrick/criador-de-arenas", "/obr/quickbrick", entries)).toBe(true);
  });
});
