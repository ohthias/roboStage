/**
 * Regras dos relatos que valem no navegador e no servidor: limites, papéis,
 * status e a validação do envio. Sem dependência de servidor.
 */
import { isStoryTheme, type StoryThemeKey } from "./content";

export const STORY_LIMITS = {
  title: 120,
  titleMin: 4,
  body: 20000,
  /** Mínimo de caracteres para enviar à análise (rascunho aceita menos). */
  bodyMin: 280,
  displayName: 60,
  roleOther: 60,
  team: 80,
  modality: 60,
  season: 40,
  coverAlt: 200,
  guardianName: 120,
  guardianEmail: 200,
  rejectionReason: 1000,
  moderatorNote: 2000,
  requestMessage: 1500,
} as const;

export const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const COVER_MAX_BYTES = 8 * 1024 * 1024;

export const STORY_ROLES = [
  { value: "competidor", label: "Competidor(a)" },
  { value: "mentor", label: "Mentor(a) ou técnico(a)" },
  { value: "ex_competidor", label: "Ex-competidor(a)" },
  { value: "outro", label: "Outro" },
] as const;

export type StoryRole = (typeof STORY_ROLES)[number]["value"];

export function isStoryRole(value: unknown): value is StoryRole {
  return typeof value === "string" && STORY_ROLES.some((r) => r.value === value);
}

export function roleLabel(role: string, other?: string | null) {
  if (role === "outro" && other?.trim()) return other.trim();
  return STORY_ROLES.find((r) => r.value === role)?.label ?? "Outro";
}

export const STORY_MODALITIES = ["FLL", "FTC", "OBR", "WRO", "FRC", "VEX", "Outra"] as const;

/* ------------------------------------------------------------------ status */

export const STORY_STATUSES = ["draft", "pending", "in_review", "approved", "published", "rejected"] as const;
export type StoryStatus = (typeof STORY_STATUSES)[number];

export const STATUS_META: Record<StoryStatus, { label: string; author: string; tone: "neutral" | "info" | "warning" | "success" | "primary" | "secondary" }> = {
  draft: { label: "Rascunho", author: "Só você vê. Envie quando estiver pronto.", tone: "neutral" },
  pending: { label: "Pendente de análise", author: "Recebemos sua história. Ela ainda não foi lida pela equipe.", tone: "info" },
  in_review: { label: "Em revisão", author: "Alguém da equipe RoboStage está lendo sua história.", tone: "warning" },
  approved: { label: "Aprovado", author: "Sua história foi aprovada e será publicada em breve.", tone: "secondary" },
  published: { label: "Publicado", author: "Sua história está no site.", tone: "success" },
  rejected: { label: "Rejeitado", author: "Sua história não foi publicada. Veja o motivo e, se quiser, ajuste e envie de novo.", tone: "primary" },
};

/** O que a pessoa autora pode fazer em cada status. */
export const AUTHOR_CAN = {
  edit: (s: StoryStatus) => s === "draft" || s === "rejected",
  submit: (s: StoryStatus) => s === "draft" || s === "rejected",
  /** Voltar para rascunho antes de alguém começar a ler. */
  withdraw: (s: StoryStatus) => s === "pending",
  /** Excluir direto: só o que ainda não passou pela moderação ou foi recusado. */
  delete: (s: StoryStatus) => s === "draft" || s === "pending" || s === "rejected",
  /** Pedir correção ou remoção: o que já está nas mãos da moderação. */
  request: (s: StoryStatus) => s === "in_review" || s === "approved" || s === "published",
};

/** Transições da moderação. Rascunhos nunca chegam à moderação. */
export const MODERATION_TRANSITIONS: Record<string, { from: readonly StoryStatus[]; to: StoryStatus; label: string }> = {
  start_review: { from: ["pending"], to: "in_review", label: "Começar revisão" },
  approve: { from: ["in_review"], to: "approved", label: "Aprovar" },
  publish: { from: ["approved"], to: "published", label: "Publicar" },
  unpublish: { from: ["published"], to: "approved", label: "Tirar do ar" },
  reject: { from: ["pending", "in_review", "approved"], to: "rejected", label: "Rejeitar" },
  back_to_review: { from: ["approved", "rejected"], to: "in_review", label: "Voltar para revisão" },
};

export type ModerationAction = keyof typeof MODERATION_TRANSITIONS;

export function canTransition(action: ModerationAction, from: StoryStatus) {
  return MODERATION_TRANSITIONS[action]?.from.includes(from) ?? false;
}

/* --------------------------------------------------------------- validação */

