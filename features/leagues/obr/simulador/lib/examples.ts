/** Arenas de treino do simulador, cada uma com o programa que a completa. */
import { defaultProject } from "@/features/quickbrick/arena-builder/lib/project";
import { emptyTile } from "@/features/quickbrick/arena-builder/lib/tiles";
import type { Hazard, Project, Rot, Shape, Tile } from "@/features/quickbrick/arena-builder/lib/types";
import type { BlockJson, WorkspaceJson } from "./lang/blocks";

export interface Example {
  id: string;
  label: string;
  level: "Iniciante" | "Intermediária" | "Avançada";
  goal: string;
  /** modelo do Criador de Robôs que combina com o programa */
  robotId: string;
  arena: () => Project;
  cpp: string;
  blocks: WorkspaceJson;
}

type Put = [x: number, y: number, shape: Shape, rot: Rot, hazards?: Hazard[], extra?: Partial<Tile>];
function arena(name: string, boards: [number, number][], tiles: Put[], extra: Partial<Project> = {}): Project {
  const p: Project = { ...defaultProject(), name, ...extra };
  p.boards = p.boards.map((b, i) => ({ ...b, col: boards[i][0], row: boards[i][1] }));
  for (const [x, y, shape, rot, hazards = [], more = {}] of tiles) {
    const b = p.boards.find((q) => x >= q.col && x < q.col + 3 && y >= q.row && y < q.row + 3)!;
    b.tiles[(y - b.row) * 3 + (x - b.col)] = { ...emptyTile(), shape, rot, hazards, ...more };
  }
  return p;
}

const beginner = () =>
  arena(
    "Primeira pista",
    [
      [0, 0],
      [3, 0],
      [6, 0],
    ],
    [
      [0, 1, "start", 1],
      [1, 1, "straight", 1],
      [2, 1, "curve", 2],
      [2, 2, "curve", 0],
      [3, 2, "straight", 1],
      [4, 2, "curve", 3],
      [4, 1, "straight", 0],
      [4, 0, "curve", 1],
      [5, 0, "finish", 1],
    ],
    { roomPos: { col: 0, row: 5 } },
  );

const intermediate = () =>
  arena(
    "Subida e cruzamentos",
    [
      [0, 0],
      [3, 0],
      [6, 0],
    ],
    [
      [0, 2, "start", 1],
      [1, 2, "straight", 1, ["gap"]],
      // marcação verde à esquerda de quem chega: virar à esquerda
      [2, 2, "cross", 0, [], { markTL: true }],
      [2, 1, "straight", 0],
      [2, 0, "curve", 1],
      [3, 0, "straight", 1, ["ramp"]],
      [4, 0, "straight", 1],
      [5, 0, "curve", 2],
      [5, 1, "straight", 2, ["gap"]],
      [5, 2, "curve", 0],
      [6, 2, "straight", 3, ["ramp"]],
      [7, 2, "straight", 1, ["bump"]],
      [8, 2, "curve", 3],
      // sem marcação: seguir em frente
      [8, 1, "cross", 0],
      [8, 0, "curve", 2],
      [7, 0, "straight", 1],
      [6, 0, "finish", 3],
    ],
    { roomPos: { col: 0, row: 5 } },
  );

/** o obstáculo fica no meio do tablado: o manual pede 25 cm até a borda, e quem desvia não cai */
const advanced = () =>
  arena(
    "Ponte e resgate",
    [
      [0, 0],
      [3, 0],
      [6, 0],
    ],
    [
      [0, 1, "start", 1],
      [1, 1, "straight", 1, ["obstacle"]],
      [2, 1, "straight", 1, ["gap"]],
      // passa por baixo da ponte
      [3, 1, "straight", 1, [], { over: { ...emptyTile(), shape: "straight" } }],
      [4, 1, "straight", 1, ["bump"]],
      [5, 1, "straight", 1],
      [6, 1, "curve", 2],
      [6, 2, "curve", 3],
      [5, 2, "straight", 3, ["ramp"]],
      [4, 2, "straight", 3, ["ramp"]],
      [3, 2, "curve", 0],
      [3, 0, "curve", 1],
      [4, 0, "straight", 3, ["ramp"]],
      [5, 0, "straight", 3, ["ramp"]],
      [6, 0, "straight", 1],
      [7, 0, "straight", 1, ["gap"]],
      [8, 0, "silver", 1],
      [8, 2, "black", 1],
      [7, 2, "curve", 0],
      [7, 1, "curve", 1],
      [8, 1, "finish", 1],
    ],
    {
      roomPos: { col: 9, row: 0 },
      rescue: {
        ...defaultProject().rescue,
        entrance: { wall: "W", cell: 0 },
        exit: { wall: "W", cell: 2 },
        green: "NE",
        red: "SE",
        victims: [
          { id: "a1", kind: "alive", x: 34, y: 45 },
          { id: "a2", kind: "alive", x: 68, y: 52 },
          { id: "d1", kind: "dead", x: 24, y: 40 },
        ],
      },
    },
  );

