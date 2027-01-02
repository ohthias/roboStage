/**
 * C++ do simulador: um subconjunto no estilo Arduino (setup e loop), compilado
 * para instruções simples que a máquina virtual (`vm.ts`) executa. Nada do que
 * a pessoa escreve vira JavaScript: não há `eval`, e o programa só enxerga a
 * API do robô.
 */
import { API, API_INDEX, CONSTANTS, LOCKED, type ApiFn, type ValueType } from "./api";

export interface CompileError {
  line: number;
  col: number;
  message: string;
  /** bloco que causou o erro, quando o programa veio de blocos */
  block?: string;
}

export const enum Op {
  Const,
  LoadG,
  StoreG,
  LoadL,
  StoreL,
  LoadIx,
  StoreIx,
  NewArr,
  Add,
  Sub,
  Mul,
  Div,
  DivI,
  Mod,
  Neg,
  Not,
  Lt,
  Le,
  Gt,
  Ge,
  Eq,
  Ne,
  ToInt,
  ToBool,
  Jmp,
  Jz,
  Jnz,
  Dup,
  Pop,
  Call,
  Ret,
  Api,
  Stmt,
}

/** [operação, a, b] */
export type Instr = [Op, (number | string)?, number?];

export interface CompiledFn {
  name: string;
  at: number;
  params: number;
  locals: number;
}
export interface Program {
  code: Instr[];
  lines: number[];
  fns: CompiledFn[];
  setup: number;
  loop: number;
  globals: number;
  /** instruções que iniciam as variáveis globais */
  init: number;
}
export type CompileResult = { ok: true; program: Program; warnings: CompileError[] } | { ok: false; errors: CompileError[] };

/* ------------------------------------------------------------------ */
/*                                léxico                              */
/* ------------------------------------------------------------------ */

type Tok = { k: "id" | "num" | "str" | "op" | "eof"; v: string; line: number; col: number; int?: boolean };

class Failure extends Error {
  constructor(public at: { line: number; col: number }, message: string) {
    super(message);
  }
}

const OPS = ["<<=", ">>=", "==", "!=", "<=", ">=", "&&", "||", "++", "--", "+=", "-=", "*=", "/=", "%=", "<<", ">>", "->", "::"];

