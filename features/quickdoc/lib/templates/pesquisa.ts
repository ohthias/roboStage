import type { DocTemplate } from "@/features/quickdoc/types";

export const fichaDePesquisa: DocTemplate = {
  id: "ficha-de-pesquisa",
  title: "Ficha de pesquisa",
  description: "Organize uma fonte de pesquisa: pergunta, fonte, achados e confiabilidade.",
  icon: "search",
  category: "pesquisa",
  modalities: ["universal"],
  keywords: ["pesquisa", "fonte", "referência", "artigo", "projeto", "inovação", "estudo", "citação"],
  signatures: ["Pesquisador(a)", "Revisado por"],
  sections: [
    {
      id: "pergunta",
      title: "Pergunta",
      fields: [
        { id: "tema", type: "text", label: "Tema", width: "half" },
        { id: "pesquisador", type: "text", label: "Quem pesquisou", width: "half" },
        { id: "pergunta", type: "textarea", label: "Pergunta de pesquisa", rows: 2, blankLines: 2 },
      ],
    },
    {
      id: "fonte",
      title: "Fonte",
      fields: [
        { id: "titulo", type: "text", label: "Título da fonte" },
        { id: "tipo", type: "select", label: "Tipo", options: ["Artigo científico", "Site", "Livro", "Vídeo", "Notícia", "Especialista", "Outro"], width: "third" },
        { id: "autor", type: "text", label: "Autor / organização", width: "third" },
        { id: "acesso", type: "date", label: "Data de acesso", width: "third" },
        { id: "link", type: "text", label: "Link ou referência", optional: true },
      ],
    },
    {
      id: "achados",
      title: "Achados",
      fields: [
        { id: "resumo", type: "textarea", label: "Resumo do que a fonte diz", rows: 4, blankLines: 5 },
        { id: "dados", type: "textarea", label: "Dados e números importantes", optional: true, rows: 2, blankLines: 3 },
        { id: "relacao", type: "textarea", label: "Como isso ajuda o projeto", rows: 2, blankLines: 3 },
      ],
    },
    {
      id: "confiabilidade",
      title: "Confiabilidade",
      fields: [
        {
          id: "criterios",
          type: "checklist",
          label: "Critérios",
          columns: 2,
          items: [
            { id: "autor", label: "Autor identificado" },
            { id: "data", label: "Informação atual" },
            { id: "fontes", label: "Cita outras fontes" },
            { id: "confirmado", label: "Confirmado em outra fonte" },
          ],
        },
        { id: "nota", type: "select", label: "Avaliação geral", options: ["Alta", "Média", "Baixa"], width: "half" },
      ],
    },
  ],
};

export const fichaDeEntrevista: DocTemplate = {
  id: "ficha-de-entrevista",
  title: "Ficha de entrevista",
  description: "Roteiro e respostas de entrevista com especialista ou usuário.",
  icon: "mic",
  category: "pesquisa",
  modalities: ["fll", "ftc"],
  keywords: ["entrevista", "especialista", "usuário", "perguntas", "projeto de inovação", "outreach", "contato"],
  signatures: ["Entrevistador(a)", "Entrevistado(a)"],
  sections: [
    {
      id: "entrevistado",
      title: "Entrevistado(a)",
      fields: [
        { id: "nome", type: "text", label: "Nome", width: "half" },
        { id: "cargo", type: "text", label: "Cargo / área", width: "half" },
        { id: "organizacao", type: "text", label: "Organização", width: "half" },
        { id: "formato", type: "select", label: "Formato", options: ["Presencial", "Online", "Telefone", "E-mail"], width: "half" },
        { id: "contato", type: "text", label: "Contato", optional: true },
      ],
    },
    {
      id: "roteiro",
      title: "Roteiro",
      fields: [
        { id: "objetivo", type: "textarea", label: "Objetivo da entrevista", rows: 2, blankLines: 2 },
        {
          id: "perguntas",
          type: "table",
          label: "Perguntas e respostas",
          blankRows: 7,
          initialRows: 4,
          addLabel: "Adicionar pergunta",
          columns: [
            { id: "pergunta", label: "Pergunta", weight: 2 },
            { id: "resposta", label: "Resposta", weight: 3 },
          ],
        },
      ],
    },
    {
      id: "sintese",
      title: "Síntese",
      fields: [
        { id: "aprendizados", type: "textarea", label: "Principais aprendizados", rows: 3, blankLines: 4 },
        { id: "impacto", type: "textarea", label: "O que muda no projeto", rows: 2, blankLines: 3 },
        {
          id: "cuidados",
          type: "checklist",
          label: "Cuidados",
          items: [
            { id: "autorizacao", label: "Entrevistado autorizou o uso das informações" },
            { id: "imagem", label: "Autorização de imagem (se houver fotos ou vídeo)" },
            { id: "agradecimento", label: "Agradecimento enviado" },
          ],
        },
      ],
    },
  ],
};

export const validacaoDeSolucao: DocTemplate = {
  id: "validacao-de-solucao",
  title: "Validação de solução",
  description: "Teste a solução do projeto com critérios e o retorno de usuários e especialistas.",
  icon: "badgeCheck",
  category: "pesquisa",
  modalities: ["fll"],
  keywords: ["validação", "solução", "projeto de inovação", "feedback", "critério", "protótipo", "usuário"],
  signatures: ["Responsável pelo projeto", "Mentor(a)"],
  sections: [
    {
      id: "solucao",
      title: "Solução",
      fields: [
        { id: "nome", type: "text", label: "Nome da solução", width: "half" },
        { id: "publico", type: "text", label: "Público beneficiado", width: "half" },
        { id: "problema", type: "textarea", label: "Problema que a solução resolve", rows: 2, blankLines: 3 },
      ],
    },
    {
      id: "criterios",
      title: "Critérios",
      fields: [
        {
          id: "criterios",
          type: "table",
          label: "Critérios de validação",
          blankRows: 5,
          initialRows: 3,
          addLabel: "Adicionar critério",
          columns: [
            { id: "criterio", label: "Critério", weight: 2 },
            { id: "medida", label: "Como medir", weight: 2 },
            { id: "meta", label: "Meta", weight: 1 },
            { id: "resultado", label: "Resultado", weight: 1 },
            { id: "ok", label: "OK", type: "check", weight: 0.5 },
          ],
        },
      ],
    },
    {
      id: "retorno",
      title: "Retorno",
      fields: [
        {
          id: "feedback",
          type: "table",
          label: "Usuários e especialistas",
          blankRows: 5,
          initialRows: 2,
          addLabel: "Adicionar retorno",
          columns: [
            { id: "quem", label: "Quem", weight: 1.5 },
            { id: "feedback", label: "Retorno", weight: 3.5 },
            { id: "nota", label: "Nota (1-5)", type: "number", weight: 0.9 },
          ],
        },
      ],
    },
    {
      id: "conclusao",
      title: "Conclusão",
      fields: [
        { id: "veredito", type: "select", label: "Veredito", options: ["Validada", "Validada com ajustes", "Não validada"], width: "half" },
        { id: "ajustes", type: "textarea", label: "Ajustes necessários", rows: 3, blankLines: 4 },
      ],
    },
  ],
};
