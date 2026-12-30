/** Dias, séries, grade e exportação do calendário (só contas, sem banco). */
import { describe, expect, it } from "vitest";
import { addDays, addMonths, dayKey, dueDay, dueIn, floatingDay, formatDue, fromField, isDayKey, isLate, lateBefore, toField, weekStart } from "@/lib/day";
import { dayLabel, dueLabel, dueOf } from "@/features/bench/lib/time";
import { toCalendarIcs } from "@/features/stagebook/calendar/lib/ics";
import { fitRow, placeDay, placeRow, spanOf, type Item } from "@/features/stagebook/calendar/lib/layout";
import { cleanEventRecurrence, occurrencesBetween } from "@/features/stagebook/calendar/lib/recurrence";
import type { CalendarEventClient } from "@/features/stagebook/calendar/types";
import { similarTags } from "@/features/stagebook/types/labels";

const at = (s: string) => new Date(`${s}:00-03:00`);
const event = (id: string, start: string, end: string | null, allDay = false) =>
  ({ id, title: id, startAt: (allDay ? new Date(`${start}T00:00:00Z`) : at(start)).toISOString(), endAt: end && (allDay ? new Date(`${end}T23:59:00Z`) : at(end)).toISOString(), allDay }) as CalendarEventClient;

describe("dias em Brasília", () => {
  it("campo do formulário vai e volta com a mesma hora", () => {
    expect(fromField("2027-01-05T19:00").toISOString()).toBe("2027-01-05T22:00:00.000Z");
    expect(toField(fromField("2027-01-05T19:00"))).toBe("2027-01-05T19:00");
    expect(toField(fromField("2027-01-05T00:00", true), true)).toBe("2027-01-05T00:00");
    // Com fuso escrito, vale o que está escrito.
    expect(fromField("2027-01-05T19:00:00Z").toISOString()).toBe("2027-01-05T19:00:00.000Z");
    expect(Number.isNaN(fromField("ontem").getTime())).toBe(true);
  });
  it("22h ainda é o mesmo dia; dia inteiro é só a data", () => {
    expect(dayKey(at("2027-01-05T22:00"))).toBe("2027-01-05");
    expect(floatingDay("2027-01-05T00:00:00Z")).toBe("2027-01-05");
    expect(weekStart("2027-01-05")).toBe("2027-01-03");
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect([isDayKey("2027-02-30"), isDayKey("2028-02-29"), isDayKey(null)]).toEqual([false, true, false]);
  });
  it("prazo é o dia escrito e vale até o fim dele", () => {
    const due = "2027-01-05T00:00:00.000Z";
    expect(dueDay(due)).toBe("2027-01-05");
    expect(formatDue(due)).toContain("05");
    expect(isLate(due, at("2027-01-04T22:00"))).toBe(false);
    expect(isLate(due, at("2027-01-05T23:59"))).toBe(false);
    expect(isLate(due, at("2027-01-06T00:01"))).toBe(true);
    expect(new Date(due) < lateBefore(at("2027-01-05T23:59"))).toBe(false);
    expect(new Date(due) < lateBefore(at("2027-01-06T00:01"))).toBe(true);
    expect([dueOf(due, at("2027-01-05T10:00")), dueLabel(due, at("2027-01-05T10:00")), dueIn(due, at("2027-01-04T21:30"))]).toEqual(["hoje", "hoje", 1]);
    expect(dayLabel(due, at("2027-01-05T10:00"), true)).toBe("hoje");
  });
});

describe("séries", () => {
  const days = (rule: object, start = "2027-01-05T22:00", from = "2027-01-01T00:00", to = "2027-02-28T23:59") => occurrencesBetween(at(start), cleanEventRecurrence(rule)!, at(from), at(to)).map(dayKey);
  it("toda terça às 22h é terça, não quarta", () => {
    expect(days({ freq: "weekly", interval: 1, byWeekday: [2] }, undefined, undefined, "2027-01-20T00:00")).toEqual(["2027-01-05", "2027-01-12", "2027-01-19"]);
  });
  it("o último dia entra, e o dia tirado sai sem encurtar a contagem", () => {
    expect(days({ freq: "daily", interval: 1, until: "2027-01-07" })).toEqual(["2027-01-05", "2027-01-06", "2027-01-07"]);
    expect(days({ freq: "daily", interval: 1, count: 3, except: ["2027-01-06", "lixo"] })).toEqual(["2027-01-05", "2027-01-07"]);
  });
  it("série antiga continua aparecendo e não estoura o teto", () => {
    expect(days({ freq: "daily", interval: 1 }, "2020-01-01T08:00", "2027-01-01T00:00", "2027-01-03T23:59")).toEqual(["2027-01-01", "2027-01-02", "2027-01-03"]);
    expect(days({ freq: "monthly", interval: 1 }, "2020-01-31T08:00")).toEqual(["2027-01-31", "2027-02-28"]);
    // A cada duas semanas: começar perto do intervalo não troca as semanas.
    const every2 = { freq: "weekly", interval: 2, byWeekday: [1, 3] };
    const all = occurrencesBetween(at("2020-01-06T08:00"), cleanEventRecurrence({ ...every2, count: 400 })!, at("2026-06-01T00:00"), at("2026-07-31T00:00")).map(dayKey);
    expect(all.length).toBeGreaterThan(6);
    expect(days(every2, "2020-01-06T08:00", "2026-06-01T00:00", "2026-07-31T00:00")).toEqual(all);
  });
  it("dia inteiro não anda um dia por causa do fuso", () => {
    const list = occurrencesBetween(new Date("2027-01-05T00:00:00Z"), cleanEventRecurrence({ freq: "weekly", byWeekday: [2] })!, new Date("2027-01-01T00:00:00Z"), new Date("2027-01-15T00:00:00Z"), true);
    expect(list.map(floatingDay)).toEqual(["2027-01-05", "2027-01-12"]);
  });
});

