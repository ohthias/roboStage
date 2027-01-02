// ---------------------------------------------------------------------------
// Bibliotecas do CalibraBot por liga: testes prontos de componente
// (deslocamento, sensores, mecanismos…) com o passo a passo de medição.
//
// O CalibraBot estuda o componente isolado; o desempenho na competição
// (missão, saída, round, ensaio, partida) fica no Competitivo.
//
// Os campos são MEDIÇÕES DA EQUIPE em cada execução (régua, transferidor,
// cronômetro, leitura no app do hub). Nada aqui finge ler o robô sozinho.
// Campos com `calc` são calculados pelo LabTest (ver `lib/calc.ts`).
//
// Ids de biblioteca, de teste e de medição são estáveis: o teste criado guarda
// uma cópia das medições escolhidas, mas os ids aparecem em links e filtros.
// ---------------------------------------------------------------------------

import type { KitParam, KitPreset } from "./kit-ia";
import { KIT_PRESETS } from "./kit-ia";

export type LibraryId = "fll-challenge" | "fll-future-edition" | "obr-resgate" | "obr-artistica" | "ftc";

export interface CalibraLibrary {
  id: LibraryId;
  /** Nome curto da liga/modalidade. */
  nome: string;
  /** Modalidade do registry do Competitivo (`competição/modalidade`). */
  modalidade: "fll/challenge" | "fll/future-edition" | "obr/rescue" | "obr/artistic" | "ftc/main";
  /** Equipamento típico (só para orientar; a medição vale para qualquer um). */
  plataforma: string;
  descricao: string;
  presets: KitPreset[];
}

/* ------------------------------------------------------------ ajudantes */

type Extra = Partial<Omit<KitParam, "nome" | "rotulo" | "descricao" | "tipo">>;
const field =
  (tipo: KitParam["tipo"]) =>
  (nome: string, rotulo: string, descricao: string, extra: Extra = {}): KitParam => ({
    nome,
    rotulo,
    descricao,
    tipo,
    padrao: true,
    ...extra,
  });
const num = field("number");
const dur = (nome: string, rotulo: string, descricao: string, extra: Extra = {}) =>
  field("duration")(nome, rotulo, descricao, { unidade: "s", ...extra });
const bool = field("boolean");
const txt = (nome: string, rotulo: string, descricao: string, extra: Extra = {}) =>
  field("text")(nome, rotulo, descricao, { padrao: false, ...extra });
const sel = (nome: string, rotulo: string, descricao: string, opcoes: string[], extra: Extra = {}) =>
  field("select")(nome, rotulo, descricao, { opcoes, ...extra });
const calc = (nome: string, rotulo: string, descricao: string, formula: string, extra: Extra = {}) =>
  num(nome, rotulo, descricao, { calc: formula, ...extra });
const opt = (p: KitParam): KitParam => ({ ...p, padrao: false });

const bateria = (extra: Extra = {}) => num("bateria", "Bateria", "Carga ou tensão no início da execução.", { unidade: "%", padrao: false, ...extra });
const versao = () => txt("versao_programa", "Versão do programa", "Nome ou número da versão testada.");

/* =================================================== FLL Challenge */

