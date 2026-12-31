import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { quickbrickDiagrams, quickbrickPhotos } from "@/db/schema/quickbrick";
import { DIAGRAM_KINDS, DIAGRAM_META, PROFILE_DIAGRAMS, isExclusiveDiagram, matchSeason, summarizeDiagram } from "@/features/quickbrick/notebook/lib/notebook";
import { cleanDiagram, isRobotDiagram, starterDiagram } from "@/features/quickbrick/robot-diagrams/lib";
import { finish, forgotten, progress, sanitizeChecklist, starterChecklist } from "@/features/quickbrick/robot-diagrams/lib/checklist";
import { decisionIssues, fragile, ranking, sanitizeDecision } from "@/features/quickbrick/robot-diagrams/lib/decision";
import { energyIssues, energyResult, sanitizeEnergy } from "@/features/quickbrick/robot-diagrams/lib/energy";
import { sanitizeEvolution, trendOf, trendText } from "@/features/quickbrick/robot-diagrams/lib/evolution";
import { countLdraw, mergeCount, partTotals, partsCsv, sanitizeParts } from "@/features/quickbrick/robot-diagrams/lib/parts";
import { MAX_DEPTH, allSteps, editList, layoutProgram, programIssues, pseudocode, sanitizeProgram } from "@/features/quickbrick/robot-diagrams/lib/program";
import { bestSet, runIssues, runTotals, sanitizeRuns, timeline } from "@/features/quickbrick/robot-diagrams/lib/runs";
import { autoAssign, sanitizeWiring, wiringCode, wiringIssues } from "@/features/quickbrick/robot-diagrams/lib/wiring";
import { finalScore } from "@/features/leagues/obr/artistica/lib/sheets";
import { sanitizeArtScore, setPoints } from "@/features/quickbrick/robot-diagrams/lib/art-score";
import { sanitizeScript, scriptIssues, scriptTimes } from "@/features/quickbrick/robot-diagrams/lib/art-script";
import { controlCode, controlIssues, moveMapping, sanitizeControls } from "@/features/quickbrick/robot-diagrams/lib/controls";
import { flipRoute, routeCode, routeIssues, routeResult, sanitizeRoute } from "@/features/quickbrick/robot-diagrams/lib/ftc-auto";
import { bonusNames, sanitizeMatch } from "@/features/quickbrick/robot-diagrams/lib/ftc-match";
import { bestTrial, pidIssues, sanitizePid } from "@/features/quickbrick/robot-diagrams/lib/pid";
import { calibrate, parseReadings, sanitizeSensors, sensorCode, sensorIssues } from "@/features/quickbrick/robot-diagrams/lib/sensors";
import { exportProfile, importProfile } from "@/features/quickbrick/gamepad/lib/profiles";
import { copyDiagram, copyNotebook, createDiagram, createNotebook, getDiagram, getNotebook, listCopyTargets, listDiagramContents, listQuickbrickLeagues, renameDiagram, saveDiagram } from "@/features/quickbrick/shared/actions";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createUser, joinLeagues } from "./helpers/db";

const dev = (id: string, kind: string, pins: Record<string, string>, label = "") => ({ id, kind, label, pins });

describe("todo diagrama", () => {
  it("tem grupo, resumo e aceita lixo sem quebrar", () => {
    for (const kind of DIAGRAM_KINDS) {
      expect(DIAGRAM_META[kind].group, kind).toBeTruthy();
      if (!isRobotDiagram(kind)) continue;
      for (const junk of [null, 3, "x", [], { devices: 1, steps: [null, { kind: "acao" }], runs: [{}], parts: [[]], groups: [{ items: "a" }], entries: [{ date: "99" }] }]) {
        const clean = cleanDiagram(kind, junk);
        expect(cleanDiagram(kind, clean), kind).toEqual(clean);
        expect(summarizeDiagram(kind, junk), kind).toBeTypeOf("string");
      }
      for (const p of ["fll", "ftc", "obr-resgate", "obr-artistica", "geral"] as const) {
        const start = starterDiagram(kind, p);
        expect(cleanDiagram(kind, start), `${kind} em ${p}`).toEqual(start);
      }
    }
  });

  it("Saídas é só da FLL; os do robô valem em todas", () => {
    expect(isExclusiveDiagram("saidas", "fll")).toBe(true);
    for (const p of ["fll", "ftc", "obr-resgate", "obr-artistica", "geral"] as const) expect(PROFILE_DIAGRAMS[p]).toEqual(expect.arrayContaining(["conexoes", "programa", "pecas", "checklist"]));
    expect(PROFILE_DIAGRAMS.geral).not.toContain("estrategia");
    for (const k of ["autonomo-ftc", "partida-ftc", "controles-ftc"] as const) expect(isExclusiveDiagram(k, "ftc")).toBe(true);
    for (const k of ["roteiro-artistica", "nota-artistica"] as const) expect(isExclusiveDiagram(k, "obr-artistica")).toBe(true);
    expect(PROFILE_DIAGRAMS["obr-resgate"]).toEqual(expect.arrayContaining(["sensores-linha", "ajuste-pid"]));
    expect(matchSeason("BIOBUZZ", "ftc")).toBe("ftc-biobuzz");
    expect(matchSeason("2026-2027", "geral")).toBe("geral-2026");
  });
});

