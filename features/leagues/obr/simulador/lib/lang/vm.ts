import { API, type RobotHost } from "./api";
import { Op, type Program } from "./compiler";

/** tempo que um comando gasta no robô, ms */
export const STATEMENT_MS = 0.02;
const MAX_DEPTH = 100;

export class RuntimeError extends Error {
  constructor(public line: number, message: string) {
    super(message);
  }
}

type Value = number | string | number[];
interface Frame {
  pc: number;
  base: number;
}

/**
 * Executa o programa em tempo simulado. Cada comando custa uma fração de
 * milissegundo, então `while (true) {}` não trava nada: ele só gasta o tempo
 * da rodada, e quem chama retoma o controle a cada `run`.
 */
export class Vm {
  /** relógio do programa, ms */
  time = 0;
  /** linha do comando atual */
  line = 0;
  /** comandos executados (o passo a passo observa este número) */
  statements = 0;
  private pc = 0;
  private stack: Value[] = [];
  private locals: Value[] = [];
  private frames: Frame[] = [];
  private globals: Value[];
  private base = 0;
  private phase: "init" | "setup" | "loop" = "init";

  constructor(private program: Program, private host: RobotHost) {
    this.globals = new Array(program.globals).fill(0);
    this.pc = program.init;
  }

  /** roda até o relógio do programa alcançar `until` (ou até o próximo comando, com `single`) */
  run(until: number, single = false) {
    const { code, lines, fns } = this.program;
    const s = this.stack;
    const from = this.statements;
    while (this.time < until) {
      const [op, a, b] = code[this.pc];
      const at = this.pc++;
      switch (op) {
        case Op.Stmt:
          this.line = lines[at];
          this.statements++;
          this.time += STATEMENT_MS;
          if (single && this.statements > from) return;
          break;
        case Op.Const:
          s.push(a as Value);
          break;
        case Op.LoadG:
          s.push(this.globals[a as number]);
          break;
        case Op.StoreG:
          this.globals[a as number] = s[s.length - 1];
          break;
        case Op.LoadL:
          s.push(this.locals[this.base + (a as number)]);
          break;
        case Op.StoreL:
          this.locals[this.base + (a as number)] = s[s.length - 1];
          break;
        case Op.LoadIx: {
          const i = s.pop() as number;
          s.push(this.list(a as number, b!, i, lines[at])[i]);
          break;
        }
        case Op.StoreIx: {
          const v = s.pop() as number;
          const i = s.pop() as number;
          this.list(a as number, b!, i, lines[at])[i] = v;
          s.push(v);
          break;
        }
        case Op.NewArr:
          s.push(new Array(a as number).fill(0));
          break;
        case Op.Add:
          this.bin((x, y) => x + y);
          break;
        case Op.Sub:
          this.bin((x, y) => x - y);
          break;
        case Op.Mul:
          this.bin((x, y) => x * y);
          break;
        case Op.Div:
          this.bin((x, y) => x / y);
          break;
        case Op.DivI:
        case Op.Mod: {
          const y = s.pop() as number;
          const x = s.pop() as number;
          if (y === 0) throw new RuntimeError(lines[at], "Divisão por zero.");
          s.push(op === Op.Mod ? x % y : Math.trunc(x / y));
          break;
        }
        case Op.Neg:
          s.push(-(s.pop() as number));
          break;
        case Op.Not:
          s.push(s.pop() ? 0 : 1);
          break;
        case Op.Lt:
          this.bin((x, y) => +(x < y));
          break;
        case Op.Le:
          this.bin((x, y) => +(x <= y));
          break;
        case Op.Gt:
          this.bin((x, y) => +(x > y));
          break;
        case Op.Ge:
          this.bin((x, y) => +(x >= y));
          break;
        case Op.Eq:
          this.bin((x, y) => +(x === y));
          break;
        case Op.Ne:
          this.bin((x, y) => +(x !== y));
          break;
        case Op.ToInt: {
          // inteiros de 32 bits, como no ESP32; NaN vira 0
          s.push(Math.trunc(s.pop() as number) | 0);
          break;
        }
        case Op.ToBool:
          s.push(s.pop() ? 1 : 0);
          break;
        case Op.Jmp:
          this.pc = a as number;
          break;
        case Op.Jz:
          if (!s.pop()) this.pc = a as number;
          break;
        case Op.Jnz:
          if (s.pop()) this.pc = a as number;
          break;
        case Op.Dup:
          s.push(s[s.length - 1]);
          break;
        case Op.Pop:
          s.pop();
          break;
        case Op.Call: {
          const fn = fns[a as number];
          if (this.frames.length >= MAX_DEPTH) throw new RuntimeError(lines[at], `A função ${fn.name} chamou a si mesma vezes demais.`);
          this.frames.push({ pc: this.pc, base: this.base });
          this.enter(a as number, b!);
          // custo da chamada: recursão sem comandos também gasta tempo
          this.time += STATEMENT_MS;
          break;
        }
        case Op.Ret: {
          const f = this.frames.pop();
          if (!f) {
            this.next();
            break;
          }
          this.locals.length = this.base;
          this.base = f.base;
          this.pc = f.pc;
          break;
        }
        case Op.Api: {
          const fn = API[a as number];
          const n = b!;
          const args = s.splice(s.length - n, n) as (number | string)[];
          this.time += fn.cost;
          this.line = lines[at];
          let v = 0;
          if (fn.name === "delay") this.time += Math.max(0, args[0] as number);
          else if (fn.name === "delayMicroseconds") this.time += Math.max(0, args[0] as number) / 1000;
          else if (fn.name === "millis") v = Math.floor(this.time);
          else {
            try {
              v = this.host.call(fn.name, args, this.time);
            } catch (e) {
              throw e instanceof RuntimeError ? e : new RuntimeError(lines[at], e instanceof Error ? e.message : String(e));
            }
          }
          s.push(v);
          break;
        }
      }
    }
  }

  private bin(f: (x: number, y: number) => number) {
    const y = this.stack.pop() as number;
    const x = this.stack.pop() as number;
    this.stack.push(f(x, y));
  }

  private list(slot: number, global: number, i: number, line: number): number[] {
    const l = (global ? this.globals[slot] : this.locals[this.base + slot]) as number[];
    if (!(i >= 0 && i < l.length)) throw new RuntimeError(line, `A lista tem posições de 0 a ${l.length - 1}, mas o programa pediu a posição ${i}.`);
    return l;
  }

  private enter(index: number, args: number) {
    const fn = this.program.fns[index];
    this.base = this.locals.length;
    for (let i = 0; i < fn.locals; i++) this.locals.push(0);
    for (let i = args - 1; i >= 0; i--) this.locals[this.base + i] = this.stack.pop()!;
    this.pc = fn.at;
  }

  /** fim de init, setup ou loop: chama o seguinte */
  private next() {
    this.stack.length = 0;
    this.locals.length = 0;
    this.base = 0;
    this.phase = this.phase === "init" ? "setup" : "loop";
    this.enter(this.phase === "setup" ? this.program.setup : this.program.loop, 0);
    this.time += STATEMENT_MS;
  }
}
