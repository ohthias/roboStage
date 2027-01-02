// ---------------------------------------------------------------------------
// Modelos prontos do modo Personalizado: pontos de partida genéricos (valem
// para qualquer liga) que a equipe ajusta antes de criar o teste. Também
// converte os parâmetros de um teste existente em rascunho, para reaproveitar.
// ---------------------------------------------------------------------------

import type { CustomParam } from "@/features/labtest/hooks/useCreateTest";

export type CustomDraftParam = Omit<CustomParam, "id"> & { required?: boolean; description?: string };

export interface CustomTemplate {
  id: string;
  nome: string;
  descricao: string;
  params: CustomDraftParam[];
}

const RESULT_OPTIONS = ["Deu certo", "Parcial", "Falhou"];

export const CUSTOM_TEMPLATES: CustomTemplate[] = [
  {
    id: "tarefa",
    nome: "Repetir uma tarefa",
    descricao: "Resultado, tempo e falhas de uma tarefa repetida várias vezes.",
    params: [
      { name: "Resultado", type: "select", options: RESULT_OPTIONS, required: true, description: "Como a tarefa terminou." },
      { name: "Tempo", type: "duration", unit: "s", lowerIsBetter: true, description: "Do início ao fim da tarefa." },
      { name: "Intervenções", type: "number", min: 0, max: 20, lowerIsBetter: true, description: "Vezes que alguém precisou ajudar o robô." },
      { name: "Observação", type: "text", description: "O que aconteceu de diferente." },
    ],
  },
  {
    id: "posicao",
    nome: "Precisão de posição",
    descricao: "Quanto o robô para longe do alvo e quanto sai torto.",
    params: [
      { name: "Distância alvo", type: "number", unit: "cm", min: 0, max: 500, required: true, description: "Distância pedida no programa." },
      { name: "Distância real", type: "number", unit: "cm", min: 0, max: 500, required: true, description: "Medida com régua." },
      { name: "Desvio lateral", type: "number", unit: "cm", min: 0, max: 100, target: 0, lowerIsBetter: true, description: "Quanto saiu da linha reta." },
      { name: "Ângulo final", type: "number", unit: "°", min: 0, max: 180, target: 0, lowerIsBetter: true, description: "Diferença de direção ao parar." },
    ],
  },
  {
    id: "configuracoes",
    nome: "Comparar configurações",
    descricao: "Mesmo teste com configurações diferentes (A, B, C) para ver qual rende mais.",
    params: [
      { name: "Configuração", type: "select", options: ["A", "B", "C"], required: true, description: "Qual configuração foi usada." },
      { name: "Resultado", type: "number", min: 0, max: 1000, description: "Pontos, acertos ou o que vocês medem." },
      { name: "Tempo", type: "duration", unit: "s", lowerIsBetter: true, description: "Tempo da execução." },
      { name: "Falhas", type: "number", min: 0, max: 50, lowerIsBetter: true, description: "Falhas observadas." },
    ],
  },
  {
    id: "sensor",
    nome: "Leitura de sensor",
    descricao: "Valor lido, acerto e tempo de resposta em condições diferentes.",
    params: [
      { name: "Condição", type: "select", options: ["Luz ambiente", "Luz forte", "Pouca luz", "Superfície diferente"], description: "Condição do teste." },
      { name: "Leitura", type: "number", min: 0, max: 1000, required: true, description: "Valor que o sensor informou." },
      { name: "Leitura correta", type: "boolean", description: "O robô interpretou a leitura certo." },
      { name: "Tempo de resposta", type: "number", unit: "ms", min: 0, max: 5000, lowerIsBetter: true, description: "Do estímulo até o robô reagir." },
    ],
  },
  {
    id: "bateria",
    nome: "Bateria e energia",
    descricao: "Consumo de uma sessão e se o robô perde força no fim.",
    params: [
      { name: "Bateria no início", type: "number", unit: "%", min: 0, max: 100, required: true, description: "Carga antes de começar." },
      { name: "Bateria no fim", type: "number", unit: "%", min: 0, max: 100, required: true, description: "Carga no fim." },
      { name: "Tempo de uso", type: "duration", unit: "s", description: "Quanto tempo o robô funcionou." },
      { name: "Perdeu força", type: "boolean", description: "Ficou mais lento ou fraco no fim." },
    ],
  },
  {
    id: "operador",
    nome: "Treino de operador",
    descricao: "Tempo, erros e uma nota por integrante que opera ou posiciona o robô.",
    params: [
      { name: "Integrante", type: "text", required: true, description: "Quem operou." },
      { name: "Tempo", type: "duration", unit: "s", lowerIsBetter: true, description: "Tempo da sequência." },
      { name: "Erros", type: "number", min: 0, max: 50, lowerIsBetter: true, description: "Erros cometidos." },
      { name: "Confiança", type: "number", min: 1, max: 5, target: 5, description: "Nota de 1 a 5 para a segurança na execução." },
    ],
  },
];

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const TYPES = new Set(["number", "duration", "boolean", "select", "text"]);

/**
 * Parâmetros de outro teste (`config.parametros`) como rascunho do
 * Personalizado. Campos calculados ficam de fora (o Personalizado não tem
 * fórmula); o rótulo vira o nome quando existir.
 */
export function draftFromConfig(config: unknown): CustomDraftParam[] {
  const list = isObj(config) && Array.isArray(config.parametros) ? config.parametros : [];
  return list.flatMap((raw): CustomDraftParam[] => {
    if (typeof raw === "string") return [{ name: raw, type: "number" }];
    if (!isObj(raw) || typeof raw.nome !== "string" || raw.calc) return [];
    const type = typeof raw.tipo === "string" && TYPES.has(raw.tipo) ? raw.tipo : "number";
    const options = Array.isArray(raw.opcoes) ? raw.opcoes.filter((o): o is string => typeof o === "string") : [];
    const name = typeof raw.rotulo === "string" && raw.rotulo.trim() ? raw.rotulo.trim() : raw.nome;
    return [
      {
        name: name.slice(0, 50),
        type: type === "select" && options.length < 2 ? "text" : type,
        ...(typeof raw.min === "number" ? { min: raw.min } : {}),
        ...(typeof raw.max === "number" ? { max: raw.max } : {}),
        ...(typeof raw.unidade === "string" ? { unit: raw.unidade.slice(0, 12) } : {}),
        ...(typeof raw.meta === "number" ? { target: raw.meta } : {}),
        ...(raw.menorMelhor === true ? { lowerIsBetter: true } : {}),
        ...(type === "select" && options.length >= 2 ? { options: options.slice(0, 12) } : {}),
        required: raw.obrigatorio === true,
        description: typeof raw.descricao === "string" ? raw.descricao.slice(0, 200) : "",
      },
    ];
  });
}
