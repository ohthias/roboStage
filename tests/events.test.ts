import { and, eq } from "drizzle-orm";
import { existsSync, readFileSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { calendarEvents, notifications } from "@/db/schema";
import { leagues, userLeagueInterests } from "@/db/schema/leagues";
import { GET as ics } from "@/app/(public)/eventos/ics/[slug]/route";
import { GET as cron } from "@/app/api/cron/eventos/route";
import { addNectaEvent, getNectaChange, listCalendarSpaces, resolveNectaChange } from "@/features/events/actions";
import { leagueEventsInRange, notifyEventChanges } from "@/features/events/lib/calendar.server";
import {
  EVENT_COLUMNS, addDays, brasiliaToday, changesBetween, closingSoon, dateLabel, filterEvents, jsonLdText, leaguesOf, monthGrid, onDay, readFilters, shiftMonth, snapshotOf, timeLabel, toEvent, toIcs, toInstants, toJsonLd, upcoming, writeFilters, type NectaEvent,
} from "@/features/events/lib/event-core";
import { getEvents } from "@/features/events/lib/events.server";
import { listEventsInRange } from "@/features/stagebook/calendar/actions";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

const SITE = "https://www.robostage.com.br";
const day = (n: number) => addDays(brasiliaToday(), n);
const row = (slug: string, x: Record<string, unknown> = {}) => ({
  slug, title: `Evento ${slug}`, description: "Resumo", date: "2020-01-01", category: "Eventos", author: null, cover_url: null, tags: [], featured: false, draft: false,
  event_start: day(10), event_start_time: "09:00:00", event_end: null, event_end_time: "17:00:00", event_all_day: false, event_league: "OBR", event_modality: "Resgate", event_type: "etapa", event_stage: "Regional",
  event_format: "presencial", event_city: "Goiânia", event_uf: "GO", event_venue: "SESI", event_url: "https://obr.example/etapa", event_registration_deadline: day(3), event_status: "confirmado", ...x,
});
const ev = (slug: string, x: Record<string, unknown> = {}) => toEvent({ slug, title: `Evento ${slug}` }, row(slug, x) as never)!;

describe("regras dos eventos", () => {
  it("sem data de início válida não é evento, e nada é deduzido do texto", () => {
    for (const bad of [null, "", "12/04/2027", "2027-02-30", "amanhã"]) expect(toEvent({ slug: "a", title: "Etapa em 12 de abril" }, { event_start: bad })).toBeNull();
    expect(toEvent({ slug: "a", title: "x" }, { event_start: "2027-04-12" })).toMatchObject({ start: "2027-04-12", end: "2027-04-12", allDay: true, timeUnknown: true, status: "a_confirmar", type: "outro", league: null, url: null });
  });
  it("limpa o que veio errado do editor", () => {
    expect(ev("a", { event_end: "2000-01-01", event_uf: "go", event_league: "obr", event_url: "javascript:alert(1)", event_format: "x", event_end_time: "08:00" })).toMatchObject({ end: day(10), uf: "GO", league: "OBR", url: null, format: null, endTime: null });
    expect(ev("a", { event_league: "VEX" }).league).toBe("Outra");
    expect(ev("a", { event_all_day: true })).toMatchObject({ allDay: true, timeUnknown: false, startTime: null });
  });
  it("datas em português, um ou vários dias, no fuso de Brasília", () => {
    expect(dateLabel({ start: "2027-04-12", end: "2027-04-12" })).toBe("12 de abril de 2027");
    expect(dateLabel({ start: "2027-04-12", end: "2027-04-14" })).toBe("12 a 14 de abril de 2027");
    expect(dateLabel({ start: "2027-04-30", end: "2027-05-02" })).toBe("30 de abril a 2 de maio de 2027");
    expect(dateLabel({ start: "2027-12-30", end: "2028-01-02" })).toBe("30 de dezembro de 2027 a 2 de janeiro de 2028");
    expect(brasiliaToday(new Date("2027-04-12T02:30:00Z"))).toBe("2027-04-11");
    expect(timeLabel(ev("a"))).toBe("09:00 às 17:00, horário de Brasília");
    expect(timeLabel(ev("a", { event_start_time: null }))).toBe("Horário a confirmar");
    expect(toInstants(ev("a", { event_start: "2027-04-12", event_end: "2027-04-14" }))).toEqual({ startAt: new Date("2027-04-12T12:00:00Z"), endAt: new Date("2027-04-14T20:00:00Z") });
    // dia inteiro cai no mesmo dia em Brasília e em UTC (o calendário do painel agrupa por UTC)
    const all = toInstants(ev("a", { event_all_day: true, event_start: "2027-04-12", event_end: "2027-04-14" }));
    expect([all.startAt, all.endAt!].map((d) => d.toISOString().slice(0, 10))).toEqual(["2027-04-12", "2027-04-14"]);
  });
  it("filtros vão e voltam pela URL e ignoram valor inválido", () => {
    const p = new URLSearchParams("liga=OBR&tipo=etapa&uf=GO&formato=online&busca=goi%C3%A2nia&ver=mes&mes=2027-04");
    const f = readFilters(p);
    expect(new URLSearchParams(writeFilters(f)).toString().split("&").sort()).toEqual(p.toString().split("&").sort());
    expect(writeFilters(readFilters(new URLSearchParams("liga=<x>&mes=2027-13&ver=nada")))).toBe("");
    const list = [ev("a"), ev("b", { event_league: "FLL", event_uf: "SP", event_city: "São Paulo", event_format: "hibrido" })];
    const by = (x: object) => filterEvents(list, { ...readFilters(new URLSearchParams()), ...x }).map((e) => e.slug);
    expect(by({ q: "sao paulo fll" })).toEqual(["b"]);
    expect(by({ league: "OBR" })).toEqual(["a"]);
    expect(by({ format: "online" })).toEqual(["b"]);
    expect(by({ format: "presencial" })).toEqual(["a", "b"]);
    expect(by({ uf: "GO", type: "festival" })).toEqual([]);
  });
  it("próximos e inscrições terminando", () => {
    const today = brasiliaToday();
    const list = [ev("passou", { event_start: day(-3) }), ev("agora", { event_start: day(-1), event_end: day(1) }), ev("longe", { event_registration_deadline: day(60) }), ev("fechou", { event_registration_deadline: day(-1) }), ev("cancelado", { event_status: "cancelado" }), ev("hoje", { event_registration_deadline: today })];
    expect(upcoming(list, today).map((e) => e.slug)).not.toContain("passou");
    expect(upcoming(list, today)[0].slug).toBe("agora");
    expect(closingSoon(list, today).map((e) => e.slug)).toEqual(["hoje", "agora"]);
  });
  it("grade do mês começa no domingo e cobre evento de vários dias", () => {
    const g = monthGrid("2027-02");
    expect(g[0][0]).toBe("2027-01-31");
    expect(g.flat()).toContain("2027-02-28");
    expect(monthGrid("2027-05").at(-1)!.some((d) => d === "2027-05-31")).toBe(true);
    expect([shiftMonth("2027-12", 1), shiftMonth("2027-01", -1)]).toEqual(["2028-01", "2026-12"]);
    const e = ev("a", { event_start: "2027-04-30", event_end: "2027-05-02" });
    expect(["2027-04-29", "2027-04-30", "2027-05-02", "2027-05-03"].map((d) => onDay(e, d))).toEqual([false, true, true, false]);
  });
  it("só data, situação e lugar contam como mudança", () => {
    const a = snapshotOf(ev("a", { event_start: "2027-04-12" }));
    expect(changesBetween(a, snapshotOf(ev("a", { event_start: "2027-04-12", event_stage: "Outra" })))).toEqual([]);
    expect(changesBetween(a, snapshotOf(ev("a", { event_start: "2027-04-19", event_venue: "IFG" })))).toEqual(["Data: de 12 de abril de 2027 para 19 de abril de 2027.", "Local: IFG · Goiânia, GO."]);
    expect(changesBetween(a, snapshotOf(ev("a", { event_start: "2027-04-12", event_status: "cancelado" })))).toEqual(["O evento foi cancelado."]);
  });
  it(".ics válido: linhas até 75 bytes, escape, dia inteiro com fim exclusivo", () => {
    const e = { ...ev("a", { event_all_day: true, event_start: "2027-04-12", event_end: "2027-04-14" }), title: "Etapa; Goiânia, GO — ação e emoção na robótica educacional do Centro-Oeste brasileiro" } as NectaEvent;
    const text = toIcs(e, SITE, new Date("2027-01-01T00:00:00Z"));
    for (const l of text.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    const flat = text.replace(/\r\n /g, "");
    expect(flat).toContain("DTSTART;VALUE=DATE:20270412\r\nDTEND;VALUE=DATE:20270415");
    expect(flat).toContain("SUMMARY:Etapa\\; Goiânia\\, GO — ação");
    expect(flat).toContain(`URL:${SITE}/news/a`);
    expect(toIcs(ev("a", { event_start: "2027-04-12" }), SITE)).toContain("DTSTART:20270412T120000Z\r\nDTEND:20270412T200000Z");
    expect(toIcs(ev("a", { event_status: "cancelado" }), SITE)).toContain("STATUS:CANCELLED");
  });
  it("dados estruturados de evento, sem fechar a tag por engano", () => {
    const e = { ...ev("a", { event_status: "adiado", event_format: "online" }), title: "</script><script>x" };
    expect(toJsonLd(e, SITE)).toMatchObject({ "@type": "Event", eventStatus: "https://schema.org/EventPostponed", eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode", location: { "@type": "VirtualLocation" }, startDate: `${day(10)}T09:00:00-03:00` });
    expect(jsonLdText(toJsonLd(e, SITE))).not.toContain("<");
  });
  it("ligas da conta viram ligas do evento", () => {
    expect(leaguesOf(["OBR Resgate Olimpíada", " FLL  FIRST® LEGO® League"])).toEqual(["FLL", "OBR"]);
  });
  it("a proposta para o NECTA tem todas as colunas que o site lê, e não foi para as migrações", () => {
    const sql = readFileSync("docs/necta/proposta-eventos.sql", "utf8");
    for (const c of EVENT_COLUMNS.split(",")) expect(sql).toMatch(new RegExp(`ADD COLUMN IF NOT EXISTS ${c} `));
    expect(existsSync("drizzle/proposta-eventos.sql")).toBe(false);
  });
});

/* ----------------------------------------------------------- NECTA e painel */

let rows: ReturnType<typeof row>[] = [];
let mode: "ok" | "error" | "columns" | "down" = "ok";
beforeAll(async () => {
  await applySchema();
  await createUser("eva");
  await createUser("leo");
  vi.stubEnv("NEWS_SUPABASE_URL", "https://necta.example");
  vi.stubEnv("NEWS_SUPABASE_ANON_KEY", "k");
  vi.stubEnv("CRON_SECRET", "s3");
  vi.spyOn(console, "error").mockImplementation((...a) => { if (!String(a[0]).startsWith("[news]")) process.stderr.write(a.join(" ") + "\n"); });
  vi.stubGlobal("fetch", async (url: string) => {
    if (mode === "down") throw new Error("fora do ar");
    if (mode === "error") return new Response("erro", { status: 500 });
    if (mode === "columns") return new Response('{"code":"42703","message":"column news.event_start does not exist"}', { status: 400 });
    expect(url).toContain("draft=eq.false");
    return Response.json(rows);
  });
});
beforeEach(() => {
  mode = "ok";
  rows = [row("etapa-go")];
});

describe("NECTA como fonte única", () => {
  it("só publicação do tipo Evento com data entra", async () => {
    rows = [row("etapa-go"), row("noticia", { category: "Notícia" }), row("sem-data", { event_start: null })];
    expect((await getEvents()).events.map((e) => e.slug)).toEqual(["etapa-go"]);
  });
  it("falha e coluna ausente não viram lista vazia silenciosa", async () => {
    for (const m of ["error", "columns", "down"] as const) {
      mode = m;
      expect(await getEvents()).toEqual({ state: m === "down" ? "error" : m, events: [] });
    }
  });
  it("arquivo .ics pela rota", async () => {
    const res = await ics(new Request("http://x"), { params: Promise.resolve({ slug: "etapa-go" }) });
    expect(res.headers.get("content-type")).toContain("text/calendar");
    expect(await res.text()).toContain("BEGIN:VEVENT");
    expect((await ics(new Request("http://x"), { params: Promise.resolve({ slug: "nao" }) })).status).toBe(404);
  });
});

describe("no calendário do painel", () => {
  let teamId: string;
  const mine = () => db.select().from(calendarEvents).where(eq(calendarEvents.nectaSlug, "etapa-go"));
  const notes = (u: string) => db.select().from(notifications).where(and(eq(notifications.userId, u), eq(notifications.type, "event.changed")));

  it("adiciona no pessoal ou na equipe, sem duplicar; sem login ou fora da equipe, não", async () => {
    teamId = await createTeam("Time", [{ userId: "eva", role: "competidor" }]);
    actAs(null);
    expect((await listCalendarSpaces()).ok).toBe(false);
    expect((await addNectaEvent("etapa-go", null)).ok).toBe(false);
    actAs("leo");
    await expect(call(addNectaEvent("etapa-go", teamId))).rejects.toThrow(/não é membro/);
    actAs("eva");
    expect(await call(listCalendarSpaces())).toEqual([{ id: teamId, name: "Time" }]);
    const both = await Promise.all([addNectaEvent("etapa-go", teamId), addNectaEvent("etapa-go", teamId)]);
    expect(both.map((r) => r.ok && r.data.added).sort()).toEqual([false, true]);
    expect((await call(addNectaEvent("etapa-go", null))).added).toBe(true);
    expect(await mine()).toHaveLength(2);
    expect((await mine()).find((e) => e.teamId)).toMatchObject({ userId: null, type: "competicao", location: "SESI · Goiânia, GO", createdBy: "eva" });
    actAs("eva", teamId);
    expect(await listEventsInRange(new Date(), new Date(Date.now() + 20 * 86_400_000))).toHaveLength(1);
    rows = [row("etapa-go", { event_status: "cancelado" })];
    await expect(call(addNectaEvent("etapa-go", null))).rejects.toThrow(/cancelado/);
    await expect(call(addNectaEvent("nada", null))).rejects.toThrow(/não está mais/);
  });

  it("mudou no NECTA: avisa uma vez, não mexe no compromisso e espera a decisão", async () => {
    const before = (await mine()).map((e) => e.startAt.getTime());
    expect(await notifyEventChanges()).toEqual({ checked: 2, notified: 0 });
    rows = [row("etapa-go", { event_start: day(17) })];
    expect((await notifyEventChanges()).notified).toBe(2);
    expect((await notifyEventChanges()).notified).toBe(0);
    expect(await notes("eva")).toHaveLength(2);
    expect((await notes("eva"))[0].message).toMatch(/Data: de .* para .*até você confirmar/);
    expect((await mine()).map((e) => e.startAt.getTime())).toEqual(before);

    const team = (await mine()).find((e) => e.teamId)!;
    const own = (await mine()).find((e) => e.userId)!;
    actAs("leo");
    expect(await call(getNectaChange(team.id))).toBeNull();
    await call(resolveNectaChange(team.id, true));
    expect((await mine()).find((e) => e.teamId)!.startAt).toEqual(team.startAt);

    actAs("eva", teamId);
    expect(await call(getNectaChange(team.id))).toMatchObject({ canUpdate: true, changes: [expect.stringContaining("Data:")] });
    await call(resolveNectaChange(team.id, true));
    expect((await mine()).find((e) => e.teamId)!.startAt).toEqual(new Date(`${day(17)}T12:00:00Z`));
    expect((await call(getNectaChange(team.id)))!.changes).toEqual([]);

    actAs("eva");
    await call(resolveNectaChange(own.id, false));
    expect((await mine()).find((e) => e.userId)!.startAt).toEqual(own.startAt);
    expect((await notifyEventChanges()).notified).toBe(0);
  });

  it("cancelou ou sumiu: avisa; NECTA fora do ar: silêncio", async () => {
    mode = "error";
    expect(await notifyEventChanges()).toEqual({ checked: 0, notified: 0 });
    mode = "ok";
    rows = [row("etapa-go", { event_start: day(17), event_status: "cancelado" })];
    await notifyEventChanges();
    expect((await notes("eva")).filter((n) => n.message?.includes("cancelado"))).toHaveLength(2);
    rows = [row("outro")];
    expect((await notifyEventChanges()).notified).toBe(2);
    actAs("eva");
    const own = (await mine()).find((e) => e.userId)!;
    expect(await call(getNectaChange(own.id))).toMatchObject({ canUpdate: false });
    await expect(call(resolveNectaChange(own.id, true))).rejects.toThrow(/à mão/);
    await call(resolveNectaChange(own.id, false));
    expect(await call(getNectaChange(own.id))).toBeNull();
  });

  it("cron pede o segredo", async () => {
    expect((await cron(new Request("http://x"))).status).toBe(401);
    expect(await (await cron(new Request("http://x", { headers: { authorization: "Bearer s3" } }))).json()).toMatchObject({ ok: true });
  });

  it("camada das ligas: só as da pessoa, um item por dia, sem cancelado", async () => {
    const [l] = await db.insert(leagues).values({ code: "OBR Resgate", name: "OBR" } as never).returning();
    await db.insert(userLeagueInterests).values({ userId: "leo", leagueId: l.id, relationType: "participante" } as never);
    rows = [row("a", { event_end: day(12) }), row("b", { event_league: "FTC" }), row("c", { event_status: "cancelado" })];
    const got = await leagueEventsInRange("leo", day(0), day(11));
    expect(got.map((e) => e.id)).toEqual([`a:${day(10)}`, `a:${day(11)}`]);
    expect(await leagueEventsInRange("eva", day(0), day(30))).toEqual([]);
  });
});
