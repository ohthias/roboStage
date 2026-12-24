/**
 * Pessoa que excluiu a conta.
 *
 * O conteúdo que ela criou dentro de uma equipe é da equipe e continua lá, mas
 * a autoria passa para este registro único em `users`: sem nome real, e-mail,
 * foto nem o id antigo. Como é uma linha de verdade, toda tela que já junta
 * com `users` mostra "Desconhecido" sem tratamento especial.
 *
 * O id nunca colide com o Clerk (que usa o prefixo `user_`) e ninguém entra com ele.
 */
export const DELETED_USER_ID = "deleted_user";
export const DELETED_USER_NAME = "Desconhecido";

export const isDeletedUser = (id: string | null | undefined) => id === DELETED_USER_ID;
