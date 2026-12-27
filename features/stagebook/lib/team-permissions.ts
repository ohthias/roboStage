/**
 * Matriz ÚNICA de permissões de equipe (sem dependências de servidor: usada
 * tanto pelas Server Actions — que são a barreira real — quanto pela UI, que
 * só a consulta para esconder/desabilitar controles).
 *
 * Regras de negócio:
 *
 *  - Membros (competidor, colaborador): acesso a tudo da equipe — veem e criam
 *    Kanbans, quadros do ThinkLab e LabTests, e editam o conteúdo. Não
 *    administram a equipe.
 *  - Técnico (owner) e Mentor: tudo que um membro faz, mais administrar a
 *    equipe — editar nome/foto/perfil (Organização do Clerk), convidar,
 *    remover e trocar cargos de membros — e criar os marcos (milestones) da
 *    equipe.
 *  - Só o Técnico concede/retira o cargo de Técnico e exclui a equipe (ação
 *    irreversível). Sempre sobra ao menos um Técnico.
 */
import type { ToolTagTone } from "@/components/kit";


export type TeamRole = "owner" | "mentor" | "competidor" | "colaborador";

export const TEAM_ROLES: readonly TeamRole[] = [
  "owner",
  "mentor",
  "competidor",
  "colaborador",
];

/** Cargos com poderes de administração. */
export const STAFF_ROLES: readonly TeamRole[] = ["owner", "mentor"];

export type TeamCapability =
  /** Criar e editar Kanbans, ThinkLabs e LabTests da equipe. */
  | "tool.create"
  /** Excluir qualquer Kanban/ThinkLab/LabTest (os membros excluem só o que criaram). */
  | "tool.delete.any"
  /** Criar, editar e excluir milestones (marcos) da equipe. */
  | "milestone.manage"
  /** Nome, foto, temporada e demais dados da equipe (Organização do Clerk). */
  | "team.edit"
  /** Convidar, remover e trocar cargo de membros. */
  | "team.members.manage"
  /** Excluir a equipe e a Organização do Clerk. */
  | "team.delete"
  /** Criar, iniciar e encerrar sessões de treino; marcar presença. */
  | "session.run"
  /** Excluir uma sessão de treino criada por outra pessoa. */
  | "session.delete.any"
  /** Montar/publicar a escala de competições e editar o catálogo de funções. */
  | "roster.manage"
  /** Montar, aplicar e corrigir provas da equipe; ver resultados individuais e gabaritos. */
  | "exam.manage";

const ALL: readonly TeamRole[] = TEAM_ROLES;

const MATRIX: Record<TeamCapability, readonly TeamRole[]> = {
  "tool.create": ALL,
  "tool.delete.any": STAFF_ROLES,
  "milestone.manage": STAFF_ROLES,
  "team.edit": STAFF_ROLES,
  "team.members.manage": STAFF_ROLES,
  "team.delete": ["owner"],
  "session.run": ALL,
  "session.delete.any": STAFF_ROLES,
  "roster.manage": STAFF_ROLES,
  "exam.manage": STAFF_ROLES,
};

export const CAPABILITY_DENIED_MESSAGE: Record<TeamCapability, string> = {
  "tool.create": "Seu cargo nesta equipe não permite criar este recurso.",
  "tool.delete.any":
    "Só técnicos e mentores podem excluir recursos criados por outras pessoas.",
  "milestone.manage": "Só técnicos e mentores podem criar e editar os marcos da equipe.",
  "team.edit": "Só técnicos e mentores podem editar a equipe.",
  "team.members.manage": "Só técnicos e mentores podem gerenciar os membros da equipe.",
  "team.delete": "Só um técnico pode excluir a equipe.",
  "session.run": "Seu cargo nesta equipe não permite conduzir sessões de treino.",
  "session.delete.any":
    "Só técnicos e mentores podem excluir sessões criadas por outras pessoas.",
  "roster.manage":
    "Só técnicos e mentores podem montar a escala de competições e editar as funções.",
  "exam.manage": "Só técnicos e mentores podem criar provas da equipe e ver os resultados.",
};

