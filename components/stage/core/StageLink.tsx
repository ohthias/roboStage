"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { useLowPower } from "./Perf";

/**
 * `next/link` que não pré-carrega no modo leve.
 *
 * Por padrão o Next baixa e decodifica o payload de cada link que entra na
 * tela. Numa página longa (home, hubs das ligas, rodapé) isso vira dezenas de
 * fetch + decode durante a rolagem: medido com CPU 6× mais lenta, era a maior
 * fonte de tarefas longas da home. No modo leve (aparelho fraco, economia de
 * dados, rede 2g) o link só busca a página no clique. Fora dele, nada muda.
 */
export default function StageLink({ prefetch, ...props }: ComponentProps<typeof NextLink>) {
  const lite = useLowPower();
  return <NextLink {...props} prefetch={lite ? false : prefetch} />;
}

export { StageLink };
