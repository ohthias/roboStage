/**
 * API do robô no simulador. É a fonte única: o compilador confere os nomes e
 * argumentos por aqui, a máquina virtual executa por aqui e a ajuda da tela é
 * escrita a partir daqui. Blocos e C++ chamam as mesmas funções.
 */
import { ANALOG } from "@/features/quickbrick/shared/lib/robot-core/pins";

/** `task`: o nome de uma função do programa, que roda ao mesmo tempo que o resto */
export type ValueType = "int" | "float" | "bool" | "string" | "void" | "task";

export interface ApiFn {
  name: string;
  args: { name: string; type: ValueType }[];
  returns: ValueType;
  /** tempo que a chamada gasta no robô, ms */
  cost: number;
  group: "Motores" | "Sensores" | "Garra" | "Câmera" | "Duas placas" | "Tarefas" | "Pinos" | "Tempo" | "Matemática" | "Mensagens";
  /** quantos argumentos do fim podem faltar */
  optional?: number;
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
  f("Sensores", "robo.rotacao", "float", 0.3, [["lado", "int"]], "Quantos graus a roda girou desde o último zerarRotacao: ESQUERDA ou DIREITA. Conta também quando ela patina. Precisa de motor com encoder."),
  f("Sensores", "robo.zerarRotacao", "void", 0.1, [], "Faz as duas rodas voltarem a contar do zero."),
  f("Garra", "robo.abrirGarra", "void", 400, [], "Abre a garra e solta a vítima, se houver."),
  f("Garra", "robo.fecharGarra", "void", 400, [], "Fecha a garra. Pega a vítima que estiver na frente. No coletor de rolo, liga o rolo: ele puxa o que encontrar até lotar."),
  f("Garra", "robo.levantarGarra", "void", 400, [], "Levanta a garra."),
  f("Garra", "robo.baixarGarra", "void", 400, [], "Abaixa a garra."),
  f("Garra", "robo.vitima", "int", 0.5, [], "O que está na garra: NENHUMA, VIVA ou MORTA."),
  f("Garra", "robo.carga", "int", 0.5, [], "Quantas vítimas o robô está levando. Caçamba e coletor levam mais de uma."),
  f("Câmera", "robo.cameraLinha", "float", 1, [], "Onde a linha preta está na imagem: -100 é a borda esquerda, 0 é o meio (ou nenhuma linha) e 100 é a direita. Precisa de câmera."),
  f("Câmera", "robo.cameraCor", "float", 1, [["cor", "int"]], "Quanto da imagem tem esta cor, de 0 a 100."),
  f("Câmera", "robo.cameraVitima", "int", 1, [], "A vítima mais perto na imagem: NENHUMA, VIVA ou MORTA."),
  f("Câmera", "robo.cameraVitimaX", "float", 1, [], "Posição dessa vítima na imagem, de -100 (esquerda) a 100 (direita)."),
  f("Câmera", "robo.cameraVitimaDistancia", "float", 1, [], "Distância da câmera até essa vítima, em cm; 0 se não houver."),
  f("Duas placas", "robo.enviar", "void", 0.5, [["valor", "float"]], "Manda um número para o programa da outra placa. Chega uns 15 milissegundos depois."),
  f("Duas placas", "robo.recebeu", "bool", 0.1, [], "Verdadeiro quando há um número da outra placa esperando."),
  f("Duas placas", "robo.receber", "float", 0.1, [], "Pega o número que chegou primeiro. Sem número novo, repete o último."),
  f("Tarefas", "robo.repetirTarefa", "void", 0.05, [["tarefa", "task"]], "Roda a função ao mesmo tempo que o resto do programa e recomeça sempre que ela acaba, como um segundo loop. Se ela já estiver rodando, não muda nada."),
  f("Tarefas", "robo.iniciarTarefa", "void", 0.05, [["tarefa", "task"]], "Roda a função uma vez, ao mesmo tempo que o resto do programa. Um delay dentro dela não para as outras."),
  f("Tarefas", "robo.pararTarefa", "void", 0.05, [["tarefa", "task"]], "Interrompe a tarefa onde ela estiver. Se for iniciada de novo, começa do princípio. Os motores ficam como estavam."),
  f("Tarefas", "robo.tarefaRodando", "bool", 0.05, [["tarefa", "task"]], "Verdadeiro enquanto a tarefa não terminou nem foi parada."),
  f("Tarefas", "robo.encerrar", "void", 0.1, [], "Desliga os motores e termina o programa inteiro, com todas as tarefas. Use na faixa vermelha."),
  f("Pinos", "pinMode", "void", 0.01, [["pino", "int"], ["modo", "int"]], "Diz se o pino é OUTPUT, INPUT ou INPUT_PULLUP. Os pinos são os de “Ligar os fios”, no Criador de Robôs."),
  f("Pinos", "digitalWrite", "void", 0.01, [["pino", "int"], ["nivel", "int"]], "Liga (HIGH) ou desliga (LOW) o pino."),
  f("Pinos", "analogWrite", "void", 0.02, [["pino", "int"], ["valor", "int"]], "PWM de 0 a 255, só nos pinos que têm PWM."),
  f("Pinos", "digitalRead", "int", 0.01, [["pino", "int"]], "Lê HIGH ou LOW. Num sensor de linha, HIGH é preto."),
  f("Pinos", "analogRead", "int", 0.11, [["pino", "int"]], "Lê o pino analógico: de 0 a 1023 no Uno, Nano, Mega e Pico, e até 4095 no ESP32. Num sensor de linha, preto é o valor alto."),
  { ...f("Pinos", "pulseIn", "int", 1, [["pino", "int"], ["nivel", "int"], ["limite", "int"]], "Tempo do eco do HC-SR04, em microssegundos: divida por 58 para ter centímetros. Precisa de um pulso no TRIG antes."), optional: 1 },
  f("Tempo", "delay", "void", 0, [["ms", "int"]], "Espera o tempo em milissegundos. Os motores continuam como estavam."),
  f("Tempo", "delayMicroseconds", "void", 0, [["us", "int"]], "Espera o tempo em microssegundos."),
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
export const WHEELS = { ESQUERDA: 1, DIREITA: 2 } as const;
export const PIN_MODES = { INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2 } as const;

/** nomes prontos que o programa pode usar */
export const CONSTANTS: Record<string, { type: ValueType; value: number }> = {
  ...Object.fromEntries(Object.entries({ ...COLORS, ...VICTIMS, ...WHEELS, ...PIN_MODES, ...Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`A${i}`, ANALOG + i])) }).map(([k, value]) => [k, { type: "int" as const, value }])),
  HIGH: { type: "int", value: 1 },
  LOW: { type: "int", value: 0 },
  PI: { type: "float", value: Math.PI },
};

/** nomes que o programa não pode declarar; os outros prontos (A0, ESQUERDA…) dão lugar ao da pessoa */
export const LOCKED = new Set([...Object.keys({ ...COLORS, ...VICTIMS }), "HIGH", "LOW", "PI"]);

/** o que a máquina virtual pede ao mundo; erros viram mensagem na linha do programa */
export interface RobotHost {
  call(name: string, args: (number | string)[], now: number): number;
}

/** o que o C++ do simulador não aceita (mostrado na ajuda) */
export const UNSUPPORTED = [
  "classes, structs, templates, ponteiros e referências",
  "bibliotecas (#include é ignorado): giroscópio, cor por I2C e servo usam as funções robo.",
  "matrizes de duas dimensões e a classe String",
  "switch, goto, sobrecarga e recursão muito funda",
];
