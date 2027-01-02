import { describe, expect, it } from "vitest";
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  createEditor,
  type LexicalEditor,
} from "lexical";
import { EDITOR_NODES } from "@/features/stagebook/editor/editor-nodes";
import {
  $createLayoutContainerNode,
  $createLayoutItemNode,
  $insertLayout,
  $isLayoutContainerNode,
  registerLayoutTransforms,
  type LayoutContainerNode,
  type LayoutItemNode,
} from "@/features/stagebook/editor/nodes/layout-nodes";
import { $createImageNode } from "@/features/stagebook/editor/nodes/image-node";
import {
  collectImageAssetIds,
  documentToHtml,
  documentToMarkdown,
  documentsToHtmlBook,
} from "@/features/stagebook/editor/export-document";
import { parseDocCover, sanitizeDocCover } from "@/features/stagebook/lib/doc-cover";

const makeEditor = (): LexicalEditor => {
  const editor = createEditor({
    namespace: "t",
    nodes: EDITOR_NODES,
    onError: (e) => {
      throw e;
    },
  });
  registerLayoutTransforms(editor);
  return editor;
};
const run = (editor: LexicalEditor, fn: () => void) => editor.update(fn, { discrete: true });
const ASSET = "33333333-3333-4333-8333-333333333333";

function twoColumns(editor: LexicalEditor) {
  let key = "";
  run(editor, () => {
    const root = $getRoot().clear();
    const p = $createParagraphNode();
    root.append(p);
    const c = $insertLayout(2, p);
    key = c.getKey();
    const [a, b] = c.getChildren<LayoutItemNode>();
    a.getFirstChildOrThrow<ReturnType<typeof $createParagraphNode>>().append($createTextNode("Esquerda"));
    b.getFirstChildOrThrow<ReturnType<typeof $createParagraphNode>>().append($createTextNode("Direita"));
  });
  return key;
}

const container = (editor: LexicalEditor) =>
  editor
    .getEditorState()
    .read(() => $getRoot().getChildren().find($isLayoutContainerNode) as LayoutContainerNode | undefined);

describe("colunas", () => {
  it("apagar todo o conteúdo de uma coluna não remove a coluna", () => {
    const editor = makeEditor();
    twoColumns(editor);
    run(editor, () => {
      const c = $getRoot().getChildren().find($isLayoutContainerNode)!;
      c.getChildren<LayoutItemNode>()[1]
        .getChildren()
        .forEach((n) => n.remove());
    });
    editor.getEditorState().read(() => {
      const c = $getRoot().getChildren().find($isLayoutContainerNode)!;
      const items = c.getChildren<LayoutItemNode>();
      expect(items).toHaveLength(2);
      expect(items[1].getChildrenSize()).toBe(1); // ganhou um parágrafo vazio
      expect(items[0].getTextContent()).toBe("Esquerda");
    });
  });

  it("conteúdo solto dentro da seção vai para uma coluna em vez de sumir", () => {
    const editor = makeEditor();
    twoColumns(editor);
    run(editor, () => {
      const c = $getRoot().getChildren().find($isLayoutContainerNode)!;
      const stray = $createParagraphNode().append($createTextNode("Colado"));
      c.getChildren()[0].insertAfter(stray); // entre as duas colunas
    });
    editor.getEditorState().read(() => {
      const c = $getRoot().getChildren().find($isLayoutContainerNode)!;
      expect(c.getChildren().every((n) => n.getType() === "layout-item")).toBe(true);
      expect(c.getTextContent()).toContain("Colado");
      expect(c.getChildren()).toHaveLength(2);
    });
  });

  it("seção com uma coluna só vira blocos normais, e sempre há um bloco depois", () => {
    const editor = makeEditor();
    twoColumns(editor);
    run(editor, () => {
      const c = $getRoot().getChildren().find($isLayoutContainerNode)!;
      c.getChildren<LayoutItemNode>()[1].remove();
    });
    expect(container(editor)).toBeUndefined();
    editor.getEditorState().read(() => expect($getRoot().getTextContent()).toContain("Esquerda"));

    const e2 = makeEditor();
    run(e2, () => {
      const c = $createLayoutContainerNode("1fr 1fr");
      c.append(
        $createLayoutItemNode().append($createParagraphNode()),
        $createLayoutItemNode().append($createParagraphNode()),
      );
      $getRoot().clear().append(c);
    });
    e2.getEditorState().read(() => {
      const c = $getRoot().getFirstChild();
      expect(c?.getType()).toBe("layout-container");
      expect(c?.getNextSibling()?.getType()).toBe("paragraph");
    });
  });

  it("a proporção acompanha o número de colunas", () => {
    const editor = makeEditor();
    twoColumns(editor);
    run(editor, () => {
      const c = $getRoot().getChildren().find($isLayoutContainerNode)!;
      c.append($createLayoutItemNode().append($createParagraphNode()));
    });
    editor.getEditorState().read(() => {
      expect($getRoot().getChildren().find($isLayoutContainerNode)!.getTemplateColumns()).toBe("1fr 1fr 1fr");
    });
  });
});

