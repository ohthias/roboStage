import type { Metadata } from "next";
import { InlineAlert } from "@robostage/stageui";
import { openExam } from "@/features/ensino/actions/answer";
import CodeEntry from "@/features/ensino/components/CodeEntry";
import ExamRunner from "@/features/ensino/components/ExamRunner";

export const metadata: Metadata = { title: "Prova", robots: { index: false, follow: false } };

export default async function ProvaPorCodigo({ params }: { params: Promise<{ codigo: string }> }) {
  const codigo = decodeURIComponent((await params).codigo).slice(0, 20);
  const r = await openExam({ code: codigo });
  if (r.ok) return <ExamRunner initial={r.data} entry={{ code: codigo }} code={codigo} />;
  return (
    <div className="mx-auto max-w-xl space-y-6 pt-8">
      <h1 className="stage-display text-4xl">Não achamos essa prova</h1>
      <InlineAlert type="warning">{r.error}</InlineAlert>
      <CodeEntry />
    </div>
  );
}
