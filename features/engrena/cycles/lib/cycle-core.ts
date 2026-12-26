/** Ciclos de desenvolvimento (navegador e servidor). */
import type { ToolTagTone } from "@/components/kit";


export const CYCLE_STATUSES = ["planejado", "ativo", "concluido"] as const;
export type CycleStatus = (typeof CYCLE_STATUSES)[number];

export const CYCLE_STATUS_META: Record<CycleStatus, { label: string; tone: ToolTagTone }> = {
  planejado: { label: "Planejado", tone: "info" },
  ativo: { label: "Ativo", tone: "success" },
  concluido: { label: "Concluído", tone: "paper" },
};

/** Sugestões de ciclo (só preenchem nome, duração e objetivo). */
export const CYCLE_PRESETS = [
  { name: "Preparação para o regional", days: 21, goal: "Robô estável, apresentações ensaiadas e logística fechada." },
  { name: "Nova versão do robô", days: 28, goal: "Projetar, montar e validar a próxima versão." },
  { name: "Semana de testes", days: 7, goal: "Medir consistência das saídas e corrigir os gargalos." },
  { name: "Validação do projeto de inovação", days: 14, goal: "Testar a solução com usuários e especialistas." },
  { name: "Preparação para entrevistas", days: 10, goal: "Ensaiar as falas e organizar as evidências." },
  { name: "Desenvolvimento de um mecanismo", days: 14, goal: "Da ideia ao mecanismo aprovado no LabTest." },
];