const FLL_CHALLENGE: KitPreset[] = [
  {
    id: "fll-reta",
    grupo: "Deslocamento",
    label: "Andar reto",
    componente: "Base motriz (2 motores)",
    resumo: "Distância percorrida, erro até o alvo e quanto o robô puxa para um lado.",
    relevantePara: "Toda saída · chegar nas missões",
    repeticoes: 10,
    bomSinal: "Erro e desvio pequenos e parecidos em todas as execuções (pouca variação).",
    comoMedir: [
      "Marque a posição de largada com um gabarito e fita no tapete.",
      "Programe uma distância fixa e use sempre a mesma velocidade.",
      "Meça com régua do ponto de largada até a frente do robô e o desvio para o lado.",
      "Anote a carga da bateria: abaixo de ~80% a distância costuma mudar.",
    ],
    params: [
      num("distancia_alvo", "Distância programada", "Distância pedida no programa.", { unidade: "cm" }),
      num("distancia_real", "Distância percorrida", "Medida com régua no tapete.", { unidade: "cm" }),
      calc("erro_distancia", "Erro de distância", "|percorrida − programada|.", "absdiff:distancia_real-distancia_alvo", { unidade: "cm", menorMelhor: true }),
      calc("erro_pct", "Erro relativo", "Erro ÷ distância programada.", "pcterr:distancia_real/distancia_alvo", { unidade: "%", menorMelhor: true }),
      num("desvio_lateral", "Desvio lateral", "Quanto saiu da linha reta ao parar.", { unidade: "cm", menorMelhor: true }),
      num("angulo_final", "Ângulo final", "Diferença de direção ao parar (giroscópio do hub ou transferidor).", { unidade: "°", menorMelhor: true }),
      num("velocidade", "Velocidade", "Velocidade configurada.", { unidade: "%" }),
      opt(sel("superficie", "Superfície", "Onde o teste foi feito.", ["Tapete oficial", "Mesa lisa", "Piso"])),
      bateria(),
    ],
  },
  {
    id: "fll-giro",
    grupo: "Deslocamento",
    label: "Curva no lugar",
    componente: "Giroscópio + base motriz",
    resumo: "Ângulo real da curva, erro, passagem do alvo (overshoot) e tempo.",
    relevantePara: "Mudanças de direção entre missões",
    repeticoes: 10,
    bomSinal: "Erro abaixo de 2° e sem passar do alvo, com tempo estável.",
    comoMedir: [
      "Zere o giroscópio sempre do mesmo jeito antes de girar (robô parado).",
      "Gire para o mesmo ângulo em todas as execuções e no mesmo sentido.",
      "Meça o ângulo final com transferidor sobre o tapete ou pela leitura do hub.",
    ],
    params: [
      num("angulo_alvo", "Ângulo programado", "Curva pedida no programa.", { unidade: "°" }),
      num("angulo_real", "Ângulo real", "Medido ao final da curva.", { unidade: "°" }),
      calc("erro_angulo", "Erro de ângulo", "|real − programado|.", "absdiff:angulo_real-angulo_alvo", { unidade: "°", menorMelhor: true }),
      num("overshoot", "Passou do alvo", "Quantos graus passou antes de corrigir (0 se não passou).", { unidade: "°", menorMelhor: true }),
      dur("tempo", "Tempo da curva", "Do início ao fim da curva.", { menorMelhor: true }),
      sel("sentido", "Sentido", "Para que lado girou.", ["Horário", "Anti-horário"]),
      num("velocidade", "Velocidade", "Velocidade configurada.", { unidade: "%", padrao: false }),
      bateria(),
    ],
  },
  {
    id: "fll-largada",
    grupo: "Deslocamento",
    label: "Posição de largada",
    componente: "Gabarito de largada",
    resumo: "Quão igual o robô sai da base: desvio da marca e do ângulo a cada largada.",
    relevantePara: "Repetibilidade de todas as saídas",
    repeticoes: 10,
    bomSinal: "Desvios quase iguais em toda largada; quem larga deve repetir o mesmo gesto.",
    comoMedir: [
      "Encoste o robô no gabarito (ou na linha da base) como no torneio.",
      "Meça a distância de um ponto fixo do robô até a marca de referência.",
      "Faça largadas com pessoas diferentes para ver se o resultado depende de quem coloca.",
    ],
    params: [
      num("desvio_x", "Desvio para frente/trás", "Distância até a marca no sentido da saída.", { unidade: "mm", menorMelhor: true }),
      num("desvio_y", "Desvio para o lado", "Distância até a marca no sentido lateral.", { unidade: "mm", menorMelhor: true }),
      num("desvio_angulo", "Desvio de ângulo", "Quanto o robô ficou torto.", { unidade: "°", menorMelhor: true }),
      sel("gabarito", "Referência usada", "Como o robô foi alinhado.", ["Gabarito", "Linha da base", "Parede da mesa", "A olho"]),
      txt("quem_largou", "Quem posicionou", "Integrante que colocou o robô."),
    ],
  },
  {
    id: "fll-linha",
    grupo: "Sensores",
    label: "Parar e alinhar na linha",
    componente: "Sensor de cor",
    resumo: "Leitura de branco, preto e borda, margem entre eles e erro ao parar na linha.",
    relevantePara: "Pontos de referência no tapete",
    repeticoes: 8,
    bomSinal: "Margem entre branco e preto grande e parada sempre no mesmo ponto.",
    comoMedir: [
      "Leia o sensor sobre o branco, o preto e a borda da linha usada como referência.",
      "Mantenha a mesma altura do sensor e anote a iluminação da sala.",
      "Programe o robô para parar na linha e meça a distância da borda até o sensor.",
    ],
    params: [
      num("leitura_branco", "Leitura no branco", "Reflexão lida sobre o branco.", { unidade: "%" }),
      num("leitura_preto", "Leitura no preto", "Reflexão lida sobre o preto.", { unidade: "%" }),
      num("leitura_borda", "Leitura na borda", "Reflexão na metade da linha.", { unidade: "%", padrao: false }),
      calc("margem", "Margem branco/preto", "Diferença entre as leituras: quanto maior, mais seguro.", "absdiff:leitura_branco-leitura_preto", { unidade: "%" }),
      num("erro_parada", "Erro na parada", "Distância entre a borda da linha e o sensor ao parar.", { unidade: "mm", menorMelhor: true }),
      bool("alinhou", "Alinhou reto", "Os dois lados terminaram sobre a linha (alinhamento com 2 sensores)."),
      sel("iluminacao", "Iluminação", "Luz da sala.", ["Sala de treino", "Luz forte", "Pouca luz", "Luz direta"]),
      num("altura_sensor", "Altura do sensor", "Distância do sensor ao tapete.", { unidade: "mm", padrao: false }),
    ],
  },
  {
    id: "fll-acessorio",
    grupo: "Mecanismos",
    label: "Garra, braço e acessórios",
    componente: "Motor do acessório",
    resumo: "Posição atingida pelo motor do acessório, erro, travamentos e se o objeto ficou preso.",
    relevantePara: "Missões com manipulação de modelos",
    repeticoes: 10,
    bomSinal: "Mesma posição final em toda execução, sem travar e sem soltar a peça.",
    comoMedir: [
      "Leve o mecanismo até a posição inicial antes de cada execução (ou reset da posição do motor).",
      "Peça o mesmo giro em graus e anote o que o hub informa no fim.",
      "Teste com a carga real (o modelo da missão) e sem carga, separadamente.",
    ],
    params: [
      txt("acessorio", "Acessório", "Qual acessório/garra foi testado.", { padrao: true }),
      num("graus_alvo", "Graus programados", "Giro pedido ao motor.", { unidade: "°" }),
      num("graus_real", "Graus atingidos", "Posição informada pelo hub no fim.", { unidade: "°" }),
      calc("erro_graus", "Erro de posição", "|atingido − programado|.", "absdiff:graus_real-graus_alvo", { unidade: "°", menorMelhor: true }),
      dur("tempo", "Tempo do movimento", "Do comando ao fim do movimento.", { padrao: false, menorMelhor: true }),
      sel("carga", "Carga", "O que o mecanismo segurava.", ["Sem carga", "Modelo da missão", "Carga máxima"]),
      bool("travou", "Travou", "Motor parou antes do alvo (stall)."),
      bool("segurou", "Segurou o objeto", "Não deixou o objeto cair durante o movimento."),
    ],
  },
  {
    id: "fll-troca",
    grupo: "Mecanismos",
    label: "Troca de acessório na base",
    componente: "Encaixe do acessório",
    resumo: "Tempo de troca, encaixe na primeira tentativa e se soltou durante a saída.",
    relevantePara: "Tempo perdido entre saídas",
    repeticoes: 10,
    bomSinal: "Troca rápida e encaixe certo de primeira; nenhum acessório solto na mesa.",
    comoMedir: [
      "Comece com o robô na base e o acessório ao lado, como no torneio.",
      "Cronometre do toque no robô até soltar as mãos com o acessório encaixado.",
      "Depois rode a saída e veja se o acessório continuou firme.",
    ],
    params: [
      txt("acessorio", "Acessório", "Qual acessório foi encaixado.", { padrao: true }),
      dur("tempo_troca", "Tempo de troca", "Do toque no robô até soltar as mãos.", { menorMelhor: true }),
      bool("encaixe_primeira", "Encaixou de primeira", "Não precisou refazer o encaixe."),
      bool("soltou", "Soltou na saída", "O acessório se mexeu ou caiu durante a saída."),
      txt("quem_trocou", "Quem trocou", "Integrante que fez a troca."),
    ],
  },
  {
    id: "fll-bateria",
    grupo: "Energia",
    label: "Bateria e desempenho",
    componente: "Bateria do hub",
    resumo: "Como a carga da bateria muda a distância e o tempo de um mesmo programa.",
    relevantePara: "Resultados diferentes no fim do treino",
    repeticoes: 6,
    bomSinal: "Distância igual com bateria cheia e mais baixa (programa compensa a carga).",
    comoMedir: [
      "Use sempre o mesmo programa curto (ex.: andar 50 cm).",
      "Anote a carga mostrada pelo app antes de cada execução.",
      "Repita ao longo do treino, conforme a bateria descarrega.",
    ],
    params: [
      num("bateria", "Bateria", "Carga mostrada no início.", { unidade: "%" }),
      num("distancia_alvo", "Distância programada", "Distância pedida.", { unidade: "cm" }),
      num("distancia_real", "Distância percorrida", "Medida no tapete.", { unidade: "cm" }),
      calc("erro_distancia", "Erro de distância", "|percorrida − programada|.", "absdiff:distancia_real-distancia_alvo", { unidade: "cm", menorMelhor: true }),
      dur("tempo", "Tempo do programa", "Do início ao fim.", { padrao: false }),
    ],
  },
];

/* =================================================== Future Edition */

