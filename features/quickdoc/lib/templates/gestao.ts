import type { DocTemplate } from "@/features/quickdoc/types";

export const ataDeReuniao: DocTemplate = {
  id: "ata-de-reuniao",
  title: "Ata de reunião",
  description: "Presença, pauta, decisões e encaminhamentos de uma reunião da equipe.",
  icon: "notebook",
  category: "gestao",
  modalities: ["universal"],
  keywords: ["ata", "reunião", "pauta", "presença", "decisão", "encaminhamento", "registro"],
  signatures: ["Secretário(a)", "Coordenador(a)"],
  sections: [
    {
      id: "reuniao",
      title: "Reunião",
      fields: [
        { id: "tipo", type: "select", label: "Tipo", options: ["Planejamento", "Técnica", "Projeto", "Geral", "Com mentores"], width: "half" },
        { id: "local", type: "text", label: "Local", width: "half" },
        { id: "inicio", type: "text", label: "Início", placeholder: "14:00", width: "half" },
        { id: "termino", type: "text", label: "Término", placeholder: "15:30", width: "half" },
      ],
    },
    {
      id: "presenca",
      title: "Participantes",
      fields: [
        {
          id: "participantes",
          type: "table",
          label: "Participantes",
          blankRows: 10,
          initialRows: 4,
          addLabel: "Adicionar participante",
          columns: [
            { id: "nome", label: "Nome", weight: 3 },
            { id: "funcao", label: "Função", weight: 2 },
            { id: "presente", label: "Presente", type: "check", weight: 0.8 },
          ],
        },
      ],
    },
    {
      id: "conteudo",
      title: "Pauta e discussão",
      fields: [
        {
          id: "pauta",
          type: "checklist",
          label: "Pauta",
          allowAdd: true,
          items: [
            { id: "avisos", label: "Avisos gerais" },
            { id: "andamento", label: "Andamento das tarefas" },
            { id: "proximos", label: "Próximos passos" },
          ],
        },
        { id: "discussao", type: "textarea", label: "Resumo da discussão", rows: 4, blankLines: 6 },
        { id: "decisoes", type: "textarea", label: "Decisões tomadas", rows: 3, blankLines: 4 },
      ],
    },
    {
      id: "encaminhamentos",
      title: "Encaminhamentos",
      fields: [
        {
          id: "tarefas",
          type: "table",
          label: "Encaminhamentos",
          blankRows: 6,
          initialRows: 3,
          addLabel: "Adicionar tarefa",
          columns: [
            { id: "tarefa", label: "Tarefa", weight: 3 },
            { id: "responsavel", label: "Responsável", weight: 1.5 },
            { id: "prazo", label: "Prazo", type: "date", weight: 1 },
          ],
        },
        { id: "proxima", type: "date", label: "Próxima reunião", optional: true, width: "half" },
      ],
    },
  ],
};

export const planoDeAcao: DocTemplate = {
  id: "plano-de-acao",
  title: "Plano de ação",
  description: "Transforme um objetivo em ações com responsáveis, prazos e indicadores.",
  icon: "target",
  category: "gestao",
  modalities: ["universal"],
  keywords: ["plano", "ação", "5w2h", "meta", "prazo", "responsável", "objetivo", "planejamento"],
  signatures: ["Responsável pelo plano", "Aprovado por"],
  sections: [
    {
      id: "objetivo",
      title: "Objetivo",
      fields: [
        { id: "objetivo", type: "textarea", label: "Objetivo", rows: 2, blankLines: 2 },
        { id: "meta", type: "text", label: "Meta mensurável", placeholder: "Ex.: 90% de acerto na missão 3", width: "half" },
        { id: "prazo", type: "date", label: "Prazo final", width: "half" },
      ],
    },
    {
      id: "acoes",
      title: "Ações",
      fields: [
        {
          id: "acoes",
          type: "table",
          label: "Ações",
          blankRows: 8,
          initialRows: 3,
          addLabel: "Adicionar ação",
          columns: [
            { id: "acao", label: "O quê", weight: 2.6 },
            { id: "como", label: "Como", weight: 2 },
            { id: "quem", label: "Quem", weight: 1.3 },
            { id: "quando", label: "Quando", type: "date", weight: 1 },
            { id: "feito", label: "Feito", type: "check", weight: 0.55 },
          ],
        },
      ],
    },
    {
      id: "acompanhamento",
      title: "Acompanhamento",
      fields: [
        {
          id: "indicadores",
          type: "checklist",
          label: "Indicadores de sucesso",
          allowAdd: true,
          optional: true,
          items: [],
        },
        { id: "recursos", type: "textarea", label: "Recursos necessários", optional: true, rows: 2, blankLines: 2 },
        { id: "riscos", type: "textarea", label: "Riscos e como contornar", optional: true, rows: 2, blankLines: 3 },
      ],
    },
  ],
};

