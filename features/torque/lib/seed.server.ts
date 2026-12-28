import "server-only";

/** Sem `TORQUE_SEED`, as palavras do dia e as da turma podem ser descobertas pelo código aberto. */
export const seed = () => process.env.TORQUE_SEED || "torque";
