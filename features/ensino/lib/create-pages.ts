/** Cria páginas do Engrena já preenchidas e marcadas como aula ou plano. Navegador. */
import { createDocument, renameDocument, updateDocumentContent, updateDocumentIcon } from "@/features/stagebook/documents/actions/documents";
import { unwrapAction } from "@/lib/action-result";
import { markTeachingDoc } from "../actions/lessons";
import { organizeLessons, pairLessons } from "../actions/organize";
import { totalMinutes, type LessonDraft } from "./moments";

export async function createTeachingPage(kind: "aula" | "plano", title: string, content: Record<string, unknown>, emoji = kind === "aula" ? "🎓" : "🧭"): Promise<string> {
  const doc = unwrapAction(await createDocument(null, null));
  // Uma de cada vez: cada ação confere o espaço e mexe na mesma página.
  unwrapAction<unknown>(await updateDocumentContent(doc.id, content));
  unwrapAction<unknown>(await renameDocument(doc.id, title));
  unwrapAction<unknown>(await updateDocumentIcon(doc.id, emoji));
  unwrapAction<unknown>(await markTeachingDoc(doc.id, kind));
  return doc.id;
}
/** O plano e a aula da montagem, ligados e já com turma, tema e data. */
export async function createFromDraft(d: LessonDraft, trailId: string | null): Promise<{ plan: string; lesson: string }> {
  const { lessonState, planState } = await import("./build-lesson");
  const title = d.title.trim() || "Aula sem título";
  const plan = await createTeachingPage("plano", `Plano: ${title}`, planState(d));
  const lesson = await createTeachingPage("aula", title, lessonState(d));
  const shelf = { className: d.className || null, subject: d.subject || null, scheduledOn: d.date || null, minutes: totalMinutes(d.moments) };
  unwrapAction<unknown>(await organizeLessons([plan], shelf));
  unwrapAction<unknown>(await organizeLessons([lesson], { ...shelf, trailId }));
  unwrapAction<unknown>(await pairLessons(plan, lesson));
  return { plan, lesson };
}
