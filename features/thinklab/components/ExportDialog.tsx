"use client";

import { useMemo, useState } from "react";
import { ClipboardCopy, Download, MousePointerClick } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { InlineAlert, Segmented, ToolButton, ToolDialog } from "@robostage/stageui/tool/Tool";
import { ToolSpinner } from "@/components/kit";
import { cn } from "@robostage/stageui/lib";
import type { Board, Item } from "../types";
import { useDrawTheme } from "../hooks/useDrawTheme";
import { boardPdf, boardPng, download, fileName, standaloneSvg } from "../lib/export";
import { boardSvg } from "../lib/render";
import { WIDE } from "./bits";

type Format = "png" | "svg" | "pdf";
type Ground = "light" | "dark" | "transparent";

const FORMATS: { value: Format; label: string }[] = [
  { value: "png", label: "PNG" },
  { value: "svg", label: "SVG" },
  { value: "pdf", label: "PDF" },
];

const ABOUT: Record<Format, string> = {
  png: "Para slides, documentos e redes sociais.",
  svg: "Desenho vetorial: aumenta sem perder qualidade e abre no Illustrator, Figma e Inkscape.",
  pdf: "Uma folha A4, pronta para imprimir.",
};

/** O que a pessoa já tinha marcado, para não se perder na ida à folha. */
type Choices = { format: Format; ground: Ground; scale: string };
let last: Choices = { format: "png", ground: "light", scale: "2" };
const remember = (c: Partial<Choices>) => void (last = { ...last, ...c });

/** Baixar ou copiar o quadro (ou só o que está selecionado). */
export function ExportDialog({ board, name, picked, onPick, onClose }: { board: Board; name: string; picked: Item[]; /** Volta à folha para escolher os itens. */ onPick: () => void; onClose: () => void }) {
  const theme = useDrawTheme();
  const { addToast } = useToast();
  const [format, setFormat] = useState<Format>(() => last.format);
  const [chosen, setGround] = useState<Ground>(() => last.ground);
  // PDF não tem fundo transparente.
  const ground: Ground = format === "pdf" && chosen === "transparent" ? "light" : chosen;
  const [scale, setScale] = useState(() => last.scale);
  const [part, setPart] = useState<"all" | "picked">(picked.length ? "picked" : "all");
  const [busy, setBusy] = useState<"file" | "copy" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const source = useMemo(() => ({ look: board.look, items: part === "picked" ? picked : board.items }), [board, part, picked]);
  const options = { theme: ground === "dark" ? ("dark" as const) : ("light" as const), background: ground === "transparent" ? ("transparent" as const) : ("paper" as const), title: name };
  const preview = useMemo(() => boardSvg(source, { theme: ground === "dark" ? "dark" : "light", background: ground === "transparent" ? "transparent" : "paper" }), [source, ground]);

  const run = async (kind: "file" | "copy", fn: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Não foi possível gerar o arquivo.");
    } finally {
      setBusy(null);
    }
  };
  const save = () =>
    run("file", async () => {
      if (format === "svg") download(new Blob([(await standaloneSvg(source, options)).svg], { type: "image/svg+xml" }), fileName(name, "svg"));
      else if (format === "pdf") download(await boardPdf(source, options), fileName(name, "pdf"));
      else download((await boardPng(source, options, Number(scale))).blob, fileName(name, "png"));
      addToast(`${format.toUpperCase()} baixado.`, "success");
      onClose();
    });
  const copy = () =>
    run("copy", async () => {
      if (typeof ClipboardItem === "undefined") throw new Error("Este navegador não copia imagens. Baixe o PNG.");
      // A promessa vai dentro do item: o Safari só aceita copiar no próprio clique.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": boardPng(source, options, 2).then((r) => r.blob) })]);
      addToast("Imagem copiada. Cole onde quiser.", "success");
    });

  return (
    <ToolDialog
      open
      onClose={() => !busy && onClose()}
      size="lg"
      title="Exportar"
      footer={
        <>
          <ToolButton icon={busy === "copy" ? <ToolSpinner size="xs" /> : <ClipboardCopy />} disabled={!!busy} onClick={() => void copy()}>
            Copiar imagem
          </ToolButton>
          <ToolButton variant="primary" icon={busy === "file" ? <ToolSpinner size="xs" /> : <Download />} disabled={!!busy} onClick={() => void save()}>
            Baixar {format.toUpperCase()}
          </ToolButton>
        </>
      }
    >
      <div className="grid gap-4 py-1 sm:grid-cols-[1fr_15rem]">
        <div className={cn("grid min-h-52 place-items-center overflow-hidden rounded-lg border border-base-300 p-2", ground === "transparent" ? "bg-[repeating-conic-gradient(#e4e0d8_0_25%,#fff_0_50%)] bg-[length:16px_16px]" : ground === "dark" ? "bg-[#1d1a17]" : "bg-[#fdfcf9]")}>
          <div key={`${part}-${ground}`} role="img" aria-label="Como o arquivo vai ficar" className="thinklab-in h-56 w-full sm:h-72 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: preview.svg }} />
        </div>
        <div className="space-y-4">
          <Choice label="Arquivo">
            <Segmented className={WIDE} label="Arquivo" options={FORMATS} value={format} onChange={(v) => (setFormat(v), remember({ format: v }))} />
            <p className="mt-1.5 text-xs leading-relaxed text-base-content/70">{ABOUT[format]}</p>
          </Choice>
          <Choice label="O que sai">
            {picked.length > 0 && (
              <Segmented
                className={WIDE}
                label="O que sai"
                options={[
                  { value: "picked", label: "Seleção" },
                  { value: "all", label: "Quadro todo" },
                ]}
                value={part}
                onChange={setPart}
              />
            )}
            <ToolButton size="xs" variant={picked.length ? "ghost" : undefined} icon={<MousePointerClick />} className={picked.length ? "mt-1" : "w-full"} disabled={!!busy} onClick={onPick}>
              {picked.length ? "Mudar a seleção" : "Escolher itens na folha"}
            </ToolButton>
          </Choice>
          <Choice label="Fundo">
            <Segmented
              className={WIDE}
              label="Fundo"
              options={[
                { value: "light", label: "Claro" },
                { value: "dark", label: "Escuro" },
                { value: "transparent", label: "Nenhum", disabled: format === "pdf", title: format === "pdf" ? "O PDF sempre tem fundo" : undefined },
              ]}
              value={ground}
              onChange={(v) => (setGround(v), remember({ ground: v }))}
            />
          </Choice>
          {format === "png" && (
            <Choice label="Tamanho">
              <Segmented
                className={WIDE}
                label="Tamanho"
                options={[
                  { value: "1", label: "Tela" },
                  { value: "2", label: "Slide" },
                  { value: "4", label: "Banner" },
                ]}
                value={scale}
                onChange={(v) => (setScale(v), remember({ scale: v }))}
              />
              <p className="mt-1.5 text-xs tabular-nums text-base-content/70">
                {preview.width * Number(scale)} × {preview.height * Number(scale)} px
              </p>
            </Choice>
          )}
          {ground === "light" && theme === "dark" && <p className="text-xs text-base-content/70">Você está no tema escuro; o arquivo sai no claro.</p>}
          {error && <InlineAlert type="error">{error}</InlineAlert>}
        </div>
      </div>
    </ToolDialog>
  );
}

const Choice = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <p className="mb-1 text-xs text-base-content/70">{label}</p>
    {children}
  </div>
);
