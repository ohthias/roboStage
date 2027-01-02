import { API, type RobotHost } from "./api";
import { Op, type Program } from "./compiler";

/** tempo que um comando gasta no robô, ms */
export const STATEMENT_MS = 0.02;
const MAX_DEPTH = 100;
/** tempo que uma tarefa usa o processador antes de passar a vez, ms (o tique do FreeRTOS) */
export const SLICE_MS = 1;
/** ações da garra e outras demoradas: quem as pede espera, e as outras tarefas seguem */
const WAIT_MS = 5;
/** tarefas ao mesmo tempo, com o programa principal */
export const MAX_TASKS = 8;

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

/** um fio de execução: o programa principal ou uma tarefa */
interface Thread {
  name: string;
  /** função da tarefa; `null` = programa principal (setup e loop) */
  fn: number | null;
  repeat: boolean;
  /** dormindo até esta hora */
  wake: number;
  line: number;
  pc: number;
  base: number;
  stack: Value[];
  locals: Value[];
  frames: Frame[];
}

export interface TaskState {
  /** nome da função; vazio = programa principal */
  name: string;
  /** comando em que está */
  line: number;
  /** parada num delay ou numa ação demorada */
  waiting: boolean;
}

/**
 * Executa o programa em tempo simulado. Cada comando custa uma fração de
 * milissegundo, então `while (true) {}` não trava nada: ele só gasta o tempo
 * da rodada, e quem chama retoma o controle a cada `run`.
 *
 * As tarefas dividem um processador só, como num ESP32 ou num Arduino com
 * RTOS: cada uma usa a vez por `SLICE_MS`, e quem está num `delay` cede a vez.
 * A ordem é fixa: o mesmo programa dá sempre o mesmo resultado.
 */
export class Vm {
  /** relógio do programa, ms */
  time = 0;
  /** comandos executados (o passo a passo observa este número) */
  statements = 0;
  private threads: Thread[];
  private main: Thread;
  /** quem está com a vez */
  private cur: Thread;
  private globals: Value[];
  private phase: "init" | "setup" | "loop" = "init";

  constructor(private program: Program, private host: RobotHost) {
    this.globals = new Array(program.globals).fill(0);
    this.main = { name: "", fn: null, repeat: true, wake: 0, line: 0, pc: program.init, base: 0, stack: [], locals: [], frames: [] };
    this.cur = this.main;
    this.threads = [this.main];
  }

  /** linha do programa principal */
  get line() {
    return this.main.line;
  }
  /** nome da tarefa que está com a vez; vazio = programa principal */
  get current() {
    return this.cur.name;
  }
  /** o que está rodando agora, com o programa principal primeiro */
  get tasks(): TaskState[] {
    return this.threads.map(({ name, line, wake }) => ({ name, line, waiting: wake > this.time }));
  }

  /** roda até o relógio do programa alcançar `until` (ou até o próximo comando, com `single`) */
  run(until: number, single = false) {
    const from = this.statements;
    while (this.time < until) {
      if (!this.pick(until)) return;
      this.slice(until, single);
      if (single && this.statements > from) return;
    }
  }

  /** passa a vez à próxima tarefa acordada; se todas dormem, adianta o relógio */
  private pick(until: number): boolean {
    const { threads } = this;
    const from = threads.indexOf(this.cur);
    for (let i = 1; i <= threads.length; i++) {
      const t = threads[(from + i) % threads.length];
      if (t.wake > this.time) continue;
      this.cur = t;
      return true;
    }
    const next = Math.min(...threads.map((t) => t.wake));
    // programa encerrado: ninguém mais acorda
    this.time = Number.isFinite(next) ? next : until;
    return this.time < until && this.pick(until);
  }

