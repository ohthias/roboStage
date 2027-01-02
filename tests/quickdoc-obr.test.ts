import { beforeEach, describe, expect, it, vi } from "vitest";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { DocValues, TableRowValue } from "@/features/quickdoc/types";
import { getTemplate, getTemplatesForCompetition, TEMPLATES } from "@/features/quickdoc/lib/templates";
import { OBR_TEMPLATES } from "@/features/quickdoc/lib/templates/obr";
import { filterTemplates } from "@/features/quickdoc/lib/search";
import { allFields, docName, emptyValues, isFieldEmpty, progress, readValues } from "@/features/quickdoc/lib/values";
import { arenaHazards, filledDraft, fromArena, fromDocs, fromProgram, fromRobot, fromRound, fromSimulation, fromTheory, mergeFill, robotFillFor, SIMULATED } from "@/features/quickdoc/lib/fill";
import { buildDocument } from "@/features/quickdoc/lib/model";
import { documentToText } from "@/features/quickdoc/lib/text";
import { renderPdf } from "@/features/quickdoc/lib/pdf";
import { sendFromSim, type SimParcel } from "@/features/quickdoc/lib/open";
import { taskNames } from "@/features/leagues/obr/simulador/lib/notes";
import { sanitizeRounds, type RoundNote } from "@/features/leagues/obr/simulador/lib/rounds";
import { fromFile, toFile } from "@/features/quickdoc/lib/file";
import { defaultSettings, docQuery, freeDocId, listDrafts, newDraft, QUICKDOC_KEYS, removeDraft, writeDraft } from "@/features/quickdoc/lib/storage";
import { ROBOT_TEMPLATES } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { sampleProject } from "@/features/quickbrick/arena-builder/lib/project";
import { analyzePath } from "@/features/quickbrick/arena-builder/lib/analysis";
import { breakdown, emptyRound, HAZARD_DEFS } from "@/features/leagues/obr/score/lib/scoring";

const report = getTemplate("obr-relatorio-de-evolucao")!;
const round = getTemplate("obr-registro-de-rodada")!;
const sheet = getTemplate("obr-ficha-tecnica-do-robo")!;
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const rows = (v: DocValues, id: string) => (v[id] as TableRowValue[]).map((r) => r.cells);
const meta = { date: "", responsibles: "" };
const pdf = (values: DocValues, t = report, mode: "filled" | "blank" = "filled", images = {}) =>
  renderPdf(buildDocument(t, values, meta, { ...defaultSettings(), mode }, images), jsPDF, autoTable);

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("window", { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });
});

describe("modelos da OBR", () => {
  it("ids de modelo e de campo não se repetem", () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    for (const t of OBR_TEMPLATES) {
      const ids = allFields(t).map((f) => f.id);
      expect(new Set(ids).size, t.id).toBe(ids.length);
    }
  });

  it("o Relatório tem os cinco eixos e os 96 pontos do manual", () => {
    expect(report.sections.map((s) => s.points)).toEqual([12, 24, 24, 24, 12]);
    expect(report.requirement?.maxPages).toBe(15);
  });

  it("a OBR não mostra os modelos genéricos de rodada e estratégia, e as outras ligas não mostram os da OBR", () => {
    const obr = getTemplatesForCompetition("obr").map((t) => t.id);
    expect(obr).not.toContain("relatorio-de-rodada");
    expect(obr).not.toContain("ficha-de-estrategia");
    expect(getTemplatesForCompetition("fll").some((t) => t.track)).toBe(false);
  });

  it("a busca acha pela finalidade", () => {
    const find = (query: string) => filterTemplates(OBR_TEMPLATES, { query, category: "all", modality: "all" }).map((t) => t.id);
    expect(find("diario")).toContain("obr-relatorio-de-evolucao");
    expect(find("laser")).toContain("obr-ficha-tecnica-do-robo");
  });

  it("linhas prontas não contam como resposta e continuam na folha", () => {
    const t = getTemplate("obr-preparo-para-entrevista")!;
    const v = emptyValues(t);
    expect(progress(t, v).filled).toBe(0);
    const model = buildDocument(t, v, meta, { ...defaultSettings(), mode: "blank" });
    const table = model.sections[0].blocks.find((b) => b.kind === "table")!;
    expect(table.kind === "table" && table.rows.map((r) => r[0])).toHaveLength(7);
    (v.criterios as TableRowValue[])[0].cells.prova = "Diário de testes";
    expect(progress(t, v).filled).toBe(1);
  });

  it("todo modelo vira PDF, preenchido e em branco", () => {
    for (const t of OBR_TEMPLATES) for (const mode of ["filled", "blank"] as const) expect(pdf(emptyValues(t), t, mode).getNumberOfPages(), `${t.id} ${mode}`).toBeGreaterThan(0);
  });
});

