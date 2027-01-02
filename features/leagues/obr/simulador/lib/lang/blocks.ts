/**
 * Blocos → C++. Os blocos não têm motor próprio: viram o mesmo C++ que a
 * pessoa poderia escrever, e é esse texto que compila e roda. Lê o formato
 * salvo pelo Blockly, sem depender dele (dá para testar sem navegador).
 */
import type { CompileError } from "./compiler";

export interface BlockJson {
  type: string;
  id?: string;
  fields?: Record<string, unknown>;
  inputs?: Record<string, { block?: BlockJson; shadow?: BlockJson }>;
  next?: { block?: BlockJson };
  extraState?: { elseIfCount?: number; hasElse?: boolean };
  disabledReasons?: string[];
}
export interface WorkspaceJson {
  blocks?: { blocks?: BlockJson[] };
  variables?: { name: string; id: string }[];
}

export interface BlocksCpp {
  source: string;
  /** bloco que gerou cada linha (índice 0 = linha 1) */
  blocks: (string | null)[];
  /** problemas que só existem nos blocos */
  errors: CompileError[];
}

const RESERVED = new Set("int float bool void if else for while do return break continue const true false setup loop robo Serial delay millis abs min max constrain map sqrt random long short byte unsigned char double static HIGH LOW PI BRANCO PRETO VERDE VERMELHO PRATA NENHUMA VIVA MORTA switch class struct auto String goto template boolean ESQUERDA DIREITA INPUT OUTPUT INPUT_PULLUP pinMode digitalWrite analogWrite digitalRead analogRead pulseIn delayMicroseconds A0 A1 A2 A3 A4 A5 A6 A7 A8 A9 A10 A11 A12 A13 A14 A15".split(" "));

/** nome de variável ou função aceito pelo C++ */
export function identifier(name: string, used: Set<string>) {
  let base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!base || /^\d/.test(base)) base = `v_${base}`;
  if (RESERVED.has(base)) base = `${base}_`;
  let out = base;
  for (let n = 2; used.has(out); n++) out = `${base}_${n}`;
  used.add(out);
  return out;
}

const CMP: Record<string, string> = { EQ: "==", NEQ: "!=", LT: "<", LTE: "<=", GT: ">", GTE: ">=" };
const ARITH: Record<string, string> = { ADD: "+", MINUS: "-", MULTIPLY: "*", DIVIDE: "/" };
const CLAW: Record<string, string> = { ABRIR: "abrirGarra", FECHAR: "fecharGarra", LEVANTAR: "levantarGarra", BAIXAR: "baixarGarra" };

