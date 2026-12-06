import type { DocTemplate } from "@/features/quickdoc/types";

export const relatorioDeImpacto: DocTemplate = {
  id: "relatorio-de-impacto",
  title: "Relatório de impacto",
  description: "Registre uma ação com a comunidade: alcance, horas, evidências e resultados.",
  icon: "heart",
  category: "comunicacao",
  modalities: ["fll", "ftc"],
  keywords: ["impacto", "outreach", "comunidade", "oficina", "palestra", "voluntariado", "core values", "evidência"],
  signatures: ["Responsável pela ação", "Mentor(a)"],
  sections: [
    {
      id: "acao",
      title: "Ação",
      fields: [
        { id: "nome", type: "text", label: "Nome da ação", width: "half" },
        { id: "tipo", type: "select", label: "Tipo", options: ["Oficina", "Palestra", "Evento", "Mentoria", "Mídia", "Outro"], width: "half" },
        { id: "data", type: "date", label: "Data", width: "third" },
        { id: "local", type: "text", label: "Local", width: "third" },
        { id: "publico", type: "text", label: "Público", width: "third" },
      ],
    },
    {
      id: "numeros",
      title: "Números",
      fields: [
        { id: "alcance", type: "number", label: "Pessoas alcançadas", min: 0, width: "third" },
        { id: "horas", type: "number", label: "Horas de voluntariado", unit: "h", min: 0, step: 0.5, width: "third" },
        { id: "membros", type: "number", label: "Membros envolvidos", min: 0, width: "third" },
      ],
    },
    {
      id: "relato",
      title: "Relato",
      fields: [
        { id: "descricao", type: "textarea", label: "O que foi feito", rows: 3, blankLines: 4 },
        { id: "resultados", type: "textarea", label: "Resultados e retorno do público", rows: 3, blankLines: 4 },
        {
          id: "evidencias",
          type: "checklist",
          label: "Evidências guardadas",
          allowAdd: true,
          columns: 2,
          items: [
            { id: "fotos", label: "Fotos" },
            { id: "presenca", label: "Lista de presença" },
            { id: "depoimentos", label: "Depoimentos" },
            { id: "redes", label: "Publicação nas redes" },
            { id: "imprensa", label: "Matéria na imprensa" },
            { id: "certificado", label: "Certificado / declaração" },
          ],
        },
        {
          id: "parceiros",
          type: "table",
          label: "Parceiros envolvidos",
          optional: true,
          blankRows: 3,
          initialRows: 1,
          columns: [
            { id: "nome", label: "Parceiro", weight: 2 },
            { id: "contribuicao", label: "Contribuição", weight: 3 },
          ],
        },
        { id: "proximos", type: "textarea", label: "Próximos passos", optional: true, rows: 2, blankLines: 2 },
      ],
    },
  ],
};

export const fichaDeParceria: DocTemplate = {
  id: "ficha-de-parceria",
  title: "Ficha de parceria",
  description: "Contato, proposta, contrapartidas e histórico com um patrocinador ou parceiro.",
  icon: "handshake",
  category: "comunicacao",
  modalities: ["universal"],
  keywords: ["parceria", "patrocínio", "patrocinador", "apoio", "empresa", "captação", "contrapartida", "contato"],
  signatures: ["Responsável pelo contato", "Coordenador(a)"],
  sections: [
    {
      id: "parceiro",
      title: "Parceiro",
      fields: [
        { id: "organizacao", type: "text", label: "Organização", width: "half" },
        { id: "setor", type: "text", label: "Setor", width: "half" },
        { id: "contato", type: "text", label: "Pessoa de contato", width: "half" },
        { id: "cargo", type: "text", label: "Cargo", width: "half" },
        { id: "email", type: "text", label: "E-mail", width: "half" },
        { id: "telefone", type: "text", label: "Telefone", optional: true, width: "half" },
      ],
    },
    {
      id: "proposta",
      title: "Proposta",
      fields: [
        { id: "status", type: "select", label: "Status", options: ["Prospecção", "Proposta enviada", "Em negociação", "Fechada", "Recusada"], width: "half" },
        { id: "valor", type: "number", label: "Valor estimado", unit: "R$", min: 0, optional: true, width: "half" },
        {
          id: "apoio",
          type: "checklist",
          label: "Tipo de apoio",
          allowAdd: true,
          columns: 2,
          items: [
            { id: "financeiro", label: "Financeiro" },
            { id: "materiais", label: "Materiais e peças" },
            { id: "espaco", label: "Espaço para treino" },
            { id: "mentoria", label: "Mentoria técnica" },
            { id: "transporte", label: "Transporte / viagem" },
            { id: "divulgacao", label: "Divulgação" },
          ],
        },
        { id: "contrapartidas", type: "textarea", label: "Contrapartidas oferecidas", rows: 3, blankLines: 3 },
      ],
    },
    {
      id: "historico",
      title: "Histórico",
      fields: [
        {
          id: "contatos",
          type: "table",
          label: "Histórico de contatos",
          blankRows: 6,
          initialRows: 2,
          addLabel: "Adicionar contato",
          columns: [
            { id: "data", label: "Data", type: "date", weight: 1 },
            { id: "canal", label: "Canal", weight: 1 },
            { id: "resumo", label: "Resumo", weight: 3 },
            { id: "proximo", label: "Próximo passo", weight: 2 },
          ],
        },
        { id: "observacoes", type: "textarea", label: "Observações", optional: true, rows: 2, blankLines: 2 },
      ],
    },
  ],
};