const KIT_EXTRA: Record<string, Pick<KitPreset, "grupo" | "comoMedir" | "repeticoes" | "bomSinal">> = {
  "sensor-cor": {
    grupo: "Sensores",
    repeticoes: 10,
    bomSinal: "Quase todas as leituras corretas e nenhum falso positivo, nas luzes do evento.",
    comoMedir: ["Use a mesma distância entre sensor e superfície.", "Faça o mesmo número de leituras em cada execução.", "Repita em pelo menos duas condições de luz."],
  },
  "motor-duplo": {
    grupo: "Movimento",
    repeticoes: 10,
    bomSinal: "Distância e direção parecidas em todas as execuções.",
    comoMedir: ["Marque a largada com fita.", "Programe a mesma potência e o mesmo tempo/distância.", "Meça distância e desvio com régua."],
  },
  "motor-simples": {
    grupo: "Ferramentas",
    repeticoes: 10,
    bomSinal: "Ciclos completos sem travar, com tempo por ciclo estável.",
    comoMedir: ["Teste com a carga que a ferramenta vai mover no jogo.", "Conte os ciclos completos sem ajuda.", "Cronometre vários ciclos e divida pelo número de ciclos."],
  },
  controle: {
    grupo: "Movimento",
    repeticoes: 6,
    bomSinal: "Todos os comandos executados, sem quedas de conexão na distância do campo.",
    comoMedir: ["Faça uma sequência fixa de comandos.", "Teste perto e na distância real do campo.", "Anote quedas de conexão."],
  },
  ia: {
    grupo: "IA e programação",
    repeticoes: 5,
    bomSinal: "Acerto alto também em situações que não estavam nos exemplos de treino.",
    comoMedir: ["Separe exemplos de teste que não foram usados no treino.", "Conte acertos, falsos positivos e falsos negativos.", "Anote quantos exemplos foram usados no treino."],
  },
  rotina: {
    grupo: "IA e programação",
    repeticoes: 8,
    bomSinal: "Rotina completa sem reinícios em quase todas as execuções.",
    comoMedir: ["Comece sempre do mesmo ponto.", "Cronometre do início ao fim.", "Anote cada reinício e o motivo nas observações."],
  },
};

const FUTURE_EDITION: KitPreset[] = KIT_PRESETS.map((p) => ({ ...p, ...(KIT_EXTRA[p.id] ?? {}) }));

/* =================================================== OBR Resgate */

const COLORS = ["preto", "branco", "verde", "prata", "vermelho"] as const;
const COLOR_LABEL: Record<(typeof COLORS)[number], string> = {
  preto: "Preto",
  branco: "Branco",
  verde: "Verde",
  prata: "Prata (fita)",
  vermelho: "Vermelho",
};
const INTERSECTIONS = [
  ["t", "em T com verde"],
  ["cruz", "em cruz (+) com verde"],
  ["sem", "sem verde (seguir reto)"],
  ["beco", "beco sem saída (verde duplo)"],
] as const;

