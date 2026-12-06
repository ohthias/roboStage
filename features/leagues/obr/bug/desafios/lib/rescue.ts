/**
 * Missão de resgate em estados explícitos (sem física 3D).
 * Duas vivas (prateadas, condutoras) e uma morta (escura, isolante); imagens
 * falsas não são objetos físicos. Fatores: viva na área verde ×1,3 cada; morta
 * na vermelha só depois das duas vivas ×1,3; área invertida ou fora de ordem
 * sem fator. Cenários sorteados com seed reproduzível.
 */
import { createRng } from "@/features/leagues/obr/bug/shared/lib/math";
import { SPECS, type Level } from "./rules-2026";

export type VictimKind = "live" | "dead" | "fake";
export type AreaColor = "green" | "red";
export type Corner = "NW" | "NE" | "SE" | "SW";

export type Victim = {
  id: string;
  kind: VictimKind;
  x: number;
  y: number;
  /** floor = no chão; carried = com o robô; placed = dentro de uma área, ainda em contato; confirmed = resgate validado; rejected = entrega sem fator. */
  status: "floor" | "carried" | "placed" | "released" | "confirmed" | "rejected";
  area?: AreaColor;
};

export type RescueScene = {
  seed: number;
  level: Level;
  width: number;
  height: number;
  entry: { wall: "S" | "W"; at: number };
  exit: { wall: "N" | "E"; at: number };
  areas: Record<AreaColor, Corner>;
  victims: Victim[];
};

export type RescueState = {
  scene: RescueScene;
  victims: Victim[];
  selected: string | null;
  /** Ordem das confirmações (ids), para o fator da morta. */
  confirmed: string[];
  factors: { victimId: string; label: string }[];
  log: { step: number; text: string; tone: "ok" | "warn" | "info" }[];
};

const CORNERS: Corner[] = ["NW", "NE", "SE", "SW"];

/** Cantos livres: não bloqueiam entrada (S/W) nem saída (N/E) no modelo. */
function freeCorners(entry: RescueScene["entry"], exit: RescueScene["exit"], w: number, h: number): Corner[] {
  const near = (c: Corner, wall: string, at: number) => {
    const leg = SPECS.room.areaLegCm + SPECS.room.doorCm / 2;
    if (wall === "S") return (c === "SW" && at < leg) || (c === "SE" && at > w - leg);
    if (wall === "N") return (c === "NW" && at < leg) || (c === "NE" && at > w - leg);
    if (wall === "W") return (c === "SW" && at < leg) || (c === "NW" && at > h - leg);
    return (c === "SE" && at < leg) || (c === "NE" && at > h - leg);
  };
  return CORNERS.filter((c) => !near(c, entry.wall, entry.at) && !near(c, exit.wall, exit.at));
}

export function makeScene(seed: number, level: Level, size: 0 | 1 = 0, withFake = true): RescueScene {
  const rng = createRng(seed);
  const [width, height] = SPECS.room.sizesCm[size];
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rng.next() * xs.length) % xs.length];
  const entry = { wall: pick(["S", "W"] as const), at: 0 };
  entry.at = Math.round(20 + rng.next() * ((entry.wall === "S" ? width : height) - 40));
  const exit = { wall: pick(["N", "E"] as const), at: 0 };
  exit.at = Math.round(20 + rng.next() * ((exit.wall === "N" ? width : height) - 40));
  let free = freeCorners(entry, exit, width, height);
  if (free.length < 2) free = CORNERS.slice();
  const g = pick(free);
  const r = pick(free.filter((c) => c !== g));
  const kinds: VictimKind[] = ["live", "live", "dead", ...(withFake ? (["fake"] as VictimKind[]) : [])];
  const victims: Victim[] = kinds.map((kind, i) => ({
    id: `${kind}-${i}`,
    kind,
    x: Math.round(35 + rng.next() * (width - 70)),
    y: Math.round(35 + rng.next() * (height - 70)),
    status: "floor",
  }));
  return { seed, level, width, height, entry, exit, areas: { green: g, red: r }, victims };
}

export function newRescue(scene: RescueScene): RescueState {
  return { scene, victims: scene.victims.map((v) => ({ ...v })), selected: null, confirmed: [], factors: [], log: [] };
}

const label = (v: Victim) => (v.kind === "live" ? "Vítima viva" : v.kind === "dead" ? "Vítima morta" : "Imagem de vítima falsa");

function patch(s: RescueState, id: string, p: Partial<Victim>): Victim[] {
  return s.victims.map((v) => (v.id === id ? { ...v, ...p } : v));
}
function add(s: RescueState, text: string, tone: "ok" | "warn" | "info"): RescueState["log"] {
  return [...s.log, { step: s.log.length + 1, text, tone }];
}