  /** a vez de uma tarefa: acaba no fim do tempo dela, num `delay` ou quando ela termina */
  private slice(until: number, single: boolean) {
    const { code, lines, fns } = this.program;
    const t = this.cur;
    const s = t.stack;
    const turn = () => (this.threads.length > 1 ? Math.min(until, this.time + SLICE_MS) : until);
    let limit = turn();
    while (this.time < limit) {
      const [op, a, b] = code[t.pc];
      const at = t.pc++;
      switch (op) {
        case Op.Stmt:
          t.line = lines[at];
          this.statements++;
          this.time += STATEMENT_MS;
          if (single) return;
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
          s.push(t.locals[t.base + (a as number)]);
          break;
        case Op.StoreL:
          t.locals[t.base + (a as number)] = s[s.length - 1];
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
          t.pc = a as number;
          break;
        case Op.Jz:
          if (!s.pop()) t.pc = a as number;
          break;
        case Op.Jnz:
          if (s.pop()) t.pc = a as number;
          break;
        case Op.Dup:
          s.push(s[s.length - 1]);
          break;
        case Op.Pop:
          s.pop();
          break;
        case Op.Call: {
          const fn = fns[a as number];
          if (t.frames.length >= MAX_DEPTH) throw new RuntimeError(lines[at], `A função ${fn.name} chamou a si mesma vezes demais.`);
          t.frames.push({ pc: t.pc, base: t.base });
          this.enter(t, a as number, b!);
          // custo da chamada: recursão sem comandos também gasta tempo
          this.time += STATEMENT_MS;
          break;
        }
        case Op.Ret: {
          const f = t.frames.pop();
          if (!f) {
            if (!this.next()) return;
            break;
          }
          t.locals.length = t.base;
          t.base = f.base;
          t.pc = f.pc;
          break;
        }
        case Op.Api: {
          const fn = API[a as number];
          const n = b!;
          const args = s.splice(s.length - n, n) as (number | string)[];
          const wait = fn.name === "delay" ? Math.max(0, args[0] as number) : fn.name === "delayMicroseconds" ? Math.max(0, args[0] as number) / 1000 : fn.cost >= WAIT_MS ? fn.cost : 0;
          if (fn.cost < WAIT_MS) this.time += fn.cost;
          t.line = lines[at];
          let v = 0;
          if (fn.name === "millis") v = Math.floor(this.time);
          else if (fn.group === "Tarefas") v = this.control(fn.name, args[0] as number, lines[at]);
          else if (!fn.name.startsWith("delay")) {
            // uma ação demorada vale já, e quem a pediu espera o tempo dela
            const now = this.time;
            if (wait) this.time += wait;
            try {
              v = this.host.call(fn.name, args, this.time);
            } catch (e) {
              throw e instanceof RuntimeError ? e : new RuntimeError(lines[at], e instanceof Error ? e.message : String(e));
            }
            this.time = now;
          }
          s.push(v);
          if (wait) {
            t.wake = this.time + wait;
            return;
          }
          if (fn.group === "Tarefas") {
            // parou a si mesma, ou encerrou o programa
            if (this.cur !== t || t.wake > this.time) return;
            // quem inicia uma tarefa termina a própria vez antes de ela começar
            limit = turn();
          }
          break;
        }
      }
    }
  }

  private control(name: string, fn: number, line: number): number {
    const at = this.threads.findIndex((t) => t.fn === fn);
    switch (name) {
      case "robo.tarefaRodando":
        return at >= 0 ? 1 : 0;
      case "robo.pararTarefa":
        if (at >= 0) this.drop(this.threads[at]);
        return 0;
      case "robo.encerrar":
        this.host.call("robo.parar", [], this.time);
        this.threads = [this.main];
        this.main.wake = Infinity;
        return 0;
      default: {
        if (at >= 0) return 0;
        if (this.threads.length > MAX_TASKS) throw new RuntimeError(line, `São no máximo ${MAX_TASKS} tarefas ao mesmo tempo. Pare uma antes de iniciar outra.`);
        const t: Thread = { name: this.program.fns[fn].name, fn, repeat: name === "robo.repetirTarefa", wake: 0, line, pc: 0, base: 0, stack: [], locals: [], frames: [] };
        this.enter(t, fn, 0);
        this.threads.push(t);
        return 0;
      }
    }
  }

  /** tira a tarefa da fila; se era ela que estava com a vez, a próxima é a seguinte */
  private drop(t: Thread) {
    const i = this.threads.indexOf(t);
    if (t === this.cur) this.cur = this.threads[i - 1];
    this.threads = this.threads.filter((x) => x !== t);
  }

  private bin(f: (x: number, y: number) => number) {
    const { stack } = this.cur;
    const y = stack.pop() as number;
    const x = stack.pop() as number;
    stack.push(f(x, y));
  }

  private list(slot: number, global: number, i: number, line: number): number[] {
    const l = (global ? this.globals[slot] : this.cur.locals[this.cur.base + slot]) as number[];
    if (!(i >= 0 && i < l.length)) throw new RuntimeError(line, `A lista tem posições de 0 a ${l.length - 1}, mas o programa pediu a posição ${i}.`);
    return l;
  }

  private enter(t: Thread, index: number, args: number) {
    const fn = this.program.fns[index];
    t.base = t.locals.length;
    for (let i = 0; i < fn.locals; i++) t.locals.push(0);
    for (let i = args - 1; i >= 0; i--) t.locals[t.base + i] = t.stack.pop()!;
    t.pc = fn.at;
  }

  /** fim de init, setup, loop ou de uma tarefa: chama o seguinte; `false` se a tarefa acabou */
  private next(): boolean {
    const t = this.cur;
    t.stack.length = 0;
    t.locals.length = 0;
    t.base = 0;
    this.time += STATEMENT_MS;
    if (t.fn === null) {
      this.phase = this.phase === "init" ? "setup" : "loop";
      this.enter(t, this.phase === "setup" ? this.program.setup : this.program.loop, 0);
      return true;
    }
    if (!t.repeat) {
      this.drop(t);
      return false;
    }
    this.enter(t, t.fn, 0);
    return true;
  }
}
