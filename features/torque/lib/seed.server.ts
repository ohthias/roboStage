import "server-only";
import { serverSalt } from "@/lib/security/secrets";

/**
 * Sem `TORQUE_SEED`, deriva de `CLERK_SECRET_KEY`. O valor fixo que havia aqui
 * está no código aberto: com ele dava para calcular as palavras de amanhã e
 * abrir as da turma.
 */
export const seed = () => serverSalt("torque", process.env.TORQUE_SEED);
