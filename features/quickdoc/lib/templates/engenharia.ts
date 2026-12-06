import type { DocTemplate } from "@/features/quickdoc/types";

export const fichaDeTestes: DocTemplate = {
  id: "ficha-de-testes",
  title: "Ficha de testes",
  description: "Registre execuções de um teste do robô, condições, tempos e o veredito.",
  icon: "flask",
  category: "engenharia",
  modalities: ["universal"],
  keywords: ["teste", "execução", "robô", "mesa", "tempo", "confiabilidade", "ensaio"],
  signatures: ["Responsável pelo teste", "Revisado por"],
  sections: [
    {
      id: "identificacao",
      title: "Identificação",
      fields: [
        { id: "robo", type: "text", label: "Robô / versão", placeholder: "Ex.: Bitzinho v3", width: "half" },
        { id: "subsistema", type: "text", label: "Subsistema testado", placeholder: "Ex.: garra, odometria", width: "half" },
        { id: "objetivo", type: "textarea", label: "Objetivo do teste", rows: 2, blankLines: 2 },
        { id: "hipotese", type: "textarea", label: "Hipótese", optional: true, rows: 2, blankLines: 2, placeholder: "O que esperamos que aconteça e por quê" },
      ],
    },
    {
      id: "condicoes",
      title: "Condições",
      fields: [
        { id: "local", type: "text", label: "Local / mesa", width: "third" },
        { id: "bateria", type: "number", label: "Bateria inicial", unit: "%", min: 0, max: 100, width: "third" },
        { id: "superficie", type: "text", label: "Superfície / iluminação", optional: true, width: "third" },
      ],
    },
    {
      id: "execucoes",
      title: "Execuções",
      fields: [
        {
          id: "execucoes",
          type: "table",
          label: "Execuções",
          blankRows: 10,
          initialRows: 3,
          addLabel: "Adicionar execução",
          columns: [
            { id: "n", label: "Nº", weight: 0.45 },
            { id: "config", label: "Configuração / ajuste", weight: 2 },
            { id: "esperado", label: "Esperado", weight: 1.5 },
            { id: "obtido", label: "Obtido", weight: 1.5 },
            { id: "tempo", label: "Tempo", type: "number", unit: "s", weight: 0.7 },
            { id: "ok", label: "OK", type: "check", weight: 0.45 },
          ],
        },
      ],
    },
    {
      id: "conclusao",
      title: "Conclusão",
      fields: [
        { id: "resultado", type: "select", label: "Resultado", options: ["Aprovado", "Reprovado", "Inconclusivo"], width: "half" },
        { id: "taxa", type: "number", label: "Taxa de sucesso", unit: "%", min: 0, max: 100, optional: true, width: "half" },
        { id: "observacoes", type: "textarea", label: "Observações", rows: 3, blankLines: 3 },
        { id: "proximos", type: "textarea", label: "Próximos passos", optional: true, rows: 2, blankLines: 2 },
      ],
    },
  ],
};

export const relatorioDeFalhas: DocTemplate = {
  id: "relatorio-de-falhas",
  title: "Relatório de falhas",
  description: "Documente uma falha, investigue a causa raiz e acompanhe a correção.",
  icon: "bug",
  category: "engenharia",
  modalities: ["universal"],
  keywords: ["falha", "erro", "bug", "defeito", "causa raiz", "5 porquês", "quebra", "problema"],
  signatures: ["Relatado por", "Responsável técnico"],
  sections: [
    {
      id: "ocorrencia",
      title: "Ocorrência",
      fields: [
        { id: "titulo", type: "text", label: "Título da falha", placeholder: "Ex.: Garra solta o bloco na curva" },
        { id: "subsistema", type: "text", label: "Subsistema", width: "half" },
        { id: "quando", type: "date", label: "Data da ocorrência", width: "half" },
        { id: "contexto", type: "select", label: "Onde ocorreu", options: ["Treino", "Teste", "Competição", "Transporte"], width: "half" },
        { id: "severidade", type: "select", label: "Severidade", options: ["Baixa", "Média", "Alta", "Crítica"], width: "half" },
      ],
    },
    {
      id: "descricao",
      title: "Descrição",
      fields: [
        { id: "aconteceu", type: "textarea", label: "O que aconteceu", rows: 3, blankLines: 4 },
        { id: "reproduzir", type: "textarea", label: "Como reproduzir", optional: true, rows: 2, blankLines: 3 },
      ],
    },
    {
      id: "analise",
      title: "Análise",
      fields: [
        {
          id: "porques",
          type: "table",
          label: "5 porquês",
          optional: true,
          blankRows: 5,
          initialRows: 5,
          columns: [
            { id: "n", label: "Porquê", weight: 0.6 },
            { id: "resposta", label: "Resposta", weight: 5 },
          ],
        },
        { id: "causa", type: "textarea", label: "Causa raiz provável", rows: 2, blankLines: 3 },
      ],
    },
    {
      id: "correcao",
      title: "Correção",
      fields: [
        { id: "acao", type: "textarea", label: "Ação corretiva", rows: 2, blankLines: 3 },
        {
          id: "verificacao",
          type: "checklist",
          label: "Verificação",
          columns: 2,
          items: [
            { id: "reproduzida", label: "Falha reproduzida" },
            { id: "causa", label: "Causa confirmada" },
            { id: "corrigida", label: "Correção aplicada" },
            { id: "regressao", label: "Teste de regressão feito" },
            { id: "registrada", label: "Registrada no caderno" },
            { id: "equipe", label: "Equipe informada" },
          ],
        },
        {
          id: "acoes",
          type: "table",
          label: "Ações de acompanhamento",
          optional: true,
          blankRows: 4,
          initialRows: 2,
          columns: [
            { id: "acao", label: "Ação", weight: 3 },
            { id: "responsavel", label: "Responsável", weight: 1.4 },
            { id: "prazo", label: "Prazo", type: "date", weight: 1 },
            { id: "feito", label: "Feito", type: "check", weight: 0.5 },
          ],
        },
      ],
    },
  ],
};