const FOLLOW_CPP = `// Seguidor de linha com dois sensores.
// linha(1) fica à esquerda e linha(2) à direita: 0 é branco, 100 é preto.

const int VELOCIDADE = 30;
const float FORCA = 0.35;  // quanto o robô corrige a direção

void setup() {
}

void loop() {
  int esquerda = robo.linha(1);
  int direita = robo.linha(2);

  // Os dois escuros ao mesmo tempo: chegou à faixa vermelha.
  if (esquerda > 30 && direita > 30) {
    robo.parar();
    while (true) {}
  }

  float erro = direita - esquerda;
  robo.motores(VELOCIDADE + erro * FORCA, VELOCIDADE - erro * FORCA);
}
`;

/** base do programa intermediário e do avançado (robô "Resgate completo") */
const RESCUE_BASE = `const int VELOCIDADE = 35;
const float FORCA = 0.9;

// Posição da linha: negativo à esquerda, positivo à direita.
float ultimoErro = 0;

float lerErro() {
  float soma = 0;
  float total = 0;
  for (int i = 1; i <= 5; i++) {
    int v = robo.linha(i);
    if (v > 25) {
      soma += v * (i - 3) * 16;
      total += v;
    }
  }
  if (total == 0) return 0;  // gap: segue reto
  return soma / total;
}

void seguirLinha() {
  float erro = lerErro();
  float correcao = erro * FORCA + (erro - ultimoErro) * 0.5;
  ultimoErro = erro;
  int base = VELOCIDADE;
  if (robo.inclinacao() > 8) base = 50;   // subida pede mais força
  if (robo.inclinacao() < -8) base = 22;  // descida pede calma
  robo.motores(base + correcao, base - correcao);
}

void girar(float graus) {
  robo.zerarGiro();
  int lado = 1;
  if (graus < 0) lado = -1;
  while (abs(robo.giro()) < abs(graus) - 1) {
    int potencia = 30;
    if (abs(graus) - abs(robo.giro()) < 25) potencia = 12;  // freia no fim
    robo.motores(potencia * lado, -potencia * lado);
  }
  robo.parar();
}

// Anda reto uma distância aproximada, em milissegundos.
void andar(int potencia, int tempo) {
  robo.motores(potencia, potencia);
  delay(tempo);
}

bool verde(int lado) {
  return robo.cor(lado) == VERDE;
}
`;

const GREEN = `
// Marcação verde antes do cruzamento: vira para o lado marcado.
void cruzamento() {
  bool esq = verde(1);
  bool dir = verde(2);
  if (!esq && !dir) return;
  andar(25, 60);
  esq = esq || verde(1);
  dir = dir || verde(2);
  andar(30, 900);
  if (esq && dir) girar(180);
  else if (esq) girar(-90);
  else girar(90);
}
`;

const MID_CPP = `// Gap, rampa e marcação verde, com o robô Resgate completo.

${RESCUE_BASE}${GREEN}
void setup() {
}

void loop() {
  if (robo.cor(1) == VERMELHO || robo.cor(2) == VERMELHO) {
    robo.parar();
    while (true) {}
  }
  cruzamento();
  seguirLinha();
}
`;

