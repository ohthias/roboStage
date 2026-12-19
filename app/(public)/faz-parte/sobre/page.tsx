import type { Metadata } from "next";
import { AboutPage } from "@/features/emotions/components/AboutPage";

export const metadata: Metadata = {
  title: "Sobre o projeto · Faz Parte",
  description:
    "Por que o Faz Parte existe, o que ele é e o que não é, como os relatos são moderados e como sua privacidade é protegida.",
  alternates: { canonical: "/faz-parte/sobre" },
};

export default function Page() {
  return <AboutPage />;
}
