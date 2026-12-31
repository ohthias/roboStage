import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageShell } from "@robostage/stageui";
import { ToolHeader } from "@/components/kit/ToolPage";
import "@/features/ensino/components/class/slides.css";
import { fragmentCss } from "@/features/stagebook/editor/export-document";
import { unavailable } from "@/features/account/components/UnavailableArea";
import LessonBuilder from "@/features/ensino/components/LessonBuilder";
import { managesExams } from "@/features/ensino/lib/exams.server";
import { listTeachingDocs, listTrails } from "@/features/ensino/lib/lessons.server";
import { valuesOf } from "@/features/ensino/lib/organize";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";

export const metadata = { title: "Montar aula" };

export default async function BuildLessonPage() {
  const blocked = await unavailable("planning");
  if (blocked) return blocked;
  const scope = await resolveStagebookScope();
  // Na equipe, montar e organizar aula é de técnico e mentor.
  if (!managesExams(scope)) redirect("/dashboard/ensino/planos");
  const [docs, trails] = await Promise.all([listTeachingDocs(scope), listTrails(scope)]);
  return (
    <PageShell>
      <style>{fragmentCss(".aula")}</style>
      <div>
        <Link href="/dashboard/ensino/planos" className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium hover:underline">
          <ArrowLeft className="size-4" /> Planos e aulas
        </Link>
        <ToolHeader title="Montar aula" description="Junte momentos prontos, ajuste ao seu tempo e crie de uma vez o plano, que fica com você, e a aula, que vai para a turma." />
      </div>
      <LessonBuilder trails={trails} classes={valuesOf(docs, "className")} subjects={valuesOf(docs, "subject")} />
    </PageShell>
  );
}