describe("conexões", () => {
  it("acusa porta repetida e aceita vários no mesmo I2C", () => {
    const lego = sanitizeWiring({ board: "spike", devices: [dev("a", "motor", { porta: "A" }), dev("b", "motor", { porta: "A" })] });
    expect(wiringIssues(lego).some((i) => i.level === "error")).toBe(true);
    const i2c = sanitizeWiring({ board: "uno", devices: [dev("a", "laser", { sda: "A4", scl: "A5" }), dev("b", "tela", { sda: "A4", scl: "A5" })] });
    expect(wiringIssues(i2c).filter((i) => i.id.startsWith("dup"))).toEqual([]);
  });
  it("preenche as portas sem conflito e sem mexer no que já estava", () => {
    const w = autoAssign(sanitizeWiring({ board: "uno", devices: [dev("a", "led", { sinal: "D13" }), dev("p", "ponte-h", {}), dev("u", "ultrassom", {}), dev("g", "giro-i2c", {}), dev("l", "linha-a", {})] }));
    expect(w.devices[0].pins.sinal).toBe("D13");
    expect(w.devices.flatMap((d) => Object.values(d.pins)).every(Boolean)).toBe(true);
    expect(wiringIssues(w).filter((i) => i.level === "error")).toEqual([]);
  });
  it("gera nomes válidos e diferentes no código", () => {
    const { code } = wiringCode(sanitizeWiring({ board: "spike", devices: [dev("a", "motor", { porta: "A" }, "Motor \"1\"; import os"), dev("b", "motor", { porta: "B" }, "Motor \"1\"; import os")] }));
    const names = [...code.matchAll(/^(\S+) = Motor\(/gm)].map((m) => m[1]);
    expect(new Set(names).size).toBe(2);
    for (const n of names) expect(n).toMatch(/^[a-z_][a-z0-9_]*$/i);
  });
});

describe("programa", () => {
  const p = sanitizeProgram({ steps: [{ id: "a", kind: "acao", text: "Andar" }, { id: "d", kind: "decisao", text: "viu preto?", yes: [{ id: "y", kind: "acao", text: "Parar" }], no: [{ id: "r", kind: "repetir", text: "3 vezes", yes: [{ id: "g", kind: "acao", text: "Girar" }] }] }] });
  it("vira pseudocódigo e fluxograma sem caixas sobrepostas", () => {
    expect(pseudocode(p)).toMatch(/Andar[\s\S]*viu preto[\s\S]*Parar[\s\S]*Girar/);
    const { shapes, width, height } = layoutProgram(p);
    expect(shapes).toHaveLength(allSteps(p.steps).length + 2);
    for (const s of shapes) {
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x + s.w).toBeLessThanOrEqual(width);
      expect(s.y + s.h).toBeLessThanOrEqual(height);
      for (const o of shapes) if (o !== s) expect(s.x + s.w <= o.x || o.x + o.w <= s.x || s.y + s.h <= o.y || o.y + o.h <= s.y, `${s.id} e ${o.id}`).toBe(true);
    }
  });
  it("corta aninhamento e ids repetidos, e edita dentro do galho", () => {
    let deep: unknown = { kind: "acao", text: "fim" };
    for (let i = 0; i < 10; i++) deep = { kind: "repetir", text: "x", yes: [deep] };
    const depth = (l: ReturnType<typeof sanitizeProgram>["steps"]): number => (l.length ? 1 + Math.max(...l.map((s) => Math.max(depth(s.yes), depth(s.no)))) : 0);
    expect(depth(sanitizeProgram({ steps: [deep] }).steps)).toBeLessThanOrEqual(MAX_DEPTH);
    expect(new Set(allSteps(sanitizeProgram({ steps: [{ id: "a", kind: "acao" }, { id: "a", kind: "acao" }] }).steps).map((s) => s.id)).size).toBe(2);
    expect(allSteps(editList(p.steps, "g", (l, i) => l.filter((_, j) => j !== i))).map((s) => s.id)).toEqual(["a", "d", "y", "r"]);
    expect(programIssues(sanitizeProgram({ steps: [{ kind: "acao", text: "" }] })).length).toBeGreaterThan(0);
  });
});

