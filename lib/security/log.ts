/**
 * Resumo seguro de um erro para os registros do servidor.
 *
 * O erro do Drizzle traz a consulta e os PARÂMETROS na mensagem (e-mails, nomes,
 * textos), e o de conexão pode trazer o endereço do banco com a senha. Nos
 * registros entram só o tipo, o código e a causa, com endereços mascarados.
 */
const MASKS: readonly [RegExp, string][] = [
  [/\b(postgres(?:ql)?|https?|rediss?):\/\/[^\s/@]*:[^\s/@]*@/gi, "$1://***@"],
  [/\b(sk_(?:live|test)|whsec|re|npg)_[A-Za-z0-9_]{6,}/g, "$1_***"],
  [/\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]*/g, "***"],
  [/X-Amz-(Signature|Credential)=[^&\s]+/g, "X-Amz-$1=***"],
  [/[\w.+-]+@[\w-]+\.[\w.-]+/g, "***@***"],
];

export const maskSecrets = (text: string) => MASKS.reduce((out, [re, to]) => out.replace(re, to), text);

export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return typeof error;
  const cause = error.cause instanceof Error ? error.cause : null;
  // "Failed query: … params: …": a causa diz o motivo sem repetir os dados.
  const message = /^Failed query:/i.test(error.message) ? (cause?.message ?? "consulta recusada pelo banco") : error.message;
  const code = (error as { code?: unknown }).code ?? (cause as { code?: unknown } | null)?.code;
  return maskSecrets(`${error.name}${typeof code === "string" ? ` [${code}]` : ""}: ${message}`).slice(0, 500);
}
