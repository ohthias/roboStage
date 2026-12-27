import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { PageHeader, PageShell, ToolEmpty } from "@robostage/stageui";
import { toolButton } from "@/components/kit";
import type { ExamKind } from "@/db/schema";
import { unavailable } from "@/features/account/components/UnavailableArea";
import { SIMULADOS } from "@/features/leagues/obr/teorica/lib/teorica-simulados";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { EXAM_MODELS } from "../lib/exam-models";
import { canCreateExams, listExams, managesExams } from "../lib/exams.server";
import ExamList from "./ExamList";

/** Técnico com a opção desligada, ou membro sem cargo, vê o motivo em vez de uma lista vazia. */
export function StaffOnly() {
  return (
    <PageShell>
      <ToolEmpty
        icon={<ShieldAlert />}
        title="Só técnicos e mentores montam provas da equipe"
        description="Para responder, abra Minhas provas. Para criar as suas, mude para o seu espaço pessoal."
        action={
          <Link href="/dashboard/minhas-provas" className={toolButton({ variant: "primary" })}>
            Minhas provas
          </Link>
        }
      />
    </PageShell>
  );
}

export async function ExamListPage({ kind, startOpen }: { kind: ExamKind; startOpen: boolean }) {
  const scope = await resolveStagebookScope();
  if (!managesExams(scope)) return <StaffOnly />;
  const [exams, canCreate] = await Promise.all([listExams(scope, kind), canCreateExams(scope)]);
  // Sem a criação e sem nada criado antes, a página explica como ligar.
  if (!canCreate && !exams.length) {
    const blocked = await unavailable("exams.create");
    if (blocked) return blocked;
  }
  const mock = kind === "simulado";
  return (
    <PageShell>
      <PageHeader
        kicker={scope.type === "team" ? "Ensino · equipe" : "Ensino · espaço pessoal"}
        title={mock ? "Simulados" : "Provas"}
        sticker={mock ? "sparkle" : "flower"}
        description={
          scope.type === "team"
            ? "Abra e a equipe inteira recebe, sem código. Só técnicos e mentores veem o resultado de cada pessoa."
            : "Monte, abra e passe o código para a turma. O aluno responde do celular, sem precisar de conta."
        }
      />
      <ExamList
        kind={kind}
        exams={exams}
        canCreate={canCreate}
        startOpen={startOpen}
        models={EXAM_MODELS.filter((m) => m.kind === kind).map(({ id, title, description }) => ({ id, title, description }))}
        mocks={mock ? SIMULADOS.map((s) => ({ id: s.id, title: s.titulo, level: s.nivel, questions: s.questoes.length })) : []}
      />
    </PageShell>
  );
}