describe("folha do Relatório", () => {
  it("é limpa: sai sem a marca do RoboStage", () => {
    const model = buildDocument(report, emptyValues(report), meta, defaultSettings());
    expect(model.clean).toBe(true);
    expect(documentToText(model)).not.toMatch(/RoboStage/i);
    expect(buildDocument(round, emptyValues(round), meta, defaultSettings()).clean).toBe(false);
  });

  it("código mantém o recuo e as fotos entram na contagem de páginas", () => {
    const v = emptyValues(report);
    v.depois = "\nvoid loop() {\n\tif (linha) {\n    seguir();\n  }\n}\n";
    const model = buildDocument(report, v, meta, defaultSettings());
    const code = model.sections[2].blocks.find((b) => b.kind === "code" && b.label === "Código novo");
    expect(code?.kind === "code" && code.text).toBe("void loop() {\n  if (linha) {\n    seguir();\n  }\n}");
    const base = pdf(v).getNumberOfPages();
    v.fotos = ["a", "b", "c", "d", "e", "f"].map((id) => ({ id, caption: `Foto ${id}`, width: 1200, height: 900 }));
    expect(pdf(v, report, "filled", Object.fromEntries(["a", "b", "c", "d", "e", "f"].map((id) => [id, PNG]))).getNumberOfPages()).toBeGreaterThan(base);
  });

  it("código muito longo quebra em páginas sem travar", () => {
    const v = emptyValues(report);
    v.antes = Array.from({ length: 400 }, (_, i) => `linha ${i} ${"x".repeat(i % 180)}`).join("\n");
    expect(pdf(v).getNumberOfPages()).toBeGreaterThan(6);
  });
});

