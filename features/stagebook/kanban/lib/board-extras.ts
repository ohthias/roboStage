/**
 * Kanban · campos personalizados e modelos de quadro (navegador e servidor).
 */

export type CustomFieldDef = { id: string; name: string; type: "text" | "number" | "select" | "date"; options?: string[] };

export const FIELD_TYPE_LABEL: Record<CustomFieldDef["type"], string> = {
  text: "Texto",
  number: "Número",
  select: "Lista de opções",
  date: "Data",
};

export const MAX_FIELDS = 12;

export function cleanFieldDefs(value: unknown): CustomFieldDef[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_FIELDS).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const f = item as Record<string, unknown>;
    const name = typeof f.name === "string" ? f.name.trim().slice(0, 40) : "";
    const type = f.type === "number" || f.type === "select" || f.type === "date" ? f.type : f.type === "text" ? "text" : null;
    if (!name || !type) return [];
    const id = typeof f.id === "string" && /^[\w-]{1,40}$/.test(f.id) ? f.id : crypto.randomUUID();
    const options =
      type === "select" && Array.isArray(f.options)
        ? [...new Set(f.options.filter((o): o is string => typeof o === "string").map((o) => o.trim().slice(0, 40)).filter(Boolean))].slice(0, 20)
        : undefined;
    return [{ id, name, type, ...(options ? { options } : {}) }];
  });
}

/** Só valores de campos que existem, no tipo certo. */
export function cleanFieldValues(defs: CustomFieldDef[], values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const def of defs) {
    const v = values?.[def.id];
    if (v === undefined || v === null || v === "") continue;
    if (def.type === "number") {
      const n = Number(v);
      if (Number.isFinite(n)) out[def.id] = n;
    } else if (def.type === "select") {
      if (typeof v === "string" && def.options?.includes(v)) out[def.id] = v;
    } else if (def.type === "date") {
      if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) out[def.id] = v;
    } else if (typeof v === "string") {
      out[def.id] = v.slice(0, 200);
    }
  }
  return out;
}

export type BoardTemplate = {
  id: string;
  name: string;
  icon: string;
  description: string;
  columns: Array<{ name: string; done?: boolean }>;
  /** Ao concluir em qualquer coluna, o card vai para a coluna final. */
  moveDone?: boolean;
  fields: Array<Omit<CustomFieldDef, "id">>;
};

export const BOARD_TEMPLATES: BoardTemplate[] = [
  {
    id: "construcao",
    name: "Construção do robô",
    icon: "🤖",
    description: "Mecanismos do protótipo à aprovação.",
    columns: [{ name: "Ideias" }, { name: "Prototipando" }, { name: "Testando" }, { name: "Aprovado", done: true }],
    moveDone: true,
    fields: [
      { name: "Subsistema", type: "select", options: ["Chassi", "Garra", "Braço", "Sensores", "Elétrica"] },
      { name: "Peças necessárias", type: "text" },
    ],
  },
  {
    id: "programacao",
    name: "Programação",
    icon: "💻",
    description: "Rotinas e missões com versão e resultado.",
    columns: [{ name: "Backlog" }, { name: "Codando" }, { name: "Revisão" }, { name: "Pronto", done: true }],
    moveDone: true,
    fields: [
      { name: "Missão", type: "text" },
      { name: "Taxa de acerto (%)", type: "number" },
    ],
  },
  {
    id: "competicao",
    name: "Preparação para competição",
    icon: "🏆",
    description: "Checklist até o dia do evento.",
    columns: [{ name: "Pendente" }, { name: "Fazendo" }, { name: "Conferir" }, { name: "Pronto", done: true }],
    moveDone: true,
    fields: [
      { name: "Área", type: "select", options: ["Mesa", "Projeto", "Valores", "Logística"] },
      { name: "Data limite interna", type: "date" },
    ],
  },
  {
    id: "inovacao",
    name: "Projeto de inovação",
    icon: "💡",
    description: "Pesquisa, contatos e protótipo.",
    columns: [{ name: "Pesquisar" }, { name: "Em contato" }, { name: "Prototipar" }, { name: "Validado", done: true }],
    fields: [{ name: "Especialista", type: "text" }],
  },
  {
    id: "simples",
    name: "Simples",
    icon: "🗂️",
    description: "A fazer, fazendo, feito.",
    columns: [{ name: "A fazer" }, { name: "Fazendo" }, { name: "Feito", done: true }],
    fields: [],
  },
];
