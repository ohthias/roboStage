/**
 * Desenho dos blocos do robô: textos, formas e categorias. As cores ficam em
 * `block-theme.ts` (pelo `style`), e a tradução para C++ em `lib/lang/blocks.ts`.
 * Os tipos e os campos vão nos programas salvos: não renomear.
 */

const N = { type: "field_number", name: "N", value: 1, min: 1, max: 12, precision: 1 };
const STACK = { previousStatement: null, nextStatement: null, inputsInline: true };
const MOUTH = [{ type: "input_dummy" }, { type: "input_statement", name: "DO" }];
const menu = (name: string, options: [string, string][]) => ({ type: "field_dropdown", name, options });
const value = (name: string, check?: string) => ({ type: "input_value", name, ...(check ? { check } : {}) });

const PIN = (text: string) => ({ type: "field_input", name: "PINO", text });
const LEVELS = menu("NIVEL", [["HIGH", "HIGH"], ["LOW", "LOW"]]);

export const BLOCK_DEFS = [
  { type: "obr_inicio", message0: "ao começar %1 %2", args0: MOUTH, style: "comeco", tooltip: "Roda uma vez, quando o robô é ligado." },
  { type: "obr_sempre", message0: "repetir sempre %1 %2", args0: MOUTH, style: "comeco", tooltip: "Repete enquanto o robô estiver ligado." },

  { type: "obr_motores", message0: "motores: esquerda %1 direita %2", args0: [value("ESQ", "Number"), value("DIR", "Number")], ...STACK, style: "motor", tooltip: "Potência de cada lado, de -100 a 100." },
  { type: "obr_parar", message0: "parar os motores", ...STACK, style: "motor" },
  { type: "obr_fim", message0: "parar e encerrar", previousStatement: null, style: "motor", tooltip: "Para o robô e não faz mais nada, nem nas outras tarefas. Use na faixa vermelha." },

  { type: "obr_linha", message0: "sensor de linha %1", args0: [N], output: "Number", style: "sensor", tooltip: "0 é branco e 100 é preto." },
  { type: "obr_cor", message0: "sensor de cor %1 vê %2", args0: [N, menu("COR", [["verde", "VERDE"], ["vermelho", "VERMELHO"], ["prata", "PRATA"], ["preto", "PRETO"], ["branco", "BRANCO"]])], output: "Boolean", style: "sensor" },
  { type: "obr_distancia", message0: "distância do sensor %1 (cm)", args0: [N], output: "Number", style: "sensor" },
  { type: "obr_toque", message0: "sensor de toque %1 apertado", args0: [N], output: "Boolean", style: "sensor" },
  { type: "obr_giro", message0: "giro do robô (graus)", output: "Number", style: "sensor", tooltip: "Positivo para a direita, desde o último “zerar giro”." },
  { type: "obr_zerar_giro", message0: "zerar giro", ...STACK, style: "sensor" },
  { type: "obr_inclinacao", message0: "inclinação (graus)", output: "Number", style: "sensor", tooltip: "Positiva subindo, negativa descendo." },
  { type: "obr_rotacao", message0: "rotação da roda %1 (graus)", args0: [menu("LADO", [["esquerda", "ESQUERDA"], ["direita", "DIREITA"]])], output: "Number", style: "sensor", tooltip: "Quanto a roda girou desde o último “zerar rotação”. Precisa de motor com encoder." },
  { type: "obr_zerar_rotacao", message0: "zerar rotação das rodas", ...STACK, style: "sensor" },
  { type: "obr_tempo", message0: "tempo ligado (ms)", output: "Number", style: "sensor" },

  { type: "obr_pino", message0: "pino %1 em %2", args0: [PIN("13"), LEVELS], ...STACK, style: "pino", tooltip: "digitalWrite. O número é o que está em “Ligar os fios”, no Criador de Robôs." },
  { type: "obr_pwm", message0: "PWM do pino %1 em %2", args0: [PIN("5"), value("VALOR", "Number")], ...STACK, style: "pino", tooltip: "analogWrite, de 0 a 255. Só nos pinos com PWM." },
  { type: "obr_ler_analogico", message0: "ler o pino analógico %1", args0: [PIN("A0")], output: "Number", style: "pino", tooltip: "analogRead. De 0 a 1023 no Uno, Nano, Mega e Pico; até 4095 no ESP32." },
  { type: "obr_ler_digital", message0: "pino %1 está em %2 %3", args0: [PIN("2"), LEVELS, menu("MODO", [["sem resistor", "NORMAL"], ["com resistor interno", "PULLUP"]])], output: "Boolean", style: "pino", tooltip: "digitalRead. Para uma chave ligada ao GND, use o resistor interno: LOW é apertado." },

  { type: "obr_garra", message0: "%1 a garra", args0: [menu("ACAO", [["abrir", "ABRIR"], ["fechar", "FECHAR"], ["levantar", "LEVANTAR"], ["baixar", "BAIXAR"]])], ...STACK, style: "garra" },
  { type: "obr_vitima", message0: "a garra segura vítima %1", args0: [menu("TIPO", [["viva", "VIVA"], ["morta", "MORTA"], ["nenhuma", "NENHUMA"]])], output: "Boolean", style: "garra" },

  { type: "obr_carga", message0: "vítimas no robô", output: "Number", style: "garra", tooltip: "Caçamba e coletor levam mais de uma." },

  { type: "obr_camera_linha", message0: "câmera: posição da linha", output: "Number", style: "camera", tooltip: "De -100 (esquerda) a 100 (direita). 0 é no meio, ou sem linha." },
  { type: "obr_camera_cor", message0: "câmera: quanto há de %1 (%%)", args0: [menu("COR", [["verde", "VERDE"], ["vermelho", "VERMELHO"], ["prata", "PRATA"], ["preto", "PRETO"], ["branco", "BRANCO"]])], output: "Number", style: "camera", tooltip: "De 0 a 100 da imagem." },
  { type: "obr_camera_vitima", message0: "câmera vê vítima %1", args0: [menu("TIPO", [["viva", "VIVA"], ["morta", "MORTA"], ["nenhuma", "NENHUMA"]])], output: "Boolean", style: "camera" },
  { type: "obr_camera_valor", message0: "câmera: %1 da vítima", args0: [menu("O", [["posição", "X"], ["distância (cm)", "DISTANCIA"]])], output: "Number", style: "camera", tooltip: "Posição de -100 (esquerda) a 100 (direita)." },

  { type: "obr_enviar", message0: "enviar %1 à outra placa", args0: [value("VALOR", "Number")], ...STACK, style: "mensagem" },
  { type: "obr_recebeu", message0: "chegou mensagem da outra placa", output: "Boolean", style: "mensagem" },
  { type: "obr_receber", message0: "número recebido", output: "Number", style: "mensagem", tooltip: "Pega o que chegou primeiro. Sem número novo, repete o último." },

  { type: "obr_esperar", message0: "esperar %1 milissegundos", args0: [value("MS", "Number")], ...STACK, style: "controle", tooltip: "1000 milissegundos são 1 segundo. Os motores continuam como estavam." },
  // os mesmos tipos da biblioteca do Blockly, com os textos e a boca limpa do Scratch
  { type: "controls_repeat_ext", message0: "repetir %1 vezes %2 %3", args0: [value("TIMES", "Number"), ...MOUTH], ...STACK, style: "controle" },
  { type: "controls_whileUntil", message0: "repetir %1 %2 %3 %4", args0: [menu("MODE", [["até que", "UNTIL"], ["enquanto", "WHILE"]]), value("BOOL", "Boolean"), ...MOUTH], ...STACK, style: "controle" },
  { type: "controls_flow_statements", message0: "%1", args0: [menu("FLOW", [["sair da repetição", "BREAK"], ["ir para a próxima vez", "CONTINUE"]])], previousStatement: null, style: "controle", tooltip: "Só funciona dentro de um bloco de repetir." },

  {
    type: "obr_tarefa",
    message0: "tarefa %1 %2 %3 %4 %5",
    args0: [
      { type: "field_input", name: "NOME", text: "vigiar" },
      menu("VEZES", [["repete sempre", "SEMPRE"], ["roda uma vez", "UMA"]]),
      menu("QUANDO", [["começa com o robô", "JA"], ["espera ser iniciada", "DEPOIS"]]),
      ...MOUTH,
    ],
    style: "tarefa",
    tooltip: "Roda ao mesmo tempo que “repetir sempre” e que as outras tarefas. Um “esperar” aqui dentro não para o resto.",
  },
  { type: "obr_tarefa_mandar", message0: "%1 a tarefa %2", args0: [menu("ACAO", [["iniciar", "INICIAR"], ["parar", "PARAR"]]), { type: "field_label_serializable", name: "NOME", text: "vigiar" }], ...STACK, style: "tarefa", tooltip: "Iniciar começa a tarefa do princípio. Parar interrompe onde ela estiver; os motores ficam como estavam." },
  { type: "obr_tarefa_rodando", message0: "a tarefa %1 está rodando", args0: [{ type: "field_label_serializable", name: "NOME", text: "vigiar" }], output: "Boolean", style: "tarefa" },
  { type: "obr_esperar_ate", message0: "esperar até que %1", args0: [value("BOOL", "Boolean")], ...STACK, style: "controle", tooltip: "Fica parado aqui até a condição ser verdadeira. As outras tarefas continuam." },

  { type: "obr_funcao", message0: "função %1 %2 %3", args0: [{ type: "field_input", name: "NOME", text: "minha função" }, ...MOUTH], style: "funcao", tooltip: "Um conjunto de blocos com nome, para usar mais de uma vez." },
  { type: "obr_chamar", message0: "fazer %1", args0: [{ type: "field_label_serializable", name: "NOME", text: "minha função" }], ...STACK, style: "funcao", tooltip: "Roda os blocos da função com este nome." },
  { type: "obr_dizer", message0: "escrever nas mensagens %1", args0: [value("VALOR")], ...STACK, style: "mensagem" },
];