describe("trazer do RoboStage", () => {
  const robot = ROBOT_TEMPLATES.find((t) => t.id === "tpl-resgate")!.build();

  it("robô preenche a ficha técnica, o relatório, o pôster e a calibração", () => {
    const v = mergeFill(sheet, emptyValues(sheet), robotFillFor(sheet, robot)).values;
    expect(v.nome).toBe(robot.name);
    expect(rows(v, "sensores")).toHaveLength(robot.sensors.length);
    // na ficha, sensor não se repete na tabela de componentes
    expect(rows(v, "componentes").some((c) => rows(v, "sensores").some((s) => s.sensor === c.componente))).toBe(false);
    const r = mergeFill(report, emptyValues(report), robotFillFor(report, robot));
    expect(r.filled).toContain("componentes");
    const cal = getTemplate("obr-ficha-de-calibracao")!;
    const lines = robot.sensors.filter((s) => s.kind === "line" || s.kind === "color").length;
    expect(rows(mergeFill(cal, emptyValues(cal), fromRobot(robot)).values, "leituras")).toHaveLength(lines);
  });

  it("sensor que lê linha e cor aparece uma vez, com os dois usos", () => {
    const [line] = robot.sensors;
    const both = { ...line, model: "spike-cor" };
    const r = { ...robot, sensors: [{ ...both, id: "a", kind: "line" as const }, { ...both, id: "b", kind: "color" as const }] };
    const s = rows(mergeFill(sheet, emptyValues(sheet), robotFillFor(sheet, r)).values, "sensores");
    expect(s).toHaveLength(1);
    expect(String(s[0].uso)).toMatch(/linha.*marcações/);
  });

  it("nunca troca o que a equipe escreveu sem ela pedir", () => {
    const v = { ...emptyValues(sheet), nome: "Fênix" };
    const r = mergeFill(sheet, v, robotFillFor(sheet, robot));
    expect(r.values.nome).toBe("Fênix");
    expect(r.kept).toContain("nome");
    expect(mergeFill(sheet, v, { nome: robot.name }, true).values.nome).toBe(robot.name);
  });

  it("a arena leva a mesma contagem do Criador de Arenas", () => {
    const p = sampleProject();
    const n = arenaHazards(p);
    const points = HAZARD_DEFS.reduce((s, h) => s + n[h.key] * h.points, 0);
    const score = analyzePath(p).score.filter((l) => !/partida|chegada/i.test(l.label)).reduce((s, l) => s + l.points, 0);
    expect(points).toBe(score);
  });

  it("a rodada do Pontuador chega com os mesmos pontos, e a arena completa a tabela depois", () => {
    const r = { ...emptyRound("nacional"), hazards: { ...emptyRound().hazards, gaps: 2 }, checkpoints: [{ tiles: 6, attempt: 2 }], chegada: true, falhas: 1, vivasVerde: 2, tempo: 251 };
    const v = filledDraft(round, "x", fromRound(r)).values;
    expect(v.pontos).toBe(String(breakdown(r).total));
    expect(v.tempo).toBe("4:11");
    expect(rows(v, "checkpoints")).toEqual([{ cp: "Checkpoint 1", ladrilhos: "6", tentativa: "2", pontos: "18" }]);
    const p = sampleProject();
    const gap = rows(mergeFill(round, v, fromArena(p)).values, "perigos").find((c) => /gap/i.test(String(c.elemento)))!;
    expect(gap).toMatchObject({ superou: "2", arena: String(arenaHazards(p).gaps) });
  });

  it("falhas anotadas vão para o Relatório; as do simulador, não", () => {
    const real = filledDraft(round, "a", { rodada: "Treino 3", ocorrencias: [{ onde: "Rampa", que: "Patinou na subida", causa: "Pneu sujo", correcao: "Limpar", resolvida: true }] });
    const sim = filledDraft(round, "b", fromSimulation({ arena: sampleProject(), nacional: false, seconds: 90, points: 40, finished: false, victims: [{ kind: "alive", zone: "red" }], failures: [{ where: "Tablado 1", reason: "Saiu do trajeto" }] }));
    expect(sim.values.rodada).toBe(SIMULATED);
    expect(sim.values.vivas).toBe("0");
    const fill = fromDocs(report, [real, sim].map((draft) => ({ template: round, draft })));
    expect(fill.problemas).toEqual([{ problema: "Patinou na subida (Rampa)", causa: "Pneu sujo", solucao: "Limpar", resultado: "Resolvida" }]);
  });

  it("simulados da Teórica entram no plano de estudos", () => {
    const t = getTemplate("obr-plano-de-estudos")!;
    const v = mergeFill(t, emptyValues(t), fromTheory([{ nivel: 3, modo: "simulado", acertos: 11, total: 15, pct: 73, data: "2026-12-20T10:00:00.000Z" }])).values;
    expect(v.nivel).toBe("Nível 3");
    expect(rows(v, "resultados")[0]).toMatchObject({ data: "2026-12-20", acertos: "11", total: "15" });
    expect(fromTheory([])).toEqual({});
  });
});

