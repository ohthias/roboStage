import { describe, expect, it } from "vitest";
import { arenaToStage, ridePose } from "@/features/quickbrick/arena-builder/lib/arena-stage";
import { canBeCheckpoint, checkpointIndexes, MAX_CHECKPOINTS, tileKey, withCheckpoints } from "@/features/quickbrick/arena-builder/lib/checkpoints";
import { arenaGraph, greenSign, mainRoute } from "@/features/quickbrick/arena-builder/lib/elevation";
import { defaultProject, sanitizeProject } from "@/features/quickbrick/arena-builder/lib/project";
import { linePath, TILE_PATHS } from "@/features/quickbrick/arena-builder/lib/tile-lines";
import { emptyTile, sideGroups } from "@/features/quickbrick/arena-builder/lib/tiles";
import type { Hazard, Project, Rot, Shape, Tile } from "@/features/quickbrick/arena-builder/lib/types";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { assemble, KITS, withParts, type KitId } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { defaultRobot } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { robotTemplate } from "@/features/quickbrick/shared/lib/robot-core/templates";
import { EXAMPLES } from "@/features/leagues/obr/simulador/lib/examples";
import { COLORS } from "@/features/leagues/obr/simulador/lib/lang/api";
import { compile } from "@/features/leagues/obr/simulador/lib/lang/compiler";
import { FAILURES } from "@/features/leagues/obr/simulador/lib/sim/failures";
import { Referee } from "@/features/leagues/obr/simulador/lib/sim/referee";
import { Robot, tipDirection } from "@/features/leagues/obr/simulador/lib/sim/robot";
import { Simulation, type SimConfig } from "@/features/leagues/obr/simulador/lib/sim/runner";
import { tileColor, tileImage } from "@/features/leagues/obr/simulador/lib/sim/surface";
import { World } from "@/features/leagues/obr/simulador/lib/sim/world";

type Put = [x: number, y: number, shape: Shape, rot: Rot, hazards?: Hazard[], extra?: Partial<Tile>];
/** três tablados em fila; a linha 1 passa pelo meio deles */
function arena(...tiles: Put[]): Project {
  const p: Project = { ...defaultProject(), roomPos: { col: 0, row: 5 } };
  p.boards = p.boards.map((b, i) => ({ ...b, col: i * 3, row: 0 }));
  for (const [x, y, shape, rot, hazards = [], extra = {}] of tiles) p.boards[Math.floor(x / 3)].tiles[y * 3 + (x % 3)] = { ...emptyTile(), shape, rot, hazards, ...extra };
  return p;
}
const line = (n: number): Put[] => Array.from({ length: n }, (_, i) => [i + 1, 1, "straight", 1] as Put);
const straight = (at: number, hazard: Hazard) => arena([0, 1, "start", 1], ...line(4).map((t): Put => (t[0] === at ? [t[0], 1, "straight", 1, [hazard]] : t)), [5, 1, "finish", 1]);

const loop = (body: string) => `void setup() {}\nvoid loop() { ${body} }`;
function run(p: Project, source: string, cfg: Partial<SimConfig> = {}) {
  const r = compile(source);
  if (!r.ok) throw new Error(r.errors.map((e) => e.message).join("\n"));
  return new Simulation({ arena: p, robot: robotTemplate("tpl-resgate")!, program: r.program, stage: "regional", noise: 0, seed: 1, ...cfg });
}
/** anda a simulação até `stop` (ou o fim) */
function until(s: Simulation, stop: (s: Simulation) => boolean) {
  while (!s.end && !stop(s)) s.step();
  return s;
}
const failed = (s: Simulation) => s.referee.failures.length > 0;

