/**
 * Falhas de Progresso que o simulador reconhece, com a página do manual da
 * etapa Regional/Estadual 2026 (v1.2). Fonte única para o árbitro e para a tela.
 */
export type FailureKind = "linha" | "ramificacao" | "contramao" | "rampa" | "queda" | "parado" | "obstaculo" | "passagem" | "sala" | "chegada" | "capitao";

export const FAILURES: Record<FailureKind, { label: string; rule: string; page: string }> = {
  linha: { label: "Perdeu a linha", rule: "Perder a linha e não reencontrá-la no mesmo ladrilho nem no seguinte.", page: "p. 44" },
  ramificacao: { label: "Ramificação errada", rule: "Seguir o caminho errado em uma interseção ou em um beco sem saída.", page: "pp. 32 a 34" },
  contramao: { label: "Voltou pelo trajeto", rule: "Chegar a uma linha fora da sequência planejada.", page: "p. 44" },
  rampa: { label: "Rampa sem linha", rule: "Subir ou descer a rampa sem seguir a linha.", page: "p. 44" },
  queda: { label: "Queda", rule: "Sair do tablado: o robô perde a linha e não consegue voltar sozinho.", page: "p. 44" },
  parado: { label: "Parado", rule: "Ficar parado por 10 segundos.", page: "p. 44" },
  obstaculo: { label: "Obstáculo", rule: "Tirar o obstáculo da posição inicial ou não retomar a linha depois dele.", page: "pp. 27 e 45" },
  passagem: { label: "Passagem", rule: "Não atravessar a passagem ou derrubá-la.", page: "pp. 35 e 45" },
  sala: { label: "Sala de resgate", rule: "Não passar pela entrada ou pela saída da sala.", page: "p. 45" },
  chegada: { label: "Chegada", rule: "Não parar na faixa vermelha ou passar direto por ela.", page: "p. 37" },
  capitao: { label: "Declarada", rule: "O capitão pode declarar a falha.", page: "p. 44" },
};
