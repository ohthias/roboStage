import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAuthenticatedUser } from "@/features/stagebook/lib/scope";
import { CaseDetail } from "@/features/trust/components/ReviewViews";
import { isTrustReviewer } from "@/features/trust/lib/access.server";
import { auditOpen, loadCaseForReview } from "@/features/trust/lib/review.server";

export const metadata: Metadata = { title: "Revisão", robots: { index: false } };
const UUID_RE = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export default async function ReviewCasePage({ params }: { params: Promise<{ id: string }> }) {
  const userId = await requireAuthenticatedUser();
  const { id } = await params;
  if (!UUID_RE.test(id) || !(await isTrustReviewer(userId))) notFound();
  const data = await loadCaseForReview(id);
  if (!data) notFound();
  // Registra antes de mostrar: sem o registro, a página não abre.
  await auditOpen(userId, `case:${id}`, data.row.subjectId);
  return <CaseDetail data={data} />;
}