describe("o trajeto segue a linha desenhada", () => {
  const shapes = (Object.keys(TILE_PATHS) as Shape[]).filter((s) => s !== "dashed");
  it.each(shapes)("%s: todo ponto do caminho está sobre a linha, nos quatro giros", (shape) => {
    for (const rot of [0, 1, 2, 3] as Rot[]) {
      const t: Tile = { ...emptyTile(), shape, rot };
      const img = tileImage(t);
      for (const group of sideGroups(t))
        for (const from of group)
          for (const to of group) {
            if (from === to && group.length > 1) continue;
            const path = linePath(t, from, to);
            expect(path.length).toBeGreaterThan(1);
            // as pontas ficam na borda; ladrilhos que correm pela borda começam um pouco para dentro
            for (const p of path.slice(1, -1)) expect(tileColor(t, img, p.x * 10, p.y * 10), `${shape} ${from}→${to}`).not.toBe(COLORS.BRANCO);
          }
    }
  });
  it("no círculo, a marcação verde escolhe o lado", () => {
    const t: Tile = { ...emptyTile(), shape: "ring" };
    const len = (s: "left" | "right") => linePath(t, 2, 1, s).length;
    expect(len("left")).toBeGreaterThan(len("right") * 2);
  });
});

describe("marcações verdes", () => {
  it("valem para o ramo por onde o robô chega", () => {
    const cross: Tile = { ...emptyTile(), shape: "cross", markL: true };
    expect([2, 3, 0, 1].map((side) => greenSign(cross, side))).toEqual(["left", "right", null, null]);
    expect(greenSign({ ...cross, markR: true }, 2)).toBe("back");
    expect(greenSign({ ...cross, rot: 1 }, 3)).toBe("left");
  });
  it("duas marcações mandam voltar, e o cruzamento é visitado de novo", () => {
    // sobe do cruzamento até um beco, volta e segue
    const p = arena(
      [0, 1, "start", 1],
      [1, 1, "straight", 1],
      [2, 1, "cross", 0, [], { markTL: true }], // vindo da esquerda: vira para cima; voltando de cima: segue em frente
      [2, 0, "deadEnd", 0, [], { markL: true, markR: true }],
      [2, 2, "curve", 0],
      [3, 2, "straight", 1],
      [4, 2, "finish", 1],
    );
    const steps = mainRoute(arenaGraph(p)).direct!.map((s) => `${s.at.x},${s.at.y}`);
    // a marcação de cima também é vista na volta, do lado direito: o robô viraria à esquerda da arena, que não leva à chegada
    expect(steps[0]).toBe("0,1");
    expect(steps[steps.length - 1]).toBe("4,2");
  });
});

describe("checkpoints", () => {
  const p = EXAMPLES[0].arena();
  const ride = new World(p).ride!;
  it("automáticos: espalhados por igual, até o último ladrilho antes da chegada", () => {
    expect(checkpointIndexes(p, ride)).toEqual([3, 7]);
  });
  it("são no máximo três por arena, nos dois modos", () => {
    for (const e of EXAMPLES) {
      const q = e.arena();
      const r = new World(q).ride!;
      expect(checkpointIndexes(q, r).length, e.id).toBeLessThanOrEqual(MAX_CHECKPOINTS);
      const all = withCheckpoints(q, r.tiles.filter((t) => canBeCheckpoint(t.at.tile)).map((t) => tileKey(t.at)));
      expect(checkpointIndexes(all, new World(all).ride!).length, e.id).toBeLessThanOrEqual(MAX_CHECKPOINTS);
    }
    // arquivo com marcas demais também respeita o limite
    const many = withCheckpoints(p, []);
    many.boards.forEach((b) => b.tiles.forEach((t) => (t.checkpoint = true)));
    expect(checkpointIndexes(sanitizeProject(JSON.parse(JSON.stringify(many)))!, new World(many).ride!)).toHaveLength(3);
  });
  it("rampas e gangorras em 3D saem só com a linha", () => {
    for (const h of ["ramp", "seesaw"] as const) {
      const { atlas } = arenaToStage(straight(2, h));
      expect(atlas.art.some((a) => typeof a.tile === "object" && a.tile.hazards.includes(h))).toBe(false);
      expect(atlas.art.some((a) => typeof a.tile === "object" && a.tile.shape === "straight")).toBe(true);
    }
  });
  it("manuais: só os marcados, na ordem do trajeto, e sobrevivem ao arquivo", () => {
    const keys = [ride.tiles[6], ride.tiles[2]].map((t) => tileKey(t.at));
    const m = withCheckpoints(p, keys);
    const back = sanitizeProject(JSON.parse(JSON.stringify(m)))!;
    expect(checkpointIndexes(back, new World(back).ride!)).toEqual([2, 6]);
    expect(checkpointIndexes(withCheckpoints(m, null), ride)).toEqual([3, 7]);
  });
  it("sem nenhum marcado, só a partida vale; partida, chegada e perigo não aceitam", () => {
    expect(checkpointIndexes(withCheckpoints(p, []), ride)).toEqual([]);
    const h = straight(2, "gap");
    const r = new World(h).ride!;
    const all = withCheckpoints(h, r.tiles.map((t) => tileKey(t.at)));
    expect(checkpointIndexes(all, new World(all).ride!)).toEqual([1, 3, 4]);
  });
  it("a falha leva ao checkpoint escolhido", () => {
    const m = withCheckpoints(p, [tileKey(ride.tiles[1].at)]);
    const s = until(run(m, "void setup() { }\nvoid loop() { robo.motores(35, 35); }"), (x) => failed(x) && !x.frame().failing);
    expect(s.referee.checkpoints).toEqual([1]);
    expect(s.frame().tile).toBe(1);
  });
});