describe("energia", () => {
  it("calcula autonomia e avisa quando o pico passa da bateria", () => {
    const e = sanitizeEnergy({ battery: { name: "x", mah: 2000, volts: 7.4, maxA: 5 }, usable: 80, minutes: 60, consumers: [{ name: "Motor", qty: 2, ma: 500, peak: 3000, duty: 100 }] });
    expect(energyResult(e)).toMatchObject({ peak: 6000 });
    expect(energyResult(e).minutes).toBeCloseTo(96);
    expect(energyIssues(e).some((i) => i.level === "error")).toBe(true);
    expect(energyResult(sanitizeEnergy({})).minutes).toBeNull();
  });
});

describe("saídas", () => {
  const run = (id: string, seconds: number, points: number, swap = 5, rate = 100) => ({ id, name: id, seconds, points, swap, rate });
  it("a primeira não conta troca; o que passa dos 2:30 não soma", () => {
    const { runs } = sanitizeRuns({ runs: [run("a", 70, 100), run("b", 70, 50), run("c", 30, 80)] });
    expect(timeline(runs).map((l) => [l.start, l.end])).toEqual([[0, 70], [75, 145], [150, 180]]);
    expect(runTotals(runs).expected).toBe(150);
    expect(runIssues({ runs, notes: "" }).some((i) => i.id === "tempo")).toBe(true);
  });
  it("escolhe o melhor conjunto que cabe", () => {
    const best = bestSet(sanitizeRuns({ runs: [run("a", 70, 100), run("b", 70, 50), run("c", 30, 80)] }).runs);
    expect(best.map((r) => r.id).sort()).toEqual(["a", "c"]);
    expect(runTotals(best).seconds).toBeLessThanOrEqual(150);
    expect(bestSet([])).toEqual([]);
  });
});

describe("decisão", () => {
  const base = { options: [{ id: "a", name: "Garra" }, { id: "b", name: "Pá" }], criteria: [{ id: "x", name: "Acerto", weight: 3 }, { id: "y", name: "Tempo", weight: 3 }] };
  it("pesa as notas e mostra a escolha frágil", () => {
    const d = sanitizeDecision({ ...base, scores: { "a:x": 5, "a:y": 2, "b:x": 2, "b:y": 5, "z:x": 5 } });
    expect(Object.keys(d.scores)).toHaveLength(4);
    expect(decisionIssues(d).some((i) => i.id === "empate")).toBe(true);
    const close = sanitizeDecision({ ...base, criteria: [{ id: "x", name: "Acerto", weight: 4 }, { id: "y", name: "Tempo", weight: 4 }], scores: { "a:x": 5, "a:y": 3, "b:x": 3, "b:y": 4 } });
    expect(ranking(close)[0].option.id).toBe("a");
    const solid = sanitizeDecision({ ...base, scores: { "a:x": 5, "a:y": 5, "b:x": 1, "b:y": 1 } });
    expect(fragile(solid)).toEqual([]);
  });
});

describe("evolução", () => {
  it("menor pode ser melhor; vazio não é zero", () => {
    const e = sanitizeEvolution({ metrics: [{ id: "t", name: "Tempo", unit: "s", better: "menor" }], entries: [{ id: "1", label: "v1", values: { t: 20 } }, { id: "2", label: "v2", values: {} }, { id: "3", label: "v3", values: { t: 15 } }] });
    const t = trendOf(e, e.metrics[0])!;
    expect(t.points).toHaveLength(2);
    expect(t.improved).toBe(true);
    expect(trendText(e.metrics[0], t)).toBe("De 20 para 15 s (-25%), melhorou");
  });
});

