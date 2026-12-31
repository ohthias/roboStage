/** Rascunho da montagem → páginas do Engrena. Roda no navegador, com o Lexical carregado na hora. */
import type { LexicalNode } from "lexical";
import { $challengeLink } from "@/features/stagebook/editor/teaching-templates";
import { columns, h, list, p, table } from "@/features/stagebook/editor/template-nodes";
import { templateToEditorState } from "@/features/stagebook/editor/template-state";
import type { DocTemplate } from "@/features/stagebook/editor/templates";
import { formatDay } from "@/lib/day";
import { challengeOf, materialsOf, totalMinutes, type LessonDraft } from "./moments";

/** Linhas viram parágrafos; "- " seguidos viram uma lista de marcar. */
export function sheetNodes(sheet: string): LexicalNode[] {
  const out: LexicalNode[] = [];
  let items: string[] = [];
  const flush = () => {
    if (items.length) out.push(list("check", items));
    items = [];
  };
  for (const line of sheet.split("\n").map((l) => l.trim()).filter(Boolean)) {
    if (/^[-•*]\s+/.test(line)) items.push(line.replace(/^[-•*]\s+/, ""));
    else {
      flush();
      out.push(p(line));
    }
  }
  flush();
  return out;
}
const template = (build: () => LexicalNode[]): DocTemplate => ({ id: "montagem", title: "", description: "", emoji: "", accent: "blue", build }) as DocTemplate;

export function planState(d: LessonDraft) {
  const materials = materialsOf(d.moments);
  return templateToEditorState(
    template(() => [
      h("h2", "Objetivo"),
      p(d.goal || "Ao final, a turma deve conseguir…"),
      columns("1fr 1fr", [
        [h("h3", "Duração"), p(`${totalMinutes(d.moments)} minutos`)],
        [h("h3", "Turma"), p([d.className, d.level, d.date && formatDay(d.date, { day: "numeric", month: "long" })].filter(Boolean).join(", ") || "Ano e quantidade de alunos")],
      ]),
      ...(materials.length ? [h("h2", "Materiais"), list("check", materials)] : []),
      h("h2", "Etapas"),
      table([["Etapa", "Tempo", "O que o professor faz", "O que os alunos fazem"], ...d.moments.map((x) => [x.title, `${x.minutes} min`, x.teacher, x.students])]),
      h("h2", "Avaliação"),
      list("bullet", ["O que mostra que o objetivo foi alcançado"]),
      h("h2", "Depois da aula"),
      p("O que funcionou, o que mudar na próxima turma."),
    ]),
  );
}
/** O tempo fica no título: é dele que o modo apresentação tira o cronômetro de cada parte. */
export function lessonState(d: LessonDraft) {
  return templateToEditorState(
    template(() => [
      ...(d.goal ? [h("h2", "Nesta aula"), p(d.goal)] : []),
      ...d.moments.flatMap((x) => {
        const c = challengeOf(x);
        const link = p("");
        if (c) link.append($challengeLink(c), ...[p(`: ${c.goal}`)].flatMap((n) => n.getChildren()));
        return [h("h2", `${x.title} (${x.minutes} min)`), ...sheetNodes(x.sheet), ...(c ? [link] : [])];
      }),
    ]),
  );
}
