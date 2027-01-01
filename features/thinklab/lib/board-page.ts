/** Conteúdo (Lexical) de uma página nova com o quadro dentro e uma linha para escrever embaixo. */
export function boardPage(boardId: string, label: string): Record<string, unknown> {
  const paragraph = { type: "paragraph", version: 1, children: [], direction: null, format: "", indent: 0, textFormat: 0, textStyle: "" };
  return {
    root: {
      type: "root",
      version: 1,
      direction: null,
      format: "",
      indent: 0,
      children: [{ type: "stagebook-embed", version: 1, embedKind: "thinklab-board", refId: boardId, label, options: { thumbHeight: "lg" } }, paragraph],
    },
  };
}
