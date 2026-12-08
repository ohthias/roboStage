import type { DocTemplate } from "@/features/quickdoc/types";

export const checklistPreCompeticao: DocTemplate = {
  id: "checklist-pre-competicao",
  title: "Checklist pré-competição",
  description: "Robô, peças, documentos e equipe conferidos antes de sair para o evento.",
  icon: "listChecks",
  category: "competicao",
  modalities: ["universal"],
  keywords: ["checklist", "competição", "torneio", "viagem", "mala", "conferência", "evento", "pit"],
  signatures: ["Capitão(ã)", "Técnico(a)"],
  sections: [
    {
      id: "evento",
      title: "Evento",
      fields: [
        { id: "nome", type: "text", label: "Evento", width: "half" },
        { id: "local", type: "text", label: "Local", width: "half" },
        { id: "data", type: "date", label: "Data do evento", width: "half" },
        { id: "chegada", type: "text", label: "Horário de chegada", placeholder: "07:30", width: "half" },
      ],
    },
    {
      id: "robo",
      title: "Robô",
      fields: [
        {
          id: "robo",
          type: "checklist",
          label: "Robô",
          allowAdd: true,
          columns: 2,
          items: [
            { id: "bateria", label: "Bateria principal carregada" },
            { id: "reserva", label: "Baterias reserva carregadas" },
            { id: "fiacao", label: "Cabos e conectores conferidos" },
            { id: "parafusos", label: "Parafusos e travas apertados" },
            { id: "sensores", label: "Sensores limpos e calibrados" },
            { id: "programas", label: "Programas finais carregados" },
            { id: "medidas", label: "Dimensões dentro da regra" },
            { id: "firmware", label: "Firmware / controle atualizados" },
          ],
        },
      ],
    },
    {
      id: "material",
      title: "Ferramentas e peças",
      fields: [
        {
          id: "material",
          type: "checklist",
          label: "Ferramentas e peças",
          allowAdd: true,
          columns: 2,
          items: [
            { id: "ferramentas", label: "Kit de ferramentas" },
            { id: "pecas", label: "Peças de reposição" },
            { id: "carregadores", label: "Carregadores e extensão" },
            { id: "computador", label: "Computador e cabo de dados" },
            { id: "anexos", label: "Anexos / acessórios do robô" },
            { id: "caixa", label: "Caixa de transporte" },
          ],
        },
      ],
    },
    {
      id: "documentos",
      title: "Documentos e equipe",
      fields: [
        {
          id: "documentos",
          type: "checklist",
          label: "Documentos",
          allowAdd: true,
          columns: 2,
          items: [
            { id: "inscricao", label: "Comprovante de inscrição" },
            { id: "autorizacoes", label: "Autorizações dos responsáveis" },
            { id: "caderno", label: "Caderno de engenharia / portfólio" },
            { id: "apresentacao", label: "Material da apresentação" },
            { id: "crachas", label: "Crachás e documentos pessoais" },
          ],
        },
        {
          id: "equipe",
          type: "checklist",
          label: "Equipe",
          allowAdd: true,
          columns: 2,
          items: [
            { id: "uniforme", label: "Uniforme / camiseta" },
            { id: "lanche", label: "Água e lanche" },
            { id: "contatos", label: "Contatos de emergência" },
            { id: "transporte", label: "Transporte confirmado" },
          ],
        },
      ],
    },
    {
      id: "programas",
      title: "Programas",
      fields: [
        {
          id: "programas",
          type: "table",
          label: "Programas no robô",
          optional: true,
          blankRows: 6,
          initialRows: 3,
          addLabel: "Adicionar programa",
          columns: [
            { id: "slot", label: "Slot", weight: 0.6 },
            { id: "nome", label: "Programa", weight: 2 },
            { id: "funcao", label: "Missões / função", weight: 2.5 },
            { id: "versao", label: "Versão", weight: 0.8 },
          ],
        },
        { id: "observacoes", type: "textarea", label: "Observações", optional: true, rows: 2, blankLines: 3 },
      ],
    },
  ],
};

