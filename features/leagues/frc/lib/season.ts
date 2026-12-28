import { GAMES } from "./games";

/** Kickoff da BIOCORE: 12h em Nova York, 14h em Brasília. */
export const KICKOFF_AT = "2027-01-09T12:00:00-05:00";

export const kickoffPassed = (now: Date) => now.getTime() >= new Date(KICKOFF_AT).getTime();

/** O pontuador e o cronômetro já usam o jogo de 2027? */
export const biocoreReady = () => GAMES.some((g) => g.season === 2027);

/** Frase única sobre qual jogo as ferramentas usam. Muda sozinha no kickoff e quando a BIOCORE entrar. */
export function gameNote(now: Date): string {
  if (biocoreReady()) return "Pontuador e cronômetro já usam as regras da BIOCORE. As temporadas anteriores continuam aqui para treino.";
  return kickoffPassed(now)
    ? "O manual da BIOCORE já saiu. Enquanto as regras novas são conferidas, treine com as três temporadas anteriores."
    : "Pontue e cronometre a REBUILT, a REEFSCAPE e a CRESCENDO. A BIOCORE entra depois do kickoff, em 9 de janeiro.";
}

/** O que a FIRST já contou sobre 2027. As prévias são rascunho: vale o manual. */
export const KNOWN = [
  { title: "Um tipo de peça de jogo", text: "O robô vai poder segurar mais de uma por vez." },
  { title: "No máximo 18 motores", text: "É um limite novo na FRC." },
  { title: "Systemcore no lugar do roboRIO", text: "Um controlador vem no kit de cada equipe." },
  { title: "Relés fora, servos com fonte própria", text: "O Systemcore não aciona relés nem alimenta servos direto." },
  { title: "Talon original e Victor SP saem", text: "Confira os controladores guardados antes de contar com eles." },
  { title: "Manual com o espírito da regra", text: "Parte das regras passa a valer pela intenção, como na FTC." },
] as const;

/** Do que cuidar antes e logo depois do kickoff. */
export const PLAN = [
  { when: "Até 8 de janeiro", title: "Prepare a oficina", text: "Atualize o Systemcore e o WPILib, separe motores e controladores permitidos e deixe uma base andando." },
  { when: "9 de janeiro, 14h", title: "Leia antes de desenhar", text: "Assista à revelação e leia o manual inteiro em grupo. Anote pontos, limites e dúvidas, sem falar de mecanismo ainda." },
  { when: "Fim de semana do kickoff", title: "Jogue com o corpo", text: "Marque a arena no chão com fita e simule partidas a pé. Conte quantos ciclos cabem em cada período." },
  { when: "Primeira semana", title: "Escolha o que não fazer", text: "Liste o que o robô precisa, o que seria bom e o que fica de fora. Prototipe só o primeiro grupo." },
] as const;
