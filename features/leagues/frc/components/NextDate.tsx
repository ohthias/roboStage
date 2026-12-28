"use client";

import { useSyncExternalStore } from "react";
import { CountdownCard } from "@robostage/stageui";
import { SEASON } from "@/features/leagues/frc/lib/content";

const noop = () => () => {};
/** Índice da próxima data; `SEASON.length` quando a temporada acabou. */
const upcoming = () => {
  const i = SEASON.findIndex((d) => new Date(d.start).getTime() > Date.now());
  return i < 0 ? SEASON.length : i;
};

/** Contagem para a próxima data da temporada. Passado o kickoff, segue para a seguinte. */
export function NextDate({ className }: { className?: string }) {
  const date = SEASON[useSyncExternalStore(noop, upcoming, () => 0)];
  if (!date) return null;
  return <CountdownCard title={date.title} date={date.start} location={date.place} tone="secondary" className={className} />;
}
