import { ToolHeader } from "@/components/kit/ToolPage";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { PageShell, ToolEmpty } from "@robostage/stageui";
import { ToolTag, toolButton } from "@/components/kit";
import CodeEntry from "@/features/ensino/components/CodeEntry";
import { when } from "@/features/ensino/components/ui";
import { myExams, type MyExam } from "@/features/ensino/lib/answer.server";

export const metadata = { title: "Minhas provas" };

export default async function MyExamsPage() {
  const exams = await myExams();
  const now = exams.filter((e) => e.state === "andamento" || (e.state === "nova" && e.phase !== "encerrada"));
  const past = exams.filter((e) => !now.includes(e));
  const row = (e: MyExam) => (
    <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0 flex-1 basis-52">
        <p className="truncate font-semibold">{e.title}</p>
        <p className="text-sm text-base-content/65">
          {e.kind === "simulado" ? "Simulado" : "Prova"} de {e.by}
          {e.phase === "agendada" ? `, abre ${when(e.opensAt)}` : e.phase === "aberta" && e.closesAt ? `, encerra ${when(e.closesAt)}` : e.submittedAt ? `, entregue ${when(e.submittedAt)}` : ""}
        </p>
      </div>
      {e.state === "entregue" && <ToolTag tone={e.score === null ? "outline" : "success"}>{e.score === null ? "Entregue" : `${e.score}%`}</ToolTag>}
      {e.state === "perdida" ? (
        <ToolTag tone="paper">Não respondida</ToolTag>
      ) : (
        <Link href={`/dashboard/minhas-provas/${e.id}`} className={toolButton({ variant: e.state === "entregue" || e.phase === "agendada" ? "outline" : "primary" })}>
          {e.state === "andamento" ? "Continuar" : e.state === "entregue" ? "Ver" : e.phase === "agendada" ? "Detalhes" : "Responder"}
        </Link>
      )}
    </li>
  );
  return (
    <PageShell>
      <ToolHeader
        title="Minhas provas"
        description="As provas da sua equipe aparecem aqui sozinhas. Para uma prova de professor, use o código."
      />
      <CodeEntry />
      {!exams.length ? (
        <ToolEmpty icon={<GraduationCap />} title="Nenhuma prova por aqui" description="Enquanto isso, dá para treinar com o banco aberto." action={<Link href="/obr/teorica/testes" className={toolButton()}>Testes da OBR Teórica</Link>} />
      ) : (
        <>
          {now.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold">Para responder</h2>
              <ul className="divide-y divide-base-300 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100">{now.map(row)}</ul>
            </section>
          )}
          {past.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold">Já passaram</h2>
              <ul className="divide-y divide-base-300 rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100">{past.map(row)}</ul>
            </section>
          )}
        </>
      )}
    </PageShell>
  );
}
