import { getEmbedThinkLab } from "@/features/stagebook/documents/actions/embeds";
import { boardText } from "@/features/thinklab/lib/board";
import { boardSvg, portable } from "@/features/thinklab/lib/render";
import type { JsonNode } from "./export-document";

/** Ids dos quadros do ThinkLab que aparecem nas páginas. */
export function collectDrawingIds(states: unknown[]): string[] {
  const out = new Set<string>();
  const walk = (n: JsonNode) => {
    if (n.type === "stagebook-embed" && n.embedKind === "thinklab-board" && n.refId) out.add(n.refId);
    n.children?.forEach(walk);
  };
  for (const s of states) {
    const root = (s as { root?: JsonNode } | null)?.root;
    if (root) walk(root);
  }
  return [...out];
}

/** Os quadros desenhados, para irem dentro do HTML e do PDF. Quem não abrir sai só com o nome. */
export async function resolveDrawings(states: unknown[]): Promise<Record<string, string>> {
  const found = await Promise.all(
    collectDrawingIds(states).map(async (id) => {
      const data = await getEmbedThinkLab(id).catch(() => null);
      return data?.board.items.length ? ([id, portable(boardSvg(data.board, { padding: 16, title: data.name, desc: boardText(data.board, 1500) }).svg)] as const) : null;
    }),
  );
  return Object.fromEntries(found.filter((f) => f !== null));
}
