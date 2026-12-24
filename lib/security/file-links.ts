import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { serverSalt } from "./secrets";

/**
 * Links de arquivo sem nada do armazenamento.
 *
 * Uma URL pré-assinada do R2 mostra no navegador o id da conta, o id da chave
 * de acesso, o nome do bucket e o caminho do arquivo, e abre para qualquer um
 * que a receba. Aqui o navegador recebe `/api/arquivos/<código>`: o código é
 * cifrado (AES-256-GCM), vence e só funciona na sessão de quem pediu.
 */
export type FileGrant = { key: string; fileName: string | null };

type Payload = { k: string; n: string | null; u: string; e: number };

const secret = () => createHash("sha256").update(serverSalt("file-links", process.env.FILE_LINK_SECRET)).digest();

/** Chame só depois de conferir que a pessoa pode ver o arquivo. */
export async function createFileLink(key: string, opts: { expiresIn?: number; fileName?: string } = {}): Promise<string> {
  const { userId } = await auth();
  if (!userId) throw new Error("Link de arquivo pedido sem sessão.");
  const payload: Payload = { k: key, n: opts.fileName ?? null, u: userId, e: Date.now() + (opts.expiresIn ?? 3600) * 1000 };
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  return `/api/arquivos/${Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url")}`;
}

/** Null: código adulterado, vencido ou de outra pessoa. */
export function openFileToken(token: string, userId: string): FileGrant | null {
  if (!/^[\w-]{40,4096}$/.test(token)) return null;
  try {
    const raw = Buffer.from(token, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", secret(), raw.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(raw.subarray(12, 28));
    const p = JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8")) as Payload;
    return p.u === userId && p.e > Date.now() ? { key: p.k, fileName: p.n } : null;
  } catch {
    return null;
  }
}
