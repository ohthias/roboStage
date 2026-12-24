import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** Confere `Authorization: Bearer <segredo>` sem vazar informação pelo tempo de resposta. */
export function bearerMatches(req: Request, secret: string | undefined): boolean {
  if (!secret) return false;
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(secret).digest();
  return timingSafeEqual(a, b);
}

/**
 * Sal para códigos anônimos (ex.: IP do visitante). Usa a variável própria e,
 * na falta dela, deriva um de uma chave que já é secreta. Antes havia um valor
 * fixo no código, que é público: com ele dava para refazer o cálculo e
 * descobrir o IP. Sem nenhuma das duas, falha em produção.
 */
export function serverSalt(purpose: string, own: string | undefined): string {
  if (own) return own;
  const base = process.env.CLERK_SECRET_KEY;
  if (base) return createHmac("sha256", base).update(`robostage:${purpose}`).digest("hex");
  if (process.env.NODE_ENV === "production") throw new Error(`Segredo ausente para "${purpose}".`);
  return `dev:${purpose}`;
}

export const sha256 = (text: string) => createHash("sha256").update(text).digest("base64url");