describe("Simulador e QuickDoc", () => {
  const robot = ROBOT_TEMPLATES[0].build();
  const note: RoundNote = { at: "2027-01-01T12:00:00.000Z", arena: "Maratona", robot: robot.name, mode: "cpp", conditions: "Ideal", points: 210, failures: 0, seconds: 75, finished: true, why: null };
  const parcel = (rounds = [note], code = "void setup() { robo.repetirTarefa(seguir_linha); }"): SimParcel => ({ robot, program: { robot: robot.name, blocks: false, code, tasks: taskNames(code), rounds }, round: null });
  const draftOf = (id: string) => listDrafts().find((d) => d.draft.id === id)!.draft.values;

  it("o diário nasce com código, tarefas e rodadas", () => {
    const v = draftOf(sendFromSim("diary", parcel(), null)!.id);
    expect(v.codigo).toContain("repetirTarefa");
    expect(rows(v, "tarefas")[0].nome).toBe("seguir linha");
    expect(rows(v, "testes")).toMatchObject([{ quando: "01/01", pontos: "210", tempo: "1:15", obs: "Chegou sem falhas" }]);
  });
  it("completar o diário acrescenta só as rodadas novas e não troca o código sem pedir", () => {
    const { id } = sendFromSim("diary", parcel(), null)!;
    const more = parcel([{ ...note, points: 90, failures: 2, why: "Perdeu a linha" }, note], "void loop() {}");
    const sent = sendFromSim("diary", more, id)!;
    expect(rows(draftOf(id), "testes").map((r) => r.pontos)).toEqual(["210", "90"]);
    expect(sent.kept).toContain("Código");
    expect(draftOf(id).codigo).toContain("repetirTarefa");
    sendFromSim("diary", more, id, undefined, true);
    expect(draftOf(id).codigo).toBe("void loop() {}");
    expect(rows(draftOf(id), "testes")).toHaveLength(2);
  });
  it("no Relatório, o código entra como novo e as tarefas como algoritmos", () => {
    const v = mergeFill(report, emptyValues(report), fromProgram(parcel().program)).values;
    expect(v.depois).toContain("repetirTarefa");
    expect(v.antes).toBe("");
    expect(rows(v, "algoritmos")[0].nome).toBe("seguir linha");
  });
  it("sem rodada terminada não há registro, e documento apagado não é recriado", () => {
    expect(sendFromSim("round", parcel(), null)).toBeNull();
    expect(sendFromSim("diary", parcel(), "sumiu")).toBeNull();
  });
  it("código longo não é cortado ao reabrir", () => {
    const code = "// linha\n".repeat(1500);
    expect((draftOf(sendFromSim("diary", parcel([], code), null)!.id).codigo as string).length).toBe(code.length);
  });
  it("rodadas guardadas com lixo não entram", () => {
    expect(sanitizeRounds([note, null, { at: "x" }, { ...note, points: "9", mode: "z" }])).toMatchObject([note, { points: 0, mode: "blocks" }]);
  });
});

describe("vários documentos por modelo", () => {
  it("o rascunho antigo continua valendo e o segundo ganha id próprio", () => {
    store.set(QUICKDOC_KEYS.drafts, JSON.stringify({ "ata-de-reuniao": { templateId: "ata-de-reuniao", values: {}, meta: {}, updatedAt: "2026-12-01T00:00:00.000Z" } }));
    expect(listDrafts()[0].draft.id).toBe("ata-de-reuniao");
    expect(freeDocId(round.id)).toBe(round.id);
    writeDraft(newDraft(round));
    const second = newDraft(round, freeDocId(round.id));
    expect(second.id).not.toBe(round.id);
    writeDraft(second);
    expect(docQuery(second)).toBe(`?modelo=${round.id}&doc=${encodeURIComponent(second.id)}`);
    expect(listDrafts()).toHaveLength(3);
    removeDraft(round.id);
    expect(listDrafts().map((d) => d.draft.id)).toContain(second.id);
  });

  it("o nome na lista vem da primeira resposta", () => {
    expect(docName(round, { ...emptyValues(round), rodada: "Rodada 2" })).toBe("Registro de rodada · Rodada 2");
    expect(docName(round, emptyValues(round))).toBe("Registro de rodada");
  });

  it("a cópia editável vai e volta com as fotos, e recusa arquivo estranho", () => {
    const d = newDraft(report);
    d.values.linguagem = "C++";
    d.values.fotos = [{ id: "foto1", caption: "Frente", width: 10, height: 10 }];
    const back = fromFile(toFile(report, d, { foto1: PNG }), (t) => `${t}~novo`)!;
    expect(back.draft.values.linguagem).toBe("C++");
    const [img] = back.draft.values.fotos as { id: string; caption: string }[];
    expect(img.caption).toBe("Frente");
    expect(img.id).not.toBe("foto1");
    expect(back.images[img.id]).toBe(PNG);
    expect(fromFile("{}", (t) => t)).toBeNull();
    expect(fromFile("não é json", (t) => t)).toBeNull();
    const evil = toFile(report, d, { foto1: "data:image/svg+xml;base64,AAAA" });
    expect(fromFile(evil, (t) => t)!.draft.values.fotos).toEqual([]);
  });

  it("valor salvo com tipo errado volta ao vazio", () => {
    const v = readValues(report, { fotos: "x", problemas: 3, linguagem: { a: 1 } });
    for (const f of allFields(report).filter((x) => ["fotos", "problemas", "linguagem"].includes(x.id))) expect(isFieldEmpty(f, v[f.id])).toBe(true);
  });
});
