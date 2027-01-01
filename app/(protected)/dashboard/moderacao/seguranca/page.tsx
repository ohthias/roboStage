import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAuthenticatedUser } from "@/features/stagebook/lib/scope";
import { ReviewQueue } from "@/features/trust/components/ReviewViews";
import { isTrustReviewer } from "@/features/trust/lib/access.server";
import { isReviewTab } from "@/features/trust/lib/review.server";

export const metadata: Metadata = { title: "Fila de revisão", robots: { index: false } };

export default async function TrustReviewPage({ searchParams }: { searchParams: Promise<{ fila?: string | string[] }> }) {
  // Fora da equipe de revisão a área nem existe: 404, sem revelar que há algo aqui.
  if (!(await isTrustReviewer(await requireAuthenticatedUser()))) notFound();
  const { fila } = await searchParams;
  return <ReviewQueue tab={isReviewTab(fila) ? fila : "denuncias"} />;
}