export const relatorioDeRodada: DocTemplate = {
  id: "relatorio-de-rodada",
  title: "Relatório de rodada",
  description: "Pontos, missões e ajustes de uma rodada ou partida, logo depois de jogar.",
  icon: "flag",
  category: "competicao",
  modalities: ["fll", "obr", "ftc"],
  keywords: ["rodada", "partida", "round", "match", "pontuação", "missões", "desempenho", "resgate"],
  signatures: ["Técnico(a)", "Capitão(ã)"],
  sections: [
    {
      id: "rodada",
      title: "Rodada",
      fields: [
        { id: "competicao", type: "select", label: "Competição", options: ["FLL", "OBR", "FTC", "Outra"], width: "third" },
        { id: "rodada", type: "text", label: "Rodada / partida", placeholder: "Round 2 · Q14", width: "third" },
        { id: "mesa", type: "text", label: "Mesa / campo", width: "third" },
        { id: "evento", type: "text", label: "Evento", optional: true },
      ],
    },
    {
      id: "resultado",
      title: "Resultado",
      fields: [
        { id: "pontos", type: "number", label: "Pontuação", unit: "pts", min: 0, width: "third" },
        { id: "penalidades", type: "number", label: "Penalidades", unit: "pts", optional: true, width: "third" },
        { id: "tempo", type: "number", label: "Tempo usado", unit: "s", optional: true, width: "third" },
        {
          id: "missoes",
          type: "table",
          label: "Missões / tarefas",
          blankRows: 10,
          initialRows: 4,
          addLabel: "Adicionar missão",
          columns: [
            { id: "missao", label: "Missão / tarefa", weight: 2.4 },
            { id: "planejado", label: "Planejada", type: "check", weight: 0.8 },
            { id: "feito", label: "Cumprida", type: "check", weight: 0.8 },
            { id: "pontos", label: "Pontos", type: "number", weight: 0.8 },
            { id: "obs", label: "Observação", weight: 2 },
          ],
        },
      ],
    },
    {
      id: "analise",
      title: "Análise",
      fields: [
        { id: "funcionou", type: "textarea", label: "O que funcionou", rows: 2, blankLines: 3, width: "half" },
        { id: "falhou", type: "textarea", label: "O que falhou", rows: 2, blankLines: 3, width: "half" },
        {
          id: "ajustes",
          type: "table",
          label: "Ajustes para a próxima rodada",
          blankRows: 4,
          initialRows: 2,
          addLabel: "Adicionar ajuste",
          columns: [
            { id: "ajuste", label: "Ajuste", weight: 3 },
            { id: "responsavel", label: "Responsável", weight: 1.4 },
            { id: "feito", label: "Feito", type: "check", weight: 0.6 },
          ],
        },
      ],
    },
  ],
};

export const fichaDeEstrategia: DocTemplate = {
  id: "ficha-de-estrategia",
  title: "Ficha de estratégia",
  description: "Prioridades, plano por fase, plano B e combinação com a aliança.",
  icon: "route",
  category: "competicao",
  modalities: ["fll", "obr", "ftc"],
  keywords: ["estratégia", "plano de jogo", "aliança", "prioridade", "fase", "autônomo", "teleop", "plano b"],
  signatures: ["Estrategista", "Técnico(a)"],
  sections: [
    {
      id: "contexto",
      title: "Contexto",
      fields: [
        { id: "partida", type: "text", label: "Rodada / partida", width: "third" },
        { id: "meta", type: "number", label: "Meta de pontos", unit: "pts", min: 0, width: "third" },
        { id: "tempo", type: "number", label: "Tempo disponível", unit: "s", min: 0, width: "third" },
        { id: "objetivo", type: "textarea", label: "Ideia central", rows: 2, blankLines: 2 },
      ],
    },
    {
      id: "prioridades",
      title: "Prioridades",
      fields: [
        {
          id: "prioridades",
          type: "table",
          label: "Prioridades",
          blankRows: 7,
          initialRows: 4,
          addLabel: "Adicionar prioridade",
          columns: [
            { id: "ordem", label: "Ordem", weight: 0.6 },
            { id: "objetivo", label: "Missão / objetivo", weight: 2.6 },
            { id: "pontos", label: "Pontos", type: "number", weight: 0.8 },
            { id: "tempo", label: "Tempo", type: "number", unit: "s", weight: 0.8 },
            { id: "risco", label: "Risco", weight: 0.9 },
          ],
        },
      ],
    },
    {
      id: "fases",
      title: "Plano por fase",
      fields: [
        {
          id: "fases",
          type: "table",
          label: "Plano por fase",
          blankRows: 4,
          initialRows: 3,
          addLabel: "Adicionar fase",
          columns: [
            { id: "fase", label: "Fase", weight: 1.2 },
            { id: "acao", label: "Ação", weight: 3 },
            { id: "quem", label: "Robô / pessoa", weight: 1.3 },
          ],
        },
        { id: "planob", type: "textarea", label: "Plano B", rows: 2, blankLines: 3 },
      ],
    },
    {
      id: "alianca",
      title: "Aliança (FTC)",
      description: "Preencha só em partidas com aliança.",
      fields: [
        { id: "parceira", type: "text", label: "Equipe parceira", optional: true, width: "half" },
        { id: "adversarios", type: "text", label: "Adversários", optional: true, width: "half" },
        { id: "funcao", type: "textarea", label: "Função de cada robô", optional: true, rows: 2, blankLines: 3 },
        { id: "sinais", type: "textarea", label: "Combinações e sinais", optional: true, rows: 2, blankLines: 2 },
      ],
    },
  ],
};