const OBR_RESGATE: KitPreset[] = [
  {
    id: "obr-cor",
    grupo: "Sensores",
    label: "Sensores de cor e refletância",
    componente: "Sensor de cor / refletância",
    resumo: "Leitura de cada cor do tapete sob a luz do teste e a margem que separa as cores.",
    relevantePara: "Seguir linha · verde · prata · vermelho",
    repeticoes: 5,
    bomSinal: "Margem entre cores grande o bastante para não confundir, inclusive na luz do evento.",
    comoMedir: [
      "Leia cada cor várias vezes com o robô parado e anote a média.",
      "Repita em cada condição de luz (ambiente, forte, sombra).",
      "Teste cada sensor separadamente: sensores iguais podem ler diferente.",
    ],
    params: [
      sel("luz", "Iluminação", "Condição de luz no teste.", ["Ambiente", "Forte", "Fraca", "Luz direta", "Sombra"]),
      txt("sensor", "Sensor", "Qual sensor foi medido (ex.: esquerdo)."),
      num("altura_sensor", "Altura do sensor", "Distância do sensor ao piso.", { unidade: "mm", padrao: false }),
      ...COLORS.map((c) => num(`leitura_${c}`, `Leitura no ${COLOR_LABEL[c].toLowerCase()}`, `Valor médio lido sobre o ${COLOR_LABEL[c].toLowerCase()}.`)),
      calc("margem_cores", "Margem entre cores", "Menor diferença entre as leituras das cores. Quanto maior, mais seguro separar.", `mingap:${COLORS.map((c) => `leitura_${c}`).join(",")}`),
      calc("margem_preto_branco", "Margem preto/branco", "Diferença entre preto e branco (base do seguidor).", "absdiff:leitura_branco-leitura_preto", { padrao: false }),
      num("confusoes", "Leituras confundidas", "Vezes em que uma cor foi lida como outra.", { menorMelhor: true }),
    ],
  },
  {
    id: "obr-seguidor",
    grupo: "Seguir linha",
    label: "Seguidor de linha",
    componente: "Controle PID",
    resumo: "Oscilação, velocidade e saídas de linha por curva para comparar valores de Kp, Ki e Kd.",
    relevantePara: "Percurso · curvas · interseções",
    repeticoes: 5,
    bomSinal: "Nenhuma saída de linha com a maior velocidade possível. Mude um ganho por vez.",
    comoMedir: [
      "Monte um trecho fixo de pista com curvas e meça o comprimento.",
      "Mude um ganho por vez e repita cada combinação algumas vezes.",
      "Conte as saídas de linha e cronometre o trecho.",
    ],
    params: [
      num("kp", "Kp", "Ganho proporcional usado."),
      num("ki", "Ki", "Ganho integral usado."),
      num("kd", "Kd", "Ganho derivativo usado."),
      num("velocidade", "Velocidade base", "Potência ou velocidade base dos motores.", { unidade: "%" }),
      num("oscilacao", "Oscilação", "Quanto o robô balança em volta da linha (amplitude).", { unidade: "mm", menorMelhor: true }),
      dur("tempo_volta", "Tempo do trecho", "Tempo para percorrer o trecho de teste.", { menorMelhor: true }),
      num("comprimento", "Comprimento do trecho", "Comprimento da pista de teste.", { unidade: "cm", padrao: false }),
      calc("velocidade_media", "Velocidade média", "Comprimento ÷ tempo.", "per:comprimento/tempo_volta", { unidade: "cm/s", padrao: false }),
      num("curvas", "Curvas no trecho", "Quantas curvas o trecho tem."),
      num("saidas_linha", "Saídas de linha", "Vezes em que perdeu a linha.", { menorMelhor: true }),
      calc("saidas_por_curva", "Saídas por curva", "Saídas de linha ÷ curvas.", "per:saidas_linha/curvas", { menorMelhor: true }),
    ],
  },
  {
    id: "obr-gap",
    grupo: "Seguir linha",
    label: "Gap e perda de linha",
    componente: "Recuperação de linha",
    resumo: "Se o robô atravessa o gap e reencontra a linha, e quanto se desvia no caminho.",
    relevantePara: "Gaps · linha interrompida · recuperação",
    repeticoes: 8,
    bomSinal: "Reencontra a linha em toda tentativa, sem voltar nem pegar a linha errada.",
    comoMedir: [
      "Monte o gap com o comprimento máximo do regulamento e linha reta antes dele.",
      "Teste também com o robô chegando levemente torto.",
      "Meça o desvio lateral do sensor ao reencontrar a linha.",
    ],
    params: [
      num("comprimento_gap", "Comprimento do gap", "Espaço sem linha.", { unidade: "cm" }),
      sel("chegada", "Chegada", "Como o robô chegou ao gap.", ["Reto", "Levemente torto", "Saindo de curva"]),
      num("tentativas", "Tentativas", "Vezes que passou pelo gap."),
      num("reencontrou", "Reencontrou a linha", "Tentativas em que voltou à linha certa."),
      calc("taxa", "Taxa de recuperação", "Reencontrou ÷ tentativas.", "ratio:reencontrou/tentativas", { unidade: "%" }),
      num("desvio", "Desvio ao reencontrar", "Distância lateral entre sensor e linha no reencontro.", { unidade: "mm", menorMelhor: true }),
      dur("tempo_busca", "Tempo de busca", "Tempo procurando a linha quando ela some.", { padrao: false, menorMelhor: true }),
    ],
  },
  {
    id: "obr-verde",
    grupo: "Seguir linha",
    label: "Detecção de verde nas interseções",
    componente: "Sensor de cor",
    resumo: "Taxa de acerto da decisão em cada tipo de interseção.",
    relevantePara: "Interseções · becos sem saída",
    repeticoes: 5,
    bomSinal: "Decisão certa em todos os tipos, inclusive no beco sem saída.",
    comoMedir: [
      "Monte um trecho com os quatro tipos de interseção.",
      "Passe pelo trecho várias vezes e anote tentativas e acertos de cada tipo.",
      "Teste com o robô chegando reto e levemente torto.",
    ],
    params: INTERSECTIONS.flatMap(([id, label]) => [
      num(`tent_${id}`, `Tentativas · ${label}`, `Vezes que o robô passou por interseção ${label}.`),
      num(`acerto_${id}`, `Acertos · ${label}`, "Vezes em que tomou a decisão certa."),
      calc(`taxa_${id}`, `Taxa · ${label}`, "Acertos ÷ tentativas.", `ratio:acerto_${id}/tent_${id}`, { unidade: "%" }),
    ]),
  },
  {
    id: "obr-obstaculo",
    grupo: "Percurso",
    label: "Desvio de obstáculo",
    componente: "Sensor de distância",
    resumo: "Distância de detecção, contorno completo e volta para a linha certa.",
    relevantePara: "Obstáculos no percurso",
    repeticoes: 8,
    bomSinal: "Detecta sempre na mesma distância, contorna sem encostar e volta à linha.",
    comoMedir: [
      "Coloque o obstáculo sobre a linha reta e também perto de uma curva.",
      "Meça a distância entre o robô e o obstáculo no momento em que ele detecta.",
      "Conte se encostou, se contornou e se voltou para a linha (e para o lado certo).",
    ],
    params: [
      sel("sensor", "Sensor", "Sensor usado na detecção.", ["Ultrassom", "Infravermelho", "Laser (ToF)", "Toque", "Outro"]),
      num("distancia_deteccao", "Distância de detecção", "Distância ao obstáculo quando detectou.", { unidade: "cm" }),
      bool("encostou", "Encostou no obstáculo", "Tocou ou empurrou o obstáculo."),
      bool("contornou", "Contornou", "Passou pelo obstáculo sem ajuda."),
      bool("voltou_linha", "Voltou para a linha", "Retomou a linha certa depois do desvio."),
      dur("tempo", "Tempo do desvio", "Da detecção até retomar a linha.", { menorMelhor: true }),
    ],
  },
  {
    id: "obr-rampa",
    grupo: "Percurso",
    label: "Rampa e gangorra",
    componente: "Giroscópio / acelerômetro",
    resumo: "Inclinação medida e se o robô escorrega, trava ou passa direto.",
    relevantePara: "Rampas · gangorras",
    repeticoes: 8,
    bomSinal: "Passa sem escorregar nem travar, com a inclinação lida de forma consistente.",
    comoMedir: [
      "Use a inclinação máxima do regulamento.",
      "Teste subida, descida e gangorra separadamente.",
      "Anote a velocidade usada no trecho e a carga da bateria.",
    ],
    params: [
      sel("obstaculo", "Obstáculo", "O que foi testado.", ["Rampa (subida)", "Rampa (descida)", "Gangorra"]),
      num("inclinacao_rampa", "Inclinação da rampa", "Inclinação real da rampa de teste.", { unidade: "°", padrao: false }),
      num("pitch_max", "Inclinação máxima (pitch)", "Maior inclinação lida.", { unidade: "°" }),
      num("velocidade", "Velocidade", "Potência usada no trecho.", { unidade: "%" }),
      dur("tempo", "Tempo no obstáculo", "Tempo para vencer o obstáculo.", { menorMelhor: true }),
      bool("escorregou", "Escorregou", "Perdeu tração ou voltou."),
      bool("travou", "Travou", "Ficou preso e precisou de ajuda."),
      bool("passou", "Passou", "Venceu o obstáculo sem intervenção."),
      bateria(),
    ],
  },
  {
    id: "obr-vitimas",
    grupo: "Sala de resgate",
    label: "Detecção de vítimas",
    componente: "Sensor de distância / câmera",
    resumo: "Alcance e taxa de acerto do sensor ou da câmera que procura as vítimas.",
    relevantePara: "Sala de resgate",
    repeticoes: 5,
    bomSinal: "Acha as vítimas sem falsos positivos, em qualquer canto da sala.",
    comoMedir: [
      "Espalhe as vítimas em posições diferentes da sala a cada execução.",
      "Conte buscas, detecções corretas e falsos positivos.",
      "Anote o alcance máximo em que detectou.",
    ],
    params: [
      sel("sensor", "Sensor", "Tipo usado na busca.", ["Ultrassom", "Infravermelho", "Câmera", "Laser (ToF)", "Outro"]),
      sel("vitima", "Vítima procurada", "Que vítima estava na sala.", ["Viva (prata)", "Morta (preta)", "Ambas"]),
      num("alcance", "Alcance de detecção", "Maior distância em que detectou.", { unidade: "cm" }),
      num("tentativas", "Tentativas", "Buscas feitas no teste."),
      num("deteccoes", "Detecções corretas", "Achou a vítima certa."),
      num("falsos_positivos", "Falsos positivos", "Apontou vítima onde não havia.", { menorMelhor: true }),
      calc("taxa", "Taxa de acerto", "Detecções ÷ tentativas.", "ratio:deteccoes/tentativas", { unidade: "%" }),
    ],
  },
  {
    id: "obr-captura",
    grupo: "Sala de resgate",
    label: "Captura e depósito",
    componente: "Garra / caçamba",
    resumo: "Vítimas capturadas, quedas no transporte e depósitos na área certa.",
    relevantePara: "Resgate · área de resgate",
    repeticoes: 5,
    bomSinal: "Captura na primeira tentativa, sem derrubar, e deposita na área certa.",
    comoMedir: [
      "Posicione a vítima em frente ao robô, em distâncias e ângulos diferentes.",
      "Conte tentativas de captura e capturas bem-sucedidas.",
      "Leve até a área de resgate e conte quedas e depósitos corretos.",
    ],
    params: [
      num("tentativas", "Tentativas de captura", "Vezes que tentou pegar uma vítima."),
      num("capturas", "Capturas", "Vítimas pegas."),
      calc("taxa_captura", "Taxa de captura", "Capturas ÷ tentativas.", "ratio:capturas/tentativas", { unidade: "%" }),
      num("quedas", "Quedas no transporte", "Vítimas que caíram no caminho.", { menorMelhor: true }),
      num("depositos", "Depósitos corretos", "Vítimas deixadas na área certa."),
      calc("taxa_deposito", "Aproveitamento", "Depósitos corretos ÷ capturas.", "ratio:depositos/capturas", { unidade: "%" }),
      dur("tempo_por_vitima", "Tempo por vítima", "Da captura ao depósito.", { padrao: false, menorMelhor: true }),
    ],
  },
];