describe("queda", () => {
  it("o peso fora dos apoios tomba o robô para aquele lado", () => {
    const square = [
      { x: -50, y: -50 },
      { x: 50, y: -50 },
      { x: 50, y: 50 },
      { x: -50, y: 50 },
    ];
    expect(tipDirection(square, { x: 0, y: 0 })).toBeNull();
    const ahead = tipDirection(square.slice(0, 2), { x: 0, y: 0 })!;
    expect(ahead.y).toBeCloseTo(1);
    expect(Math.abs(ahead.x)).toBeLessThan(1e-6);
  });
  it("passar da borda do tablado derruba o robô e conta falha", () => {
    // reto a partir da curva: sai pela borda de baixo do tablado
    const p = arena([0, 1, "start", 1], [1, 1, "curve", 2], [1, 2, "curve", 0], [2, 2, "finish", 1]);
    const s = until(run(p, "void setup() { robo.motores(40, 20); }\nvoid loop() { }"), (x) => x.frame().failures.some((f) => f.kind === "queda") || x.time > 60000);
    const f = s.frame();
    expect(f.failures.map((x) => x.kind)).toContain("queda");
    until(s, (x) => x.robot.pose.z < -5 || x.end !== null);
    expect(Math.abs(s.robot.pose.pitch) + Math.abs(s.robot.pose.roll)).toBeGreaterThan(5);
  });
  it("fora do tablado não há piso para os sensores", () => {
    const w = new World(straight(2, "gap"));
    expect(w.surface(150, 450, 0)).toMatchObject({ z: -40, board: false });
    expect(w.color(150, 450, 0)).toBe(-1);
    expect(w.surface(450, 750, 0)).toMatchObject({ z: 0, board: true });
  });
});

