/**
 * O que cada tipo de conta pode usar. FONTE ÚNICA: menu, home, "Criar", busca,
 * atalhos, páginas e Server Actions perguntam aqui. Não compare a persona em
 * outro lugar para liberar ou esconder um recurso.
 *
 * - Persona e cargo na equipe são verificações separadas, e as duas precisam
 *   permitir (ver `stagebook/lib/team-permissions.ts`). Nada aqui dá acesso a
 *   dados de outra pessoa.
 * - Perder o acesso nunca apaga conteúdo: ele volta quando o acesso volta.
 *
 * Sem dependências de servidor. Quem decide no servidor é `capabilities.server.ts`.
 */
import { PERSONA_META, PERSONA_TYPES, type PersonaType } from "@/features/stagebook/lib/persona";

export type Capability = "exams.create" | "exams.answer" | "planning" | "engrena" | "labtest" | "quickbrick";

export const CAPABILITY_LABEL: Record<Capability, string> = {
  "exams.create": "Criar provas, simulados e questões",
  "exams.answer": "Responder provas e simulados",
  planning: "Calendário, documentos e planos",
  engrena: "Engrena",
  labtest: "LabTest",
  quickbrick: "QuickBrick",
};
export const CAPABILITIES = Object.keys(CAPABILITY_LABEL) as Capability[];

/** As opções da conta que mudam o acesso (`user_preferences`). */
export type AccessPreferences = { examsEnabled?: boolean };

/** `yes` usa; `optional` começa desligado e a pessoa liga em Configurações; `no` não usa. */
type Rule = "yes" | "optional" | "no";

const ALL_YES: Record<Capability, Rule> = {
  "exams.create": "yes",
  "exams.answer": "yes",
  planning: "yes",
  engrena: "yes",
  labtest: "yes",
  quickbrick: "yes",
};
const RULES: Record<PersonaType, Record<Capability, Rule>> = {
  professor: { ...ALL_YES, labtest: "no", quickbrick: "no" },
  mentor_tecnico: { ...ALL_YES, "exams.create": "optional" },
  competidor: { ...ALL_YES, "exams.create": "no" },
  entusiasta: ALL_YES,
  organizador: { ...ALL_YES, "exams.create": "no" },
};
/** conta que ainda não escolheu o tipo: o painel de sempre, sem criação de provas */
const NO_PERSONA: Record<Capability, Rule> = { ...ALL_YES, "exams.create": "no" };

export type AccountCapabilities = Record<Capability, boolean>;

export function accountCapabilities(persona: PersonaType | null | undefined, prefs: AccessPreferences = {}): AccountCapabilities {
  const rules = persona ? RULES[persona] : NO_PERSONA;
  return Object.fromEntries(CAPABILITIES.map((c) => [c, rules[c] === "yes" || (rules[c] === "optional" && prefs.examsEnabled === true)])) as AccountCapabilities;
}

/** A conta pode ligar este recurso em Configurações? */
export const isOptionalFor = (persona: PersonaType | null | undefined, c: Capability) => !!persona && RULES[persona][c] === "optional";

/** Por que não está disponível e onde resolver (página de recurso indisponível e recusas do servidor). */
export function deniedReason(persona: PersonaType | null | undefined, c: Capability): { reason: string; href: string; action: string } {
  const what = CAPABILITY_LABEL[c];
  if (isOptionalFor(persona, c))
    return { reason: `“${what}” está desligado na sua conta. Ligue em Configurações, na aba Preferências.`, href: "/dashboard/settings?tab=preferencias", action: "Abrir preferências" };
  if (!persona) return { reason: `Escolha um tipo de conta para usar “${what}”.`, href: "/dashboard/settings?tab=perfil", action: "Escolher tipo de conta" };
  return {
    reason: `“${what}” não faz parte da conta ${PERSONA_META[persona].label}. O que você já criou continua guardado.`,
    href: "/dashboard/settings?tab=perfil",
    action: "Ver tipo de conta",
  };
}

/** O que muda ao trocar de tipo, para mostrar antes de confirmar. */
export function capabilityChanges(from: PersonaType | null, to: PersonaType, prefs: AccessPreferences = {}): { gains: Capability[]; losses: Capability[] } {
  const a = accountCapabilities(from, prefs);
  const b = accountCapabilities(to, prefs);
  return { gains: CAPABILITIES.filter((c) => !a[c] && b[c]), losses: CAPABILITIES.filter((c) => a[c] && !b[c]) };
}

/** Resumo de cada tipo de conta para a tela de escolha. */
export function personaSummary(persona: PersonaType): { includes: Capability[]; optional: Capability[]; excludes: Capability[] } {
  const by = (r: Rule) => CAPABILITIES.filter((c) => RULES[persona][c] === r);
  return { includes: by("yes"), optional: by("optional"), excludes: by("no") };
}
export const personasWith = (c: Capability) => PERSONA_TYPES.filter((p) => RULES[p][c] !== "no");

/* ------------------------------------------------------------------ */
/*  Áreas de ensino                                                    */
/* ------------------------------------------------------------------ */

/**
 * Provas, simulados, questões e planos ainda não têm página. Enquanto uma área
 * estiver `false`, nenhum menu, atalho ou "Criar" aponta para ela. Ao publicar
 * a página, vire a chave: o menu de cada conta já está pronto.
 */
export type TeachingArea = "exams" | "mocks" | "questions" | "plans" | "myExams";
export type TeachingAreas = Record<TeachingArea, boolean>;
export const TEACHING_AREAS: TeachingAreas = { exams: false, mocks: false, questions: false, plans: false, myExams: false };

/** Nome do recurso; avisa quando ele ainda não tem página, para ninguém procurar o que não existe. */
export function capabilityLabel(c: Capability): string {
  const soon = (c === "exams.create" && !TEACHING_AREAS.exams) || (c === "exams.answer" && !TEACHING_AREAS.myExams);
  return `${CAPABILITY_LABEL[c]}${soon ? " (em breve)" : ""}`;
}

/** Recursos do Engrena que pertencem a uma ferramenta com regra própria. */
const KIND_CAPABILITY: Record<string, Capability> = { test: "labtest", anatix: "labtest", labtest: "labtest", quickbrick: "quickbrick" };
/** Um item deste tipo (busca, fixados, recentes) pode aparecer para a conta? */
export const canSeeKind = (caps: AccountCapabilities, kind: string) => !KIND_CAPABILITY[kind] || caps[KIND_CAPABILITY[kind]];

/** Um endereço do painel pode aparecer para a conta? */
export function canOpenHref(caps: AccountCapabilities, href: string): boolean {
  if (/^\/dashboard\/labtest(\/|\?|$)/.test(href)) return caps.labtest;
  if (/^\/dashboard\/quickbrick(\/|\?|$)/.test(href)) return caps.quickbrick;
  return true;
}