/* =================================================== OBR Artística */

const OBR_ARTISTICA: KitPreset[] = [
  {
    id: "art-marca",
    grupo: "Movimento no palco",
    label: "Chegar na marca do palco",
    componente: "Deslocamento do robô",
    resumo: "Distância entre o robô e a marca de palco onde ele devia parar, e o ângulo final.",
    relevantePara: "Coreografia · posições das cenas",
    repeticoes: 10,
    bomSinal: "Para sempre perto da marca, com pouca variação entre os ensaios.",
    comoMedir: [
      "Marque no chão a posição de saída e a marca de chegada (fita).",
      "Rode o trecho da coreografia isolado, sem música.",
      "Meça a distância do centro do robô até a marca e o ângulo de frente.",
    ],
    params: [
      txt("trecho", "Trecho", "Qual movimento/cena foi testado.", { padrao: true }),
      num("distancia_marca", "Distância até a marca", "Do centro do robô até a marca de chegada.", { unidade: "cm", menorMelhor: true }),
      num("angulo_final", "Ângulo final", "Diferença para a direção esperada.", { unidade: "°", menorMelhor: true }),
      dur("tempo", "Tempo do trecho", "Do início ao fim do movimento."),
      sel("piso", "Piso", "Onde o teste foi feito.", ["Palco do evento", "Piso da escola", "Tapete", "Madeira"]),
      bateria(),
    ],
  },
  {
    id: "art-tempo",
    grupo: "Sincronia",
    label: "Tempo de uma ação",
    componente: "Programa / temporização",
    resumo: "Instante em que a ação acontece comparado ao previsto na música: adiantado ou atrasado.",
    relevantePara: "Sincronização com a trilha",
    repeticoes: 8,
    bomSinal: "Atraso perto de zero e parecido em todos os ensaios (dá para compensar no programa).",
    comoMedir: [
      "Escolha uma ação marcada na música (batida, entrada, virada).",
      "Grave em vídeo com a música e veja o instante real no vídeo.",
      "Atraso positivo = depois do previsto; negativo = antes.",
    ],
    params: [
      txt("acao", "Ação", "O que devia acontecer (ex.: braço sobe no refrão).", { padrao: true }),
      num("instante_previsto", "Instante previsto", "Momento da música em que a ação devia acontecer.", { unidade: "s" }),
      num("instante_real", "Instante real", "Momento em que aconteceu (pelo vídeo).", { unidade: "s" }),
      calc("atraso", "Atraso", "Real − previsto (negativo = adiantado).", "diff:instante_real-instante_previsto", { unidade: "s" }),
      calc("erro", "Erro de tempo", "|real − previsto|.", "absdiff:instante_real-instante_previsto", { unidade: "s", menorMelhor: true }),
      sel("inicio", "Como começou", "Como o robô iniciou a sequência.", ["Botão", "Sinal sonoro", "Sinal de luz", "Mensagem de outro robô", "Temporizador"]),
    ],
  },
  {
    id: "art-gatilho",
    grupo: "Sincronia",
    label: "Gatilho de início e de cena",
    componente: "Sensor de disparo",
    resumo: "Disparos corretos, falsos disparos e tempo de reação do sensor que inicia a cena.",
    relevantePara: "Início da apresentação · troca de cena",
    repeticoes: 10,
    bomSinal: "Dispara sempre que deve, nunca sozinho, com reação rápida e estável.",
    comoMedir: [
      "Teste no barulho e na luz parecidos com os do evento (som ambiente, plateia).",
      "Dê o sinal várias vezes e conte quantas vezes o robô reagiu.",
      "Deixe um tempo sem sinal e conte falsos disparos.",
    ],
    params: [
      sel("tipo_gatilho", "Tipo de gatilho", "O que dispara a ação.", ["Som", "Luz", "Toque", "Infravermelho", "Distância", "Mensagem"]),
      num("sinais", "Sinais dados", "Quantas vezes o sinal foi dado."),
      num("disparos_corretos", "Disparos corretos", "Vezes em que reagiu ao sinal."),
      calc("taxa", "Taxa de disparo", "Disparos corretos ÷ sinais.", "ratio:disparos_corretos/sinais", { unidade: "%" }),
      num("falsos_disparos", "Falsos disparos", "Reagiu sem sinal.", { menorMelhor: true }),
      num("tempo_reacao", "Tempo de reação", "Do sinal até começar a agir.", { unidade: "ms", menorMelhor: true }),
      sel("ambiente", "Ambiente", "Condição do teste.", ["Silencioso", "Barulho de plateia", "Luz forte", "Palco escuro"], { padrao: false }),
    ],
  },
  {
    id: "art-comunicacao",
    grupo: "Sincronia",
    label: "Comunicação entre robôs",
    componente: "Bluetooth / IR / mensagens",
    resumo: "Mensagens entregues, atraso entre um robô e outro e quedas de conexão.",
    relevantePara: "Cenas com mais de um robô",
    repeticoes: 10,
    bomSinal: "Todas as mensagens entregues, com atraso pequeno e sem quedas.",
    comoMedir: [
      "Envie uma sequência fixa de mensagens de um robô para o outro.",
      "Teste na distância real do palco e com os robôs de costas um para o outro.",
      "Grave em vídeo para medir o atraso entre o comando e a reação.",
    ],
    params: [
      sel("meio", "Meio", "Como os robôs se comunicam.", ["Bluetooth", "Infravermelho", "Wi-Fi", "Fio", "Outro"]),
      num("distancia", "Distância entre robôs", "Distância no teste.", { unidade: "m" }),
      num("enviadas", "Mensagens enviadas", "Quantas mensagens foram mandadas."),
      num("recebidas", "Mensagens recebidas", "Quantas chegaram e foram executadas."),
      calc("entrega", "Entrega", "Recebidas ÷ enviadas.", "ratio:recebidas/enviadas", { unidade: "%" }),
      num("atraso", "Atraso entre robôs", "Do envio até a reação do outro robô.", { unidade: "ms", menorMelhor: true }),
      num("quedas", "Quedas de conexão", "Vezes em que a conexão caiu.", { menorMelhor: true }),
    ],
  },
  {
    id: "art-mecanismo",
    grupo: "Expressão",
    label: "Mecanismo expressivo",
    componente: "Braço, cabeça, boca, asas…",
    resumo: "Amplitude atingida, ciclos sem travar e se a fantasia atrapalha o movimento.",
    relevantePara: "Gestos e expressões dos personagens",
    repeticoes: 10,
    bomSinal: "Mesmo gesto em todos os ciclos, sem travar com a fantasia montada.",
    comoMedir: [
      "Teste com a fantasia e o cenário montados, como na apresentação.",
      "Rode o gesto várias vezes seguidas e conte os ciclos completos.",
      "Meça o ângulo final do gesto com transferidor ou pela leitura do motor.",
    ],
    params: [
      txt("mecanismo", "Mecanismo", "Qual parte foi testada.", { padrao: true }),
      num("angulo_alvo", "Amplitude programada", "Ângulo pedido ao motor/servo.", { unidade: "°" }),
      num("angulo_real", "Amplitude atingida", "Ângulo medido.", { unidade: "°" }),
      calc("erro", "Erro de amplitude", "|atingida − programada|.", "absdiff:angulo_real-angulo_alvo", { unidade: "°", menorMelhor: true }),
      num("ciclos", "Ciclos completos", "Gestos completos sem ajuda."),
      num("travamentos", "Travamentos", "Vezes em que travou.", { menorMelhor: true }),
      bool("fantasia_atrapalhou", "Fantasia atrapalhou", "Tecido, enfeite ou peça prendeu o movimento."),
    ],
  },
  {
    id: "art-luz-som",
    grupo: "Expressão",
    label: "Luzes e som do robô",
    componente: "LEDs / alto-falante",
    resumo: "Sequência de luz e som correta, atraso e se dá para ver e ouvir do público.",
    relevantePara: "Efeitos das cenas",
    repeticoes: 6,
    bomSinal: "Sequência certa em todos os ensaios e visível/audível de onde fica a banca.",
    comoMedir: [
      "Rode a sequência de efeitos isolada, do início ao fim.",
      "Assista de onde fica a banca, com a luz do palco.",
      "Conte efeitos que falharam ou saíram fora de ordem.",
    ],
    params: [
      num("efeitos_previstos", "Efeitos previstos", "Quantos efeitos a sequência tem."),
      num("efeitos_certos", "Efeitos certos", "Executados na ordem e na cor/som certos."),
      calc("acerto", "Acerto da sequência", "Certos ÷ previstos.", "ratio:efeitos_certos/efeitos_previstos", { unidade: "%" }),
      num("atraso", "Atraso médio", "Atraso percebido em relação à música.", { unidade: "ms", padrao: false, menorMelhor: true }),
      bool("visivel", "Visível/audível da banca", "Dá para perceber o efeito de onde fica a banca."),
    ],
  },
  {
    id: "art-autonomia",
    grupo: "Confiabilidade",
    label: "Bateria na apresentação inteira",
    componente: "Bateria",
    resumo: "Consumo de uma apresentação completa e se o robô perde força no final.",
    relevantePara: "Apresentação completa · ensaios seguidos",
    repeticoes: 4,
    bomSinal: "Bateria sobra no fim e o último trecho sai igual ao primeiro.",
    comoMedir: [
      "Comece com a carga que vocês usam no evento.",
      "Rode a apresentação inteira, sem pausas longas.",
      "Compare a marca de chegada do último trecho com a dos ensaios com bateria cheia.",
    ],
    params: [
      num("bateria_inicio", "Bateria no início", "Carga antes da apresentação.", { unidade: "%" }),
      num("bateria_fim", "Bateria no fim", "Carga depois da apresentação.", { unidade: "%" }),
      calc("consumo", "Consumo", "Início − fim.", "diff:bateria_inicio-bateria_fim", { unidade: "%", menorMelhor: true }),
      dur("duracao", "Duração da apresentação", "Do início ao fim."),
      bool("perdeu_forca", "Perdeu força no final", "Movimentos mais lentos ou curtos no fim."),
    ],
  },
  {
    id: "art-estrutura",
    grupo: "Confiabilidade",
    label: "Estrutura, fantasia e cenário",
    componente: "Estrutura do robô e elementos de cena",
    resumo: "Peças soltas, quedas e tempo de montagem antes de entrar no palco.",
    relevantePara: "Montagem · transporte · trocas de cena",
    repeticoes: 5,
    bomSinal: "Nada solta durante a apresentação e a montagem cabe no tempo do evento.",
    comoMedir: [
      "Monte tudo do zero e cronometre, como no dia do evento.",
      "Rode a apresentação e conte peças, enfeites ou elementos que soltaram.",
      "Anote se algum robô tombou ou ficou instável.",
    ],
    params: [
      dur("tempo_montagem", "Tempo de montagem", "Do material na mesa até tudo pronto.", { menorMelhor: true }),
      num("pecas_soltas", "Peças soltas", "Peças, enfeites ou elementos que soltaram.", { menorMelhor: true }),
      bool("tombou", "Algum robô tombou", "Perdeu o equilíbrio."),
      txt("elemento", "Elemento crítico", "O que mais solta ou atrapalha."),
    ],
  },
];