export type StoryInput = {
  title: string;
  body: string;
  displayName: string;
  anonymous: boolean;
  role: StoryRole;
  roleOther: string;
  team: string;
  modality: string;
  season: string;
  theme: StoryThemeKey | "";
  coverAlt: string;
  isMinor: boolean;
  guardianName: string;
  /** Para onde vai o pedido de autorização. Não fica no relato. */
  guardianEmail: string;
  consent: boolean;
  thirdPartyAck: boolean;
};

export const EMPTY_STORY: StoryInput = {
  title: "",
  body: "",
  displayName: "",
  anonymous: false,
  role: "competidor",
  roleOther: "",
  team: "",
  modality: "",
  season: "",
  theme: "",
  coverAlt: "",
  isMinor: false,
  guardianName: "",
  guardianEmail: "",
  consent: false,
  thirdPartyAck: false,
};

export type StoryErrors = Partial<Record<keyof StoryInput | "cover", string>>;

const str = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max) : "";

const line = (v: unknown, max: number) => str(v, max * 2).replace(/\s+/g, " ").trim().slice(0, max);

/** Limpa o que veio do navegador: tipos, tamanhos e caracteres de controle. */
export function normalizeStoryInput(raw: unknown): StoryInput {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    title: line(r.title, STORY_LIMITS.title),
    body: str(r.body, STORY_LIMITS.body).replace(/\n{3,}/g, "\n\n").trim(),
    displayName: line(r.displayName, STORY_LIMITS.displayName),
    anonymous: r.anonymous === true,
    role: isStoryRole(r.role) ? r.role : "competidor",
    roleOther: line(r.roleOther, STORY_LIMITS.roleOther),
    team: line(r.team, STORY_LIMITS.team),
    modality: line(r.modality, STORY_LIMITS.modality),
    season: line(r.season, STORY_LIMITS.season),
    theme: isStoryTheme(r.theme) ? r.theme : "",
    coverAlt: line(r.coverAlt, STORY_LIMITS.coverAlt),
    isMinor: r.isMinor === true,
    guardianName: line(r.guardianName, STORY_LIMITS.guardianName),
    guardianEmail: line(r.guardianEmail, STORY_LIMITS.guardianEmail).toLowerCase(),
    consent: r.consent === true,
    thirdPartyAck: r.thirdPartyAck === true,
  };
}

export const countWords = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

/** Para salvar rascunho basta um título ou um começo de texto. */
export function validateDraft(input: StoryInput): StoryErrors {
  if (!input.title && !input.body) return { title: "Escreva um título ou comece a história para salvar." };
  return {};
}

/** Tudo o que precisa estar certo para enviar à análise. */
export function validateSubmission(input: StoryInput, opts: { hasCover: boolean }): StoryErrors {
  const e: StoryErrors = {};
  if (input.title.length < STORY_LIMITS.titleMin) e.title = "Dê um título à sua história (pelo menos 4 caracteres).";
  if (input.body.length < STORY_LIMITS.bodyMin)
    e.body = `Conte um pouco mais: o relato precisa ter pelo menos ${STORY_LIMITS.bodyMin} caracteres (agora tem ${input.body.length}).`;
  if (!input.anonymous && !input.displayName) e.displayName = "Escolha um nome público ou pseudônimo, ou marque publicação anônima.";
  if (input.role === "outro" && !input.roleOther) e.roleOther = "Conte qual é o seu papel na robótica.";
  if (!input.theme) e.theme = "Escolha o tema principal da história.";
  if (opts.hasCover && !input.coverAlt) e.coverAlt = "Descreva a imagem em poucas palavras (para quem usa leitor de tela).";
  if (input.isMinor) {
    if (!input.guardianName) e.guardianName = "Informe o nome do responsável.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.guardianEmail)) e.guardianEmail = "Informe o e-mail do responsável. É para lá que vai o pedido de autorização.";
  }
  if (!input.thirdPartyAck) e.thirdPartyAck = "Confirme que o relato não identifica outras pessoas sem autorização.";
  if (!input.consent) e.consent = "Para publicar, precisamos da sua autorização.";
  return e;
}

export const hasErrors = (e: StoryErrors) => Object.keys(e).length > 0;

/** Nome que aparece no site. Nunca usa o nome da conta. */
export function publicAuthor(story: { anonymous: boolean; displayName: string | null }) {
  return story.anonymous || !story.displayName ? "Anônimo" : story.displayName;
}

/* -------------------------------------------------------------------- slug */

export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** `titulo-da-historia-1a2b3c`: o sufixo vem do id, então nunca colide. */
export function storySlug(title: string, id: string) {
  const base = slugify(title) || "relato";
  return `${base}-${id.replace(/-/g, "").slice(0, 6)}`;
}

export const STORY_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,80}$/;

/** Tempo de leitura em minutos (mínimo 1). */
export const readingMinutes = (text: string) => Math.max(1, Math.round(countWords(text) / 200));
