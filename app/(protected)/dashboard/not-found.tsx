import type { Metadata } from "next";
import { DashboardNotFoundView } from "@/components/layout/NotFoundView";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function DashboardNotFound() {
  return <DashboardNotFoundView />;
}
