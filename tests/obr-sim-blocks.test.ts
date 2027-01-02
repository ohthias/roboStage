// @vitest-environment jsdom
import * as Blockly from "blockly/core";
import { describe, expect, it } from "vitest";
import { functionItems, TOOLBOX, withZero } from "@/features/leagues/obr/simulador/components/block-defs";
import { asSlots } from "@/features/leagues/obr/simulador/components/block-setup";
import { EXAMPLES } from "@/features/leagues/obr/simulador/lib/examples";
import { blocksToCpp, type BlockJson, type WorkspaceJson } from "@/features/leagues/obr/simulador/lib/lang/blocks";
import { compile } from "@/features/leagues/obr/simulador/lib/lang/compiler";

/** abre no Blockly, como o editor faz, e devolve o que ele salvaria */
function through(p: WorkspaceJson, edit?: (w: Blockly.Workspace) => void): WorkspaceJson {
  const w = new Blockly.Workspace();
  const blocks = p.blocks!.blocks!.map(asSlots);
  Blockly.serialization.workspaces.load({ ...p, blocks: { languageVersion: 0, blocks } }, w);
  edit?.(w);
  const out = Blockly.serialization.workspaces.save(w) as WorkspaceJson;
  w.dispose();
  return out;
}
const only = (DO: BlockJson): WorkspaceJson => ({ blocks: { blocks: [{ type: "obr_sempre", inputs: { DO: { block: DO } } }] } });

describe("editor de blocos", () => {
  it.each(EXAMPLES.map((e) => [e.id, e.blocks] as const))("abrir e salvar o programa de %s não muda o C++", (_id, blocks) => {
    expect(blocksToCpp(through(blocks)).source).toBe(blocksToCpp(blocks).source);
  });

  it("todo bloco da paleta existe no Blockly e vira C++ que compila", () => {
    const items = TOOLBOX.contents.flatMap((c) => ("contents" in c ? (c.contents as BlockJson[]) : []));
    const top = new Set(["obr_inicio", "obr_sempre", "obr_funcao"]);
    expect(items.length).toBeGreaterThan(35);
    for (const item of [...items, ...(functionItems([]) as BlockJson[])]) {
      const b = JSON.parse(JSON.stringify(item)) as BlockJson & { kind?: string };
      delete b.kind;
      const flow = b.type === "controls_flow_statements";
      const statement = top.has(b.type) ? null : new Blockly.Workspace().newBlock(b.type).outputConnection ? { type: "obr_dizer", inputs: { VALOR: { block: b } } } : b;
      const program = !statement ? { blocks: { blocks: [b] } } : only(flow ? { type: "controls_repeat_ext", inputs: { TIMES: { shadow: { type: "math_number", fields: { NUM: 2 } } }, DO: { block: statement } } } : statement);
      const cpp = blocksToCpp(through(program));
      expect(cpp.errors, b.type).toEqual([]);
      const r = compile(cpp.source);
      expect(r.ok ? [] : r.errors, `${b.type}\n${cpp.source}`).toEqual([]);
    }
  });

  it("+ e − põem e tiram “senão” e “senão se”", () => {
    type If = Blockly.Block & { change(by: 1 | -1): void };
    const state = (w: Blockly.Workspace) => Blockly.serialization.blocks.save(w.getBlocksByType("controls_if")[0])!.extraState;
    through(only({ type: "controls_if" }), (w) => {
      const b = w.getBlocksByType("controls_if")[0] as If;
      expect(state(w)).toBeUndefined();
      b.change(1);
      expect(state(w)).toEqual({ hasElse: true });
      b.change(1);
      expect(state(w)).toEqual({ hasElse: true, elseIfCount: 1 });
      expect(b.inputList.map((i) => i.name).slice(-3)).toEqual(["ELSE_TITLE", "ELSE", "MORE"]);
      b.change(-1);
      b.change(-1);
      b.change(-1);
      expect(state(w)).toBeUndefined();
    });
  });

  it("arquivo estranho no “se” não trava o editor", () => {
    const p = through(only({ type: "controls_if", extraState: { elseIfCount: 1e9, hasElse: true } }));
    expect(p.blocks!.blocks![0].inputs!.DO.block!.extraState!.elseIfCount).toBe(30);
  });

  it("“mudar … para” já vem com um número", () => {
    expect(withZero([{ type: "variables_set" }, { type: "variables_get" }])).toEqual([{ type: "variables_set", inputs: { VALUE: { shadow: { type: "math_number", fields: { NUM: 0 } } } } }, { type: "variables_get" }]);
  });

  it("erro em um bloco diz qual é", () => {
    expect(blocksToCpp(only({ type: "obr_chamar", id: "x1", fields: { NOME: "sumiu" } })).errors[0]).toMatchObject({ block: "x1" });
  });
});
