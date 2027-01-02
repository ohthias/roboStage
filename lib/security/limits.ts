import "server-only";

import { hit, visitorKey } from "@/features/quickscout/lib/server/rate-limit";
import { ValidationError } from "@/features/stagebook/lib/validation";
import { assertNotRestricted } from "@/features/trust/lib/account-state.server";
import type { MeasureScope } from "@/features/trust/lib/catalog";
import { sha256 } from "./secrets";

/**
 * Limites de uso.
 *
 * 1. Geral, por minuto, no `proxy.ts`: vale para tudo, inclusive ação nova.
 * 2. Por ação (`limitAction`), para o que custa caro: e-mail, arquivo, busca,
 *    criação em massa.
 *
 * A contagem usa `quickscout_rate_limits` e vale para todas as instâncias. Sem
 * banco, conta na memória: mais frouxo, nunca livre. As chaves são hashes; nem
 * o IP nem o id da pessoa ficam guardados, e a limpeza diária apaga tudo.
 */

/* ---------------------------------------------------------------------- geral */

export const GENERAL_PER_MINUTE = {
  /** POST, PUT, PATCH e DELETE de quem tem conta. */
  account: 300,
  /** O mesmo, sem login, por endereço. */
  visitor: 60,
  /**
   * Sem login, em páginas que uma turma inteira usa ao mesmo tempo na rede da
   * escola: 40 alunos marcando respostas saem pelo mesmo endereço.
   */
  classroom: 1200,
  read: 900,
  /**
   * Páginas que o Next busca sozinho para os links da tela (uns 20 por página
   * do painel). Junto com `read`, uma turma no mesmo endereço, ou alguém rápido
   * no painel, recebia "muitas ações" no lugar da página.
   */
  background: 6000,
} as const;

const CLASSROOM = ["/prova", "/torque", "/api/torque"];
/** Provam quem são por segredo ou assinatura e chegam em rajada. */
const MACHINES = ["/api/webhooks", "/api/cron", "/api/revalidate"];
const under = (path: string, list: readonly string[]) => list.some((p) => path === p || path.startsWith(`${p}/`));

export type Rule = { key: string; limit: number; shared: boolean };

/** Qual limite vale para a requisição. `null` = nenhum. Sem rede, para testar. */
export function ruleFor(req: { method: string; pathname: string; fetchDest?: string | null }, who: { userId: string | null; visitor: string }): Rule | null {
  if (under(req.pathname, MACHINES) || req.method === "OPTIONS") return null;
  const id = who.userId ? `u:${sha256(who.userId)}` : `v:${who.visitor}`;
  // Leitura é contada em cada instância: uma gravação no banco por página aberta custaria mais do que protege.
  if (req.method === "GET" || req.method === "HEAD") {
    // "empty" = pedido feito por script. Sem o cabeçalho (robô, navegador antigo) vale o limite menor.
    if (req.fetchDest === "empty" && !under(req.pathname, ["/api"])) return { key: `all:b:${id}`, limit: GENERAL_PER_MINUTE.background, shared: false };
    return { key: `all:r:${id}`, limit: GENERAL_PER_MINUTE.read, shared: false };
  }
  if (who.userId) return { key: `all:w:${id}`, limit: GENERAL_PER_MINUTE.account, shared: true };
  const room = under(req.pathname, CLASSROOM);
  return { key: `all:${room ? "c" : "w"}:${id}`, limit: room ? GENERAL_PER_MINUTE.classroom : GENERAL_PER_MINUTE.visitor, shared: true };
}

/** Resposta 429 quando passou do limite; `null` para seguir. */
export async function limitRequest(req: Request & { nextUrl?: { pathname: string } }, userId: string | null): Promise<Response | null> {
  const pathname = req.nextUrl?.pathname ?? new URL(req.url).pathname;
  const rule = ruleFor({ method: req.method, pathname, fetchDest: req.headers.get("sec-fetch-dest") }, { userId, visitor: visitorKey(req) });
  if (!rule) return null;
  const r = await hit(rule.key, rule.limit, 60, Date.now(), rule.shared);
  if (r.ok) return null;
  const headers = { "Retry-After": String(Math.max(1, r.retryAfterSec)), "Cache-Control": "no-store" };
  const error = "Muitas ações em pouco tempo. Espere um minuto e tente de novo.";
  return pathname.startsWith("/api/") || req.method !== "GET"
    ? Response.json({ error }, { status: 429, headers })
    : new Response(error, { status: 429, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
}

/* ------------------------------------------------------------------- por ação */

const HOUR = 3600;
/** [quantas vezes, em quantos segundos, mensagem] por pessoa. */
export const ACTION_LIMITS = {
  upload: [120, HOUR, "Muitos envios de arquivo na última hora. Tente de novo mais tarde."],
  createTeam: [10, 24 * HOUR, "Você já criou muitas equipes hoje. Tente de novo amanhã."],
  invite: [40, HOUR, "Muitos convites na última hora. Tente de novo mais tarde."],
  guardianEmail: [5, 24 * HOUR, "Muitos envios ao responsável hoje. Tente de novo amanhã."],
  comment: [60, 600, "Muitos comentários seguidos. Espere alguns minutos."],
  review: [30, HOUR, "Muitos pedidos de revisão na última hora. Tente de novo mais tarde."],
  search: [120, 60, "Muitas buscas seguidas. Espere um minuto."],
  bulkExport: [40, HOUR, "Muitas exportações na última hora. Tente de novo mais tarde."],
  transfer: [30, HOUR, "Muitas transferências na última hora. Tente de novo mais tarde."],
  createRoom: [20, 24 * HOUR, "Muitas salas criadas hoje. Tente de novo amanhã."],
  createExam: [60, HOUR, "Muitas provas criadas na última hora. Tente de novo mais tarde."],
  createQuestion: [300, HOUR, "Muitas questões criadas na última hora. Tente de novo mais tarde."],
  importFile: [30, HOUR, "Muitas importações na última hora. Tente de novo mais tarde."],
  publish: [60, HOUR, "Muitas publicações na última hora. Tente de novo mais tarde."],
  report: [20, HOUR, "Muitos envios na última hora. Se for urgente, escreva para robostage.dev@gmail.com."],
} as const satisfies Record<string, readonly [number, number, string]>;
export type LimitedAction = keyof typeof ACTION_LIMITS;

/** O que cada restrição de conta cobre (Termos, 33). Ação nova destes tipos já nasce coberta. */
const RESTRICTED_BY: Partial<Record<LimitedAction, MeasureScope>> = {
  upload: "upload",
  createTeam: "invite",
  invite: "invite",
  comment: "comment",
  review: "comment",
  publish: "publish",
};

/** Recusa com a mensagem do limite. Chame depois de saber quem é a pessoa e antes do trabalho caro. */
export async function limitAction(action: LimitedAction, userId: string): Promise<void> {
  const scope = RESTRICTED_BY[action];
  if (scope) await assertNotRestricted(userId, scope);
  const [limit, windowSec, message] = ACTION_LIMITS[action];
  if (!(await hit(`act:${action}:${sha256(userId)}`, limit, windowSec)).ok) throw new ValidationError(message);
}