const HARD_CPP = `// Ponte, sala de resgate e obstáculo, com o robô Resgate completo.
// Ele atravessa a sala sem buscar as vítimas: esse é o seu desafio.

${RESCUE_BASE}
// Contorna pela direita e volta para a linha.
void desviar() {
  andar(-30, 300);
  girar(90);
  andar(35, 1500);
  girar(-90);
  andar(35, 3800);
  girar(-90);
  while (robo.linha(3) < 40) robo.motores(28, 28);
  andar(28, 700);
  girar(90);
}

// Entra em cima e sai embaixo, pela mesma parede.
void atravessarSala() {
  andar(35, 3000);
  girar(90);
  andar(35, 4950);
  girar(84);  // um pouco menos que 90: mira o meio da saída
  // segue até a fita preta da saída
  while (robo.linha(3) < 40) robo.motores(30, 30);
  andar(30, 400);
}

void setup() {
}

void loop() {
  if (robo.cor(1) == PRATA || robo.cor(2) == PRATA) atravessarSala();
  if (robo.cor(1) == VERMELHO || robo.cor(2) == VERMELHO) {
    robo.parar();
    while (true) {}
  }
  if (robo.distancia(1) < 6) desviar();
  seguirLinha();
}
`;

/* ------------------------------------------------------------------ */
/*                                blocos                              */
/* ------------------------------------------------------------------ */

let n = 0;
type In = Record<string, BlockJson | undefined>;
const b = (type: string, fields: Record<string, unknown> = {}, inputs: In = {}, extraState?: BlockJson["extraState"]): BlockJson => ({
  type,
  id: `ex${++n}`,
  ...(Object.keys(fields).length ? { fields } : {}),
  ...(Object.keys(inputs).length ? { inputs: Object.fromEntries(Object.entries(inputs).filter(([, v]) => v).map(([k, v]) => [k, { block: v! }])) } : {}),
  ...(extraState ? { extraState } : {}),
});
const seq = (...list: BlockJson[]): BlockJson | undefined => list.reduceRight<BlockJson | undefined>((next, x) => (next ? { ...x, next: { block: next } } : x), undefined);
const num = (v: number) => b("math_number", { NUM: v });
const get = (id: string) => b("variables_get", { VAR: { id } });
const set = (id: string, v: BlockJson) => b("variables_set", { VAR: { id } }, { VALUE: v });
const op = (o: string, x: BlockJson, y: BlockJson) => b("math_arithmetic", { OP: o }, { A: x, B: y });
const cmp = (o: string, x: BlockJson, y: BlockJson) => b("logic_compare", { OP: o }, { A: x, B: y });
const both = (o: string, x: BlockJson, y: BlockJson) => b("logic_operation", { OP: o }, { A: x, B: y });
const line = (i: number) => b("obr_linha", { N: String(i) });
const color = (i: number, c: string) => b("obr_cor", { N: String(i), COR: c });
const motors = (l: BlockJson, r: BlockJson) => b("obr_motores", {}, { ESQ: l, DIR: r });
const wait = (ms: number) => b("obr_esperar", {}, { MS: num(ms) });
const when = (cond: BlockJson, ...body: BlockJson[]) => b("controls_if", {}, { IF0: cond, DO0: seq(...body) });
const call = (name: string) => b("obr_chamar", { NOME: name });
const at = (x: number, y: number, block: BlockJson) => ({ ...block, x, y });
const workspace = (variables: [string, string][], blocks: BlockJson[]): WorkspaceJson & { blocks: { languageVersion: number } } => ({
  blocks: { languageVersion: 0, blocks },
  variables: variables.map(([id, name]) => ({ id, name })),
});

const FOLLOW_BLOCKS = workspace(
  [["erro", "erro"]],
  [
    at(
      24,
      24,
      b(
        "obr_sempre",
        {},
        {
          DO: seq(
            when(both("AND", cmp("GT", line(1), num(30)), cmp("GT", line(2), num(30))), b("obr_fim")),
            set("erro", op("MULTIPLY", op("MINUS", line(2), line(1)), num(0.35))),
            motors(op("ADD", num(30), get("erro")), op("MINUS", num(30), get("erro"))),
          ),
        },
      ),
    ),
  ],
);

/** seguidor com cinco sensores em blocos: pesa cada sensor pela distância ao centro */
const five = seq(
  set("erro", op("MULTIPLY", op("MINUS", op("ADD", op("MULTIPLY", line(5), num(2)), line(4)), op("ADD", op("MULTIPLY", line(1), num(2)), line(2))), num(0.13))),
  motors(op("ADD", num(32), get("erro")), op("MINUS", num(32), get("erro"))),
);
const turn = (name: string, sign: 1 | -1) =>
  b(
    "obr_funcao",
    { NOME: name },
    {
      DO: seq(
        motors(num(30), num(30)),
        wait(950),
        b("obr_zerar_giro"),
        b("controls_whileUntil", { MODE: "UNTIL" }, { BOOL: sign > 0 ? cmp("GT", b("obr_giro"), num(85)) : cmp("LT", b("obr_giro"), num(-85)), DO: motors(num(30 * sign), num(-30 * sign)) }),
        b("obr_parar"),
      ),
    },
  );