export const FEEDBACK = {
  liveOk: "Viva completamente dentro da área verde e liberada: resgate válido, ×1,3.",
  contact: "Vítima ainda em contato com o robô: resgate ainda não confirmado.",
  deadEarly: "Morta antes de todas as vivas: entrega fora da ordem necessária para multiplicar a pontuação.",
  deadOk: "Morta na vermelha após ambas as vivas: resgate válido, ×1,3.",
  inverted: "Área invertida: sem multiplicador.",
  fake: "Imagem falsa: não é uma vítima física a resgatar.",
} as const;

/** Coletar: imagens falsas não podem ser coletadas; vítima confirmada não volta ao jogo. */
export function collect(s: RescueState, id: string): RescueState {
  const v = s.victims.find((x) => x.id === id);
  if (!v) return s;
  if (v.kind === "fake") return { ...s, selected: null, log: add(s, FEEDBACK.fake, "warn") };
  if (v.status !== "floor") return { ...s, selected: id };
  return { ...s, selected: id, victims: patch(s, id, { status: "carried" }), log: add(s, `${label(v)} coletada.`, "info") };
}

/** Levar até uma área: fica dentro, mas ainda em contato com o robô. */
export function placeInArea(s: RescueState, id: string, area: AreaColor): RescueState {
  const v = s.victims.find((x) => x.id === id);
  if (!v || v.status !== "carried") return s;
  return { ...s, victims: patch(s, id, { status: "placed", area }), log: add(s, `${label(v)} levada à área ${area === "green" ? "verde" : "vermelha"}. ${FEEDBACK.contact}`, "warn") };
}

export function release(s: RescueState, id: string): RescueState {
  const v = s.victims.find((x) => x.id === id);
  if (!v || v.status !== "placed") return s;
  return { ...s, victims: patch(s, id, { status: "released" }), log: add(s, `${label(v)} liberada; o robô sai da área sem carregá-la.`, "info") };
}

/** Confirmar entrega: só depois de liberar; calcula o fator sem retroatividade. */
export function confirmDelivery(s: RescueState, id: string): RescueState {
  const v = s.victims.find((x) => x.id === id);
  if (!v) return s;
  if (v.status === "placed") return { ...s, log: add(s, FEEDBACK.contact, "warn") };
  if (v.status !== "released" || !v.area) return s;
  const livesBefore = s.confirmed.filter((cid) => s.victims.find((x) => x.id === cid)?.kind === "live").length;
  let ok = false;
  let text: string;
  if (v.kind === "live") {
    ok = v.area === "green";
    text = ok ? FEEDBACK.liveOk : FEEDBACK.inverted;
  } else {
    if (v.area !== "red") text = FEEDBACK.inverted;
    else if (livesBefore < SPECS.victims.live) text = FEEDBACK.deadEarly;
    else {
      ok = true;
      text = FEEDBACK.deadOk;
    }
  }
  return {
    ...s,
    selected: null,
    victims: patch(s, id, { status: ok ? "confirmed" : "rejected" }),
    confirmed: ok ? [...s.confirmed, id] : s.confirmed,
    factors: ok ? [...s.factors, { victimId: id, label: v.kind === "live" ? "viva ×1,3" : "morta ×1,3" }] : s.factors,
    log: add(s, text, ok ? "ok" : "warn"),
  };
}

export function rescueMultiplier(s: RescueState) {
  return Math.pow(1.3, s.factors.length);
}

/**
 * Reinício após Falha de Progresso (pp. 45): vítimas no chão ficam; carregadas na
 * sala voltam ao chão perto do robô; carregadas fora da sala vão para um ponto
 * sorteado (seed). As áreas podem ir para cantos livres.
 */
export function resetAfterFailure(s: RescueState, robot: { x: number; y: number; insideRoom: boolean }, seed: number): RescueState {
  const rng = createRng(seed);
  const victims = s.victims.map((v) => {
    if (v.status !== "carried" && v.status !== "placed") return v;
    if (robot.insideRoom) return { ...v, status: "floor" as const, area: undefined, x: robot.x, y: robot.y };
    return { ...v, status: "floor" as const, area: undefined, x: Math.round(35 + rng.next() * (s.scene.width - 70)), y: Math.round(35 + rng.next() * (s.scene.height - 70)) };
  });
  return { ...s, victims, selected: null, log: add(s, "Falha de Progresso: vítimas carregadas foram reposicionadas; as do chão ficaram onde estavam.", "info") };
}