export function roleCan(role: TeamRole, capability: TeamCapability): boolean {
  return MATRIX[capability].includes(role);
}

export function isStaffRole(role: TeamRole): boolean {
  return STAFF_ROLES.includes(role);
}

export function isTeamRole(value: unknown): value is TeamRole {
  return typeof value === "string" && (TEAM_ROLES as readonly string[]).includes(value);
}

export const ROLE_META: Record<
  TeamRole,
  { label: string; description: string; tone: ToolTagTone }
> = {
  owner: {
    label: "Técnico",
    description: "Administra a equipe, os membros e os marcos. Único que exclui a equipe.",
    tone: "primary",
  },
  mentor: {
    label: "Mentor",
    description: "Administra a equipe, os membros e os marcos.",
    tone: "secondary",
  },
  competidor: {
    label: "Competidor",
    description: "Acesso a todos os recursos da equipe.",
    tone: "paper",
  },
  colaborador: {
    label: "Colaborador",
    description: "Acesso a todos os recursos da equipe.",
    tone: "paper",
  },
};

export function roleLabel(role: string): string {
  return isTeamRole(role) ? ROLE_META[role].label : role;
}

/**
 * Cargos que `actor` pode atribuir. Mentor não concede o cargo de Técnico —
 * isso evitaria que alguém se promovesse acima de quem o convidou.
 */
export function assignableRolesFor(actor: TeamRole): TeamRole[] {
  if (!roleCan(actor, "team.members.manage")) return [];
  return actor === "owner" ? [...TEAM_ROLES] : TEAM_ROLES.filter((r) => r !== "owner");
}

/**
 * Valida (de forma pura) se `actor` pode alterar o cargo de `target` para
 * `next`, ou removê-lo (`next === null`). Devolve a mensagem de erro, ou null
 * quando permitido. As Server Actions ainda checam "último técnico" no banco.
 */
export function memberChangeError(
  actor: TeamRole,
  target: TeamRole,
  next: TeamRole | null,
): string | null {
  if (!roleCan(actor, "team.members.manage")) {
    return CAPABILITY_DENIED_MESSAGE["team.members.manage"];
  }
  if (target === "owner" && actor !== "owner") {
    return "Só um técnico pode alterar ou remover outro técnico.";
  }
  if (next === "owner" && actor !== "owner") {
    return "Só um técnico pode conceder o cargo de técnico.";
  }
  return null;
}

/** Excluir um recurso: criador sempre pode; os demais só a equipe técnica. */
export function canDeleteResource(
  role: TeamRole,
  creatorId: string | null,
  userId: string,
): boolean {
  return creatorId === userId || roleCan(role, "tool.delete.any");
}

/**
 * Escala de uma sessão: em treinos e simulados é informal (qualquer membro
 * monta); em competições, só quem tem `roster.manage` (técnico/mentor).
 */
export function canEditRoster(role: TeamRole, sessionKind: string): boolean {
  return sessionKind === "competicao" ? roleCan(role, "roster.manage") : roleCan(role, "session.run");
}

// ---------------------------------------------------------------------------
// Mapeamento com a Organização do Clerk
// ---------------------------------------------------------------------------

/**
 * O Clerk só conhece `org:admin` e `org:member`, e as operações de
 * edição da organização (nome, logo, perfil) exigem `org:admin`. Por isso a
 * equipe técnica (técnico + mentor) é `org:admin` no Clerk e os demais
 * `org:member`; o cargo fino continua sendo do Stagebook (`team_members.role`).
 */
export function clerkRoleFor(role: TeamRole): "org:admin" | "org:member" {
  return isStaffRole(role) ? "org:admin" : "org:member";
}