export const planoDeTreinamento: DocTemplate = {
  id: "plano-de-treinamento",
  title: "Plano de treinamento",
  description: "Roteiro de um treino: objetivos, materiais, cronograma e avaliação.",
  icon: "graduation",
  category: "gestao",
  modalities: ["universal"],
  keywords: ["treino", "treinamento", "aula", "oficina", "cronograma", "capacitação", "novatos"],
  signatures: ["Instrutor(a)", "Coordenador(a)"],
  sections: [
    {
      id: "treino",
      title: "Treino",
      fields: [
        { id: "tema", type: "text", label: "Tema", width: "half" },
        { id: "nivel", type: "select", label: "Nível", options: ["Iniciante", "Intermediário", "Avançado"], width: "half" },
        { id: "duracao", type: "number", label: "Duração", unit: "min", min: 0, step: 5, width: "half" },
        { id: "local", type: "text", label: "Local", width: "half" },
        { id: "objetivos", type: "textarea", label: "Objetivos de aprendizagem", rows: 3, blankLines: 3 },
      ],
    },
    {
      id: "preparacao",
      title: "Preparação",
      fields: [
        {
          id: "materiais",
          type: "checklist",
          label: "Materiais",
          allowAdd: true,
          columns: 2,
          items: [
            { id: "robo", label: "Robô de treino" },
            { id: "baterias", label: "Baterias carregadas" },
            { id: "notebook", label: "Computador com programas" },
            { id: "mesa", label: "Mesa / campo montado" },
          ],
        },
      ],
    },
    {
      id: "cronograma",
      title: "Cronograma",
      fields: [
        {
          id: "atividades",
          type: "table",
          label: "Atividades",
          blankRows: 8,
          initialRows: 4,
          addLabel: "Adicionar atividade",
          columns: [
            { id: "horario", label: "Horário", weight: 0.9 },
            { id: "atividade", label: "Atividade", weight: 3 },
            { id: "responsavel", label: "Responsável", weight: 1.4 },
            { id: "duracao", label: "Duração", type: "number", unit: "min", weight: 0.9 },
          ],
        },
      ],
    },
    {
      id: "avaliacao",
      title: "Avaliação",
      fields: [
        { id: "criterios", type: "textarea", label: "Como saber se o objetivo foi atingido", optional: true, rows: 2, blankLines: 3 },
        { id: "observacoes", type: "textarea", label: "Observações pós-treino", rows: 3, blankLines: 4 },
      ],
    },
  ],
};

export const inventario: DocTemplate = {
  id: "inventario",
  title: "Inventário",
  description: "Confira peças, ferramentas e materiais e liste o que falta.",
  icon: "boxes",
  category: "gestao",
  modalities: ["universal"],
  keywords: ["inventário", "estoque", "peças", "ferramentas", "kit", "conferência", "materiais", "caixa"],
  signatures: ["Conferido por", "Responsável pelo material"],
  sections: [
    {
      id: "inventario",
      title: "Identificação",
      fields: [
        { id: "local", type: "text", label: "Local / caixa", width: "half" },
        { id: "motivo", type: "select", label: "Motivo", options: ["Conferência de rotina", "Antes da competição", "Depois da competição", "Fim de temporada"], width: "half" },
      ],
    },
    {
      id: "itens",
      title: "Itens",
      fields: [
        {
          id: "itens",
          type: "table",
          label: "Itens",
          blankRows: 16,
          initialRows: 5,
          addLabel: "Adicionar item",
          columns: [
            { id: "codigo", label: "Código", weight: 0.9 },
            { id: "item", label: "Item", weight: 2.6 },
            { id: "categoria", label: "Categoria", weight: 1.3 },
            { id: "qtd", label: "Qtd.", type: "number", weight: 0.6 },
            { id: "estado", label: "Estado", weight: 1 },
            { id: "ok", label: "OK", type: "check", weight: 0.45 },
          ],
        },
      ],
    },
    {
      id: "faltas",
      title: "Faltas e pedidos",
      fields: [
        {
          id: "faltas",
          type: "table",
          label: "Faltas e pedidos",
          optional: true,
          blankRows: 5,
          initialRows: 2,
          columns: [
            { id: "item", label: "Item", weight: 3 },
            { id: "qtd", label: "Qtd.", type: "number", weight: 0.7 },
            { id: "prioridade", label: "Prioridade", weight: 1.2 },
          ],
        },
        { id: "observacoes", type: "textarea", label: "Observações", optional: true, rows: 2, blankLines: 3 },
      ],
    },
  ],
};
