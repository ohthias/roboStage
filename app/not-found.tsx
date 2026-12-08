import type { Metadata } from "next";
import { NotFoundView } from "@/components/layout/NotFoundView";

export const metadata: Metadata = {
  title: "Página não encontrada",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <NotFoundView
      links={[
        { href: "/fll", label: "FLL" },
        { href: "/obr", label: "OBR" },
        { href: "/ftc", label: "FTC" },
      ]}
    />
  );
}