const MID_BLOCKS = workspace(
  [["erro", "erro"]],
  [
    at(
      24,
      24,
      b(
        "obr_sempre",
        {},
        {
          DO: seq(when(both("OR", color(1, "VERMELHO"), color(2, "VERMELHO")), b("obr_fim")), when(color(1, "VERDE"), call("virar à esquerda")), when(color(2, "VERDE"), call("virar à direita")), five!),
        },
      ),
    ),
    at(24, 430, turn("virar à esquerda", -1)),
    at(420, 430, turn("virar à direita", 1)),
  ],
);

const define = (name: string, ...body: BlockJson[]) => b("obr_funcao", { NOME: name }, { DO: seq(...body) });
const go = (power: number, ms: number) => [motors(num(power), num(power)), wait(ms)];
const until = (cond: BlockJson, ...body: BlockJson[]) => b("controls_whileUntil", { MODE: "UNTIL" }, { BOOL: cond, DO: seq(...body) });
const spin = (name: string, sign: 1 | -1) =>
  define(
    name,
    b("obr_zerar_giro"),
    until(sign > 0 ? cmp("GT", b("obr_giro"), num(86)) : cmp("LT", b("obr_giro"), num(-86)), motors(num(20 * sign), num(-20 * sign))),
    b("obr_parar"),
  );
const [RIGHT, LEFT] = ["girar à direita", "girar à esquerda"];

const HARD_BLOCKS = workspace(
  [["erro", "erro"]],
  [
    at(
      24,
      24,
      b(
        "obr_sempre",
        {},
        {
          DO: seq(
            when(both("OR", color(1, "VERMELHO"), color(2, "VERMELHO")), b("obr_fim")),
            when(both("OR", color(1, "PRATA"), color(2, "PRATA")), call("atravessar a sala")),
            when(cmp("LT", b("obr_distancia", { N: "1" }), num(6)), call("desviar")),
            five!,
          ),
        },
      ),
    ),
    at(
      24,
      640,
      define(
        "desviar",
        ...go(-30, 300),
        call(RIGHT),
        ...go(35, 1500),
        call(LEFT),
        ...go(35, 3800),
        call(LEFT),
        until(cmp("GT", line(3), num(40)), motors(num(28), num(28))),
        ...go(28, 700),
        call(RIGHT),
      ),
    ),
    at(560, 640, define("atravessar a sala", ...go(35, 3000), call(RIGHT), ...go(35, 5000), call(RIGHT), until(cmp("GT", line(3), num(40)), motors(num(30), num(30))), ...go(30, 400))),
    at(24, 1420, spin(RIGHT, 1)),
    at(560, 1420, spin(LEFT, -1)),
  ],
);

export const EXAMPLES: Example[] = [
  {
    id: "iniciante",
    label: "Primeira pista",
    level: "Iniciante",
    goal: "Seguir a linha pelas curvas e parar na faixa vermelha.",
    robotId: "tpl-seguidor",
    arena: beginner,
    cpp: FOLLOW_CPP,
    blocks: FOLLOW_BLOCKS,
  },
  {
    id: "intermediaria",
    label: "Subida e cruzamentos",
    level: "Intermediária",
    goal: "Passar por gaps, virar na marcação verde, subir e descer a rampa.",
    robotId: "tpl-resgate",
    arena: intermediate,
    cpp: MID_CPP,
    blocks: MID_BLOCKS,
  },
  {
    id: "avancada",
    label: "Ponte e resgate",
    level: "Avançada",
    goal: "Desviar do obstáculo, cruzar a ponte, atravessar a sala e, se conseguir, salvar as vítimas.",
    robotId: "tpl-resgate",
    arena: advanced,
    cpp: HARD_CPP,
    blocks: HARD_BLOCKS,
  },
];

export const EMPTY_CPP = `void setup() {\n}\n\nvoid loop() {\n}\n`;
