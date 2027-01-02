/** Onde cada evento cai na grade. Só contas: serve à tela e aos testes. */
import { DAY_MS, addDays, dayKey, daysBetween, floatingDay, minutesOfDay } from "@/lib/day";
import type { CalendarDeadline, CalendarEventClient } from "../types";

type Times = Pick<CalendarEventClient, "startAt" | "endAt" | "allDay">;

/** Primeiro e último dia do evento. Quem termina à meia-noite em ponto não ocupa o dia seguinte. */
export function spanOf(e: Times): { from: string; to: string } {
  if (e.allDay) {
    const from = floatingDay(e.startAt);
    const to = e.endAt ? floatingDay(e.endAt) : from;
    return { from, to: to < from ? from : to };
  }
  const from = dayKey(e.startAt);
  if (!e.endAt || e.endAt <= e.startAt) return { from, to: from };
  return { from, to: dayKey(new Date(new Date(e.endAt).getTime() - 1)) };
}

export type Item = { key: string; from: string; to: string; event?: CalendarEventClient; deadline?: CalendarDeadline };

export const itemsOf = (events: CalendarEventClient[], deadlines: CalendarDeadline[]): Item[] => [
  ...events.map((event) => ({ key: `e:${event.id}:${event.startAt}`, ...spanOf(event), event })),
  ...deadlines.map((deadline) => ({ key: `d:${deadline.kind}:${deadline.id}`, from: deadline.at, to: deadline.at, deadline })),
];
export const onDay = (items: Item[], day: string) => items.filter((i) => i.from <= day && i.to >= day);

export type Segment = Item & {
  /** Coluna (0 a `days - 1`) e largura em dias. */
  col: number;
  span: number;
  /** Linha: a mesma em todos os dias do evento. */
  lane: number;
  starts: boolean;
  ends: boolean;
};

/** Faixas de uma semana (ou de um dia). Evento de vários dias fica na mesma linha do começo ao fim. */
export function placeRow(items: Item[], first: string, days = 7): Segment[] {
  const last = addDays(first, days - 1);
  const lanes: number[] = [];
  return items
    .filter((i) => i.from <= last && i.to >= first)
    .map((i) => ({ item: i, a: i.from < first ? first : i.from, b: i.to > last ? last : i.to }))
    .map((x) => ({ ...x, col: daysBetween(first, x.a), span: daysBetween(x.a, x.b) + 1 }))
    .sort((x, y) => x.col - y.col || y.span - x.span || Number(!!x.item.deadline) - Number(!!y.item.deadline) || (x.item.event?.startAt ?? "").localeCompare(y.item.event?.startAt ?? ""))
    .map(({ item, col, span }) => {
      let lane = lanes.findIndex((end) => end <= col);
      if (lane === -1) lane = lanes.length;
      lanes[lane] = col + span;
      return { ...item, col, span, lane, starts: item.from >= first, ends: item.to <= last };
    });
}

/** O que cabe em `max` linhas e, por dia, quantos ficaram de fora. */
export function fitRow(segments: Segment[], max: number, days = 7): { shown: Segment[]; hidden: number[] } {
  const height = Array.from({ length: days }, (_, d) => Math.max(0, ...segments.filter((s) => s.col <= d && s.col + s.span > d).map((s) => s.lane + 1)));
  const fits = (s: Segment) => {
    if (s.lane < max - 1) return true;
    if (s.lane >= max) return false;
    // A última linha só é de um evento se nenhum dia dele precisar do "+N".
    return height.slice(s.col, s.col + s.span).every((h) => h <= max);
  };
  const shown = segments.filter(fits);
  const hidden = height.map((_, d) => segments.filter((s) => s.col <= d && s.col + s.span > d && !fits(s)).length);
  return { shown, hidden };
}

export const MIN_BLOCK = 30;
export type Block = { key: string; event: CalendarEventClient; top: number; end: number; col: number; cols: number };

/** Fica na faixa de cima da semana: dia inteiro, ou 24 horas ou mais. */
export const isStrip = (e: Times) => e.allDay || (!!e.endAt && new Date(e.endAt).getTime() - new Date(e.startAt).getTime() >= DAY_MS);

/** Blocos de um dia na grade de horas, em minutos. Os que se cruzam dividem a largura. */
export function placeDay(events: CalendarEventClient[], day: string): Block[] {
  const blocks = events
    .filter((e) => !isStrip(e))
    .flatMap((event) => {
      const { from, to } = spanOf(event);
      if (from > day || to < day) return [];
      const top = from < day ? 0 : minutesOfDay(event.startAt);
      const stop = !event.endAt || event.endAt <= event.startAt ? top + 60 : to > day ? 1440 : minutesOfDay(event.endAt) || 1440;
      return [{ key: `${event.id}:${event.startAt}`, event, top: Math.min(top, 1440 - MIN_BLOCK), end: Math.min(1440, Math.max(stop, top + MIN_BLOCK)), col: 0, cols: 1 }];
    })
    .sort((a, b) => a.top - b.top || b.end - a.end);
  let group: Block[] = [];
  let groupEnd = -1;
  const close = () => {
    const cols = Math.max(0, ...group.map((b) => b.col + 1));
    for (const b of group) b.cols = cols;
    group = [];
  };
  for (const b of blocks) {
    if (b.top >= groupEnd) close();
    const busy = new Set(group.filter((g) => g.end > b.top).map((g) => g.col));
    while (busy.has(b.col)) b.col++;
    group.push(b);
    groupEnd = Math.max(group.length === 1 ? -1 : groupEnd, b.end);
  }
  close();
  return blocks;
}