/* =================================================== FTC */

const FTC: KitPreset[] = [
  {
    id: "ftc-drive",
    grupo: "Drivetrain",
    label: "Drivetrain: andar e strafe",
    componente: "Base (mecanum, tank, swerve)",
    resumo: "Erro de distância, desvio e rotação indesejada em cada direção de movimento.",
    relevantePara: "Autônomo · trajetórias",
    repeticoes: 10,
    bomSinal: "Erro pequeno em todas as direções; strafe sem girar nem puxar para um lado.",
    comoMedir: [
      "Marque a largada no tile com fita e alinhe o robô pela parede.",
      "Programe a mesma distância e potência em cada direção testada.",
      "Meça a distância e o desvio no tile e o heading final no IMU.",
    ],
    params: [
      sel("direcao", "Direção", "Movimento testado.", ["Frente", "Trás", "Lateral (strafe)", "Diagonal"]),
      num("distancia_alvo", "Distância programada", "Distância pedida.", { unidade: "pol" }),
      num("distancia_real", "Distância percorrida", "Medida no campo.", { unidade: "pol" }),
      calc("erro_distancia", "Erro de distância", "|percorrida − programada|.", "absdiff:distancia_real-distancia_alvo", { unidade: "pol", menorMelhor: true }),
      calc("erro_pct", "Erro relativo", "Erro ÷ distância programada.", "pcterr:distancia_real/distancia_alvo", { unidade: "%", menorMelhor: true }),
      num("desvio_lateral", "Desvio lateral", "Quanto saiu da direção pedida.", { unidade: "pol", menorMelhor: true }),
      num("rotacao", "Rotação indesejada", "Mudança de heading no fim (IMU).", { unidade: "°", menorMelhor: true }),
      num("potencia", "Potência", "Potência usada.", { unidade: "%", padrao: false }),
      bateria({ unidade: "V" }),
    ],
  },
  {
    id: "ftc-odometria",
    grupo: "Localização",
    label: "Odometria e localização",
    componente: "Pods de odometria / encoders",
    resumo: "Diferença entre a pose que o robô acha que está e a medida no campo, por metro andado.",
    relevantePara: "Autônomo · Road Runner / Pedro Pathing",
    repeticoes: 8,
    bomSinal: "Erro de pose pequeno e que não cresce muito com a distância percorrida.",
    comoMedir: [
      "Rode uma trajetória fixa e anote a pose final que o robô reporta (telemetria).",
      "Meça a posição real no campo com trena a partir de um canto conhecido.",
      "Repita com trajetórias mais longas para ver o acúmulo de erro.",
    ],
    params: [
      num("percurso", "Distância percorrida", "Comprimento total da trajetória.", { unidade: "pol" }),
      num("erro_x", "Erro em X", "Diferença entre X reportado e medido.", { unidade: "pol", menorMelhor: true }),
      num("erro_y", "Erro em Y", "Diferença entre Y reportado e medido.", { unidade: "pol", menorMelhor: true }),
      num("erro_heading", "Erro de heading", "Diferença entre heading reportado e medido.", { unidade: "°", menorMelhor: true }),
      calc("erro_medio", "Erro médio de posição", "Média dos erros em X e Y.", "mean:erro_x,erro_y", { unidade: "pol", menorMelhor: true }),
      calc("erro_por_pol", "Erro por polegada", "Erro em X por polegada percorrida.", "per:erro_x/percurso", { menorMelhor: true, padrao: false }),
      txt("biblioteca", "Biblioteca", "Road Runner, Pedro Pathing, própria…"),
    ],
  },
  {
    id: "ftc-imu",
    grupo: "Localização",
    label: "IMU e giro",
    componente: "IMU do Control Hub",
    resumo: "Erro do giro para um heading alvo e deriva do IMU com o robô parado.",
    relevantePara: "Autônomo · field-centric no TeleOp",
    repeticoes: 10,
    bomSinal: "Erro abaixo de 2° e deriva quase nula em 30 s parado.",
    comoMedir: [
      "Gire para o mesmo heading em todas as execuções.",
      "Meça o ângulo real com a parede do campo como referência.",
      "Para a deriva, deixe o robô parado 30 s e anote quanto o heading mudou.",
    ],
    params: [
      num("heading_alvo", "Heading alvo", "Ângulo pedido.", { unidade: "°" }),
      num("heading_real", "Heading real", "Ângulo medido no campo.", { unidade: "°" }),
      calc("erro", "Erro de giro", "|real − alvo|.", "absdiff:heading_real-heading_alvo", { unidade: "°", menorMelhor: true }),
      dur("tempo", "Tempo do giro", "Do início ao fim do giro.", { menorMelhor: true }),
      num("deriva_30s", "Deriva em 30 s", "Mudança do heading parado por 30 s.", { unidade: "°", padrao: false, menorMelhor: true }),
    ],
  },
  {
    id: "ftc-elevador",
    grupo: "Mecanismos",
    label: "Elevador / slide",
    componente: "Lift linear ou braço",
    resumo: "Altura atingida, erro, tempos de subida e descida e se segura a posição com carga.",
    relevantePara: "Pontuação em altura · ciclos",
    repeticoes: 10,
    bomSinal: "Chega na altura sem passar, segura a carga e sobe/desce rápido sempre igual.",
    comoMedir: [
      "Zere os encoders com o elevador embaixo antes de cada série.",
      "Peça a mesma altura (ticks ou cm) e meça com trena.",
      "Repita com e sem o elemento de jogo e anote se escorregou.",
    ],
    params: [
      num("altura_alvo", "Altura alvo", "Altura pedida.", { unidade: "cm" }),
      num("altura_real", "Altura atingida", "Medida com trena.", { unidade: "cm" }),
      calc("erro", "Erro de altura", "|atingida − alvo|.", "absdiff:altura_real-altura_alvo", { unidade: "cm", menorMelhor: true }),
      dur("tempo_subida", "Tempo de subida", "Do comando até parar na altura.", { menorMelhor: true }),
      dur("tempo_descida", "Tempo de descida", "Da altura até embaixo.", { menorMelhor: true, padrao: false }),
      sel("carga", "Carga", "O que o mecanismo levava.", ["Sem carga", "Com elemento de jogo"]),
      bool("segurou", "Segurou a posição", "Não escorregou parado na altura por 5 s."),
      num("corrente", "Corrente máxima", "Pico de corrente do motor (telemetria).", { unidade: "A", padrao: false, menorMelhor: true }),
    ],
  },
  {
    id: "ftc-intake",
    grupo: "Mecanismos",
    label: "Intake / coleta",
    componente: "Intake (rolos, garra ativa)",
    resumo: "Taxa de coleta, elementos presos e tempo por coleta em posições diferentes.",
    relevantePara: "TeleOp · ciclos",
    repeticoes: 8,
    bomSinal: "Coleta quase todo elemento que toca, sem prender e em qualquer ângulo de chegada.",
    comoMedir: [
      "Coloque os elementos em posições e ângulos diferentes a cada tentativa.",
      "Conte tentativas, coletas e elementos presos ou ejetados.",
      "Cronometre do contato até o elemento estar controlado.",
    ],
    params: [
      num("tentativas", "Tentativas", "Vezes que tentou coletar."),
      num("coletas", "Coletas", "Elementos coletados e controlados."),
      calc("taxa", "Taxa de coleta", "Coletas ÷ tentativas.", "ratio:coletas/tentativas", { unidade: "%" }),
      num("presos", "Elementos presos/ejetados", "Travou ou cuspiu o elemento.", { menorMelhor: true }),
      num("tempo_coleta", "Tempo por coleta", "Do contato ao controle do elemento.", { unidade: "ms", menorMelhor: true }),
      sel("posicao", "Posição dos elementos", "Como os elementos estavam.", ["Alinhados", "Aleatórios", "Encostados na parede", "Empilhados"], { padrao: false }),
    ],
  },
  {
    id: "ftc-servo",
    grupo: "Mecanismos",
    label: "Garra e servos",
    componente: "Servo (garra, pulso, depósito)",
    resumo: "Posição atingida pelo servo, folga, e se a garra segura e solta no momento certo.",
    relevantePara: "Pontuação · transferência entre mecanismos",
    repeticoes: 10,
    bomSinal: "Mesma posição sempre, sem folga, e o elemento não escorrega.",
    comoMedir: [
      "Comande as posições aberta e fechada várias vezes seguidas.",
      "Meça o ângulo ou a abertura real com transferidor/paquímetro.",
      "Teste segurando o elemento e sacudindo o robô.",
    ],
    params: [
      num("posicao_alvo", "Posição comandada", "Valor enviado ao servo (0–1) ou ângulo.", {}),
      num("angulo_real", "Ângulo/abertura real", "Medido.", { unidade: "°" }),
      num("folga", "Folga", "Quanto a peça mexe com a mão parada no servo.", { unidade: "°", menorMelhor: true }),
      bool("segurou", "Segurou o elemento", "Não escorregou ao sacudir."),
      bool("soltou_certo", "Soltou no momento certo", "Abriu quando comandado, sem atraso visível."),
    ],
  },
  {
    id: "ftc-visao",
    grupo: "Visão",
    label: "Visão: AprilTag e detecção",
    componente: "Câmera / Limelight",
    resumo: "Taxa de detecção, erro de distância estimada e latência por distância e ângulo.",
    relevantePara: "Autônomo · alinhamento automático",
    repeticoes: 8,
    bomSinal: "Detecta em toda a faixa de distância usada no jogo com erro pequeno.",
    comoMedir: [
      "Coloque o robô a distâncias e ângulos conhecidos do alvo.",
      "Anote quantos quadros detectaram e a distância estimada pela câmera.",
      "Teste na luz do evento (forte, com reflexo) e na de treino.",
    ],
    params: [
      sel("alvo", "Alvo", "O que a câmera procura.", ["AprilTag", "Elemento de jogo", "Marcador colorido", "Outro"]),
      num("distancia_real", "Distância real", "Distância medida até o alvo.", { unidade: "pol" }),
      num("distancia_estimada", "Distância estimada", "Distância que a câmera informou.", { unidade: "pol" }),
      calc("erro", "Erro de distância", "|estimada − real|.", "absdiff:distancia_estimada-distancia_real", { unidade: "pol", menorMelhor: true }),
      num("tentativas", "Leituras", "Quadros ou tentativas de detecção."),
      num("deteccoes", "Detecções", "Leituras com o alvo encontrado."),
      calc("taxa", "Taxa de detecção", "Detecções ÷ leituras.", "ratio:deteccoes/tentativas", { unidade: "%" }),
      num("latencia", "Latência", "Atraso da detecção (telemetria).", { unidade: "ms", padrao: false, menorMelhor: true }),
      num("angulo", "Ângulo até o alvo", "Ângulo entre câmera e alvo no teste.", { unidade: "°", padrao: false }),
    ],
  },
  {
    id: "ftc-bateria",
    grupo: "Energia",
    label: "Bateria e queda de tensão",
    componente: "Bateria 12 V",
    resumo: "Tensão antes e depois de uma partida e se os mecanismos perdem força.",
    relevantePara: "Partidas seguidas · rodízio de baterias",
    repeticoes: 6,
    bomSinal: "Queda pequena numa partida e desempenho igual no início e no fim.",
    comoMedir: [
      "Meça a tensão no Driver Hub ou com voltímetro antes de começar.",
      "Rode uma partida de treino completa (ou 2:30 de TeleOp).",
      "Meça de novo e anote se algo ficou mais lento no fim.",
    ],
    params: [
      txt("bateria_id", "Bateria", "Identificação da bateria.", { padrao: true }),
      num("tensao_inicio", "Tensão no início", "Antes da partida.", { unidade: "V" }),
      num("tensao_fim", "Tensão no fim", "Depois da partida.", { unidade: "V" }),
      calc("queda", "Queda de tensão", "Início − fim.", "diff:tensao_inicio-tensao_fim", { unidade: "V", menorMelhor: true }),
      bool("perdeu_forca", "Perdeu força no fim", "Elevador ou drivetrain mais lentos."),
      num("ciclos_carga", "Ciclos de carga", "Quantas vezes a bateria já foi carregada (se souber).", { padrao: false }),
    ],
  },
];

