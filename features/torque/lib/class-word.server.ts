import "server-only";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { classWordError, type Answer } from "./game";
import { seed } from "./seed.server";

/**
 * A palavra da turma viaja dentro do próprio link, cifrada (AES-256-GCM). Nada
 * é guardado no servidor, e quem recebe o link não consegue ler a resposta.
 */
const IV = 12;
const TAG = 16;
const MAX_CODE = 450;

let key: Buffer | null = null;
const secret = () => (key ??= scryptSync(seed(), "torque:turma", 32));

export function sealWord({ word, definition }: Answer): string {
  const iv = randomBytes(IV);
  const cipher = createCipheriv("aes-256-gcm", secret(), iv);
  const body = Buffer.concat([cipher.update(`${word}\n${definition}`, "utf8"), cipher.final()]);
  return Buffer.concat([iv, body, cipher.getAuthTag()]).toString("base64url");
}

/** `null` se o código foi alterado, cortado ou não é nosso. */
export function openWord(code: unknown): Answer | null {
  if (typeof code !== "string" || code.length > MAX_CODE || !/^[\w-]+$/.test(code)) return null;
  const raw = Buffer.from(code, "base64url");
  if (raw.length <= IV + TAG) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", secret(), raw.subarray(0, IV), { authTagLength: TAG });
    decipher.setAuthTag(raw.subarray(-TAG));
    const text = Buffer.concat([decipher.update(raw.subarray(IV, -TAG)), decipher.final()]).toString("utf8");
    const [word, definition = ""] = text.split("\n");
    return classWordError(word, definition) ? null : { word, definition };
  } catch {
    return null;
  }
}
