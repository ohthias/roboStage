/** Desenho dos blocos do robô no Blockly. A tradução para C++ fica em `lib/lang/blocks.ts`. */

const N = { type: "field_number", name: "N", value: 1, min: 1, max: 12, precision: 1 };
const COLOR = { motor: "#2563eb", sensor: "#0f766e", garra: "#b45309", fluxo: "#be123c", funcao: "#7c3aed", texto: "#475569" };

export const BLOCK_DEFS = [
  { type: "obr_inicio", message0: "ao começar %1 %2", args0: [{ type: "input_dummy" }, { type: "input_statement", name: "DO" }], colour: COLOR.fluxo, tooltip: "Roda uma vez, quando o robô é ligado." },
  { type: "obr_sempre", message0: "repetir sempre %1 %2", args0: [{ type: "input_dummy" }, { type: "input_statement", name: "DO" }], colour: COLOR.fluxo, tooltip: "Repete enquanto o robô estiver ligado." },
  { type: "obr_motores", message0: "motores: esquerda %1 direita %2", args0: [{ type: "input_value", name: "ESQ", check: "Number" }, { type: "input_value", name: "DIR", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: COLOR.motor, tooltip: "Potência de cada lado, de -100 a 100." },
  { type: "obr_parar", message0: "parar os motores", previousStatement: null, nextStatement: null, colour: COLOR.motor },
  { type: "obr_fim", message0: "parar e encerrar", previousStatement: null, colour: COLOR.motor, tooltip: "Para o robô e não faz mais nada. Use na faixa vermelha." },
  { type: "obr_esperar", message0: "esperar %1 milissegundos", args0: [{ type: "input_value", name: "MS", check: "Number" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: COLOR.fluxo, tooltip: "1000 milissegundos são 1 segundo. Os motores continuam como estavam." },
  { type: "obr_linha", message0: "sensor de linha %1", args0: [N], output: "Number", colour: COLOR.sensor, tooltip: "0 é branco e 100 é preto." },
  { type: "obr_cor", message0: "sensor de cor %1 vê %2", args0: [N, { type: "field_dropdown", name: "COR", options: [["verde", "VERDE"], ["vermelho", "VERMELHO"], ["prata", "PRATA"], ["preto", "PRETO"], ["branco", "BRANCO"]] }], output: "Boolean", colour: COLOR.sensor },
  { type: "obr_distancia", message0: "distância do sensor %1 (cm)", args0: [N], output: "Number", colour: COLOR.sensor },
  { type: "obr_toque", message0: "sensor de toque %1 apertado", args0: [N], output: "Boolean", colour: COLOR.sensor },
  { type: "obr_giro", message0: "giro do robô (graus)", output: "Number", colour: COLOR.sensor, tooltip: "Positivo para a direita, desde o último “zerar giro”." },
  { type: "obr_zerar_giro", message0: "zerar giro", previousStatement: null, nextStatement: null, colour: COLOR.sensor },
  { type: "obr_inclinacao", message0: "inclinação (graus)", output: "Number", colour: COLOR.sensor, tooltip: "Positiva subindo, negativa descendo." },
  { type: "obr_tempo", message0: "tempo ligado (ms)", output: "Number", colour: COLOR.sensor },
  { type: "obr_garra", message0: "%1 a garra", args0: [{ type: "field_dropdown", name: "ACAO", options: [["abrir", "ABRIR"], ["fechar", "FECHAR"], ["levantar", "LEVANTAR"], ["baixar", "BAIXAR"]] }], previousStatement: null, nextStatement: null, colour: COLOR.garra },
  { type: "obr_vitima", message0: "a garra segura vítima %1", args0: [{ type: "field_dropdown", name: "TIPO", options: [["viva", "VIVA"], ["morta", "MORTA"], ["nenhuma", "NENHUMA"]] }], output: "Boolean", colour: COLOR.garra },
  { type: "obr_dizer", message0: "escrever nas mensagens %1", args0: [{ type: "input_value", name: "VALOR" }], inputsInline: true, previousStatement: null, nextStatement: null, colour: COLOR.texto },
  { type: "obr_funcao", message0: "função %1 %2 %3", args0: [{ type: "field_input", name: "NOME", text: "minha função" }, { type: "input_dummy" }, { type: "input_statement", name: "DO" }], colour: COLOR.funcao, tooltip: "Um conjunto de blocos com nome, para usar mais de uma vez." },
  { type: "obr_chamar", message0: "fazer %1", args0: [{ type: "field_input", name: "NOME", text: "minha função" }], previousStatement: null, nextStatement: null, colour: COLOR.funcao, tooltip: "Escreva o mesmo nome da função." },
];

const num = (n: number) => ({ shadow: { type: "math_number", fields: { NUM: n } } });
const block = (type: string, inputs?: object, fields?: object) => ({ kind: "block", type, ...(inputs ? { inputs } : {}), ...(fields ? { fields } : {}) });
const category = (name: string, colour: string, contents: object[]) => ({ kind: "category", name, colour, contents });

export const TOOLBOX = {
  kind: "categoryToolbox",
  contents: [
    category("Começo", COLOR.fluxo, [block("obr_inicio"), block("obr_sempre")]),
    category("Motores", COLOR.motor, [block("obr_motores", { ESQ: num(30), DIR: num(30) }), block("obr_parar"), block("obr_fim")]),
    category("Sensores", COLOR.sensor, ["obr_linha", "obr_cor", "obr_distancia", "obr_toque", "obr_giro", "obr_zerar_giro", "obr_inclinacao", "obr_tempo"].map((t) => block(t))),
    category("Garra", COLOR.garra, [block("obr_garra"), block("obr_vitima")]),
    category("Decisões", "#5b80a5", [
      block("controls_if"),
      { ...block("controls_if"), extraState: { hasElse: true } },
      block("logic_compare", { B: num(50) }, { OP: "GT" }),
      block("logic_operation"),
      block("logic_negate"),
      block("logic_boolean"),
    ]),
    category("Repetições", "#5ba55b", [block("obr_esperar", { MS: num(500) }), block("controls_repeat_ext", { TIMES: num(4) }), block("controls_whileUntil"), block("controls_flow_statements")]),
    category("Contas", "#5b67a5", [
      block("math_number"),
      block("math_arithmetic", { A: num(1), B: num(1) }),
      block("math_constrain", { VALUE: num(50), LOW: num(-100), HIGH: num(100) }),
      block("math_modulo", { DIVIDEND: num(7), DIVISOR: num(2) }),
      block("math_random_int", { FROM: num(1), TO: num(10) }),
    ]),
    { kind: "category", name: "Variáveis", colour: "#a55b80", custom: "VARIABLE" },
    category("Funções", COLOR.funcao, [block("obr_funcao"), block("obr_chamar")]),
    category("Mensagens", COLOR.texto, [block("obr_dizer", { VALOR: num(1) })]),
  ],
};
