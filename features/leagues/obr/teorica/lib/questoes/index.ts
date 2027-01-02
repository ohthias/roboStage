import type { Dificuldade, Questao } from "../teorica-questoes";
import type { NivelId } from "../teorica";
import { N0 } from "./n0";
import { N1 } from "./n1";
import { N2 } from "./n2";
import { N3 } from "./n3";
import { N4 } from "./n4";
import { N5 } from "./n5";

/** O nível sai do arquivo; o resto é igual ao de `Questao`. */
export type NovaQuestao = Omit<Questao, "nivel">;
export type { Dificuldade };

const doNivel = (nivel: NivelId, lista: NovaQuestao[]): Questao[] => lista.map((q) => ({ ...q, nivel }));

export const NOVAS: Questao[] = [...doNivel(0, N0), ...doNivel(1, N1), ...doNivel(2, N2), ...doNivel(3, N3), ...doNivel(4, N4), ...doNivel(5, N5)];
