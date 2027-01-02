/** Folha de montagem: o que separar para fazer esta arena na oficina. */
import { arenaToStage } from "./arena-stage";
import { arenaGraph, isRamp } from "./elevation";
import { roomH, roomW } from "./rescue";
import { flattenPath, TILE_PATHS } from "./tile-lines";
import { HAZARD_SPOTS, isBuiltinHazard, MARK_KEYS } from "./tiles";
import type { Project } from "./types";

export interface Material {
  id: string;
  name: string;
  /** já com a unidade */
  amount: string;
  detail: string;
}

const br = (v: number, digits = 1) => v.toLocaleString("pt-BR", { maximumFractionDigits: digits });
const times = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function materials(p: Project): Material[] {
  const g = arenaGraph(p);
  const stage = arenaToStage(p);
  const tiles = g.all.map((a) => a.tile);
  const count = (f: (t: (typeof tiles)[number]) => boolean) => tiles.filter(f).length;
  const has = (h: string) => count((t) => t.hazards.includes(h as never));
  const out: Material[] = [];
  const add = (id: string, n: number, name: string, amount: string, detail: string) => {
    if (n > 0) out.push({ id, name, amount, detail });
  };

  const boards = p.boards.filter((b) => b.tiles.some((t) => t.shape !== "empty")).length;
  add("tablado", boards, "Tablado de 90 × 90 cm", String(boards), "Compensado de 15 mm, branco, com os ladrilhos de 30 cm riscados a lápis.");
  const raised = stage.decks.filter((d) => d.id !== "deck-room" && !d.id.endsWith("-base")).length;
  const ramps = count(isRamp);
  const seesaws = has("seesaw");
  add("placa", raised, "Placa avulsa de 30 × 30 cm", String(raised), [ramps && times(ramps, "rampa", "rampas"), seesaws && times(seesaws, "gangorra", "gangorras"), raised - ramps - seesaws > 0 && `${raised - ramps - seesaws} no alto`].filter(Boolean).join(", "));

  // pilares do mesmo tamanho juntos, do mais alto ao mais baixo
  const posts = new Map<number, number>();
  // quatro ladrilhos que se encontram num canto dividem o mesmo pilar
  const corners = new Map<string, number>();
  for (const o of stage.spec.objects) {
    if (o.name !== "Pilar") continue;
    const k = `${Math.round(o.x / 300)},${Math.round(o.y / 300)}`;
    corners.set(k, Math.max(corners.get(k) ?? 0, o.h));
  }
  for (const h of corners.values()) posts.set(Math.round(h / 5) / 2, (posts.get(Math.round(h / 5) / 2) ?? 0) + 1);
  const total = [...posts].reduce((n, [cm, k]) => n + cm * k, 0);
  add("pilar", total, "Pilar de madeira 25 × 25 mm", `${br(total / 100)} m`, [...posts].sort((a, b) => b[0] - a[0]).map(([cm, k]) => `${k} de ${br(cm)} cm`).join(", "));

  let tape = 0;
  for (const t of tiles) {
    for (const line of flattenPath(TILE_PATHS[t.shape] ?? "")) for (let i = 1; i < line.length; i++) tape += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    if (t.hazards.includes("gap") && !isBuiltinHazard(t.shape, "gap")) tape -= HAZARD_SPOTS[t.shape]?.gap?.len ?? 0;
  }
  const black = tiles.some((t) => t.shape === "black") ? p.rescue.doorWidth : 0;
  add("preta", tape, "Fita isolante preta, 1 a 2 cm", `${br((tape + black) / 100)} m`, black ? "Linha do trajeto e faixa de saída da sala (25 mm de largura)." : "Linha do trajeto.");
  const green = tiles.reduce((n, t) => n + MARK_KEYS.filter((k) => t[k]).length, 0);
  add("verde", green, "Marcação verde de 2,5 × 2,5 cm", String(green), "Logo antes do cruzamento, do lado para onde o robô deve virar.");
  add("prata", count((t) => t.shape === "silver"), "Fita prata de 25 mm", `${br(p.rescue.doorWidth)} cm`, "Na entrada da sala.");
  add("vermelha", count((t) => t.shape === "finish"), "Fita vermelha de 25 mm", "30 cm", "No meio do ladrilho de chegada.");

  add("obstaculo", has("obstacle"), "Obstáculo fixo no ladrilho", String(has("obstacle")), "Tijolo, garrafa ou caixa cheia, com pelo menos 15 cm de altura.");
  add("lombada", has("bump"), "Lombada branca de até 1 cm", times(has("bump") * 2, "vareta", "varetas"), `Em ${times(has("bump"), "ladrilho", "ladrilhos")}.`);
  add("passagem", has("passage"), "Passagem laranja", String(has("passage")), "Três tábuas, com vão livre de 25 × 25 cm.");
  const marks = stage.spec.objects.filter((o) => o.name === "Checkpoint").length;
  add("checkpoint", marks, "Marcador laranja de checkpoint", String(marks), "Disco de EVA de 30 mm.");

  if (stage.hasRoom) {
    const [w, h] = [roomW(p.rescue), roomH(p.rescue)];
    const walls = 2 * (w + h) - 2 * p.rescue.doorWidth;
    add("parede", 1, "Parede da sala, 10 cm de altura", `${br(walls / 100)} m`, `Sala de ${w} × ${h} cm, clara, com dois vãos de ${br(p.rescue.doorWidth)} cm.`);
    add("area", 1, "Áreas de resgate, verde e vermelha", "2", p.level === 2 ? "Triângulo de 30 cm de lado, com borda de 6 cm e centro oco." : "Triângulo de 30 cm de lado, com barreira de 5 mm.");
    add("vitima", 1, "Vítimas de 4 a 5 cm", "3", "Duas prateadas, que conduzem, e uma preta, isolante. Até 80 g cada.");
  }
  return out;
}
