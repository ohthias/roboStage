"use client";

import { useMemo } from "react";
import { Download, Printer } from "lucide-react";
import { ToolButton, ToolDialog } from "@robostage/stageui";
import { PrintSheet } from "@/components/kit/PrintSheet";
import { download } from "../lib/export";
import { materials } from "../lib/materials";
import type { Project } from "../lib/types";

const cell = (v: string) => `"${v.replaceAll('"', '""')}"`;

/** Folha de montagem: o que separar na oficina, com o mapa para seguir. */
export default function MaterialsDialog({ project, slug, map, onClose }: { project: Project; slug: string; /** desenho do percurso, pronto para imprimir */ map: string | null; onClose: () => void }) {
  const list = useMemo(() => materials(project), [project]);
  const csv = () => download(new Blob(["\ufeff" + [["Item", "Quantidade", "Detalhe"], ...list.map((m) => [m.name, m.amount, m.detail])].map((r) => r.map(cell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }), `${slug}-materiais.csv`);
  const table = (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs opacity-65">
          <th className="pb-1 pr-3 font-medium">Item</th>
          <th className="pb-1 pr-3 font-medium">Quanto</th>
          <th className="pb-1 font-medium">Detalhe</th>
        </tr>
      </thead>
      <tbody>
        {list.map((m) => (
          <tr key={m.id} className="border-t border-current/15 align-top">
            <th scope="row" className="py-1.5 pr-3 text-left font-semibold">
              {m.name}
            </th>
            <td className="whitespace-nowrap py-1.5 pr-3 tabular-nums">{m.amount}</td>
            <td className="py-1.5 opacity-75">{m.detail}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
  return (
    <ToolDialog
      open
      onClose={onClose}
      title="Folha de montagem"
      description="Tudo o que separar para montar esta arena, com medidas do manual."
      size="lg"
      footer={
        <>
          <ToolButton icon={<Download />} onClick={csv}>
            Baixar planilha
          </ToolButton>
          <ToolButton variant="primary" icon={<Printer />} onClick={() => window.print()}>
            Imprimir com o mapa
          </ToolButton>
        </>
      }
    >
      <div className="pb-2">{table}</div>
      <PrintSheet id="arena-folha-montagem">
        <h1 className="mb-2 border-b-2 border-black pb-1 text-xl font-black">{project.name}</h1>
        {/* O desenho é o SVG da tela, clonado. Os degradês ganham id próprio: os da tela somem na impressão. */}
        {map && <div className="[&>svg]:!block [&>svg]:!h-[105mm] [&>svg]:!w-auto [&>svg]:!max-w-full" dangerouslySetInnerHTML={{ __html: map.replace(/\b(rampGrad|silverBall|darkBall)\b/g, "print-$1") }} />}
        <div className="mt-3">{table}</div>
      </PrintSheet>
    </ToolDialog>
  );
}
