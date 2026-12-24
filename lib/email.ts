import "server-only";

/**
 * Envio de e-mail transacional pelo Resend (API HTTP, sem dependência nova).
 *
 *   RESEND_API_KEY  chave com permissão só de envio
 *   EMAIL_FROM      remetente de um domínio verificado, ex.: "RoboStage <avisos@robostage.com.br>"
 *
 * Sem as duas, `isEmailConfigured()` é false e quem depende de e-mail precisa
 * recusar a ação com uma mensagem clara, nunca seguir sem o aviso.
 */
export const isEmailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export async function sendEmail(input: { to: string; subject: string; text: string }): Promise<void> {
  if (!isEmailConfigured()) throw new Error("Envio de e-mail não configurado (RESEND_API_KEY, EMAIL_FROM).");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    // Só texto: nada do que a pessoa escreveu vira HTML no e-mail.
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [input.to], subject: input.subject, text: input.text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`O provedor de e-mail recusou o envio (${res.status}).`);
}
