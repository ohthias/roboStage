/**
 * API do robô no simulador. É a fonte única: o compilador confere os nomes e
 * argumentos por aqui, a máquina virtual executa por aqui e a ajuda da tela é
 * escrita a partir daqui. Blocos e C++ chamam as mesmas funções.
 */
export type ValueType = "int" | "float" | "bool" | "string" | "void";

export interface ApiFn {
  name: string;
  args: { name: string; type: ValueType }[];
  returns: ValueType;
  /** tempo que a chamada gasta no robô, ms */
  cost: number;
  group: "Motores" | "Sensores" | "Garra" | "Tempo" | "Matemática" | "Mensagens";
  doc: string;
}

const f = (group: ApiFn["group"], name: string, returns: ValueType, cost: number, args: [string, ValueType][], doc: string): ApiFn => ({
  name,
  returns,
  cost,
  group,
  doc,
  args: args.map(([n, type]) => ({ name: n, type })),
});

export const API: ApiFn[] = [
  f("Motores", "robo.motores", "void", 0.1, [["esquerda", "float"], ["direita", "float"]], "Potência de cada lado, de -100 a 100. Continua valendo até a próxima ordem."),
  f("Motores", "robo.parar", "void", 0.1, [], "Desliga os dois motores."),
  f("Sensores", "robo.linha", "int", 0.3, [["sensor", "int"]], "Escuridão sob o sensor de linha: 0 é branco e 100 é preto. O número segue a ordem dos sensores de linha do seu robô, a partir de 1."),
  f("Sensores", "robo.cor", "int", 0.5, [["sensor", "int"]], "Cor sob o sensor de cor: BRANCO, PRETO, VERDE, VERMELHO ou PRATA."),
  f("Sensores", "robo.distancia", "float", 1, [["sensor", "int"]], "Distância até o objeto mais próximo, em cm. Sem objeto, devolve o alcance máximo do sensor."),
  f("Sensores", "robo.toque", "bool", 0.1, [["sensor", "int"]], "Verdadeiro quando o sensor de toque está encostado em algo."),
  f("Sensores", "robo.giro", "float", 0.3, [], "Quantos graus o robô girou desde o último zerarGiro. Positivo é para a direita. Precisa de giroscópio."),
  f("Sensores", "robo.zerarGiro", "void", 0.1, [], "Faz o giro voltar a contar do zero."),
  f("Sensores", "robo.inclinacao", "float", 0.3, [], "Inclinação do robô em graus: positiva subindo, negativa descendo. Precisa de giroscópio."),
  f("Garra", "robo.abrirGarra", "void", 400, [], "Abre a garra e solta a vítima, se houver."),
  f("Garra", "robo.fecharGarra", "void", 400, [], "Fecha a garra. Pega a vítima que estiver na frente."),
  f("Garra", "robo.levantarGarra", "void", 400, [], "Levanta a garra."),
  f("Garra", "robo.baixarGarra", "void", 400, [], "Abaixa a garra."),
  f("Garra", "robo.vitima", "int", 0.5, [], "O que está na garra: NENHUMA, VIVA ou MORTA."),
  f("Tempo", "delay", "void", 0, [["ms", "int"]], "Espera o tempo em milissegundos. Os motores continuam como estavam."),
  f("Tempo", "millis", "int", 0.01, [], "Milissegundos desde que o programa começou."),
  f("Matemática", "abs", "float", 0.01, [["x", "float"]], "Valor sem sinal."),
  f("Matemática", "min", "float", 0.01, [["a", "float"], ["b", "float"]], "O menor dos dois."),
  f("Matemática", "max", "float", 0.01, [["a", "float"], ["b", "float"]], "O maior dos dois."),
  f("Matemática", "constrain", "float", 0.01, [["x", "float"], ["menor", "float"], ["maior", "float"]], "Mantém o valor entre os dois limites."),
  f("Matemática", "map", "int", 0.01, [["x", "float"], ["deMin", "float"], ["deMax", "float"], ["paraMin", "float"], ["paraMax", "float"]], "Converte um valor de uma faixa para outra."),
  f("Matemática", "sqrt", "float", 0.02, [["x", "float"]], "Raiz quadrada."),
  f("Matemática", "random", "int", 0.02, [["menor", "int"], ["maior", "int"]], "Sorteia de menor até maior - 1. O sorteio se repete a cada execução."),
  f("Mensagens", "Serial.begin", "void", 0, [["velocidade", "int"]], "Aceito para copiar programas do Arduino. Não faz nada."),
  f("Mensagens", "Serial.print", "void", 0.2, [["valor", "string"]], "Escreve no painel Mensagens."),
  f("Mensagens", "Serial.println", "void", 0.2, [["valor", "string"]], "Escreve no painel Mensagens e pula de linha."),
];

export const API_INDEX = new Map(API.map((a, i) => [a.name, i]));

export const COLORS = { BRANCO: 0, PRETO: 1, VERDE: 2, VERMELHO: 3, PRATA: 4 } as const;
export type ColorName = keyof typeof COLORS;
export const COLOR_LABEL = ["branco", "preto", "verde", "vermelho", "prata"];
export const VICTIMS = { NENHUMA: 0, VIVA: 1, MORTA: 2 } as const;

/** nomes prontos que o programa pode usar */
export const CONSTANTS: Record<string, { type: ValueType; value: number }> = {
  ...Object.fromEntries(Object.entries({ ...COLORS, ...VICTIMS }).map(([k, value]) => [k, { type: "int" as const, value }])),
  HIGH: { type: "int", value: 1 },
  LOW: { type: "int", value: 0 },
  PI: { type: "float", value: Math.PI },
};

/** o que a máquina virtual pede ao mundo; erros viram mensagem na linha do programa */
export interface RobotHost {
  call(name: string, args: (number | string)[], now: number): number;
}

/** o que o C++ do simulador não aceita (mostrado na ajuda) */
export const UNSUPPORTED = [
  "classes, structs, templates, ponteiros e referências",
  "bibliotecas (#include é ignorado) e pinos: use robo.motores no lugar de analogWrite",
  "matrizes de duas dimensões e a classe String",
  "switch, goto, sobrecarga e recursão muito funda",
];
