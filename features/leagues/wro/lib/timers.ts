/** Tempos das categorias da WRO (regras de 2026; Future Engineers, de 2027). */
export type WroTimerMode = "robomission" | "warehouse" | "robosports" | "innovators";

type Config = {
  title: string;
  phases: { label: string; seconds: number }[];
  /** A duração é sorteada (RoboSports). */
  random?: boolean;
  note: string;
  done: string;
};

export const WRO_TIMERS: Record<WroTimerMode, Config> = {
  robomission: {
    title: "Rodada RoboMission",
    phases: [{ label: "Rodada", seconds: 120 }],
    note: "O tempo começa no sinal do juiz. Anote os segundos inteiros: o tempo desempata.",
    done: "Pare o robô e conte os pontos.",
  },
  warehouse: {
    title: "Rodada Smart Warehouse",
    phases: [{ label: "Rodada", seconds: 180 }],
    note: "Cada rodada dura no máximo 3 minutos. Estacionar na estação de recarga só vale com outro ponto na rodada.",
    done: "Pare o robô e conte os pontos.",
  },
  robosports: {
    title: "Partida RoboSports",
    phases: [{ label: "Partida", seconds: 120 }],
    random: true,
    note: "Um jogo tem três partidas seguidas contra a mesma equipe. Sorteie a duração antes de cada uma.",
    done: "Conte as bolas de cada lado.",
  },
  innovators: {
    title: "Apresentação Future Innovators",
    phases: [
      { label: "Apresentação", seconds: 300 },
      { label: "Perguntas", seconds: 300 },
    ],
    note: "A demonstração do robô entra nos 5 minutos de apresentação. As perguntas começam em seguida.",
    done: "A conversa com os juízes acabou.",
  },
};

export const ROBOSPORTS_MIN = 60;
export const ROBOSPORTS_MAX = 120;

/** Duração de uma partida de RoboSports, em segundos inteiros. */
export const drawMatchSeconds = (random: () => number = Math.random) =>
  ROBOSPORTS_MIN + Math.floor(random() * (ROBOSPORTS_MAX - ROBOSPORTS_MIN + 1));

export const isWroTimer = (mode: string): mode is WroTimerMode => Object.prototype.hasOwnProperty.call(WRO_TIMERS, mode);
