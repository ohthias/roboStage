import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { readFileSync } from "node:fs";
import { db } from "@/db/client";
import { documents, exams, quickscoutRateLimits, teachingDocs, teachingTrails } from "@/db/schema";
import { GET as liveRoute } from "@/app/api/aula/[slug]/ao-vivo/route";
import { checkLesson, markTeachingDoc, publishLesson, unpublishLesson } from "@/features/ensino/actions/lessons";
import { changeTeachingKind, deleteTrail, orderTrail, organizeLessons, pairLessons, publishTrail, saveTrail, searchPages, saveLook, setLiveStep, unmarkTeachingDoc } from "@/features/ensino/actions/organize";
import { lessonState, planState } from "@/features/ensino/lib/build-lesson";
import { parseClassEntry } from "@/features/ensino/lib/entry";
import { getPresentation, getPublicLesson, getPublicTrail, listTeachingDocs, listTrails, liveStep } from "@/features/ensino/lib/lessons.server";
import { draftIssues, fitTo, MAX_MOMENTS, MOMENTS, readDraft, READY_LESSONS, totalMinutes } from "@/features/ensino/lib/moments";
import { agenda, applyFilter, makeGroups, NO_FILTER, parseRoster, type Shelf } from "@/features/ensino/lib/organize";
import { leftOf, mmss, presentReducer, readState, type PresentState } from "@/features/ensino/lib/presentation";
import { parseProgress, partKey } from "@/features/ensino/lib/progress";
import { liveNow, LIVE_TIMEOUT_MS, splitSections, splitTitle } from "@/features/ensino/lib/sections";
import { requiresAuth } from "@/features/leagues/shared/lib/routes";
import { DEFAULT_LOOK } from "@/features/ensino/lib/slides";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { qrMatrix } from "@/lib/qr";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam } from "./helpers/db";
import { persona } from "./helpers/exams";

const heading = (text: string, tag = "h2") => ({ type: "heading", tag, children: [{ type: "text", text, format: 0 }] });
const para = (text: string) => ({ type: "paragraph", children: [{ type: "text", text, format: 0 }] });
const state = (...children: unknown[]) => ({ root: { type: "root", children } });

describe("partes da aula", () => {
  it("o tempo sai do título", () => {
    expect(splitTitle("Prática (20 min)")).toEqual({ title: "Prática", minutes: 20 });
    expect(splitTitle("Prática, 5 minutos")).toEqual({ title: "Prática", minutes: 5 });
    expect(splitTitle("Prática - 10min.")).toEqual({ title: "Prática", minutes: 10 });
    for (const t of ["Os 7 minerais", "10 min", "Terminal 3", "Andar 1 metro"]) expect(splitTitle(t)).toEqual({ title: t, minutes: null });
  });
  it("cada título grande abre uma; o que vem antes é a abertura", () => {
    const s = splitSections(state(para(""), para("Oi"), heading("A (5 min)"), para("a"), heading("Sub", "h3"), para(""), heading("  "), heading("B", "h1")));
    expect(s.map((x) => [x.title, x.minutes, x.nodes.length])).toEqual([["Abertura", null, 1], ["A", 5, 4], ["B", null, 0]]);
    expect(splitSections(null)).toEqual([]);
  });
  it("ao vivo vence sem notícia do telão", () => {
    const now = Date.now();
    expect(liveNow(2, new Date(now - 1000), now)).toBe(2);
    expect(liveNow(0, new Date(now - 1000), now)).toBe(0);
    expect(liveNow(2, new Date(now - LIVE_TIMEOUT_MS - 1), now)).toBeNull();
  });
});