describe("elementos da arena", () => {
  it("empurrar o obstáculo o desloca e vira falha depois de 1 cm", () => {
    const s = until(run(straight(2, "obstacle"), loop("robo.motores(40, 40);")), failed);
    expect(s.referee.failures[0].kind).toBe("obstaculo");
    expect(Object.values(s.frame().moved)[0].dx).toBeGreaterThan(9);
    until(s, (x) => !x.frame().failing);
    expect(s.frame().moved).toEqual({});
  });
  it("encostar de leve e parar não é falha", () => {
    const touch: RobotSpec = robotTemplate("tpl-resgate")!;
    const s = until(run(straight(2, "obstacle"), loop("if (robo.distancia(1) > 1.5) robo.motores(20, 20); else robo.parar();"), { robot: touch }), (x) => x.time > 8000);
    expect(s.referee.failures).toEqual([]);
  });
  it("a passagem deixa o robô atravessar pelo meio", () => {
    const s = until(run(straight(2, "passage"), loop("robo.motores(35, 35);")), (x) => x.referee.index >= 3);
    expect(s.referee.failures).toEqual([]);
  });
  it("robô largo demais derruba a passagem", () => {
    const r = robotTemplate("tpl-resgate")!;
    const wide = { ...r, chassis: { ...r.chassis, width: 270 } };
    const s = until(run(straight(2, "passage"), loop("robo.motores(35, 35);"), { robot: wide }), failed);
    expect(s.referee.failures[0]).toMatchObject({ kind: "passagem", reason: "Derrubou a passagem." });
  });
  it("a gangorra tomba aos poucos quando o peso passa do eixo e volta depois da falha", () => {
    const s = run(straight(2, "seesaw"), loop("robo.motores(30, 30);"));
    const seen = new Set<number>();
    until(s, (x) => {
      Object.values(x.frame().tilts).forEach((t) => seen.add(Math.round(t * 10)));
      return x.referee.index >= 3;
    });
    expect(s.referee.failures).toEqual([]);
    expect(seen.size).toBeGreaterThan(5);
    expect(Object.values(s.frame().tilts)[0]).toBe(-1);
    s.declareFailure();
    until(s, (x) => !x.frame().failing);
    expect(s.frame().tilts).toEqual({});
  });
  it("a lombada levanta o robô e trava quem é baixo demais", () => {
    let top = 0;
    const s = run(straight(2, "bump"), loop("robo.motores(35, 35);"));
    until(s, (x) => ((top = Math.max(top, x.robot.pose.z)), x.referee.index >= 3));
    expect(top).toBeGreaterThan(2);
    expect(s.referee.failures).toEqual([]);
    const r = robotTemplate("tpl-resgate")!;
    const low = until(run(straight(2, "bump"), loop("robo.motores(35, 35);"), { robot: { ...r, chassis: { ...r.chassis, clearance: 6 } } }), failed);
    expect(low.referee.failures[0].kind).toBe("parado");
  });
  it("motor fraco para na rampa; motor forte sobe", () => {
    const r = robotTemplate("tpl-resgate")!;
    const go = (torque: number, mass: number) => until(run(straight(2, "ramp"), loop("robo.motores(60, 60);"), { robot: { ...r, mass, motors: { ...r.motors, torque } } }), (x) => failed(x) || x.referee.index >= 3);
    expect(go(50, 1100).referee.failures).toEqual([]);
    expect(go(6, 2500).referee.failures[0]).toMatchObject({ kind: "parado" });
  });
});

describe("vítimas", () => {
  const world = () => new World(EXAMPLES.find((e) => e.id === "avancada")!.arena());
  it("rolam quando empurradas, perdem velocidade e não atravessam a parede", () => {
    const w = world();
    const v = w.victims[0];
    v.vx = 400;
    for (let i = 0; i < 1000; i++) w.rollVictims(0.005);
    expect(Math.hypot(v.vx, v.vy)).toBeLessThan(2);
    expect(w.inRoom(v.x, v.y)).toBe(true);
  });
  it("carregada fora da sala, volta para dentro dela depois da falha", () => {
    const w = world();
    const r = new Robot(robotTemplate("tpl-resgate")!, w, 0, () => 0.3);
    r.cargo[0] = w.victims[0];
    r.cargo[0].held = true;
    r.place({ x: 450, y: 450, z: 0, angle: 0 });
    r.dropVictim();
    expect(r.cargo).toEqual([]);
    expect(w.victims[0].held).toBe(false);
    expect(w.inRoom(w.victims[0].x, w.victims[0].y)).toBe(true);
  });
});