export function blocksToCpp(ws: WorkspaceJson): BlocksCpp {
  const lines: string[] = [];
  const ids: (string | null)[] = [];
  const errors: CompileError[] = [];
  const used = new Set<string>();
  const vars = new Map((ws.variables ?? []).map((v) => [v.id, identifier(v.name, used)]));
  const fns = new Map<string, string>();
  const tasks = new Map<string, string>();
  const tops = (ws.blocks?.blocks ?? []).filter((b) => !b.disabledReasons?.length);
  const put = (text: string, id: string | null = null) => {
    lines.push(text);
    ids.push(id);
  };
  const bad = (b: BlockJson, message: string) => {
    errors.push({ line: lines.length + 1, col: 1, message, ...(b.id ? { block: b.id } : {}) });
  };
  let counter = 0;

  const field = (b: BlockJson, name: string) => {
    const v = b.fields?.[name];
    return v && typeof v === "object" && "id" in v ? String((v as { id: unknown }).id) : String(v ?? "");
  };
  const sub = (b: BlockJson, name: string) => b.inputs?.[name]?.block ?? b.inputs?.[name]?.shadow;
  const variable = (b: BlockJson) => vars.get(field(b, "VAR")) ?? "variavel";
  const sensor = (b: BlockJson) => String(Math.max(1, Math.floor(Number(field(b, "N")) || 1)));
  const value = (b: BlockJson, name: string, empty: string): string => {
    const e = sub(b, name);
    return e ? expr(e) : empty;
  };

  /** nome, no C++, da tarefa que o bloco cita */
  function task(b: BlockJson): string {
    const t = tasks.get(field(b, "NOME").trim().toLowerCase());
    if (!t) bad(b, `Não há uma tarefa chamada “${field(b, "NOME")}”.`);
    return t ?? "tarefa";
  }

  /** modo de cada pino usado: os blocos escrevem o pinMode sozinhos, no começo do setup */
  const modes = new Map<string, string>();
  function pin(b: BlockJson, mode: string | null): string {
    const p = field(b, "PINO").trim().toUpperCase();
    if (!/^(A?\d{1,2})$/.test(p)) {
      bad(b, `“${field(b, "PINO")}” não é um pino. Escreva um número, como 5, ou um analógico, como A0.`);
      return "0";
    }
    if (mode && modes.has(p) && modes.get(p) !== mode) bad(b, `O pino ${p} está como entrada em um bloco e como saída, ou com outro resistor, em outro.`);
    if (mode) modes.set(p, mode);
    return p;
  }

  function expr(b: BlockJson): string {
    switch (b.type) {
      case "math_number": {
        const n = Number(field(b, "NUM"));
        return n < 0 ? `(${n})` : String(Number.isFinite(n) ? n : 0);
      }
      case "math_arithmetic": {
        const op = ARITH[field(b, "OP")] ?? "+";
        // nos blocos, 7 ÷ 2 é 3,5, como na escola
        const a = value(b, "A", "0");
        return `(${op === "/" ? `(float) ${a}` : a} ${op} ${value(b, "B", "0")})`;
      }
      case "math_modulo":
        return `((int) ${value(b, "DIVIDEND", "0")} % (int) ${value(b, "DIVISOR", "1")})`;
      case "math_constrain":
        return `constrain(${value(b, "VALUE", "0")}, ${value(b, "LOW", "0")}, ${value(b, "HIGH", "100")})`;
      case "math_random_int":
        return `random(${value(b, "FROM", "0")}, ${value(b, "TO", "0")} + 1)`;
      case "logic_boolean":
        return field(b, "BOOL") === "TRUE" ? "true" : "false";
      case "logic_compare":
        return `(${value(b, "A", "0")} ${CMP[field(b, "OP")] ?? "=="} ${value(b, "B", "0")})`;
      case "logic_operation":
        return `(${value(b, "A", "false")} ${field(b, "OP") === "OR" ? "||" : "&&"} ${value(b, "B", "false")})`;
      case "logic_negate":
        return `!${value(b, "BOOL", "false")}`;
      case "variables_get":
        return variable(b);
      case "obr_linha":
        return `robo.linha(${sensor(b)})`;
      case "obr_cor":
        return `(robo.cor(${sensor(b)}) == ${field(b, "COR") || "VERDE"})`;
      case "obr_distancia":
        return `robo.distancia(${sensor(b)})`;
      case "obr_toque":
        return `robo.toque(${sensor(b)})`;
      case "obr_giro":
        return "robo.giro()";
      case "obr_inclinacao":
        return "robo.inclinacao()";
      case "obr_vitima":
        return `(robo.vitima() == ${field(b, "TIPO") || "VIVA"})`;
      case "obr_rotacao":
        return `robo.rotacao(${field(b, "LADO") === "DIREITA" ? "DIREITA" : "ESQUERDA"})`;
      case "obr_ler_analogico":
        return `analogRead(${pin(b, null)})`;
      case "obr_ler_digital":
        return `(digitalRead(${pin(b, field(b, "MODO") === "PULLUP" ? "INPUT_PULLUP" : "INPUT")}) == ${field(b, "NIVEL") === "LOW" ? "LOW" : "HIGH"})`;
      case "obr_carga":
        return "robo.carga()";
      case "obr_camera_linha":
        return "robo.cameraLinha()";
      case "obr_camera_cor":
        return `robo.cameraCor(${field(b, "COR") || "VERDE"})`;
      case "obr_camera_vitima":
        return `(robo.cameraVitima() == ${field(b, "TIPO") || "VIVA"})`;
      case "obr_camera_valor":
        return field(b, "O") === "DISTANCIA" ? "robo.cameraVitimaDistancia()" : "robo.cameraVitimaX()";
      case "obr_recebeu":
        return "robo.recebeu()";
      case "obr_receber":
        return "robo.receber()";
      case "obr_tempo":
        return "millis()";
      case "obr_tarefa_rodando":
        return `robo.tarefaRodando(${task(b)})`;
      default:
        bad(b, `O bloco “${b.type}” não tem tradução.`);
        return "0";
    }
  }

  function chain(b: BlockJson | undefined, pad: string) {
    for (let c = b; c; c = c.next?.block) if (!c.disabledReasons?.length) statement(c, pad);
  }

  function statement(b: BlockJson, pad: string) {
    const id = b.id ?? null;
    const say = (t: string) => put(pad + t, id);
    const inner = `${pad}  `;
    switch (b.type) {
      case "controls_if": {
        const n = 1 + (b.extraState?.elseIfCount ?? 0);
        for (let i = 0; i < n; i++) {
          say(`${i ? "} else if" : "if"} (${value(b, `IF${i}`, "false")}) {`);
          chain(sub(b, `DO${i}`), inner);
        }
        if (b.extraState?.hasElse || sub(b, "ELSE")) {
          say("} else {");
          chain(sub(b, "ELSE"), inner);
        }
        return say("}");
      }
      case "controls_repeat_ext": {
        const i = `vez${++counter}`;
        say(`for (int ${i} = 0; ${i} < ${value(b, "TIMES", "0")}; ${i}++) {`);
        chain(sub(b, "DO"), inner);
        return say("}");
      }
      case "controls_whileUntil": {
        const cond = value(b, "BOOL", "false");
        say(field(b, "MODE") === "UNTIL" ? `while (!${cond}) {` : `while (${cond}) {`);
        chain(sub(b, "DO"), inner);
        return say("}");
      }
      case "controls_flow_statements":
        return say(field(b, "FLOW") === "CONTINUE" ? "continue;" : "break;");
      case "variables_set":
        return say(`${variable(b)} = ${value(b, "VALUE", "0")};`);
      case "math_change":
        return say(`${variable(b)} += ${value(b, "DELTA", "0")};`);
      case "obr_motores":
        return say(`robo.motores(${value(b, "ESQ", "0")}, ${value(b, "DIR", "0")});`);
      case "obr_parar":
        return say("robo.parar();");
      case "obr_esperar":
        return say(`delay(${value(b, "MS", "0")});`);
      case "obr_zerar_rotacao":
        return say("robo.zerarRotacao();");
      case "obr_pino":
        return say(`digitalWrite(${pin(b, "OUTPUT")}, ${field(b, "NIVEL") === "LOW" ? "LOW" : "HIGH"});`);
      case "obr_pwm":
        return say(`analogWrite(${pin(b, "OUTPUT")}, ${value(b, "VALOR", "0")});`);
      case "obr_enviar":
        return say(`robo.enviar(${value(b, "VALOR", "0")});`);
      case "obr_zerar_giro":
        return say("robo.zerarGiro();");
      case "obr_garra":
        return say(`robo.${CLAW[field(b, "ACAO")] ?? "abrirGarra"}();`);
      case "obr_dizer":
        return say(`Serial.println(${value(b, "VALOR", "0")});`);
      case "obr_esperar_ate":
        // a pausa curta deixa o processador livre para as outras tarefas
        return say(`while (!${value(b, "BOOL", "false")}) delay(5);`);
      case "obr_tarefa_mandar": {
        const t = task(b);
        if (field(b, "ACAO") === "PARAR") return say(`robo.pararTarefa(${t});`);
        return say(`robo.${once.has(t) ? "iniciar" : "repetir"}Tarefa(${t});`);
      }
      case "obr_fim":
        if (tasks.size) return say("robo.encerrar();");
        say("robo.parar();");
        return say("while (true) {}");
      case "obr_chamar": {
        const f = fns.get(field(b, "NOME").trim().toLowerCase());
        if (!f) return bad(b, `Não há uma função chamada “${field(b, "NOME")}”.`);
        return say(`${f}();`);
      }
      default:
        bad(b, `O bloco “${b.type}” não tem tradução.`);
    }
  }

  /** onde o setup começa */
  let at = 0;
  const only = (type: string) => tops.filter((b) => b.type === type);
  for (const f of only("obr_funcao")) {
    const key = field(f, "NOME").trim().toLowerCase();
    if (fns.has(key)) bad(f, `Há duas funções chamadas “${field(f, "NOME")}”.`);
    else fns.set(key, identifier(field(f, "NOME"), used));
  }
  /** tarefas que rodam uma vez só, e as que começam junto com o robô */
  const once = new Set<string>();
  const begin: [name: string, id: string | null][] = [];
  for (const b of only("obr_tarefa")) {
    const key = field(b, "NOME").trim().toLowerCase();
    if (tasks.has(key)) {
      bad(b, `Há duas tarefas chamadas “${field(b, "NOME")}”.`);
      continue;
    }
    const name = identifier(field(b, "NOME"), used);
    tasks.set(key, name);
    if (field(b, "VEZES") === "UMA") once.add(name);
    if (field(b, "QUANDO") !== "DEPOIS") begin.push([name, b.id ?? null]);
  }
  for (const v of vars.values()) put(`float ${v} = 0;`);
  if (vars.size) put("");
  for (const f of only("obr_funcao")) {
    put(`void ${fns.get(field(f, "NOME").trim().toLowerCase())}() {`, f.id ?? null);
    chain(sub(f, "DO"), "  ");
    put("}");
    put("");
  }
  for (const b of only("obr_tarefa")) {
    put(`void ${tasks.get(field(b, "NOME").trim().toLowerCase())}() {`, b.id ?? null);
    chain(sub(b, "DO"), "  ");
    put("}");
    put("");
  }
  for (const [type, name] of [
    ["obr_inicio", "setup"],
    ["obr_sempre", "loop"],
  ]) {
    const all = only(type);
    put(`void ${name}() {`, all[0]?.id ?? null);
    if (name === "setup") {
      at = lines.length;
      for (const [t, id] of begin) put(`  robo.${once.has(t) ? "iniciar" : "repetir"}Tarefa(${t});`, id);
    }
    all.forEach((b) => chain(sub(b, "DO"), "  "));
    put("}");
    if (name === "setup") put("");
  }
  if (modes.size) {
    const set = [...modes].map(([p, m]) => `  pinMode(${p}, ${m});`);
    lines.splice(at, 0, ...set);
    ids.splice(at, 0, ...set.map(() => null));
    for (const e of errors) if (e.line > at) e.line += set.length;
  }
  return { source: lines.join("\n"), blocks: ids, errors };
}