describe("grade", () => {
  const items = (list: CalendarEventClient[]): Item[] => list.map((e) => ({ key: e.id, ...spanOf(e), event: e }));
  it("quem termina à meia-noite não ocupa o dia seguinte", () => {
    expect(spanOf(event("a", "2027-01-05T19:00", "2027-01-06T00:00"))).toEqual({ from: "2027-01-05", to: "2027-01-05" });
    expect(spanOf(event("b", "2027-01-05", "2027-01-07", true))).toEqual({ from: "2027-01-05", to: "2027-01-07" });
  });
  it("evento de vários dias fica na mesma linha, e atravessa a semana", () => {
    const segs = placeRow(items([event("curto", "2027-01-05T08:00", "2027-01-05T09:00"), event("longo", "2027-01-05", "2027-01-12", true)]), "2027-01-03");
    expect(segs.map((s) => [s.key, s.lane, s.col, s.span, s.starts, s.ends])).toEqual([["longo", 0, 2, 5, true, false], ["curto", 1, 2, 1, true, true]]);
  });
  it("o que não cabe é contado por dia, e nada some", () => {
    const list = Array.from({ length: 6 }, (_, i) => event(`e${i}`, `2027-01-05T0${i + 1}:00`, null));
    const segs = placeRow(items(list), "2027-01-03");
    const { shown, hidden } = fitRow(segs, 4);
    expect([shown.length, hidden[2], hidden[3]]).toEqual([3, 3, 0]);
    expect(fitRow(placeRow(items(list.slice(0, 4)), "2027-01-03"), 4).shown).toHaveLength(4);
  });
  it("horários que se cruzam dividem a largura; os outros não", () => {
    const blocks = placeDay([event("a", "2027-01-05T14:00", "2027-01-05T16:00"), event("b", "2027-01-05T15:00", "2027-01-05T17:00"), event("c", "2027-01-05T16:00", "2027-01-05T17:00"), event("d", "2027-01-05T18:00", null)], "2027-01-05");
    expect(blocks.map((b) => [b.key[0], b.col, b.cols])).toEqual([["a", 0, 2], ["b", 1, 2], ["c", 0, 2], ["d", 0, 1]]);
    // Virou a noite: um pedaço em cada dia.
    const night = event("n", "2027-01-05T22:00", "2027-01-06T02:00");
    expect(placeDay([night], "2027-01-05")[0]).toMatchObject({ top: 1320, end: 1440 });
    expect(placeDay([night], "2027-01-06")[0]).toMatchObject({ top: 0, end: 120 });
  });
});

it(".ics: a série sai como série, com o fuso e os dias tirados", () => {
  const base = { id: "x", title: "Treino; mesa", description: null, status: "confirmado", location: null, reminderMinutes: 60, updatedAt: new Date("2027-01-01T00:00:00Z") };
  const ics = toCalendarIcs([
    { ...base, startAt: at("2027-01-05T22:00"), endAt: at("2027-01-05T23:00"), allDay: false, recurrence: { freq: "weekly", interval: 1, byWeekday: [2], except: ["2027-01-12"], until: "2027-02-02" } },
    { ...base, id: "y", startAt: new Date("2027-01-08T00:00:00Z"), endAt: new Date("2027-01-09T23:59:00Z"), allDay: true, recurrence: null },
  ]);
  for (const line of ["DTSTART;TZID=America/Sao_Paulo:20270105T220000", "RRULE:FREQ=WEEKLY;BYDAY=TU;UNTIL=20270203T025959Z", "EXDATE;TZID=America/Sao_Paulo:20270112T220000", "SUMMARY:Treino\\; mesa", "TRIGGER:-PT60M", "DTSTART;VALUE=DATE:20270108", "DTEND;VALUE=DATE:20270110"])
    expect(ics.split("\r\n"), line).toContain(line);
});

it("tags parecidas: junta acento, plural e pontuação, a mais usada na frente", () => {
  const groups = similarTags([{ name: "autonomo", total: 1 }, { name: "Autônomos", total: 5 }, { name: "garra", total: 2 }, { name: "gps", total: 1 }, { name: "gp", total: 1 }]);
  expect(groups.map((g) => g.map((t) => t.name))).toEqual([["Autônomos", "autonomo"]]);
  expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
});