describe("árbitro", () => {
  const walk = (p: Project, path?: (s: number) => { x: number; y: number; z: number; angle: number }) => {
    const w = new World(p);
    const ride = w.ride!;
    const ref = new Referee(w, ride);
    let verdict: ReturnType<Referee["update"]> = null;
    for (let s = 0; s <= ride.length + 40 && !verdict; s += 2) {
      const pose = path ? path(s) : ridePose(ride, s, 20);
      verdict = ref.update(s / 200, 0.01, { ...pose, moving: 200, nose: 78, front: 87, rear: -75 });
    }
    return { ref, verdict, ride };
  };
  const double = new Set<Shape>(["doubleDiag", "curveDiag"]);
  const all = (Object.keys(TILE_PATHS) as Shape[]).filter((s) => !["start", "finish", "silver", "black", "deadEnd"].includes(s));
  it.each(all)("%s: quem segue a linha passa sem falha", (shape) => {
    const cross = sideGroups({ ...emptyTile(), shape }).some((g) => g.includes(0) && g.includes(2)) && !double.has(shape);
    const p = cross
      ? arena([0, 1, "start", 1], [1, 1, "straight", 1], [2, 1, shape, 1], [3, 1, "straight", 1], [4, 1, "straight", 1], [5, 1, "finish", 1])
      : arena([0, 1, "start", 1], [1, 1, "straight", 1], [2, 1, shape, shape === "curve" ? 2 : 1], [2, 2, "curve", 0], [3, 2, "straight", 1], [4, 2, "finish", 1]);
    const { ref, ride } = walk(p);
    expect(ride.tiles.some((t) => t.at.tile.shape === shape)).toBe(true);
    expect(ref.index).toBe(ride.tiles.length - 1);
  });
  it("seguir reto onde a marcação manda virar é ramificação errada", () => {
    const p = EXAMPLES.find((e) => e.id === "intermediaria")!.arena();
    const s = until(run(p, loop("robo.motores(35, 35);")), failed);
    expect(s.referee.failures[0].kind).toBe("ramificacao");
    expect(s.referee.failures[0].reason).toMatch(/virar à esquerda/);
  });
  it("passar direto pela faixa vermelha é falha; parar sobre ela por 5 s encerra", () => {
    const p = straight(9, "gap");
    const s = until(run(p, loop("robo.motores(35, 35);")), failed);
    expect(s.referee.failures[0].kind).toBe("chegada");
    const ok = until(run(p, "void setup() {}\nvoid loop() { if (robo.cor(1) == VERMELHO) { robo.parar(); while (true) {} } robo.motores(35, 35); }"), failed);
    expect(ok.end?.reason).toBe("finish");
  });
  it("parar antes da faixa vira falha por ficar parado, com o motivo certo", () => {
    const s = until(run(straight(9, "gap"), "void setup() { robo.motores(35, 35); delay(10800); robo.parar(); }\nvoid loop() {}"), failed);
    expect(s.referee.failures[0]).toMatchObject({ kind: "parado" });
  });
  it("o capitão pode declarar a falha", () => {
    const s = run(straight(2, "gap"), loop("robo.motores(30, 30);"));
    for (let i = 0; i < 200; i++) s.step();
    s.declareFailure();
    s.declareFailure();
    expect(s.referee.failures).toHaveLength(1);
    expect(s.referee.failures[0].kind).toBe("capitao");
    expect(s.frame().score.total).toBeGreaterThan(0);
  });
  it("todo motivo tem regra e página do manual", () => {
    for (const f of Object.values(FAILURES)) {
      expect(f.page).toMatch(/^pp?\. \d/);
      expect(f.rule.length).toBeGreaterThan(10);
    }
  });
});

describe("robôs montados com peças", () => {
  it.each(Object.keys(KITS) as KitId[])("%s: sobe a rampa e passa pela crista", (kit) => {
    const robot = withParts(defaultRobot(), assemble(KITS[kit].plan("resgate")));
    const s = until(run(straight(2, "ramp"), loop("robo.motores(45, 45);"), { robot }), (x) => failed(x) || x.referee.index >= 3);
    expect(s.referee.failures).toEqual([]);
  });
});