describe("montagem", () => {
  it("toda aula pronta é boa: cabe, tem prática, fechamento e material", () => {
    for (const l of READY_LESSONS) {
      const d = readDraft({ ...l, moments: l.moments });
      expect(d.moments, l.id).toHaveLength(l.moments.length);
      expect(draftIssues(d, 60), l.id).toEqual([]);
      for (const m of l.moments) for (const k of ["title", "teacher", "students", "sheet"] as const) expect(m[k].trim(), `${l.id} ${m.title} ${k}`).not.toBe("");
    }
    expect(new Set(READY_LESSONS.map((l) => l.id)).size).toBe(READY_LESSONS.length);
  });
  it("ajusta ao tempo sem zerar ninguém", () => {
    for (const l of READY_LESSONS)
      for (const t of [30, 45, 50, 90, 180]) {
        const out = fitTo(l.moments, t);
        expect(totalMinutes(out), `${l.id} ${t}`).toBe(Math.max(l.moments.length * 5, t));
        expect(Math.min(...out.map((m) => m.minutes))).toBeGreaterThanOrEqual(5);
      }
    expect(fitTo([], 50)).toEqual([]);
  });
  it("lê o rascunho do navegador com lixo dentro", () => {
    const d = readDraft({ title: 3, date: "ontem", moments: [null, { kind: "x", minutes: "a", challenge: "nada", materials: "z" }, ...Array(30).fill({ kind: "jogo", minutes: 9999 })] });
    expect(d).toMatchObject({ title: "", date: "" });
    expect(d.moments).toHaveLength(MAX_MOMENTS);
    expect(d.moments[0]).toMatchObject({ kind: "pratica", minutes: 10, materials: [] });
    expect(d.moments[1].minutes).toBe(240);
    expect(readDraft(null).moments).toEqual([]);
  });
  it("vira plano com etapas e aula com o tempo de cada parte", () => {
    const l = READY_LESSONS.find((x) => x.id === "seguir-linha")!;
    const d = readDraft({ ...l, className: "7º B", date: "2027-03-10" });
    const sections = splitSections(lessonState(d));
    expect(sections.slice(1).map((s) => [s.title, s.minutes])).toEqual(l.moments.map((m) => [m.title, m.minutes]));
    const text = JSON.stringify(lessonState(d));
    expect(text).toContain("/obr/simulador?arena=ex:iniciante");
    expect(text).toContain('"listType":"check"');
    // O que é do professor não vai para a aula da turma.
    expect(text).not.toContain(l.moments[0].teacher);
    const plan = JSON.stringify(planState(d));
    for (const part of [l.moments[0].teacher, "7º B", "10 de março", "Corda de 3 metros"]) expect(plan).toContain(part);
  });
  it("cobra o que falta", () => {
    const only = (kind: string, minutes: number) => readDraft({ goal: "x", moments: [{ ...MOMENTS[0], kind, minutes }] });
    expect(draftIssues(only("explicacao", 60), 50)).toHaveLength(4);
    expect(draftIssues(readDraft(null), 50)).toEqual([]);
  });
});

describe("estante e turma", () => {
  const doc = (id: string, o: Partial<Shelf> = {}): Shelf => ({ id, kind: "aula", title: id, className: null, subject: null, scheduledOn: null, taughtAt: null, trailId: null, trailOrder: 0, slug: null, changed: false, ...o });
  it("agrupa pela data, com a semana de domingo a sábado", () => {
    // 2026-12-30 é quarta.
    const docs = [doc("hoje", { scheduledOn: "2026-12-30" }), doc("sab", { scheduledOn: "2027-01-02" }), doc("dom", { scheduledOn: "2027-01-03" }), doc("velha", { scheduledOn: "2026-12-29" }), doc("dada", { scheduledOn: "2026-12-29", taughtAt: "2026-12-29T12:00:00Z" }), doc("solta")];
    expect(agenda(docs, "2026-12-30").map((g) => [g.id, g.docs.map((d) => d.id)])).toEqual([["hoje", ["hoje"]], ["semana", ["sab"]], ["atrasadas", ["velha"]], ["depois", ["dom"]], ["sem-data", ["solta"]], ["dadas", ["dada"]]]);
  });
  it("busca sem acento, em título, turma e tema", () => {
    const docs = [doc("Força", { className: "7º B", subject: "Mecânica" }), doc("Linha", { kind: "plano" })];
    expect(applyFilter(docs, { ...NO_FILTER, query: "mecanica 7" }).map((d) => d.id)).toEqual(["Força"]);
    expect(applyFilter(docs, { ...NO_FILTER, show: "plano" }).map((d) => d.id)).toEqual(["Linha"]);
  });
  it("o tamanho pedido é o máximo do grupo", () => {
    const sizes = (n: number, size: number) => makeGroups(Array.from({ length: n }, (_, i) => `${i}`), size).map((g) => g.length);
    expect([sizes(7, 4), sizes(5, 4), sizes(3, 2), sizes(30, 4)]).toEqual([[4, 3], [3, 2], [3], [4, 4, 4, 4, 4, 4, 3, 3]]);
  });
  it("grupos não deixam ninguém sozinho nem de fora", () => {
    const names = parseRoster(" Ana\nBia, Caio;Davi\n\nAna\nEva");
    expect(names).toEqual(["Ana", "Bia", "Caio", "Davi", "Eva"]);
    for (let n = 1; n <= 40; n++)
      for (const size of [2, 3, 4, 5]) {
        const list = Array.from({ length: n }, (_, i) => `a${i}`);
        const groups = makeGroups(list, size);
        expect(groups.flat().sort()).toEqual(list.sort());
        if (n > 1) expect(Math.min(...groups.map((g) => g.length)), `${n}/${size}`).toBeGreaterThan(1);
      }
  });
});

