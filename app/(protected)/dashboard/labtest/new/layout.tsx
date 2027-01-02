import type { ReactNode } from "react";
import { unavailable } from "@/features/account/components/UnavailableArea";

/** A página é de navegador; o tipo de conta é conferido aqui e nas Server Actions. */
export default async function NewTestLayout({ children }: { children: ReactNode }) {
  return (await unavailable("labtest")) ?? children;
}
