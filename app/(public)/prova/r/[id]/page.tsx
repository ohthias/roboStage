import type { Metadata } from "next";
import { InlineAlert } from "@robostage/stageui";
import { openExam } from "@/features/ensino/actions/answer";
import CodeEntry from "@/features/ensino/components/CodeEntry";
import ExamRunner from "@/features/ensino/components/ExamRunner";

export const metadata: Metadata = { title: "Prova", robots: { index: false, follow: false } };

/** Continuar ou ver o resultado: abre pela conta ou pelo código guardado neste aparelho. */
export default async function ProvaRetomar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await openExam({ id });
  if (r.ok) return <ExamRunner initial={r.data} entry={{ id }} />;
  return (
    <div className="mx-auto max-w-xl space-y-6 pt-8">
      <h1 className="stage-display text-4xl">Não achamos sua prova aqui</h1>
      <InlineAlert type="warning">{r.error}</InlineAlert>
      <CodeEntry />
    </div>
  );
}