const num = (n: number) => ({ shadow: { type: "math_number", fields: { NUM: n } } });
const block = (type: string, inputs?: Record<string, ReturnType<typeof num>>, fields?: Record<string, string>) => ({ kind: "block", type, ...(inputs ? { inputs } : {}), ...(fields ? { fields } : {}) });
/** `icon` é um desenho 24 × 24 em linhas, como os do Lucide */
const category = (name: string, style: string, icon: string, contents: object[] | string) => ({
  kind: "category",
  name,
  categorystyle: style,
  icon,
  ...(typeof contents === "string" ? { custom: contents } : { contents }),
});

/** categorias montadas na hora, com as funções e as tarefas que a pessoa criou */
export const FUNCTIONS = "FUNCOES";
export const TASKS = "TAREFAS";
export const taskItems = (names: string[]) => [
  block("obr_tarefa"),
  ...names.flatMap((NOME) => [block("obr_tarefa_mandar", undefined, { NOME, ACAO: "INICIAR" }), block("obr_tarefa_mandar", undefined, { NOME, ACAO: "PARAR" }), block("obr_tarefa_rodando", undefined, { NOME })]),
];
export const functionItems = (names: string[]) => [block("obr_funcao"), ...names.map((NOME) => block("obr_chamar", undefined, { NOME }))];

