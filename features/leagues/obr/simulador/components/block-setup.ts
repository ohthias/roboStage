/**
 * Prepara o Blockly para o simulador: blocos, cores do RoboStage, formas e
 * paleta contínua no estilo do Scratch. Tudo aqui vale para a página inteira e
 * roda uma vez, quando o editor de blocos é carregado.
 */
import * as Blockly from "blockly/core";
import * as libraryBlocks from "blockly/blocks";
import * as ptBr from "blockly/msg/pt-br";
import { ContinuousCategory, ContinuousFlyout, ContinuousMetrics, ContinuousToolbox, registerContinuousToolbox } from "@blockly/continuous-toolbox";
import type { BlockJson } from "../lib/lang/blocks";
import { BLOCK_DEFS } from "./block-defs";

/* ------------------------------ cores ------------------------------ */

/** todas com contraste de pelo menos 4,5:1 com o texto branco */
const COLORS = { comeco: "#d1262c", motor: "#2f6fd6", sensor: "#0b7f78", garra: "#b0307f", pino: "#46607f", camera: "#8a5a00", controle: "#a86400", operador: "#2c8042", variavel: "#c24d0c", funcao: "#7a45d1", tarefa: "#5d7000", mensagem: "#5a6677" };
/** blocos da biblioteca do Blockly entram nas nossas categorias */
const LIBRARY = { logic_blocks: "operador", math_blocks: "operador", loop_blocks: "controle", variable_blocks: "variavel" } as const;

const shade = (hex: string, by: number) => Blockly.utils.colour.blend("#000000", hex, by) ?? hex;
const style = (color: string, hat = "") => ({ colourPrimary: color, colourSecondary: shade(color, 0.14), colourTertiary: shade(color, 0.3), hat });

export const theme = Blockly.Theme.defineTheme("robostage", {
  name: "robostage",
  base: Blockly.Themes.Zelos,
  fontStyle: { family: "var(--font-roboto), Roboto, sans-serif", weight: "600", size: 11.5 },
  blockStyles: {
    ...Object.fromEntries(Object.entries(COLORS).map(([k, c]) => [k, style(c, k === "comeco" || k === "funcao" || k === "tarefa" ? "cap" : "")])),
    ...Object.fromEntries(Object.entries(LIBRARY).map(([k, c]) => [k, style(COLORS[c])])),
  },
  categoryStyles: Object.fromEntries(Object.entries(COLORS).map(([k, colour]) => [k, { colour }])),
  componentStyles: {
    workspaceBackgroundColour: "var(--color-base-100)",
    toolboxBackgroundColour: "var(--color-base-100)",
    toolboxForegroundColour: "var(--color-base-content)",
    flyoutBackgroundColour: "var(--color-base-200)",
    flyoutForegroundColour: "var(--color-base-content)",
    flyoutOpacity: 1,
    scrollbarColour: "color-mix(in oklab, var(--color-base-content) 30%, transparent)",
    scrollbarOpacity: 1,
    selectedGlowColour: "#38bdf8",
  },
});

/* ------------------------------ blocos ------------------------------ */

const MESSAGES = {
  ...(ptBr as unknown as Record<string, string>),
  LOGIC_NEGATE_TITLE: "não %1",
  LOGIC_BOOLEAN_TRUE: "verdadeiro",
  LOGIC_BOOLEAN_FALSE: "falso",
  VARIABLES_SET: "mudar %1 para %2",
  MATH_CHANGE_TITLE: "somar %2 em %1",
  MATH_RANDOM_INT_TITLE: "sortear de %1 a %2",
  MATH_CONSTRAIN_TITLE: "manter %1 entre %2 e %3",
  MATH_MODULO_TITLE: "resto de %1 ÷ %2",
  NEW_VARIABLE: "Criar uma variável",
  CLEAN_UP: "Organizar os blocos",
  COLLAPSE_ALL: "Recolher os blocos",
  EXPAND_ALL: "Abrir os blocos",
  COLLAPSE_BLOCK: "Recolher o bloco",
  EXPAND_BLOCK: "Abrir o bloco",
  DELETE_BLOCK: "Excluir o bloco",
  DELETE_X_BLOCKS: "Excluir %1 blocos",
  DUPLICATE_BLOCK: "Duplicar",
};