describe("peças", () => {
  const LDRAW = ["0 FILE robo.ldr", "1 4 0 0 0 1 0 0 0 1 0 0 0 1 roda.ldr", "1 4 0 0 0 1 0 0 0 1 0 0 0 1 roda.ldr", "1 4 0 0 0 1 0 0 0 1 0 0 0 1 3001.dat", "0 FILE roda.ldr", "1 4 0 0 0 1 0 0 0 1 0 0 0 1 3001.dat", "1 4 0 0 0 1 0 0 0 1 0 0 0 1 roda.ldr"].join("\r\n");
  it("conta submodelo toda vez que aparece e não trava em recursão", () => {
    expect(countLdraw(LDRAW)).toEqual([{ code: "3001", qty: 3 }]);
  });
  it("contar de novo mantém o que a equipe escreveu", () => {
    const { list } = mergeCount(sanitizeParts({ parts: [{ name: "Bloco azul", code: "3001", qty: 1, have: 2, mass: 2, price: 1.5 }] }), countLdraw(LDRAW));
    expect(list.parts[0]).toMatchObject({ name: "Bloco azul", qty: 3, have: 2, price: 1.5 });
    expect(partTotals(list)).toMatchObject({ pieces: 3, missing: 1, mass: 6, toBuy: 1.5 });
  });
  it("planilha não executa fórmula", () => {
    expect(partsCsv(sanitizeParts({ parts: [{ name: '=HYPERLINK("x")', qty: 1 }] }))).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe("checklist", () => {
  it("fechar a rodada guarda o que faltou e limpa", () => {
    let c = starterChecklist("fll");
    c.groups[0].items[0].done = true;
    c = finish(finish(c));
    expect(progress(c).done).toBe(0);
    expect(c.history).toHaveLength(2);
    expect(forgotten(c)[0].times).toBe(2);
    expect(sanitizeChecklist(c)).toEqual(c);
  });
});

describe("FTC", () => {
  const pt = (id: string, x: number, y: number, extra = {}) => ({ id, x, y, heading: 90, ...extra });
  const ids = (r: unknown) => routeIssues(sanitizeRoute(r)).map((i) => i.id);
  it("rota: tempo, parede, HIVE e PARK", () => {
    const r = sanitizeRoute({ speed: 30, points: [pt("a", -4, -63), pt("b", -4, -33, { pause: 2 }), pt("c", -36, -60)] });
    expect(routeResult(r).seconds).toBeCloseTo(1 + 2 + Math.hypot(32, 27) / 30);
    expect(ids({ points: [pt("a", -4, -63), pt("b", -36, -60)], park: true })).toEqual([]);
    expect(ids({ points: [pt("a", -4, -63), pt("b", 50, -30)], park: true })).toContain("park");
    expect(ids({ points: [pt("a", 0, -63), pt("b", 0, 60)] })).toContain("hive");
    expect(ids({ points: [pt("a", -4, -63), pt("b", 71, 0)] })).toContain("parede");
    expect(ids({ speed: 5, points: [pt("a", -60, -60), pt("b", 60, -60), pt("c", 60, 60)] })).toContain("tempo");
  });
  it("rota: outra aliança e volta dá a mesma; o PARK acompanha", () => {
    const r = sanitizeRoute({ points: [pt("a", -4, -63), pt("b", -36, -60)], park: true });
    expect(flipRoute(flipRoute(r))).toEqual(r);
    expect(flipRoute(r)).toMatchObject({ side: "blue", points: [{ x: 4, y: 63, heading: -90 }, { x: 36, y: 60 }] });
    expect(routeIssues(flipRoute(r))).toEqual([]);
  });
  it("rota: a ação não escapa do comentário no código", () => {
    expect(routeCode(sanitizeRoute({ points: [pt("a", 0, -60), pt("b", 0, -50, { action: "x\nSystem.exit(0); \\u000a" })] }))).toMatch(/^ {4}\/\/ x System\.exit\(0\); \/u000a$/m);
  });
  it("partida: usa a conta do manual", () => {
    const p = sanitizeMatch({ robots: [{ tips: 4, park: true }, { tips: 0, park: true }] });
    expect(bonusNames(p)).toEqual(["SWARM", "POLLINATOR 1"]);
    expect(sanitizeMatch({ flowersOwned: 99, robots: "x" }).flowersOwned).toBe(4);
  });
  it("controles: ação repetida, código e ida e volta do Na Mão", () => {
    const p = sanitizeControls({ gamepads: { g1: { a: { action: "Abrir garra", note: "" }, lstick: { action: "Andar", note: "" } }, g2: { rt: { action: "abrir garra", note: "" }, nada: { action: "x" } } } });
    expect(controlIssues(p)).toHaveLength(1);
    expect(controlCode(p)).toContain("boolean abrirGarra = gamepad1.a;");
    expect(controlCode(p)).toContain("double andarY = -gamepad1.left_stick_y;");
    expect(controlCode(p)).toContain("boolean abrirGarra2 = gamepad2.right_trigger > 0.5;");
    const moved = moveMapping(p, "g1", "a", "lstick").gamepads.g1;
    expect([moved.a?.action, moved.lstick?.action]).toEqual(["Andar", "Abrir garra"]);
    expect(moveMapping(p, "g1", "b", "a")).toBe(p);
    const back = importProfile(exportProfile(p));
    expect(back.ok && back.profile.gamepads).toEqual(p.gamepads);
    expect(sanitizeControls({ gamepads: { g1: {}, g2: {} } }).gamepads.g1).toEqual({});
  });
});

describe("OBR", () => {
  const sensor = (o: object) => sanitizeSensors({ sensors: [{ id: "a", name: "Centro", port: "A0", ...o }] });
  it("sensores: limiar entre as cores, nos dois sentidos, e aviso quando não separa", () => {
    expect(parseReadings("612 598; 605,610 abc 99999999")).toEqual([612, 598, 605, 610]);
    const up = sensor({ white: [100, 105, 98, 102, 101], black: [800, 790, 805, 798, 801] });
    const raw = calibrate(up.sensors[0]).raw!;
    expect(raw).toBeGreaterThan(300);
    expect(raw).toBeLessThan(600);
    expect(sensorIssues(up)).toEqual([]);
    expect(sensorCode(up)).toBe(`const int LIMIAR_CENTRO = ${raw};  // preto quando a leitura for maior`);
    const down = sensor({ white: [800, 790, 805, 798, 801], black: [100, 105, 98, 102, 101] });
    expect(calibrate(down.sensors[0]).raw).toBeGreaterThan(300);
    expect(sensorCode(down)).toContain("for menor");
    expect(sensorIssues(sensor({ white: [500, 520, 480, 510, 490], black: [505, 515, 495, 500, 530] })).some((i) => i.level === "error")).toBe(true);
  });
  it("PID: melhor é quem não perde a linha; avisa quando muda tudo de uma vez", () => {
    const p = sanitizePid({ trials: [{ id: "a", kp: 1, seconds: 8, lost: 2 }, { id: "b", kp: 1, seconds: 11, lost: 0 }, { id: "c", kp: 2, kd: 3, behavior: "oscila" }] });
    expect(bestTrial(p)?.id).toBe("b");
    expect(pidIssues(p).map((i) => i.id)).toEqual(["proximo", "varios"]);
  });
  it("roteiro: limites do manual e recursos que faltam", () => {
    const cue = (id: string, seconds: number, feature: number) => ({ id, title: id, seconds, robots: "anda", feature });
    const ok = sanitizeScript({ setup: 40, teardown: 30, cues: [cue("a", 40, 1), cue("b", 40, 2), cue("c", 40, 3), cue("d", 20, 4)] });
    expect(scriptTimes(ok)).toMatchObject({ show: 140, stage: 210 });
    expect(scriptIssues(ok)).toEqual([]);
    expect(scriptIssues(sanitizeScript({ cues: [cue("a", 30, 1)] })).map((i) => i.id)).toEqual(["min", "recursos"]);
    expect(scriptIssues(sanitizeScript({ setup: 120, teardown: 60, cues: [cue("a", 300, 1), cue("b", 25, 2)] })).map((i) => i.id)).toEqual(["max", "palco", "recursos"]);
  });
  it("nota: mesma conta da Central; trocar de etapa não perde nota", () => {
    let a = sanitizeArtScore({ etapa: "nacional" });
    a = setPoints(a, "palco1", "impacto", 30);
    a = setPoints(a, "entrevista", "sustentabilidade", 10);
    expect(finalScore("nacional", a.sheets).total).toBe(22);
    const state = sanitizeArtScore({ ...a, etapa: "estadual" });
    expect(finalScore("estadual", state.sheets).total).toBe(23);
    expect(state.sheets.entrevista?.points.sustentabilidade).toBe(10);
  });
});

describe("Server Actions", () => {
  let fll = "";
  let art = "";
  beforeAll(async () => {
    await applySchema();
    await createUser("qb-a");
    await createUser("qb-b");
    await joinLeagues("qb-a", ["OBR_ART", "FLL"]);
    await joinLeagues("qb-b", ["FLL"]);
    actAs("qb-a");
    const leagues = await listQuickbrickLeagues();
    fll = leagues.find((l) => l.profile === "fll")!.id;
    art = leagues.find((l) => l.profile === "obr-artistica")!.id;
  });
  const notebook = async (leagueId: string, name: string) => (await call(createNotebook({ leagueId, name, season: "" }))).id;

  it("OBR Artística tem caderno, com os diagramas do robô e sem os da FLL", async () => {
    actAs("qb-a");
    const nb = await notebook(art, "Artística");
    await call(createDiagram(nb, { kind: "conexoes" }));
    await call(createDiagram(nb, { kind: "roteiro-artistica" }));
    await expect(call(createDiagram(nb, { kind: "saidas" }))).rejects.toThrow(/não faz parte/);
    await expect(call(createDiagram(nb, { kind: "arena-resgate" }))).rejects.toThrow(/não faz parte/);
    expect((await getNotebook(nb))?.notebook.season).toBe("obr-2026");
  });

  it("Evolução já nasce com as versões do caderno", async () => {
    actAs("qb-a");
    const nb = await notebook(fll, "Evolução");
    await db.insert(quickbrickPhotos).values({ notebookId: nb, userId: "qb-a", objectKey: "k", fileName: "f.jpg", contentType: "image/jpeg", size: 1, title: "Base nova", notes: "Rodas maiores", takenAt: new Date("2026-12-01T01:00:00Z") });
    const { id } = await call(createDiagram(nb, { kind: "evolucao" }));
    // 01/12 à 1h UTC ainda é 30/11 em Brasília.
    expect((await getDiagram(id))?.data).toMatchObject({ entries: [{ label: "Base nova", date: "2026-11-30", change: "Rodas maiores" }] });
  });

  it("não grava por cima de outra pessoa, a menos que mandem; renomear não atrapalha", async () => {
    actAs("qb-a");
    const nb = await notebook(fll, "Conflito");
    const { id } = await call(createDiagram(nb, { kind: "checklist" }));
    const loaded = (await getDiagram(id))!.updatedAt;
    await new Promise((r) => setTimeout(r, 5));
    const first = await call(saveDiagram(id, { groups: [{ id: "g", title: "Meu", items: [] }], lixo: 1 }, loaded));
    expect(first).toHaveProperty("updatedAt");
    await call(renameDiagram(id, "Outro nome"));
    expect(await call(saveDiagram(id, { groups: [] }, loaded))).toHaveProperty("conflict");
    expect((await getDiagram(id))?.data).toEqual({ groups: [{ id: "g", title: "Meu", items: [] }], history: [] });
    expect(await call(saveDiagram(id, { groups: [] }, (first as { updatedAt: string }).updatedAt))).toHaveProperty("updatedAt");
    expect(await call(saveDiagram(id, { groups: [] }))).toHaveProperty("updatedAt");
  });

  it("copia diagrama e caderno, respeitando a liga e o dono", async () => {
    actAs("qb-a");
    const a = await notebook(fll, "Origem");
    const b = await notebook(art, "Destino artística");
    const { id: wiring } = await call(createDiagram(a, { kind: "conexoes", title: "Portas" }));
    const { id: runs } = await call(createDiagram(a, { kind: "saidas" }));
    expect((await call(listCopyTargets(wiring))).map((t) => t.id)).toContain(b);
    expect((await call(listCopyTargets(runs))).map((t) => t.id)).not.toContain(b);
    await expect(call(copyDiagram(runs, b))).rejects.toThrow(/não faz parte/);
    const same = await call(copyDiagram(wiring));
    expect((await getDiagram(same.id))?.title).toBe("Portas (cópia)");
    expect((await call(copyDiagram(wiring, b))).notebookId).toBe(b);

    const { id: twin } = await call(copyNotebook(a));
    expect((await getNotebook(twin))?.diagrams.map((d) => d.title)).toEqual(["Portas", "Plano de Saídas", "Portas (cópia)"]);

    actAs("qb-b");
    const mine = await notebook(fll, "De outra pessoa");
    await expect(call(copyDiagram(wiring, mine))).rejects.toThrow();
    await expect(call(copyDiagram(wiring))).rejects.toThrow();
    await expect(call(copyNotebook(a))).rejects.toThrow();
    await expect(call(listCopyTargets(wiring))).rejects.toThrow();
    await expect(listDiagramContents(a)).rejects.toThrow();
    const { id: own } = await call(createDiagram(mine, { kind: "conexoes" }));
    await expect(call(copyDiagram(own, a))).rejects.toThrow();
    expect(await db.select().from(quickbrickDiagrams).where(eq(quickbrickDiagrams.notebookId, a))).toHaveLength(3);
  });
});
