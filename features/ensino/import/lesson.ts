import { $convertFromMarkdownString, type Transformer } from "@lexical/markdown";
import { $createParagraphNode, $createTextNode, $getRoot, $isParagraphNode, createEditor } from "lexical";
import { EDITOR_NODES } from "@/features/stagebook/editor/editor-nodes";
import { MARKDOWN_SHORTCUTS } from "@/features/stagebook/editor/markdown-transformers";
import { $challengeLink } from "@/features/stagebook/editor/teaching-templates";
import { h } from "@/features/stagebook/editor/template-nodes";
import type { Activity } from "./parse-activities";

/** Atividade lida do arquivo → página do Engrena, com o link do desafio no começo. */
export function activityToEditorState(a: Activity): Record<string, unknown> {
  const editor = createEditor({
    namespace: "import",
    nodes: EDITOR_NODES,
    onError(error) {
      throw error;
    },
  });
  editor.update(
    () => {
      $convertFromMarkdownString(a.markdown, MARKDOWN_SHORTCUTS as Transformer[], undefined, true);
      const root = $getRoot();
      // As linhas em branco do arquivo viram parágrafos vazios: o espaçamento já é da página.
      for (const n of root.getChildren()) if ($isParagraphNode(n) && !n.getTextContent().trim()) n.remove();
      const top = a.challenges.map((c) => {
        const p = $createParagraphNode();
        p.append($challengeLink(c), $createTextNode(` (${c.level}): ${c.goal}`));
        return p;
      });
      if (top.length) root.splice(0, 0, [h("h2", top.length === 1 ? "Desafio" : "Desafios"), ...top]);
      root.append($createParagraphNode());
    },
    { discrete: true },
  );
  return editor.getEditorState().toJSON() as unknown as Record<string, unknown>;
}