/** as variáveis que o Blockly lista, com um número já no lugar em “mudar … para” */
export const withZero = <T extends object>(items: T[]) => items.map((i) => ("type" in i && i.type === "variables_set" ? { ...i, inputs: { VALUE: num(0) } } : i));

export const TOOLBOX = {
  kind: "categoryToolbox",
  contents: [
    category("Começo", "comeco", "M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.3 2q2 0 3.1-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.5", [block("obr_inicio"), block("obr_sempre")]),
    category("Tarefas", "tarefa", "M16 3h5v5M8 3H3v5M12 22v-8.3a4 4 0 0 0-1.2-2.8L3 3M15 9l6-6", TASKS),
    category("Motores", "motor", "m12 14 4-4M3.3 19a10 10 0 1 1 17.4 0", [block("obr_motores", { ESQ: num(30), DIR: num(30) }), block("obr_parar"), block("obr_fim")]),
    category("Sensores", "sensor", "M2.1 12.3a1 1 0 0 1 0-.6 10.8 10.8 0 0 1 19.8 0 1 1 0 0 1 0 .6 10.8 10.8 0 0 1-19.8 0M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6", ["obr_linha", "obr_cor", "obr_distancia", "obr_toque", "obr_giro", "obr_zerar_giro", "obr_inclinacao", "obr_rotacao", "obr_zerar_rotacao", "obr_tempo"].map((t) => block(t))),
    category("Garra", "garra", "M12 2v6M7 8h10M7 8c-3.5 4-2.5 9 2 12M17 8c3.5 4 2.5 9-2 12", [block("obr_garra"), block("obr_vitima"), block("obr_carga")]),
    category("Câmera", "camera", "M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1M12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7", ["obr_camera_linha", "obr_camera_cor", "obr_camera_vitima", "obr_camera_valor"].map((t) => block(t))),
    category("Pinos", "pino", "M12 20v2M12 2v2M17 20v2M17 2v2M2 12h2M2 17h2M2 7h2M20 12h2M20 17h2M20 7h2M7 20v2M7 2v2M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M9 9h6v6H9z", [block("obr_pino"), block("obr_pwm", { VALOR: num(120) }), block("obr_ler_analogico"), block("obr_ler_digital")]),
    category("Controle", "controle", "m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3", [
      block("obr_esperar", { MS: num(500) }),
      block("obr_esperar_ate"),
      block("controls_if"),
      { ...block("controls_if"), extraState: { hasElse: true } },
      block("controls_repeat_ext", { TIMES: num(4) }),
      block("controls_whileUntil", undefined, { MODE: "UNTIL" }),
      block("controls_flow_statements"),
    ]),
    category("Operadores", "operador", "M4 7h6M7 4v6M14 7h6M15 14.5l4.5 4.5M19.5 14.5 15 19M4 17h6", [
      ...(["ADD", "MINUS", "MULTIPLY", "DIVIDE"] as const).map((OP) => block("math_arithmetic", { A: num(1), B: num(1) }, { OP })),
      ...(["GT", "LT", "EQ"] as const).map((OP) => block("logic_compare", { A: num(0), B: num(50) }, { OP })),
      block("logic_operation", undefined, { OP: "AND" }),
      block("logic_operation", undefined, { OP: "OR" }),
      block("logic_negate"),
      block("logic_boolean"),
      block("math_random_int", { FROM: num(1), TO: num(10) }),
      block("math_constrain", { VALUE: num(50), LOW: num(-100), HIGH: num(100) }),
      block("math_modulo", { DIVIDEND: num(7), DIVISOR: num(2) }),
      block("math_number"),
    ]),
    category("Variáveis", "variavel", "M8 21s-4-3-4-9 4-9 4-9M16 3s4 3 4 9-4 9-4 9M15 9l-6 6M9 9l6 6", "VARIABLE"),
    category("Funções", "funcao", "M6 20c3.5 0 4.5-1.6 4.5-4.6V8.6C10.5 5.4 12 3.6 16 4M6.5 11h8", FUNCTIONS),
    category("Mensagens", "mensagem", "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z", [block("obr_dizer", { VALOR: num(1) }), block("obr_enviar", { VALOR: num(1) }), block("obr_recebeu"), block("obr_receber")]),
  ],
};