describe("imagens", () => {
  function withImages() {
    const editor = makeEditor();
    run(editor, () => {
      $getRoot()
        .clear()
        .append(
          $createImageNode({
            assetId: ASSET,
            caption: "Robô na mesa",
            options: { width: 50, align: "center" },
          }),
          $createImageNode({ src: "https://exemplo.com/foto.png", alt: "Foto" }),
          $createImageNode({ src: "javascript:alert(1)" }),
        );
    });
    return editor.getEditorState().toJSON();
  }

  it("guarda o id do Acervo e a URL externa; descarta links perigosos ao ler", () => {
    const state = withImages();
    const editor = makeEditor();
    editor.setEditorState(editor.parseEditorState(JSON.stringify(state)));
    const json = editor.getEditorState().toJSON() as unknown as {
      root: { children: { src: string | null; assetId: string | null }[] };
    };
    expect(json.root.children[0].assetId).toBe(ASSET);
    expect(json.root.children[1].src).toBe("https://exemplo.com/foto.png");
    expect(json.root.children[2].src).toBeNull();
    expect(collectImageAssetIds(state)).toEqual([ASSET]);
  });

  it("exporta em Markdown e HTML (com e sem a imagem resolvida)", () => {
    const state = withImages();
    const md = documentToMarkdown(state, { title: "T" }, {}, { [ASSET]: "imagens/x.png" });
    expect(md).toContain("![Robô na mesa](imagens/x.png)");
    expect(md).toContain("*Robô na mesa*");
    expect(md).toContain("![Foto](https://exemplo.com/foto.png)");
    const mdSem = documentToMarkdown(state, { title: "T" });
    expect(mdSem).toContain("Imagem do Acervo");
    const html = documentToHtml(state, { title: "T" }, { images: { [ASSET]: "data:image/png;base64,AAAA" } });
    expect(html).toContain('<figure class="sb-figure" style="width:50%');
    expect(html).toContain('src="data:image/png;base64,AAAA"');
    expect(html).toContain("<figcaption>Robô na mesa</figcaption>");
    expect(html).not.toContain("javascript:");
  });

  it("junta várias páginas num HTML com sumário e âncoras únicas", () => {
    const editor = makeEditor();
    run(editor, () => {
      $getRoot()
        .clear()
        .append($createParagraphNode().append($createTextNode("Corpo")));
    });
    const state = editor.getEditorState().toJSON();
    const html = documentsToHtmlBook(
      [
        { state, meta: { title: "Primeira" } },
        { state, meta: { title: "Segunda" }, depth: 1 },
      ],
      "Livro",
    );
    expect(html).toContain('<a href="#pagina-1">Primeira</a>');
    expect(html).toContain('id="pagina-2"');
    expect(html.match(/class="sb-page"/g)).toHaveLength(2);
  });
});

describe("capas", () => {
  it("aceita as novas capas e a imagem enviada (id do Acervo)", () => {
    expect(parseDocCover("img:circuito")).toEqual({ kind: "image", id: "circuito" });
    expect(parseDocCover(`asset:${ASSET}`)).toEqual({ kind: "asset", id: ASSET });
    expect(sanitizeDocCover("asset:nao-e-uuid")).toBeNull();
    expect(sanitizeDocCover("img:nao-existe")).toBeNull();
  });
});

describe("colunas: sair com as setas", () => {
  it("↑ no começo da 1ª coluna leva para um parágrafo novo acima da seção", async () => {
    const { registerLayoutKeyboard } = await import("@/features/stagebook/editor/plugins/layout-plugin");
    const { KEY_ARROW_UP_COMMAND } = await import("lexical");
    const editor = makeEditor();
    registerLayoutKeyboard(editor);
    editor.update(
      () => {
        const root = $getRoot();
        root.clear();
        const container = $createLayoutContainerNode("1fr 1fr");
        const a = $createLayoutItemNode();
        const p = $createParagraphNode();
        p.append($createTextNode("coluna"));
        a.append(p);
        const b = $createLayoutItemNode();
        b.append($createParagraphNode());
        container.append(a, b);
        root.append(container);
        p.selectStart();
      },
      { discrete: true },
    );
    let handled = false;
    editor.update(
      () => {
        handled = editor.dispatchCommand(KEY_ARROW_UP_COMMAND, {
          preventDefault() {},
        } as unknown as KeyboardEvent);
      },
      { discrete: true },
    );
    expect(handled).toBe(true);
    editor.getEditorState().read(() => {
      const first = $getRoot().getFirstChild();
      expect(first?.getType()).toBe("paragraph");
      const sel = $getSelection();
      expect($isRangeSelection(sel) && sel.anchor.getNode().getTopLevelElement()?.is(first)).toBe(true);
    });
  });
});
