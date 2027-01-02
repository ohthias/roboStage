"use client";

import { useMemo, useState } from "react";
import { Download, FileArchive, Files, LayoutGrid, Box } from "lucide-react";
import { InlineAlert, Segmented, ToolButton, ToolDialog } from "@robostage/stageui";
import type { ProjectValidation } from "@/features/quickbrick/gear-simulator/lib/graph";
import { BORE_LABEL } from "@/features/quickbrick/gear-simulator/lib/bore";
import { RESOLUTION } from "@/features/quickbrick/gear-simulator/lib/geometry";
import { fmt, gearDimensions } from "@/features/quickbrick/gear-simulator/lib/math";
import { gearFileName, gearToStl, layoutPlate, plateToStl, slug } from "@/features/quickbrick/gear-simulator/lib/stl";
import type { GearProject, MeshResolution } from "@/features/quickbrick/gear-simulator/types";
import { NumberField } from "./fields";
import { ToolSpinner } from "@/components/kit";

function download(data: BlobPart, name: string, type = "model/stl") {
  const blob = new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function ExportDialog({
  open,
  onClose,
  project,
  validation,
  selectedId,
  update,
  notify,
}: {
  open: boolean;
  onClose: () => void;
  project: GearProject;
  validation: ProjectValidation;
  selectedId: string | null;
  update: (fn: (p: GearProject) => GearProject, coalesce?: string) => void;
  notify: (msg: string, type?: "success" | "error" | "info") => void;
}) {
  const [busy, setBusy] = useState(false);
  const fab = project.fabrication;
  const exportable = useMemo(() => project.gears.filter((g) => !validation.invalidGears.has(g.id)), [project.gears, validation.invalidGears]);
  const blocked = project.gears.filter((g) => validation.invalidGears.has(g.id));
  const selected = project.gears.find((g) => g.id === selectedId) ?? null;
  const layout = useMemo(() => layoutPlate(exportable, fab), [exportable, fab]);
  const setFab = (patch: Partial<GearProject["fabrication"]>, key: string) => update((p) => ({ ...p, fabrication: { ...p.fabrication, ...patch } }), `fab:${key}`);

  const run = async (fn: () => Promise<void> | void) => {
    setBusy(true);
    try {
      await new Promise((r) => setTimeout(r, 10));
      await fn();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Falha ao exportar.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ToolDialog
      open={open}
      onClose={onClose}
      size="lg"
      title="Exportar para impressão 3D"
      description="Arquivos STL binários em milímetros, gerados no seu navegador. Cada peça sai apoiada no plano (z = 0) com o furo vazado."
      footer={<ToolButton onClick={onClose}>Fechar</ToolButton>}
    >
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-[12px] font-semibold text-base-content/70">Resolução geométrica</p>
            <Segmented<MeshResolution>
              label="Resolução"
              value={fab.resolution}
              onChange={(v) => setFab({ resolution: v }, "res")}
              options={(Object.keys(RESOLUTION) as MeshResolution[]).map((r) => ({ value: r, label: RESOLUTION[r].label }))}
            />
            <p className="mt-1 text-[11px] text-base-content/50">{RESOLUTION[fab.resolution].flank} pontos por flanco evolvente.</p>
          </div>
          <div>
            <NumberField label="Folga do furo" value={fab.boreClearance} min={0} max={2} step={0.05} suffix="mm" onCommit={(v) => setFab({ boreClearance: v }, "bore")} hint="Somada à medida do eixo" />
            <p className="text-[11px] text-base-content/50">A folga entre dentes é ajustada em cada engrenagem.</p>
          </div>
        </div>

        {blocked.length > 0 && (
          <InlineAlert type="error" title="Peças com geometria inválida não são exportadas">
            <span className="text-[12px]">{blocked.map((g) => g.name).join(", ")}. Corrija os erros no painel de propriedades.</span>
          </InlineAlert>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          <ToolButton
            size="md"
            icon={<Box />}
            disabled={busy || !selected || validation.invalidGears.has(selected.id)}
            onClick={() =>
              run(() => {
                download(gearToStl(selected!, fab), gearFileName(selected!));
                notify(`${selected!.name} exportada.`, "success");
              })
            }
          >
            {selected ? `Selecionada (${selected.name})` : "Selecione uma engrenagem"}
          </ToolButton>
          <ToolButton
            size="md"
            icon={<Files />}
            disabled={busy || !exportable.length}
            onClick={() =>
              run(async () => {
                for (const g of exportable) {
                  download(gearToStl(g, fab), gearFileName(g));
                  await new Promise((r) => setTimeout(r, 350));
                }
                notify(`${exportable.length} arquivo(s) exportado(s). Se o navegador bloquear vários downloads, use o ZIP.`, "success");
              })
            }
          >
            Todas, arquivos separados
          </ToolButton>
          <ToolButton
            size="md"
            icon={<FileArchive />}
            disabled={busy || !exportable.length}
            onClick={() =>
              run(async () => {
                const { default: JSZip } = await import("jszip");
                const zip = new JSZip();
                const names = new Set<string>();
                for (const g of exportable) {
                  let name = gearFileName(g);
                  for (let i = 2; names.has(name); i++) name = gearFileName(g).replace(/\.stl$/, `-${i}.stl`);
                  names.add(name);
                  zip.file(name, gearToStl(g, fab));
                }
                zip.file("LEIA-ME.txt", readme(project));
                const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
                download(blob, `${slug(project.name)}-engrenagens.zip`, "application/zip");
                notify("ZIP exportado.", "success");
              })
            }
          >
            Todas em um ZIP
          </ToolButton>
          <ToolButton
            size="md"
            variant="primary"
            icon={<LayoutGrid />}
            disabled={busy || !exportable.length}
            onClick={() =>
              run(() => {
                const { stl } = plateToStl(exportable, fab);
                download(stl, `${slug(project.name)}-mesa.stl`);
                notify("Mesa exportada em um único STL.", "success");
              })
            }
          >
            Conjunto arranjado na mesa
          </ToolButton>
        </div>

        {exportable.length > 0 && (
          <div>
            <p className="mb-1 text-[12px] font-semibold text-base-content/70">
              Arranjo na mesa {fmt(fab.bedWidth, 0)} × {fmt(fab.bedDepth, 0)} mm — ocupa {fmt(layout.width, 0)} × {fmt(layout.depth, 0)} mm
            </p>
            <svg viewBox={`0 0 ${Math.max(fab.bedWidth, layout.width)} ${Math.max(fab.bedDepth, layout.depth)}`} className="h-48 w-full rounded-md border border-base-300 bg-base-200/50" role="img" aria-label="Prévia do arranjo das peças na mesa de impressão">
              <rect x={0} y={0} width={fab.bedWidth} height={fab.bedDepth} fill="none" stroke="currentColor" strokeOpacity={0.4} strokeDasharray="4 3" />
              {layout.items.map((it) => {
                const g = exportable.find((x) => x.id === it.id)!;
                return (
                  <g key={it.id} transform={`translate(${it.x} ${Math.max(fab.bedDepth, layout.depth) - it.y})`}>
                    <circle r={it.radius} fill={g.color} fillOpacity={0.35} stroke={g.color} />
                    <text textAnchor="middle" dominantBaseline="middle" fontSize={Math.max(4, Math.min(10, it.radius / 2))} fill="currentColor">
                      {g.teeth}z
                    </text>
                  </g>
                );
              })}
            </svg>
            {!layout.fits && <p className="mt-1 text-[11px] text-warning">As peças não cabem na mesa configurada; o arquivo é gerado mesmo assim. Aumente a mesa ou exporte em partes.</p>}
          </div>
        )}

        <InlineAlert type="info">
          <span className="text-[12px]">A resistência e a precisão das peças dependem do material, do processo de fabricação e da calibração da impressora. Imprima um par de teste antes de montar o conjunto.</span>
        </InlineAlert>
        {busy && (
          <p className="flex items-center gap-2 text-[12px] text-base-content/60">
            <ToolSpinner size="xs" /> Gerando arquivos…
          </p>
        )}
        <p className="flex items-center gap-1 text-[11px] text-base-content/45">
          <Download size={11} /> Sem limite de exportações e sem envio para servidores.
        </p>
      </div>
    </ToolDialog>
  );
}

function readme(p: GearProject) {
  const lines = [`Projeto: ${p.name}`, `Gerado pelo Simulador de Engrenagens — RoboStage / QuickBrick Studio`, "", "Unidades: milímetros. STL binário, peças apoiadas em z = 0.", `Folga do furo: ${p.fabrication.boreClearance} mm · Resolução: ${RESOLUTION[p.fabrication.resolution].label}`, ""];
  for (const g of p.gears) {
    const m = gearDimensions(g).module;
    const furo = g.bore.shape === "none" ? "sem furo" : `furo ${BORE_LABEL[g.bore.shape].toLowerCase()}${g.bore.shape === "custom" ? ` (${g.bore.points?.length ?? 0} pontos)` : ` ${g.bore.size} mm`}${g.bore.rotation ? `, girado ${g.bore.rotation}°` : ""} (+${p.fabrication.boreClearance} de folga)`;
    lines.push(`- ${g.name}: ${g.teeth} dentes, módulo ${m}, α ${g.pressureAngle}°, espessura ${g.thickness} mm, ${furo}, folga entre dentes ${g.backlash} mm`);
  }
  lines.push("", "A resistência e a precisão dependem do material, do processo e da calibração da impressora.");
  return lines.join("\n");
}