describe("apresentação", () => {
  const s0: PresentState = { step: 0, page: 0, beat: 0, clock: { left: 60, endsAt: null } };
  it("o relógio anda, pausa, soma e zera", () => {
    const run = presentReducer(s0, { type: "start", now: 1000 });
    expect(leftOf(run.clock, 31_000)).toBe(30);
    const more = presentReducer(run, { type: "add", seconds: 60, now: 31_000 });
    expect(leftOf(more.clock, 31_000)).toBe(90);
    expect(presentReducer(more, { type: "pause", now: 41_000 }).clock).toEqual({ left: 80, endsAt: null });
    expect(leftOf(run.clock, 999_999)).toBe(0);
    expect(mmss(89.2)).toBe("1:30");
  });
  it("trocar de parte prepara o tempo dela, parado", () => {
    const going = { ...s0, clock: { left: 5, endsAt: 9 } };
    expect(presentReducer(going, { type: "go", to: { step: 2, page: 0, beat: 0 }, minutes: 20 })).toEqual({ step: 2, page: 0, beat: 0, clock: { left: 1200, endsAt: null } });
    // Outro slide da mesma parte: o tempo continua correndo.
    expect(presentReducer(going, { type: "go", to: { step: 0, page: 1, beat: 0 }, minutes: 20 })).toEqual({ step: 0, page: 1, beat: 0, clock: going.clock });
  });
  it("a outra janela só manda estado conhecido", () => {
    const ok = { step: 1, page: 2, beat: 0, clock: { left: 3, endsAt: null } };
    expect(readState(ok, 2)).toEqual(ok);
    for (const bad of [null, "x", { ...ok, step: 5 }, { step: 0 }, { ...ok, step: 0.5 }, { ...ok, page: -1 }, { ...ok, beat: "1" }]) expect(readState(bad, 2)).toBeNull();
  });
  it("andamento do aluno aguenta lixo e título repetido", () => {
    expect(parseProgress("{quebrado")).toEqual({ done: [], checks: [], finished: false });
    expect(parseProgress('{"done":[1,"A"],"finished":"sim"}')).toEqual({ done: ["A"], checks: [], finished: false });
    expect(["A", "B", "A"].map((t, i, all) => partKey(t, i, all))).toEqual(["A", "B", "A#2"]);
  });
  it("QR code tem o tamanho da versão e recusa texto enorme", () => {
    expect(qrMatrix("https://robostage.com.br/aula/AbCdEf123456_-xy")).toHaveLength(33);
    expect(() => qrMatrix("x".repeat(107))).toThrow(/grande/);
  });
  it("o link da trilha é reconhecido e o telão pede login", () => {
    expect(parseClassEntry("Oi turma https://x.com/aula/trilha/AbCdEf123456_-xy !")).toEqual({ kind: "aula", href: "/aula/trilha/AbCdEf123456_-xy" });
    expect(requiresAuth("/apresentar/x")).toBe(true);
    expect(requiresAuth("/api/aula/x/ao-vivo")).toBe(false);
  });
});