/* =================================================== bibliotecas */

export const CALIBRA_LIBRARIES: CalibraLibrary[] = [
  {
    id: "fll-challenge",
    nome: "FLL Challenge",
    modalidade: "fll/challenge",
    plataforma: "SPIKE Prime, Robot Inventor ou EV3",
    descricao: "Deslocamento, sensores e acessórios que fazem uma saída repetir igual na mesa.",
    presets: FLL_CHALLENGE,
  },
  {
    id: "fll-future-edition",
    nome: "Kit Ciência e IA",
    modalidade: "fll/future-edition",
    plataforma: "LEGO Education Ciência da Computação e IA",
    descricao: "Componentes do kit da FLL Future Edition. O kit não envia esses números: a equipe anota o que observou.",
    presets: FUTURE_EDITION,
  },
  {
    id: "obr-resgate",
    nome: "OBR Resgate",
    modalidade: "obr/rescue",
    plataforma: "Qualquer robô da modalidade",
    descricao: "Sensores, seguidor de linha, obstáculos e sala de resgate, cada um testado isoladamente.",
    presets: OBR_RESGATE,
  },
  {
    id: "obr-artistica",
    nome: "OBR Artística",
    modalidade: "obr/artistic",
    plataforma: "Qualquer robô da apresentação",
    descricao: "Precisão no palco, gatilhos, comunicação entre robôs, mecanismos expressivos e confiabilidade.",
    presets: OBR_ARTISTICA,
  },
  {
    id: "ftc",
    nome: "FTC",
    modalidade: "ftc/main",
    plataforma: "REV Control Hub, goBILDA e afins",
    descricao: "Drivetrain, localização, mecanismos, visão e energia, medidos no campo.",
    presets: FTC,
  },
];

