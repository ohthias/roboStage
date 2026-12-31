/** Rascunho da montagem → páginas do Engrena. Roda no navegador, com o Lexical carregado na hora. */
import { $createTextNode, type LexicalNode } from "lexical";
import { $challengeLink } from "@/features/stagebook/editor/teaching-templates";
import { $setListMarker } from "@/features/stagebook/editor/list-markers";
import { $createCalloutNode } from "@/features/stagebook/editor/nodes/callout-node";
import { $buildCollapsible } from "@/features/stagebook/editor/nodes/collapsible-nodes";
import { code, columns, divider, h, list, p, quote, table } from "@/features/stagebook/editor/template-nodes";
import { templateToEditorState } from "@/features/stagebook/editor/template-state";
import type { DocTemplate } from "@/features/stagebook/editor/templates";
import { formatDay } from "@/lib/day";
import { challengeOf, materialsOf, totalMinutes, type LessonDraft } from "./moments";
import { ANSWER_LABEL, parseSheet, type SheetBlock } from "./sheet";
import type { SlideModel } from "./slide-models";

/** O texto da montagem em blocos do editor. A prévia usa `sheetJson`: os dois têm de sair iguais (há teste). */
export function sheetNodes(sheet: string): LexicalNode[] {
  return blockNodes(parseSheet(sheet));
}
function blockNodes(blocks: SheetBlock[]): LexicalNode[] {
  return blocks.map((b): LexicalNode => {
    switch (b.type) {
      case "text":
        return p(b.text);
      case "heading":
        return h("h3", b.text);
      case "quote":
        return quote(b.text);
      case "note":
        return $createCalloutNode("info").append($createTextNode(b.text));
      case "answer": {
        const box = $buildCollapsible("p", [$createTextNode(ANSWER_LABEL)], [p(b.text)]);
        box.setOpen(false);
        return box;
      }
      case "list": {
        const l = list(b.kind === "letter" ? "number" : b.kind, b.items);
        if (b.kind === "letter") $setListMarker(l, "upper-alpha");
        return l;
      }
      case "table":
        return table(b.rows);
      case "code":
        return code("text", b.text);
      case "columns":
        return columns(b.columns.map(() => "1fr").join(" "), b.columns.map(blockNodes));
      case "break":
        return divider();
    }
  });
}
/** Um modelo de slide, com o título que abre a parte. Usar dentro de editor.update(). */
export const $slideModelNodes = (m: SlideModel): LexicalNode[] => [h("h2", m.heading), ...sheetNodes(m.sheet)];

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
