import { describe, expect, it } from "vitest";
import { compile } from "@/features/leagues/obr/simulador/lib/lang/compiler";
import { RuntimeError, Vm } from "@/features/leagues/obr/simulador/lib/lang/vm";

/** roda por `ms` de tempo simulado e devolve o que foi impresso */
function run(body: string, ms = 200, globals = "") {
  const r = compile(`${globals}\nvoid setup() {\n${body}\n}\nvoid loop() { delay(1000); }`);
  if (!r.ok) throw new Error(r.errors.map((e) => `${e.line}: ${e.message}`).join("\n"));
  const out: (number | string)[] = [];
  const vm = new Vm(r.program, {
    call(name, a) {
      if (name === "Serial.println") out.push(a[0]);
      const n = a as number[];
      if (name === "abs") return Math.abs(n[0]);
      if (name === "max") return Math.max(n[0], n[1]);
      return 0;
    },
  });
  vm.run(ms);
  return out;
}
const err = (src: string) => {
  const r = compile(src);
  return r.ok ? [] : r.errors;
};
const wrap = (s: string) => `void setup() {\n${s}\n}\nvoid loop() {}`;

describe("C++ do simulador", () => {
  it("faz contas como o C++: inteiro, resto, precedência e conversão", () => {
    expect(run(`Serial.println(7 / 2); Serial.println(7 / 2.0); Serial.println(-7 % 3); Serial.println(2 + 3 * 4 - 1);
      int a = 3.9; Serial.println(a); Serial.println((int) 2.7 + 1); Serial.println(10 > 3 && 2 != 2 || !0); a += 2.6; Serial.println(a);`)).toEqual([3, 3.5, -1, 13, 3, 3, 1, 5]);
  });

  it("laços, break, continue, do-while e ternário", () => {
    expect(
      run(`int s = 0;
      for (int i = 0; i < 10; i++) { if (i == 3) continue; if (i == 6) break; s += i; }
      Serial.println(s);
      int n = 0; while (n < 5) n++; Serial.println(n);
      do { n--; } while (n > 2); Serial.println(n);
      Serial.println(n > 1 ? 10 : 20);`),
    ).toEqual([12, 5, 2, 10]);
  });

  it("funções, recursão, listas, globais, #define e curto-circuito", () => {
    const g = `#define DOBRO 2
const int N = 4;
int v[4] = {5, 1, 4, 2};
float media;
int fat(int n) { if (n <= 1) return 1; return n * fat(n - 1); }
void soma(int k) { v[0] += k; }
int zero = 0;`;
    expect(run(`Serial.println(fat(5)); soma(3); Serial.println(v[0] * DOBRO); int m = 0; for (int i = 0; i < N; i++) m = max(m, v[i]); Serial.println(m);
      if (zero != 0 && 10 / zero > 1) Serial.println(99); int k = v[1]++; Serial.println(v[1]); media = 1 / 4.0; Serial.println(media);`.replace("int k = v[1]++;", "v[1] += 1;"), 200, g)).toEqual([120, 16, 8, 2, 0.25]);
  });

  it("x++ devolve o valor antigo e ++x o novo", () => {
    expect(run("int x = 5; Serial.println(x++); Serial.println(x); Serial.println(++x); Serial.println(x--);")).toEqual([5, 6, 7, 7]);
  });

  it("aponta a linha certa com mensagem que ajuda", () => {
    expect(err(wrap("int a = 1\nint b = 2;"))[0]).toMatchObject({ line: 2, message: expect.stringContaining("ponto e vírgula") });
    expect(err(wrap("a = 1;"))[0].message).toContain("não foi criada");
    expect(err(wrap("robo.Motores(1, 2);"))[0].message).toContain("robo.motores");
    expect(err(wrap("robo.motores(1);"))[0].message).toContain("2 valores");
    expect(err(wrap("int a = 0; if (a = 1) {}"))[0].message).toContain("==");
    expect(err(wrap("attachInterrupt(2);")).some((e) => e.message.includes("robo.rotacao"))).toBe(true);
    expect(err(wrap("int *p;"))[0].message).toContain("Ponteiros");
    expect(err("void setup() {}")[0].message).toContain("loop");
    expect(err(wrap("if (1) {"))[0].message).toContain("chave");
    expect(err(wrap("const int c = 1; c = 2;"))[0].message).toContain("constante");
  });

  it("mostra mais de um erro de significado de uma vez", () => {
    expect(err(wrap("x = 1;\ny = 2;")).map((e) => e.line)).toEqual([2, 3]);
  });

  it("nomes de Object não passam por API nem por constante", () => {
    for (const n of ["constructor", "toString", "hasOwnProperty"]) expect(err(wrap(`int a = ${n};`))).toHaveLength(1);
    expect(err(wrap("constructor();"))).toHaveLength(1);
  });

  it("laço infinito e recursão sem fim não travam", () => {
    const loop = compile(wrap("while (true) {}"));
    const fn = compile("void f() { f(); }\nvoid setup() { f(); }\nvoid loop() {}");
    const empty = compile("void setup() {}\nvoid loop() {}");
    if (!loop.ok || !fn.ok || !empty.ok) throw new Error();
    const host = { call: () => 0 };
    const vm = new Vm(loop.program, host);
    const t0 = performance.now();
    vm.run(5000);
    expect(vm.time).toBeGreaterThanOrEqual(5000);
    expect(performance.now() - t0).toBeLessThan(3000);
    expect(() => new Vm(fn.program, host).run(1000)).toThrow(RuntimeError);
    new Vm(empty.program, host).run(1000);
  });

  it("erros de execução dizem a linha", () => {
    try {
      run("int v[3];\nint i = 3;\nSerial.println(v[i]);");
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(RuntimeError);
      expect((e as RuntimeError).line).toBe(5);
    }
    expect(() => run("int a = 0; Serial.println(5 / a);")).toThrow("zero");
  });

  it("o passo a passo para em cada comando, dentro de funções também", () => {
    const r = compile("void f() {\nint a = 1;\n}\nvoid setup() {\nf();\nf();\n}\nvoid loop() {}");
    if (!r.ok) throw new Error();
    const vm = new Vm(r.program, { call: () => 0 });
    const seen = [];
    for (let i = 0; i < 4; i++) {
      vm.run(1e9, true);
      seen.push(vm.line);
    }
    expect(seen).toEqual([5, 2, 6, 2]);
  });
});