function lex(src: string, warnings: CompileError[]): Tok[] {
  const out: Tok[] = [];
  const defines = new Map<string, Tok[]>();
  let line = 1;
  let i = 0;
  let start = 0;
  const col = () => i - start + 1;
  const fail = (m: string) => {
    throw new Failure({ line, col: col() }, m);
  };
  const push = (t: Tok) => {
    const d = t.k === "id" ? defines.get(t.v) : undefined;
    if (d) out.push(...d.map((x) => ({ ...x, line: t.line, col: t.col })));
    else out.push(t);
  };
  while (i < src.length) {
    const c = src[i];
    if (c === "\n") {
      line++;
      i++;
      start = i;
    } else if (/\s/.test(c)) i++;
    else if (src.startsWith("//", i)) while (i < src.length && src[i] !== "\n") i++;
    else if (src.startsWith("/*", i)) {
      const at = { line, col: col() };
      while (i < src.length && !src.startsWith("*/", i)) {
        if (src[i] === "\n") {
          line++;
          start = i + 1;
        }
        i++;
      }
      if (i >= src.length) throw new Failure(at, "Este comentário foi aberto com /* e não foi fechado com */.");
      i += 2;
    } else if (c === "#") {
      let end = src.indexOf("\n", i);
      if (end < 0) end = src.length;
      const text = src.slice(i, end).replace(/\/\/.*$/, "").trim();
      const def = /^#\s*define\s+([A-Za-z_]\w*)\s+(.+)$/.exec(text);
      if (def) defines.set(def[1], lex(def[2], warnings).filter((t) => t.k !== "eof"));
      else if (/^#\s*include/.test(text)) warnings.push({ line, col: 1, message: "O #include foi ignorado: a API do robô já está disponível." });
      else if (/^#\s*define\s+[A-Za-z_]\w*\(/.test(text) || text.length) fail("Só há suporte a #define simples, como #define VELOCIDADE 40.");
      i = end;
    } else if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_]\w*/.exec(src.slice(i, i + 200))![0];
      push({ k: "id", v: m, line, col: col() });
      i += m.length;
    } else if (/\d/.test(c) || (c === "." && /\d/.test(src[i + 1] ?? ""))) {
      const m = /^(0[xX][0-9a-fA-F]+|(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?)([fFuUlL]*)/.exec(src.slice(i, i + 60))!;
      const hex = /^0x/i.test(m[1]);
      push({ k: "num", v: m[1], line, col: col(), int: hex || (!/[.eE]/.test(m[1]) && !/f/i.test(m[4])) });
      i += m[0].length;
      if (/[A-Za-z_]/.test(src[i] ?? "")) fail("Um nome não pode começar com número.");
    } else if (c === '"') {
      const at = { line, col: col() };
      let v = "";
      i++;
      while (i < src.length && src[i] !== '"') {
        if (src[i] === "\n") throw new Failure(at, "Faltou fechar as aspas deste texto.");
        if (src[i] === "\\") {
          i++;
          v += src[i] === "n" ? "\n" : src[i] === "t" ? "\t" : (src[i] ?? "");
        } else v += src[i];
        i++;
      }
      if (i >= src.length) throw new Failure(at, "Faltou fechar as aspas deste texto.");
      push({ k: "str", v, ...at });
      i++;
    } else {
      const two = OPS.find((o) => src.startsWith(o, i)) ?? c;
      if (!OPS.includes(two) && !"+-*/%=<>!&|(){}[];,.?:~^".includes(c)) fail(`Não entendi o símbolo “${c}”.`);
      push({ k: "op", v: two, line, col: col() });
      i += two.length;
    }
  }
  out.push({ k: "eof", v: "", line, col: col() });
  return out;
}

/* ------------------------------------------------------------------ */
/*                         análise e geração                          */
/* ------------------------------------------------------------------ */

interface Sym {
  type: ValueType;
  slot: number;
  global: boolean;
  isConst: boolean;
  size: number | null;
}
interface FnSig {
  name: string;
  returns: ValueType;
  params: { name: string; type: ValueType }[];
  index: number;
  bodyAt: number;
  tok: Tok;
}

const TYPES: Record<string, ValueType> = { int: "int", long: "int", short: "int", byte: "int", unsigned: "int", char: "int", float: "float", double: "float", bool: "bool", boolean: "bool", void: "void" };
const NO_SUPPORT: Record<string, string> = {
  String: "O tipo String não existe aqui. Escreva o texto direto no Serial.print.",
  class: "Classes não são aceitas no simulador.",
  struct: "Structs não são aceitas no simulador.",
  switch: "O switch não é aceito. Use if e else if.",
  goto: "O goto não é aceito.",
  template: "Templates não são aceitos.",
  auto: "Escreva o tipo da variável: int, float ou bool.",
};
const ARDUINO: Record<string, string> = {
  attachInterrupt: "robo.rotacao(ESQUERDA)",
  Servo: "robo.abrirGarra() e as outras funções da garra",
  Wire: "robo.giro() ou robo.cor(1)",
};

const isNum = (t: ValueType) => t === "int" || t === "float" || t === "bool";
const NAMES: Record<ValueType, string> = { int: "número inteiro", float: "número", bool: "verdadeiro ou falso", string: "texto", void: "nada", task: "o nome de uma função" };

class Compiler {
  p = 0;
  code: Instr[] = [];
  lines: number[] = [];
  errors: CompileError[] = [];
  scopes: Map<string, Sym>[] = [new Map()];
  fns = new Map<string, FnSig>();
  compiled: CompiledFn[] = [];
  globals = 0;
  locals = 0;
  maxLocals = 0;
  inFn: FnSig | null = null;
  loops: { breaks: number[]; continues: number[] }[] = [];

  constructor(public toks: Tok[]) {}

  /* ---------- utilitários ---------- */
  get t() {
    return this.toks[this.p];
  }
  is(v: string) {
    return this.t.k !== "str" && this.t.v === v;
  }
  eat(v: string) {
    if (!this.is(v)) return false;
    this.p++;
    return true;
  }
  err(at: { line: number; col: number }, message: string) {
    if (this.errors.length < 20 && !this.errors.some((e) => e.line === at.line && e.message === message)) this.errors.push({ line: at.line, col: at.col, message });
  }
  need(v: string, why?: string) {
    if (this.eat(v)) return;
    // ponto e vírgula que falta: o erro está no fim da linha anterior
    const prev = this.toks[this.p - 1];
    const at = v === ";" && prev ? { line: prev.line, col: prev.col + prev.v.length } : this.t;
    throw new Failure(at, why ?? (v === ";" ? "Faltou o ponto e vírgula (;) no fim da linha." : `Esperava “${v}”${this.t.k === "eof" ? ", mas o programa acabou" : ` e encontrei “${this.t.v}”`}.`));
  }
  emit(op: Op, a?: number | string, b?: number, line = this.t.line) {
    this.code.push([op, a, b]);
    this.lines.push(line);
    return this.code.length - 1;
  }
  patch(at: number) {
    this.code[at][1] = this.code.length;
  }
  find(name: string): Sym | undefined {
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      const s = this.scopes[i].get(name);
      if (s) return s;
    }
  }

  /* ---------- tipos ---------- */
  typeAhead() {
    return this.t.k === "id" && (this.t.v in TYPES || this.t.v === "const" || this.t.v === "static");
  }
  parseType(): { type: ValueType; isConst: boolean } {
    let isConst = false;
    let type: ValueType | null = null;
    while (this.t.k === "id" && (this.t.v in TYPES || this.t.v === "const" || this.t.v === "static")) {
      if (this.t.v === "const") isConst = true;
      else if (this.t.v === "static") this.err(this.t, "Variáveis static não são aceitas. Declare a variável fora da função.");
      else type = type === "float" ? "float" : TYPES[this.t.v];
      this.p++;
    }
    if (!type) throw new Failure(this.t, "Esperava um tipo: int, float, bool ou void.");
    if (this.is("*") || this.is("&")) throw new Failure(this.t, "Ponteiros e referências não são aceitos no simulador.");
    return { type, isConst };
  }
  name(): Tok {
    const t = this.t;
    if (t.k !== "id") throw new Failure(t, "Esperava um nome.");
    if (t.v in TYPES || ["if", "else", "for", "while", "do", "return", "break", "continue"].includes(t.v)) throw new Failure(t, `“${t.v}” é uma palavra reservada e não pode ser um nome.`);
    this.p++;
    return t;
  }

  /* ---------- programa ---------- */
  program(): Program | null {
    // 1ª passada: assinaturas das funções, para poder chamar antes de declarar
    this.signatures();
    while (this.t.k !== "eof") {
      if (this.eat(";")) continue;
      this.unsupported();
      const { type, isConst } = this.parseType();
      const name = this.name();
      if (this.is("(")) this.fn(type, name);
      else this.declRest(type, isConst, name, true);
    }
    return this.finish();
  }
  /** globais e funções se alternam no texto; o início das globais precisa rodar todo de uma vez */
  globalInit: { code: Instr[]; lines: number[] } = { code: [], lines: [] };
  finish(): Program | null {
    for (const need of ["setup", "loop"])
      if (!this.fns.has(need)) this.err({ line: 1, col: 1 }, need === "setup" ? "Falta a função void setup(), que roda uma vez no começo." : "Falta a função void loop(), que se repete.");
      else if (this.fns.get(need)!.params.length || this.fns.get(need)!.returns !== "void") this.err(this.fns.get(need)!.tok, `A função ${need} deve ser escrita como void ${need}().`);
    if (this.errors.length) return null;
    const at = this.code.length;
    this.code.push(...this.globalInit.code, [Op.Ret]);
    this.lines.push(...this.globalInit.lines, 0);
    return { code: this.code, lines: this.lines, fns: this.compiled, setup: this.fns.get("setup")!.index, loop: this.fns.get("loop")!.index, globals: this.globals, init: at };
  }
  unsupported() {
    if (this.t.k === "id" && Object.hasOwn(NO_SUPPORT, this.t.v)) throw new Failure(this.t, NO_SUPPORT[this.t.v]);
  }
  signatures() {
    const save = this.p;
    let depth = 0;
    while (this.t.k !== "eof") {
      if (this.is("{")) depth++;
      else if (this.is("}")) depth--;
      else if (depth === 0 && this.typeAhead()) {
        const { type } = this.parseType();
        if (this.t.k === "id" && this.toks[this.p + 1]?.v === "(") {
          const tok = this.name();
          this.p++;
          const params: FnSig["params"] = [];
          while (!this.is(")")) {
            const p = this.parseType();
            if (p.type === "void" && this.is(")")) break;
            const n = this.name();
            if (this.is("[")) throw new Failure(this.t, "Funções não recebem listas no simulador. Use uma lista global.");
            params.push({ name: n.v, type: p.type });
            if (!this.eat(",")) break;
          }
          this.need(")");
          if (this.is("{")) {
            if (this.fns.has(tok.v)) this.err(tok, `A função ${tok.v} foi escrita duas vezes.`);
            else if (API_INDEX.has(tok.v)) this.err(tok, `${tok.v} já existe na API do robô. Escolha outro nome.`);
            else {
              this.fns.set(tok.v, { name: tok.v, returns: type, params, index: this.compiled.length, bodyAt: this.p, tok });
              this.compiled.push({ name: tok.v, at: -1, params: params.length, locals: 0 });
            }
          }
          continue;
        }
        continue;
      }
      this.p++;
    }
    this.p = save;
  }
  fn(type: ValueType, name: Tok) {
    let depth = 0;
    do {
      if (this.is("(")) depth++;
      if (this.is(")")) depth--;
      this.p++;
    } while (depth > 0 && this.t.k !== "eof");
    if (this.eat(";")) return; // protótipo
    const sig = this.fns.get(name.v);
    if (!this.is("{")) this.need("{", `Faltou abrir a chave { da função ${name.v}.`);
    if (!sig || sig.bodyAt !== this.p) return this.skipBlock(); // repetida: já avisou
    this.inFn = sig;
    this.locals = 0;
    this.maxLocals = 0;
    this.scopes.push(new Map());
    for (const p of sig.params) this.declare(p.name, p.type, false, null, sig.tok);
    this.compiled[sig.index].at = this.code.length;
    this.block();
    // caminho que chega ao fim sem return
    this.emit(Op.Const, 0);
    this.emit(Op.Ret);
    if (type !== "void" && !this.code.slice(this.compiled[sig.index].at, -2).some((c) => c[0] === Op.Ret)) this.err(name, `A função ${name.v} deveria devolver um valor com return.`);
    this.scopes.pop();
    this.compiled[sig.index].locals = this.maxLocals;
    this.inFn = null;
  }
  skipBlock() {
    let depth = 0;
    do {
      if (this.is("{")) depth++;
      if (this.is("}")) depth--;
      this.p++;
    } while (depth > 0 && this.t.k !== "eof");
  }
  declare(name: string, type: ValueType, isConst: boolean, size: number | null, at: Tok): Sym {
    const scope = this.scopes[this.scopes.length - 1];
    if (scope.has(name)) this.err(at, `A variável ${name} já foi criada aqui.`);
    if (LOCKED.has(name) || name === "robo" || name === "Serial") this.err(at, `${name} já é um nome do simulador. Escolha outro.`);
    if (type === "void") this.err(at, "Uma variável não pode ser do tipo void.");
    const global = !this.inFn;
    const slot = global ? this.globals++ : this.locals++;
    this.maxLocals = Math.max(this.maxLocals, this.locals);
    const s: Sym = { type, slot, global, isConst, size };
    scope.set(name, s);
    return s;
  }
  declRest(type: ValueType, isConst: boolean, first: Tok, global: boolean) {
    const from = this.code.length;
    let name = first;
    for (;;) {
      let size: number | null = null;
      let isArr = false;
      if (this.eat("[")) {
        isArr = true;
        if (!this.is("]")) {
          const n = this.t;
          const v = n.k === "num" && n.int ? Number(n.v) : NaN;
          if (!(v >= 1 && v <= 1000)) throw new Failure(n, "O tamanho da lista precisa ser um número de 1 a 1000.");
          size = v;
          this.p++;
        }
        this.need("]");
        if (this.is("[")) throw new Failure(this.t, "Matrizes de duas dimensões não são aceitas.");
      }
      if (isArr) {
        const items: number[] = [];
        const at = this.emit(Op.NewArr, 0, 0, name.line);
        if (this.eat("=")) {
          this.need("{");
          // valores vão para a lista depois de criada
          const sym = this.declare(name.v, type, isConst, size ?? 1, name);
          this.emit(sym.global ? Op.StoreG : Op.StoreL, sym.slot);
          this.emit(Op.Pop);
          while (!this.is("}")) {
            this.emit(Op.Const, items.length);
            const t = this.expr();
            this.cast(t, type, this.t);
            this.emit(Op.StoreIx, sym.slot, sym.global ? 1 : 0);
            this.emit(Op.Pop);
            items.push(1);
            if (!this.eat(",")) break;
          }
          this.need("}");
          if (size !== null && items.length > size) this.err(name, `A lista ${name.v} tem ${size} lugares, mas recebeu ${items.length} valores.`);
          sym.size = size ?? items.length;
          this.code[at][1] = sym.size;
        } else {
          if (size === null) throw new Failure(name, `Diga o tamanho da lista ${name.v}.`);
          const sym = this.declare(name.v, type, isConst, size, name);
          this.code[at][1] = size;
          this.emit(sym.global ? Op.StoreG : Op.StoreL, sym.slot);
          this.emit(Op.Pop);
        }
      } else {
        if (this.eat("=")) {
          const at = this.t;
          this.cast(this.expr(), type, at);
        } else {
          if (isConst) this.err(name, `A constante ${name.v} precisa de um valor.`);
          this.emit(Op.Const, 0, 0, name.line);
        }
        const sym = this.declare(name.v, type, isConst, null, name);
        this.emit(sym.global ? Op.StoreG : Op.StoreL, sym.slot, 0, name.line);
        this.emit(Op.Pop);
      }
      if (!this.eat(",")) break;
      name = this.name();
    }
    this.need(";");
    if (global) {
      // guarda à parte: o início das globais roda todo de uma vez, antes do setup
      const code = this.code.splice(from);
      const lines = this.lines.splice(from);
      for (const c of code) if (c[0] === Op.Jmp || c[0] === Op.Jz || c[0] === Op.Jnz) this.err(first, "Use um valor simples ao criar uma variável global.");
      this.globalInit.code.push(...code);
      this.globalInit.lines.push(...lines);
    }
  }

  /* ---------- comandos ---------- */
  block() {
    this.need("{");
    this.scopes.push(new Map());
    const slots = this.locals;
    while (!this.is("}")) {
      if (this.t.k === "eof") throw new Failure(this.t, "Faltou fechar uma chave }.");
      this.stmt();
    }
    this.p++;
    this.scopes.pop();
    this.locals = slots;
  }
  mark() {
    this.emit(Op.Stmt);
  }
  cond() {
    this.need("(");
    const at = this.t;
    if (this.t.k === "id" && this.toks[this.p + 1]?.v === "=") this.err(this.toks[this.p + 1], "Para comparar, use dois iguais (==). Um só (=) muda o valor.");
    const t = this.expr();
    if (!isNum(t)) this.err(at, "A condição precisa ser verdadeira ou falsa.");
    this.need(")");
  }
  body() {
    this.scopes.push(new Map());
    const slots = this.locals;
    this.stmt();
    this.scopes.pop();
    this.locals = slots;
  }
  stmt() {
    this.unsupported();
    if (this.eat(";")) return;
    if (this.is("{")) return this.block();
    if (this.typeAhead()) {
      this.mark();
      const { type, isConst } = this.parseType();
      const name = this.name();
      if (this.is("(")) throw new Failure(name, `Faltou fechar uma chave } antes da função ${name.v}.`);
      return this.declRest(type, isConst, name, false);
    }
    const t = this.t;
    if (t.k === "id") {
      switch (t.v) {
        case "if": {
          this.mark();
          this.p++;
          this.cond();
          const no = this.emit(Op.Jz);
          this.body();
          if (this.eat("else")) {
            const end = this.emit(Op.Jmp);
            this.patch(no);
            this.body();
            this.patch(end);
          } else this.patch(no);
          return;
        }
        case "while": {
          this.p++;
          const top = this.code.length;
          this.mark();
          this.cond();
          const out = this.emit(Op.Jz);
          this.loop(() => this.body(), top);
          this.emit(Op.Jmp, top);
          this.patch(out);
          return this.endLoop();
        }
        case "do": {
          this.p++;
          const top = this.code.length;
          this.mark();
          this.loop(() => this.body(), null);
          const l = this.loops[this.loops.length - 1];
          l.continues.forEach((c) => this.patch(c));
          if (!this.eat("while")) throw new Failure(this.t, "Depois do bloco do “do” vem while (condição);");
          this.cond();
          this.need(";");
          this.emit(Op.Jnz, top);
          return this.endLoop();
        }
        case "for": {
          this.p++;
          this.mark();
          this.need("(");
          this.scopes.push(new Map());
          const slots = this.locals;
          if (!this.eat(";")) {
            if (this.typeAhead()) {
              const { type, isConst } = this.parseType();
              this.declRest(type, isConst, this.name(), false);
            } else {
              this.expr();
              this.emit(Op.Pop);
              this.need(";");
            }
          }
          const top = this.code.length;
          this.mark();
          let out: number | null = null;
          if (!this.is(";")) {
            this.expr();
            out = this.emit(Op.Jz);
          }
          this.need(";");
          // o passo é lido agora e gerado depois do corpo
          const stepAt = this.p;
          let depth = 0;
          while (!(depth === 0 && this.is(")"))) {
            if (this.t.k === "eof") throw new Failure(this.t, "Faltou fechar o parêntese do for.");
            if (this.is("(")) depth++;
            if (this.is(")")) depth--;
            this.p++;
          }
          this.p++;
          this.loop(() => this.body(), null);
          const l = this.loops[this.loops.length - 1];
          l.continues.forEach((c) => this.patch(c));
          const after = this.p;
          this.p = stepAt;
          while (!this.is(")")) {
            this.expr();
            this.emit(Op.Pop);
            if (!this.eat(",")) break;
          }
          this.need(")");
          this.p = after;
          this.emit(Op.Jmp, top);
          if (out !== null) this.patch(out);
          this.scopes.pop();
          this.locals = slots;
          return this.endLoop();
        }
        case "return": {
          this.mark();
          this.p++;
          const want = this.inFn!.returns;
          if (this.is(";")) {
            if (want !== "void") this.err(t, `A função ${this.inFn!.name} precisa devolver um valor.`);
            this.emit(Op.Const, 0);
          } else {
            const at = this.t;
            const got = this.expr();
            if (want === "void") this.err(at, `A função ${this.inFn!.name} é void e não devolve valor.`);
            else this.cast(got, want, at);
          }
          this.emit(Op.Ret);
          return this.need(";");
        }
        case "break":
        case "continue": {
          this.mark();
          this.p++;
          const l = this.loops[this.loops.length - 1];
          if (!l) this.err(t, `O ${t.v} só funciona dentro de um laço.`);
          else l[t.v === "break" ? "breaks" : "continues"].push(this.emit(Op.Jmp));
          return this.need(";");
        }
        case "else":
          throw new Failure(t, "Este else não tem um if antes. Confira as chaves e o ponto e vírgula.");
      }
    }
    this.mark();
    this.expr();
    this.emit(Op.Pop);
    this.need(";");
  }
  loop(body: () => void, continueTo: number | null) {
    this.loops.push({ breaks: [], continues: [] });
    body();
    if (continueTo !== null) for (const c of this.loops[this.loops.length - 1].continues) this.code[c][1] = continueTo;
  }
  endLoop() {
    this.loops.pop()!.breaks.forEach((b) => this.patch(b));
  }

  /* ---------- expressões ---------- */
  cast(from: ValueType, to: ValueType, at: { line: number; col: number }) {
    if (!isNum(from)) return this.err(at, from === "void" ? "Esta função não devolve valor." : `Esperava ${NAMES[to]} e encontrei ${NAMES[from]}.`);
    if (to === "int" && from === "float") this.emit(Op.ToInt);
    if (to === "bool" && from !== "bool") this.emit(Op.ToBool);
  }
  expr(): ValueType {
    return this.assign();
  }
  assign(): ValueType {
    const t = this.t;
    if (t.k === "id") {
      // procura um destino: nome ou nome[índice], seguido de um operador de atribuição
      let q = this.p + 1;
      if (this.toks[q]?.v === "[") {
        let d = 0;
        do {
          if (this.toks[q].v === "[") d++;
          if (this.toks[q].v === "]") d--;
          q++;
        } while (d > 0 && this.toks[q]?.k !== "eof");
      }
      const op = this.toks[q];
      if (op?.k === "op" && ["=", "+=", "-=", "*=", "/=", "%="].includes(op.v)) return this.store(op.v);
    }
    return this.ternary();
  }
  store(op: string): ValueType {
    const name = this.name();
    const s = this.find(name.v);
    if (!s) {
      this.err(name, this.unknown(name.v));
    } else if (s.isConst) this.err(name, `${name.v} é uma constante e não pode mudar.`);
    const indexed = this.eat("[");
    if (indexed) {
      this.index();
      this.need("]");
      if (s && s.size === null) this.err(name, `${name.v} não é uma lista.`);
    } else if (s && s.size !== null) this.err(name, `Escolha uma posição da lista: ${name.v}[0].`);
    this.p++; // operador
    const type = s?.type ?? "float";
    const slot = s?.slot ?? 0;
    const g = s?.global ? 1 : 0;
    if (op !== "=") {
      if (indexed) {
        this.emit(Op.Dup);
        this.emit(Op.LoadIx, slot, g);
      } else this.emit(g ? Op.LoadG : Op.LoadL, slot);
    }
    const at = this.t;
    let got = this.assign();
    if (op !== "=") got = this.arith(op[0], type, got, at);
    this.cast(got, type, at);
    if (indexed) this.emit(Op.StoreIx, slot, g);
    else this.emit(g ? Op.StoreG : Op.StoreL, slot);
    return type;
  }
  index() {
    const at = this.t;
    const t = this.expr();
    if (t === "float") this.err(at, "A posição da lista precisa ser um número inteiro.");
  }
  arith(op: string, a: ValueType, b: ValueType, at: { line: number; col: number }): ValueType {
    if (!isNum(a) || !isNum(b)) {
      this.err(at, a === "void" || b === "void" ? "Esta função não devolve valor para usar na conta." : "Não dá para fazer conta com texto.");
      return "float";
    }
    const int = a !== "float" && b !== "float";
    if (op === "%" && !int) this.err(at, "O resto (%) só funciona com números inteiros.");
    const ops: Record<string, Op> = { "+": Op.Add, "-": Op.Sub, "*": Op.Mul, "/": int ? Op.DivI : Op.Div, "%": Op.Mod };
    this.emit(ops[op]);
    if (int && op !== "/" && op !== "%") this.emit(Op.ToInt);
    return int ? "int" : "float";
  }
  ternary(): ValueType {
    const c = this.or();
    if (!this.is("?")) return c;
    this.p++;
    const no = this.emit(Op.Jz);
    const a = this.assign();
    const end = this.emit(Op.Jmp);
    this.need(":");
    this.patch(no);
    const b = this.assign();
    this.patch(end);
    return a === b ? a : "float";
  }
  logic(next: () => ValueType, sym: string, jump: Op): ValueType {
    let t = next();
    while (this.is(sym)) {
      this.p++;
      this.emit(Op.ToBool);
      this.emit(Op.Dup);
      const end = this.emit(jump);
      this.emit(Op.Pop);
      next();
      this.emit(Op.ToBool);
      this.patch(end);
      t = "bool";
    }
    return t;
  }
  or(): ValueType {
    return this.logic(() => this.and(), "||", Op.Jnz);
  }
  and(): ValueType {
    return this.logic(() => this.cmp(), "&&", Op.Jz);
  }
  cmp(): ValueType {
    let a = this.sum();
    const ops: Record<string, Op> = { "<": Op.Lt, "<=": Op.Le, ">": Op.Gt, ">=": Op.Ge, "==": Op.Eq, "!=": Op.Ne };
    while (this.t.k === "op" && Object.hasOwn(ops, this.t.v)) {
      const op = this.t;
      this.p++;
      const b = this.sum();
      if (!isNum(a) || !isNum(b)) this.err(op, "Só dá para comparar números.");
      this.emit(ops[op.v]);
      a = "bool";
    }
    if (this.t.k === "op" && ["&", "|", "<<", ">>", "^"].includes(this.t.v)) throw new Failure(this.t, this.is("&") ? "Para “e”, use &&." : this.is("|") ? "Para “ou”, use ||." : "Operações com bits não são aceitas.");
    return a;
  }
  sum(): ValueType {
    let a = this.prod();
    while (this.is("+") || this.is("-")) {
      const op = this.t;
      this.p++;
      a = this.arith(op.v, a, this.prod(), op);
    }
    return a;
  }
  prod(): ValueType {
    let a = this.unary();
    while (this.is("*") || this.is("/") || this.is("%")) {
      const op = this.t;
      this.p++;
      a = this.arith(op.v, a, this.unary(), op);
    }
    return a;
  }
  unary(): ValueType {
    const t = this.t;
    if (this.eat("-")) {
      const a = this.unary();
      if (!isNum(a)) this.err(t, "Não dá para trocar o sinal disso.");
      this.emit(Op.Neg);
      return a === "float" ? "float" : "int";
    }
    if (this.eat("+")) return this.unary();
    if (this.eat("!")) {
      this.unary();
      this.emit(Op.Not);
      return "bool";
    }
    if (this.is("++") || this.is("--")) {
      this.p++;
      return this.bump(t.v === "++" ? 1 : -1, true);
    }
    // conversão: (int) x
    if (this.is("(") && this.toks[this.p + 1]?.k === "id" && this.toks[this.p + 1].v in TYPES && this.toks[this.p + 2]?.v === ")") {
      this.p++;
      const { type } = this.parseType();
      this.need(")");
      this.cast(this.unary(), type, t);
      return type;
    }
    return this.primary();
  }
  /** ++ e --: soma no lugar; na forma x++ desfaz a soma no valor devolvido */
  bump(by: number, prefix: boolean): ValueType {
    const name = this.name();
    const s = this.find(name.v);
    if (!s) this.err(name, this.unknown(name.v));
    else if (s.isConst) this.err(name, `${name.v} é uma constante e não pode mudar.`);
    const slot = s?.slot ?? 0;
    const g = s?.global ? 1 : 0;
    if (this.eat("[")) {
      this.index();
      this.need("]");
      this.emit(Op.Dup);
      this.emit(Op.LoadIx, slot, g);
      this.emit(Op.Const, by);
      this.emit(Op.Add);
      this.emit(Op.StoreIx, slot, g);
    } else {
      this.emit(g ? Op.LoadG : Op.LoadL, slot);
      this.emit(Op.Const, by);
      this.emit(Op.Add);
      this.emit(g ? Op.StoreG : Op.StoreL, slot);
    }
    if (!prefix) {
      this.p++;
      this.emit(Op.Const, -by);
      this.emit(Op.Add);
    }
    return s?.type ?? "int";
  }
  unknown(name: string) {
    if (Object.hasOwn(ARDUINO, name)) return `${name} não existe no simulador. Use ${ARDUINO[name]}.`;
    const consts = Object.keys(CONSTANTS).find((c) => c.toLowerCase() === name.toLowerCase());
    if (consts) return `Não conheço “${name}”. Você quis dizer ${consts}?`;
    const known = [...this.scopes].flatMap((s) => [...s.keys()]).find((k) => k.toLowerCase() === name.toLowerCase());
    return known ? `Não conheço “${name}”. Você quis dizer ${known}? Maiúsculas fazem diferença.` : `A variável “${name}” não foi criada. Escreva, por exemplo, int ${name} = 0; antes de usar.`;
  }
  primary(): ValueType {
    const t = this.t;
    if (t.k === "num") {
      this.p++;
      this.emit(Op.Const, Number(t.v));
      return t.int ? "int" : "float";
    }
    if (t.k === "str") {
      this.p++;
      this.emit(Op.Const, t.v);
      return "string";
    }
    if (this.eat("(")) {
      const a = this.expr();
      this.need(")");
      return a;
    }
    if (t.k !== "id") throw new Failure(t, t.k === "eof" ? "O programa acabou no meio de um comando." : `Não esperava “${t.v}” aqui.`);
    this.unsupported();
    if (this.eat("true")) {
      this.emit(Op.Const, 1);
      return "bool";
    }
    if (this.eat("false")) {
      this.emit(Op.Const, 0);
      return "bool";
    }
    const next = this.toks[this.p + 1]?.v;
    if ((t.v === "robo" || t.v === "Serial") && next === ".") {
      this.p += 2;
      const m = this.name();
      return this.api(`${t.v}.${m.v}`, m);
    }
    if (next === "(") {
      this.p++;
      const sig = this.fns.get(t.v);
      if (sig) return this.callUser(sig, t);
      if (API_INDEX.has(t.v)) return this.api(t.v, t);
      this.err(t, Object.hasOwn(ARDUINO, t.v) ? `${t.v} não existe no simulador. Use ${ARDUINO[t.v]}.` : `Não conheço a função ${t.v}.`);
      this.args(() => {});
      this.emit(Op.Const, 0);
      return "float";
    }
    if (next === "++" || next === "--") return this.bump(next === "++" ? 1 : -1, false);
    this.name();
    const s = this.find(t.v);
    if (!s) {
      const c = Object.hasOwn(CONSTANTS, t.v) ? CONSTANTS[t.v] : null;
      this.emit(Op.Const, c?.value ?? 0);
      if (!c) this.err(t, this.unknown(t.v));
      return c?.type ?? "float";
    }
    if (this.eat("[")) {
      if (s.size === null) this.err(t, `${t.v} não é uma lista.`);
      this.index();
      this.need("]");
      this.emit(Op.LoadIx, s.slot, s.global ? 1 : 0);
      if (this.is("++") || this.is("--")) throw new Failure(this.t, `Escreva ${t.v}[i] += 1.`);
      return s.type;
    }
    if (s.size !== null) this.err(t, `Escolha uma posição da lista: ${t.v}[0].`);
    this.emit(s.global ? Op.LoadG : Op.LoadL, s.slot);
    return s.type;
  }
  args(each: (i: number, type: ValueType, at: Tok) => void) {
    this.need("(");
    let n = 0;
    while (!this.is(")")) {
      const at = this.t;
      const type = this.expr();
      each(n++, type, at);
      if (!this.eat(",")) break;
    }
    this.need(")", "Faltou fechar o parêntese da função.");
    return n;
  }
  count(name: string, want: number, got: number, at: Tok) {
    if (want !== got) this.err(at, `${name} recebe ${want === 0 ? "nenhum valor" : want === 1 ? "1 valor" : `${want} valores`}, mas foi chamada com ${got}.`);
  }
  callUser(sig: FnSig, at: Tok): ValueType {
    const n = this.args((i, type, a) => sig.params[i] && this.cast(type, sig.params[i].type, a));
    this.count(sig.name, sig.params.length, n, at);
    this.emit(Op.Call, sig.index, n, at.line);
    return sig.returns;
  }
  /** o argumento é o nome de uma função, sem parênteses: `robo.iniciarTarefa(vigiar)` */
  task(fn: ApiFn, index: number, at: Tok): ValueType {
    this.need("(");
    const t = this.name();
    const sig = this.fns.get(t.v);
    if (!sig) this.err(t, `Não há uma função chamada ${t.v}. Escreva void ${t.v}() { } com o que a tarefa faz.`);
    else if (t.v === "setup" || t.v === "loop") this.err(t, `${t.v} já roda sozinho. Crie outra função para a tarefa.`);
    else if (sig.returns !== "void" || sig.params.length) this.err(t, `Uma tarefa não recebe nem devolve valor: escreva void ${t.v}().`);
    if (this.is("(")) throw new Failure(this.t, `Escreva só o nome da tarefa, sem parênteses: ${fn.name}(${t.v}).`);
    this.need(")", "Faltou fechar o parêntese da função.");
    this.emit(Op.Const, sig?.index ?? 0);
    this.emit(Op.Api, index, 1, at.line);
    return fn.returns;
  }
  api(name: string, at: Tok): ValueType {
    const i = API_INDEX.get(name);
    if (i === undefined) {
      const near = API.find((a) => a.name.toLowerCase() === name.toLowerCase());
      this.err(at, near ? `Você quis dizer ${near.name}? Maiúsculas fazem diferença.` : `${name} não existe. Veja a lista de comandos na Ajuda.`);
      if (this.is("(")) this.args(() => {});
      this.emit(Op.Const, 0);
      return "float";
    }
    const fn = API[i];
    if (fn.args[0]?.type === "task") return this.task(fn, i, at);
    let allInt = true;
    const n = this.args((k, type, a) => {
      const want = fn.args[k]?.type;
      if (type === "float") allInt = false;
      // Serial aceita texto ou número
      if (want === "string") {
        if (type === "void") this.err(a, "Esta função não devolve valor.");
      } else if (want) this.cast(type, want, a);
    });
    if (!(name === "Serial.println" && n === 0) && !(n < fn.args.length && n >= fn.args.length - (fn.optional ?? 0))) this.count(fn.name, fn.args.length, n, at);
    this.emit(Op.Api, i, n, at.line);
    // abs, min, max e constrain de inteiros continuam inteiros
    return fn.returns === "float" && allInt && ["abs", "min", "max", "constrain"].includes(name) ? "int" : fn.returns;
  }
}

export const MAX_SOURCE = 60_000;

export function compile(source: string): CompileResult {
  const warnings: CompileError[] = [];
  if (source.length > MAX_SOURCE) return { ok: false, errors: [{ line: 1, col: 1, message: "O programa é grande demais para o simulador." }] };
  let c: Compiler | null = null;
  try {
    c = new Compiler(lex(source, warnings));
    const program = c.program();
    if (program) return { ok: true, program, warnings };
    return { ok: false, errors: c.errors.sort((a, b) => a.line - b.line) };
  } catch (e) {
    if (!(e instanceof Failure)) throw e;
    // para no primeiro erro de escrita: os seguintes seriam consequência dele
    const errors = [...(c?.errors ?? []).filter((x) => x.line < e.at.line), { line: e.at.line, col: e.at.col, message: e.message }];
    return { ok: false, errors };
  }
}
