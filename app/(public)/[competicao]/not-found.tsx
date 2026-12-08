import type { Metadata } from "next";
import { NotFoundView } from "@/components/layout/NotFoundView";

export const metadata: Metadata = {
  title: "Página não encontrada",
  robots: { index: false, follow: true },
};

/**
 * 404 dentro de uma competição (página que não existe para esta liga ou
 * parâmetro inválido): fica entre a Navbar e o Footer do layout da competição.
 * not-found.tsx não recebe params; os atalhos levam às três ligas.
 */
export default function CompetitionNotFound() {
  return (
    <NotFoundView
      variant="inline"
      links={[
        { href: "/fll", label: "FLL" },
        { href: "/obr", label: "OBR" },
        { href: "/ftc", label: "FTC" },
      ]}
    />
  );
}