const icon = (d: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#fff" fill-opacity=".22"/><path d="${d}" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>`)}`;
const PLUS = icon("M7 12h10M12 7v10");
const MINUS = icon("M7 12h10");

interface IfState {
  elseIfCount?: number;
  hasElse?: boolean;
}
type IfBlock = Blockly.Block & { elseIfs: number; hasElse: boolean; build(elseIfs: number, hasElse: boolean): void; change(by: 1 | -1): void; saveExtraState(): IfState | null };

/**
 * "se … então", com + e − no pé do bloco para pôr e tirar "senão" e "senão se",
 * no lugar da engrenagem. O formato salvo é o do bloco original.
 */
const ifBlock = {
  init(this: IfBlock) {
    this.elseIfs = 0;
    this.hasElse = false;
    this.appendValueInput("IF0").setCheck("Boolean").appendField("se");
    this.appendDummyInput("THEN0").appendField("então");
    this.appendStatementInput("DO0");
    this.setInputsInline(true);
    this.setPreviousStatement(true);
    this.setNextStatement(true);
    this.setStyle("controle");
    this.setTooltip("Só roda os blocos de dentro se a condição for verdadeira. Use + para acrescentar “senão”.");
    this.build(0, false);
  },
  build(this: IfBlock, elseIfs: number, hasElse: boolean) {
    this.removeInput("MORE", true);
    for (let i = this.elseIfs; i > elseIfs; i--) for (const n of ["IF", "THEN", "DO"]) this.removeInput(`${n}${i}`);
    if (this.hasElse && !hasElse) for (const n of ["ELSE_TITLE", "ELSE"]) this.removeInput(n);
    for (let i = this.elseIfs + 1; i <= elseIfs; i++) {
      this.appendValueInput(`IF${i}`).setCheck("Boolean").appendField("senão se");
      this.appendDummyInput(`THEN${i}`).appendField("então");
      this.appendStatementInput(`DO${i}`);
    }
    if (hasElse && !this.hasElse) {
      // sem encaixe na linha, a imagem vazia é que dá a altura
      this.appendDummyInput("ELSE_TITLE").appendField("senão").appendField(new Blockly.FieldImage("/blockly/1x1.gif", 1, 28, ""));
      this.appendStatementInput("ELSE");
    }
    // o "senão" fica sempre por último
    if (hasElse) for (const n of ["ELSE_TITLE", "ELSE"]) this.moveInputBefore(n, null);
    this.elseIfs = elseIfs;
    this.hasElse = hasElse;
    if (this.isInFlyout) return;
    const more = this.appendDummyInput("MORE").appendField(new Blockly.FieldImage(PLUS, 20, 20, hasElse ? "Acrescentar “senão se”" : "Acrescentar “senão”", () => this.change(1)));
    if (hasElse || elseIfs) more.appendField(new Blockly.FieldImage(MINUS, 20, 20, "Tirar o último", () => this.change(-1)));
  },
  change(this: IfBlock, by: 1 | -1) {
    if (this.isInFlyout || !this.isEditable()) return;
    const old = JSON.stringify(this.saveExtraState() ?? {});
    Blockly.Events.setGroup(true);
    if (by > 0) this.build(this.elseIfs + (this.hasElse ? 1 : 0), true);
    else if (this.elseIfs) this.build(this.elseIfs - 1, this.hasElse);
    else this.build(0, false);
    Blockly.Events.fire(new Blockly.Events.BlockChange(this, "mutation", null, old, JSON.stringify(this.saveExtraState() ?? {})));
    Blockly.Events.setGroup(false);
  },
  saveExtraState(this: IfBlock): IfState | null {
    if (!this.elseIfs && !this.hasElse) return null;
    return { ...(this.elseIfs ? { elseIfCount: this.elseIfs } : {}), ...(this.hasElse ? { hasElse: true } : {}) };
  },
  loadExtraState(this: IfBlock, s: IfState) {
    this.build(Math.min(30, Math.max(0, Math.floor(Number(s.elseIfCount) || 0))), !!s.hasElse);
  },
};

/** número encaixado vira o valor do próprio espaço, como no Scratch: tirar o bloco de cima devolve o número */
export function asSlots(b: BlockJson): BlockJson {
  const inputs = Object.entries(b.inputs ?? {}).map(([name, { block, shadow }]) => {
    if (block?.type === "math_number" && !shadow) return [name, { shadow: block }];
    return [name, { ...(block ? { block: asSlots(block) } : {}), ...(shadow ? { shadow } : {}) }];
  });
  return { ...b, ...(b.inputs ? { inputs: Object.fromEntries(inputs) } : {}), ...(b.next?.block ? { next: { block: asSlots(b.next.block) } } : {}) };
}

/* ------------------------------ paleta ------------------------------ */

const SVG = "http://www.w3.org/2000/svg";
class Category extends ContinuousCategory {
  override createIconDom_(): Element {
    const tile = document.createElement("div");
    tile.className = "rs-category-icon";
    tile.style.backgroundColor = this.colour_;
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", (this.toolboxItemDef_ as { icon?: string }).icon ?? "");
    svg.append(path);
    tile.append(svg);
    return tile;
  }
  override setSelected(on: boolean) {
    super.setSelected(on);
    // a cor de selecionado é do tema, não o cinza fixo do plugin
    if (this.rowDiv_) this.rowDiv_.style.backgroundColor = "";
  }
}

/** a paleta não acompanha o zoom da área de trabalho */
class Flyout extends ContinuousFlyout {
  override getFlyoutScale() {
    return 0.72;
  }
}

/** telas em que a paleta cobre o programa em vez de dividir o espaço com ele */
export const overlaid = new WeakSet<Blockly.WorkspaceSvg>();
/** a do plugin reserva o lugar da paleta mesmo com ela fechada, e o programa não o aproveitava */
class Metrics extends ContinuousMetrics {
  override getFlyoutMetrics(own?: boolean) {
    const m = super.getFlyoutMetrics(own);
    return this.workspace_.getFlyout(own)?.isVisible() && !overlaid.has(this.workspace_) ? m : { ...m, width: 0 };
  }
}

/** a do plugin redesenha a paleta com atraso, mesmo que o editor já tenha fechado */
class Toolbox extends ContinuousToolbox {
  private redraw?: ReturnType<typeof setTimeout>;
  /** a largura da paleta muda com os blocos que entram nela */
  onRedraw?: () => void;
  override refreshSelection() {
    clearTimeout(this.redraw);
    if (!this.getFlyout()?.isVisible()) return;
    this.redraw = setTimeout(() => {
      // pode ter fechado nesse meio-tempo
      if (!this.getFlyout().isVisible()) return;
      this.getFlyout().show(this["getInitialFlyoutContents"]());
      this.onRedraw?.();
    }, 100);
  }
  /** respiro antes do título de cada categoria */
  protected override convertToolboxItemToFlyoutItems(item: Blockly.IToolboxItem) {
    return [{ kind: "sep", gap: "44" }, ...super.convertToolboxItemToFlyoutItems(item)] as Blockly.utils.toolbox.FlyoutItemInfoArray;
  }
  /** onde soltar um bloco exclui: com a paleta fechada, só as categorias */
  override getClientRect() {
    return this.getFlyout()?.isVisible() ? super.getClientRect() : Blockly.Toolbox.prototype.getClientRect.call(this);
  }
  override dispose() {
    clearTimeout(this.redraw);
    super.dispose();
  }
}

/* ------------------------------ registro ------------------------------ */

void libraryBlocks;
Blockly.setLocale(MESSAGES);
const REPLACED = ["controls_repeat_ext", "controls_whileUntil", "controls_flow_statements", "controls_if"];
// recarregar o módulo em desenvolvimento não pode reclamar de bloco repetido
for (const type of [...REPLACED, ...BLOCK_DEFS.map((d) => d.type)]) delete Blockly.Blocks[type];
Blockly.common.defineBlocks({ ...Blockly.common.createBlockDefinitionsFromJsonArray(BLOCK_DEFS), controls_if: ifBlock });

registerContinuousToolbox();
Blockly.Scrollbar.scrollbarThickness = 11;
Blockly.FlyoutButton.TEXT_MARGIN_X = 14;
Blockly.FlyoutButton.TEXT_MARGIN_Y = 8;
Blockly.registry.register(Blockly.registry.Type.TOOLBOX_ITEM, Blockly.ToolboxCategory.registrationName, Category, true);
export const plugins = { toolbox: Toolbox, flyoutsVerticalToolbox: Flyout, metricsManager: Metrics };
export { Flyout as BlockFlyout, Toolbox as BlockToolbox };