export function getLibrary(id: string | null | undefined): CalibraLibrary | undefined {
  return CALIBRA_LIBRARIES.find((l) => l.id === id);
}

export function getLibraryPreset(libraryId: string | null | undefined, presetId: string | null | undefined): KitPreset | undefined {
  return getLibrary(libraryId)?.presets.find((p) => p.id === presetId);
}

/** Bibliotecas liberadas para as modalidades das ligas do usuário. */
export function librariesFor(modalities: Iterable<string>): CalibraLibrary[] {
  const set = new Set(modalities);
  return CALIBRA_LIBRARIES.filter((l) => set.has(l.modalidade));
}

/** Testes de uma biblioteca agrupados, na ordem em que aparecem. */
export function groupPresets(presets: KitPreset[]) {
  const groups: { grupo: string; presets: KitPreset[] }[] = [];
  for (const p of presets) {
    const name = p.grupo ?? "Testes";
    const g = groups.find((x) => x.grupo === name);
    if (g) g.presets.push(p);
    else groups.push({ grupo: name, presets: [p] });
  }
  return groups;
}

/* ============================================ ligações com o Competitivo */

/** Elemento da pista da OBR Resgate → teste da biblioteca que o investiga. */
export const OBR_ELEMENT_PRESET: Record<string, string> = {
  gap: "obr-gap",
  "perda-linha": "obr-gap",
  intersecao: "obr-verde",
  rampa: "obr-rampa",
  obstaculo: "obr-obstaculo",
  irregularidade: "obr-seguidor",
  "deteccao-vitima": "obr-vitimas",
  captura: "obr-captura",
  "area-resgate": "obr-captura",
};

/** Protocolo técnico descontinuado no Competitivo → teste equivalente no CalibraBot. */
export const DEPRECATED_PROTOCOL_PRESET: Record<string, { biblioteca: LibraryId; teste?: string }> = {
  "fll.challenge.mechanism": { biblioteca: "fll-challenge", teste: "fll-acessorio" },
  "fll.future-edition.mechanism": { biblioteca: "fll-future-edition", teste: "motor-simples" },
  "obr.rescue.line-follower": { biblioteca: "obr-resgate", teste: "obr-seguidor" },
  "obr.rescue.recovery": { biblioteca: "obr-resgate", teste: "obr-gap" },
  "ftc.main.mechanism": { biblioteca: "ftc" },
};

/** Biblioteca de cada modalidade do Competitivo (para "Criar estudo no CalibraBot"). */
export const MODALITY_LIBRARY: Record<string, LibraryId> = Object.fromEntries(
  CALIBRA_LIBRARIES.map((l) => [l.modalidade, l.id]),
);

/** Link da criação de estudo no CalibraBot, já na biblioteca/teste certos quando houver. */
export function calibrabotHref(opts: { origem?: string | null; falha?: string | null; biblioteca?: string | null; teste?: string | null }) {
  const q = new URLSearchParams({ modo: "calibrabot" });
  if (opts.biblioteca) q.set("biblioteca", opts.biblioteca);
  if (opts.teste) q.set("teste", opts.teste);
  if (opts.origem) q.set("origem", opts.origem);
  if (opts.falha) q.set("falha", opts.falha);
  return `/dashboard/labtest/new?${q.toString()}`;
}
