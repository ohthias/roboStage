"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";
import { useReducedMotion } from "@/components/stage/core/Motion";

/**
 * Faz o framer-motion seguir a mesma regra da Stage UI (sistema ou
 * Configurações › Preferências): com menos movimento, os deslocamentos somem
 * e fica só a troca de opacidade.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return <MotionConfig reducedMotion={reduce ? "always" : "never"}>{children}</MotionConfig>;
}
