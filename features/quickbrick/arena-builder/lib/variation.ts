/**
 * Variação de treino: o mesmo percurso com os elementos em outros lugares. No
 * evento o árbitro pode mexer nos elementos e sortear os cantos da sala com a
 * rodada já começada, mantendo a pontuação máxima (Manual Nacional 2026, p. 58
 * e 59). Serve para a equipe não decorar a arena.
 */
import { arenaGraph, isRamp, mainRoute, placedKey, type Placed } from "./elevation";
import { CORNERS, doorBlocksCorner, randomVictims } from "./rescue";
import { hazardAllowed, isBuiltinHazard, junctionCount, toggleHazard } from "./tiles";
import type { Hazard, Project, Tile } from "./types";

/** rampas e gangorras fazem parte da estrutura: ficam onde estão */
const MOVABLE: Hazard[] = ["obstacle", "passage", "gap", "bump"];
const ENDS = new Set(["start", "finish", "silver", "black"]);

const shuffled = <T>(list: T[], rand: () => number) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export function shuffleArena(p: Project, rand: () => number = Math.random): Project {
  const g = arenaGraph(p);
  const route = mainRoute(g);
  const steps = [...(route.direct ?? route.before ?? []), ...(route.direct ? [] : (route.after ?? []))];
  const order = [...new Map((steps.length ? steps.map((s) => s.at) : g.all).map((a) => [placedKey(a), a])).values()];
  const tiles = new Map(order.map((a) => [placedKey(a), { ...a.tile }]));

  const bag: Hazard[] = [];
  for (const [k, t] of tiles) {
    const out = t.hazards.filter((h) => MOVABLE.includes(h) && !isBuiltinHazard(t.shape, h));
    bag.push(...out);
    tiles.set(k, { ...t, hazards: t.hazards.filter((h) => !out.includes(h)) });
  }
  const tall = (t?: Tile) => !!t && (t.hazards.some((h) => h === "obstacle" || h === "passage" || h === "seesaw") || isRamp(t));
  const fits = (a: Placed, i: number, h: Hazard, strict: boolean) => {
    const t = tiles.get(placedKey(a))!;
    if (ENDS.has(t.shape) || t.checkpoint || !hazardAllowed(t.shape, h) || t.hazards.includes(h)) return false;
    // obstáculo em curva só está no manual da Nacional
    if (h === "obstacle" && p.stage !== "nacional" && t.shape !== "straight") return false;
    // toggleHazard tiraria o que não combina: aí a pontuação mudaria
    if (toggleHazard(t, h).hazards.length !== t.hazards.length + 1) return false;
    if (h !== "obstacle" && h !== "passage") return true;
    if (!strict) return true;
    // espaço para contornar: nada alto nem cruzamento no ladrilho antes ou depois
    return [order[i - 1], order[i + 1]].every((n) => !n || (!tall(tiles.get(placedKey(n))) && !junctionCount(n.tile.shape)));
  };
  // os mais exigentes primeiro, para sobrar lugar
  for (const h of [...bag].sort((a, b) => MOVABLE.indexOf(a) - MOVABLE.indexOf(b))) {
    const spots = (strict: boolean) => order.flatMap((a, i) => (fits(a, i, h, strict) ? [a] : []));
    const strict = spots(true);
    const [spot] = shuffled(strict.length ? strict : spots(false), rand);
    // sem lugar para todos: devolve a arena de antes, em vez de perder pontos
    if (!spot) return { ...p, rescue: shuffleRoom(p, rand) };
    const k = placedKey(spot);
    tiles.set(k, toggleHazard(tiles.get(k)!, h));
  }

  const at = new Map(order.map((a) => [`${a.boardId}:${a.idx}:${a.layer}`, tiles.get(placedKey(a))!]));
  const put = (cell: Tile, id: number, idx: number): Tile => {
    const pick = (t: Tile, layer: 0 | 1): Tile => ({ ...t, hazards: at.get(`${id}:${idx}:${layer}`)?.hazards ?? t.hazards });
    return cell.over ? { ...pick(cell, 0), over: pick(cell.over, 1) } : [0, 1].reduce((t, l) => (at.has(`${id}:${idx}:${l}`) ? pick(t, l as 0 | 1) : t), cell);
  };
  return { ...p, boards: p.boards.map((b) => ({ ...b, tiles: b.tiles.map((t, i) => put(t, b.id, i)) })), rescue: shuffleRoom(p, rand) };
}

/** novos cantos livres para as áreas e novas posições para as vítimas */
export function shuffleRoom({ rescue: r }: Project, rand: () => number = Math.random): Project["rescue"] {
  const free = CORNERS.filter((c) => !doorBlocksCorner(r, r.entrance, c) && !doorBlocksCorner(r, r.exit, c));
  const [green, red] = free.length >= 2 ? shuffled(free, rand) : [r.green, r.red];
  const next = { ...r, green, red };
  const victims = randomVictims(next, rand);
  return victims.length === 3 ? { ...next, victims } : next;
}