export const fichaDePrototipagem: DocTemplate = {
  id: "ficha-de-prototipagem",
  title: "Ficha de prototipagem",
  description: "Planeje um protótipo: problema, requisitos, materiais, esboço e aprendizados.",
  icon: "wrench",
  category: "engenharia",
  modalities: ["universal"],
  keywords: ["protótipo", "mecanismo", "esboço", "design", "requisito", "materiais", "montagem"],
  signatures: ["Projetista", "Mentor(a)"],
  sections: [
    {
      id: "prototipo",
      title: "Protótipo",
      fields: [
        { id: "nome", type: "text", label: "Nome do protótipo", width: "half" },
        { id: "versao", type: "text", label: "Versão", placeholder: "v1", width: "third" },
        { id: "subsistema", type: "text", label: "Subsistema", width: "third" },
        { id: "problema", type: "textarea", label: "Problema que ele resolve", rows: 2, blankLines: 3 },
      ],
    },
    {
      id: "requisitos",
      title: "Requisitos",
      fields: [
        {
          id: "requisitos",
          type: "table",
          label: "Requisitos",
          blankRows: 5,
          initialRows: 3,
          addLabel: "Adicionar requisito",
          columns: [
            { id: "requisito", label: "Requisito", weight: 2.5 },
            { id: "criterio", label: "Como verificar", weight: 2.5 },
            { id: "atendido", label: "Atendido", type: "check", weight: 0.7 },
          ],
        },
      ],
    },
    {
      id: "construcao",
      title: "Construção",
      fields: [
        {
          id: "materiais",
          type: "table",
          label: "Materiais",
          blankRows: 6,
          initialRows: 3,
          addLabel: "Adicionar material",
          columns: [
            { id: "item", label: "Item / peça", weight: 2.5 },
            { id: "qtd", label: "Qtd.", type: "number", weight: 0.6 },
            { id: "obs", label: "Observação", weight: 2 },
          ],
        },
        { id: "esboco", type: "textarea", label: "Esboço e descrição", help: "No documento em branco vira um espaço amplo para desenhar.", rows: 4, blankLines: 10 },
        { id: "horas", type: "number", label: "Tempo de montagem", unit: "h", optional: true, step: 0.5, width: "half" },
      ],
    },
    {
      id: "resultado",
      title: "Resultado",
      fields: [
        { id: "funcionou", type: "select", label: "Funcionou?", options: ["Sim", "Parcialmente", "Não"], width: "half" },
        { id: "decisao", type: "select", label: "Decisão", options: ["Adotar", "Nova versão", "Descartar"], width: "half" },
        { id: "aprendizados", type: "textarea", label: "Aprendizados", rows: 3, blankLines: 4 },
      ],
    },
  ],
};

export const registroDeIteracao: DocTemplate = {
  id: "registro-de-iteracao",
  title: "Registro de iteração",
  description: "Compare a versão anterior e a nova com métricas e decida o próximo passo.",
  icon: "repeat",
  category: "engenharia",
  modalities: ["universal"],
  keywords: ["iteração", "versão", "melhoria", "antes e depois", "métrica", "ciclo", "design de engenharia"],
  signatures: ["Responsável", "Revisado por"],
  sections: [
    {
      id: "iteracao",
      title: "Iteração",
      fields: [
        { id: "numero", type: "number", label: "Iteração nº", min: 1, width: "third" },
        { id: "componente", type: "text", label: "Componente / programa", width: "third" },
        { id: "versoes", type: "text", label: "Versão anterior → nova", placeholder: "v2 → v3", width: "third" },
        { id: "mudou", type: "textarea", label: "O que mudou", rows: 3, blankLines: 3 },
        { id: "motivo", type: "textarea", label: "Por que mudou", rows: 2, blankLines: 3 },
      ],
    },
    {
      id: "metricas",
      title: "Métricas",
      fields: [
        {
          id: "metricas",
          type: "table",
          label: "Antes e depois",
          blankRows: 5,
          initialRows: 3,
          addLabel: "Adicionar métrica",
          columns: [
            { id: "metrica", label: "Métrica", weight: 2.4 },
            { id: "antes", label: "Antes", weight: 1 },
            { id: "depois", label: "Depois", weight: 1 },
            { id: "unidade", label: "Unidade", weight: 0.9 },
          ],
        },
      ],
    },
    {
      id: "decisao",
      title: "Decisão",
      fields: [
        { id: "resultado", type: "select", label: "Resultado", options: ["Melhorou", "Igual", "Piorou"], width: "half" },
        { id: "decisao", type: "select", label: "Decisão", options: ["Manter", "Reverter", "Seguir iterando"], width: "half" },
        { id: "proxima", type: "textarea", label: "Ideia para a próxima iteração", optional: true, rows: 2, blankLines: 3 },
      ],
    },
  ],
};