describe("no servidor", () => {
  beforeAll(async () => {
    await applySchema();
    await persona("aula-a", "professor");
    await persona("aula-b", "professor");
  });
  beforeEach(async () => {
    await db.delete(quickscoutRateLimits);
    actAs("aula-a");
  });
  const page = async (title: string, content: unknown = state(heading("Um (5 min)"), para("a"), heading("Dois"), para("b")), userId = "aula-a") => (await db.insert(documents).values({ userId, title, content, createdBy: userId, updatedAt: new Date(Date.now() - 5000) } as never).returning())[0].id;
  const lesson = async (title: string, kind: "aula" | "plano" = "aula", content?: unknown) => {
    const id = await page(title, content);
    await call(markTeachingDoc(id, kind));
    return id;
  };
  const shelf = async (id: string) => (await listTeachingDocs(await resolveStagebookScope())).find((d) => d.id === id);

  it("organiza uma ou várias, sem tocar no que não veio", async () => {
    const [a, b] = [await lesson("A"), await lesson("B")];
    await call(organizeLessons([a, b], { className: " 7º B ", scheduledOn: "2027-02-01" }));
    await call(organizeLessons([a], { subject: "Sensores", minutes: 50, taught: true }));
    expect(await shelf(a)).toMatchObject({ className: "7º B", subject: "Sensores", scheduledOn: "2027-02-01", minutes: 50, taughtAt: expect.any(String) });
    expect(await shelf(b)).toMatchObject({ className: "7º B", subject: null, taughtAt: null });
    await expect(call(organizeLessons([a], { scheduledOn: "2027-02-30" }))).rejects.toThrow(/Data/);
    await expect(call(organizeLessons([a], { minutes: 0 }))).rejects.toThrow(/duração/);
    await expect(call(organizeLessons([], {}))).rejects.toThrow(/Escolha/);
  });

  it("trilha: ordem, publicação só com as aulas no ar, e excluir solta as aulas", async () => {
    const [a, b, plan] = [await lesson("T1"), await lesson("T2"), await lesson("TP", "plano")];
    const { id } = await call(saveTrail(null, { title: "Sensores", description: "Do zero" }));
    await call(organizeLessons([a, b, plan], { trailId: id }));
    await call(orderTrail(id, [b, a, plan]));
    // Pôr de novo quem já está não muda o lugar.
    await call(organizeLessons([b], { trailId: id }));
    await call(publishLesson(a));
    const { slug } = await call(publishTrail(id, true));
    expect((await getPublicTrail(slug!))!.lessons.map((l) => l.title)).toEqual(["T1"]);
    await call(publishLesson(b));
    expect((await getPublicTrail(slug!))!.lessons.map((l) => l.title)).toEqual(["T2", "T1"]);
    await expect(call(orderTrail(id, [a, await lesson("fora")]))).rejects.toThrow(/mudou/);
    await call(publishTrail(id, false));
    expect(await getPublicTrail(slug!)).toBeNull();
    await call(deleteTrail(id));
    expect(await shelf(a)).toMatchObject({ trailId: null, title: "T1" });
  });

  it("aula no ar não vira plano nem sai de Ensino sem aviso", async () => {
    const a = await lesson("K");
    await call(publishLesson(a));
    await expect(call(changeTeachingKind(a, "plano"))).rejects.toThrow(/Tire a aula do ar/);
    await expect(call(unmarkTeachingDoc(a))).rejects.toThrow(/Tire a aula do ar/);
    await call(unpublishLesson(a));
    await call(changeTeachingKind(a, "plano"));
    expect((await shelf(a))?.kind).toBe("plano");
    await call(unmarkTeachingDoc(a));
    expect(await shelf(a)).toBeUndefined();
    expect((await db.select().from(documents).where(eq(documents.id, a)))[0].deletedAt).toBeNull();
    expect((await call(searchPages("K"))).map((p) => p.id)).toContain(a);
  });

  it("par troca sem deixar ponta solta", async () => {
    const [plan, one, two] = [await lesson("P", "plano"), await lesson("L1"), await lesson("L2")];
    await call(pairLessons(plan, one));
    await call(pairLessons(plan, two));
    expect([(await shelf(plan))?.pairId, (await shelf(one))?.pairId, (await shelf(two))?.pairId]).toEqual([two, null, plan]);
    await expect(call(pairLessons(one, two))).rejects.toThrow(/plano a uma aula/);
  });

  it("telão mostra a aula limpa, com o plano ligado só para o professor", async () => {
    const plan = await lesson("Meu roteiro", "plano", state(para("Pergunte ao fundo da sala")));
    const id = await lesson("Telão", "aula", state(heading("Um (5 min)"), para("oi"), { type: "stagebook-embed", embedKind: "kanban-card", refId: "x", label: "Tarefa interna" }));
    await call(pairLessons(plan, id));
    const p = (await getPresentation(await resolveStagebookScope(), id))!;
    expect(p.sections).toMatchObject([{ title: "Um", minutes: 5, slides: [{ auto: "frase" }] }]);
    expect(JSON.stringify(p.sections)).not.toContain("Tarefa interna");
    expect(p.plan?.html).toContain("Pergunte ao fundo");
    expect(await getPresentation(await resolveStagebookScope(), plan)).toBeNull();
    const { slug } = await call(publishLesson(id));
    expect(JSON.stringify(await getPublicLesson(slug))).not.toContain("Pergunte ao fundo");
  });

  it("o visual fica na aula, sem mexer no texto nem na página no ar", async () => {
    const id = await lesson("Visual");
    await call(publishLesson(id));
    await call(saveLook(id, { theme: "quadro", big: true, cover: false, reveal: true, layouts: { "Um/0": "pergunta", x: "inventado" }, extra: "<script>" } as never));
    const p = (await getPresentation(await resolveStagebookScope(), id))!;
    expect(p.look).toEqual({ theme: "quadro", big: true, cover: false, reveal: true, layouts: { "Um/0": "pergunta" } });
    expect(p.changed).toBe(false);
  });

  it("ao vivo: só publicada e sem mudança pendente; tirar do ar encerra", async () => {
    const id = await lesson("Viva");
    await expect(call(setLiveStep(id, 0))).rejects.toThrow(/Publique a aula/);
    const { slug } = await call(publishLesson(id));
    await call(setLiveStep(id, 1));
    const res = await liveRoute(new Request("http://x"), { params: Promise.resolve({ slug }) });
    expect(await res.json()).toEqual({ step: 1 });
    expect(res.headers.get("cache-control")).toContain("s-maxage=3");
    await db.update(documents).set({ updatedAt: new Date(Date.now() + 5000) }).where(eq(documents.id, id));
    await expect(call(setLiveStep(id, 0))).rejects.toThrow(/mudou depois de publicada/);
    // Encerrar funciona mesmo com mudança pendente.
    await call(setLiveStep(id, null));
    expect(await liveStep(slug)).toBeNull();
    expect(await liveStep("../../etc")).toBeNull();
  });

  it("publicar avisa o que fica de fora e só mostra a prova se pedirem", async () => {
    const exam = async (title: string, over: object) => (await db.insert(exams).values({ userId: "aula-a", createdBy: "aula-a", title, status: "open", ...over } as never).returning())[0].id;
    const open = await exam("Prova aberta", { code: "ABC234" });
    const closed = await exam("Prova fechada", { status: "closed" });
    const other = await exam("De outro", { userId: "aula-b", createdBy: "aula-b", code: "XYZ234" });
    const embed = (id: string) => ({ type: "stagebook-embed", embedKind: "engrena-block", refId: `exam:${id}`, label: "Prova" });
    const id = await lesson("Com prova", "aula", state(embed(open), embed(closed), embed(other), { type: "synced-block", syncId: "s" }));
    expect(await call(checkLesson(id))).toEqual({ removed: ["Bloco sincronizado", "Prova “Prova fechada” (sem código aberto)"], exams: [{ title: "Prova aberta", code: "ABC-234" }] });
    const { slug } = await call(publishLesson(id));
    expect((await getPublicLesson(slug))!.html).not.toMatch(/ABC|XYZ/);
    await call(publishLesson(id, true));
    const { html } = (await getPublicLesson(slug))!;
    expect(html).toContain('href="/prova/ABC-234"');
    expect(html).not.toContain("XYZ");
  });

  it("outra pessoa não vê nem mexe; competidor da equipe também não", async () => {
    const id = await lesson("Minha");
    const trail = (await call(saveTrail(null, { title: "Minha trilha" }))).id;
    actAs("aula-b");
    const mine = await (async () => {
      const x = await page("Dela", undefined, "aula-b");
      await call(markTeachingDoc(x, "aula"));
      return x;
    })();
    for (const attack of [organizeLessons([id], { className: "x" }), organizeLessons([mine], { trailId: trail }), changeTeachingKind(id, "plano"), unmarkTeachingDoc(id), pairLessons(id, mine), saveTrail(trail, { title: "x" }), deleteTrail(trail), orderTrail(trail, [mine]), publishTrail(trail, true), setLiveStep(id, 0), checkLesson(id), saveLook(id, DEFAULT_LOOK)]) await expect(call(attack as never)).rejects.toThrow(/não encontrad/);
    expect(await getPresentation(await resolveStagebookScope(), id)).toBeNull();
    expect((await listTrails(await resolveStagebookScope())).map((t) => t.id)).not.toContain(trail);
    expect((await db.select().from(teachingTrails).where(eq(teachingTrails.id, trail)))[0].title).toBe("Minha trilha");
    expect((await db.select().from(teachingDocs).where(eq(teachingDocs.documentId, id)))[0].className).toBeNull();

    const team = await createTeam("Equipe das aulas", [{ userId: "aula-a", role: "mentor" }, { userId: "aula-c", role: "competidor" }]);
    actAs("aula-c", team);
    await expect(call(saveTrail(null, { title: "x" }))).rejects.toThrow(/técnicos e mentores/);
  });
});

it("a migração cria o que o schema pede", () => {
  const sql = readFileSync("drizzle/0031_aulas_organizadas.sql", "utf8") + readFileSync("drizzle/0032_visual_da_aula.sql", "utf8");
  for (const c of ["class_name", "subject", "minutes", "scheduled_on", "taught_at", "trail_id", "trail_order", "pair_id", "live_step", "live_at", "look"]) expect(sql).toContain(`"${c}"`);
});
