"use client";

import { useMemo, useState } from "react";
import { Box, Download, Layers, Scissors } from "lucide-react";
import { InlineAlert, ToolButton, ToolDialog, ToolEmpty, ToolSwitch } from "@robostage/stageui";
import { ToolSelectBox } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { slugify } from "@/features/quickbrick/shared/lib/stage-core/raster";
import { svgPath, toDxf, toSvg } from "@/features/quickbrick/shared/lib/stage3d/cut-files";
import { cutSheets, pieceDxf, pieces3mf, pieceStl, pieceSvg, piecesZip, robotFile, robotPieces, sizeText, type OutFile, type Piece, type RobotFormat } from "@/features/quickbrick/shared/lib/stage3d/robot-files";

const SHEETS = [
  { w: 300, h: 200, label: "300 × 200 mm" },
  { w: 400, h: 300, label: "400 × 300 mm" },
  { w: 600, h: 400, label: "600 × 400 mm" },
  { w: 900, h: 600, label: "900 × 600 mm" },
];
const BEDS = [180, 220, 256, 300];
const WHOLE: { format: RobotFormat; label: string; use: string }[] = [
  { format: "glb", label: "GLB", use: "com cores, para ver no computador, no Blender ou em slides" },
  { format: "obj", label: "OBJ", use: "com cores, para programas de modelagem" },
  { format: "stl", label: "STL", use: "só a forma, em mm" },
];
const save = (f: OutFile) => download(f.data, f.name);

/** Robô em 3D e as partes dele, uma a uma, para o laser e para a impressora. */
export default function ExportDialog({ robot, onClose }: { robot: RobotSpec; onClose: () => void }) {
  const pieces = useMemo(() => robotPieces(robot), [robot]);
  const [wires, setWires] = useState(true);
  const [marks, setMarks] = useState(true);
  const [sheet, setSheet] = useState(2);
  const [bed, setBed] = useState(220);
  const [busy, setBusy] = useState<string | null>(null);
  const { addToast } = useToast();
  const { w, h } = SHEETS[sheet];
  const plan = useMemo(() => cutSheets(pieces, w, h), [pieces, w, h]);
  const flat = pieces.filter((p) => p.flat);
  const wide = pieces.filter((p) => !fitsBed(p, bed));
  const name = slugify(robot.name, "robo");

  /** arquivo grande demora: trava os botões e avisa se falhar */
  const run = (key: string, make: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    // deixa a tela mostrar o aviso antes da conta pesada
    setTimeout(() => {
      make()
        .catch(() => addToast("Não foi possível gerar o arquivo. Tente de novo.", "error"))
        .finally(() => setBusy(null));
    }, 30);
  };

  return (
    <ToolDialog
      open
      onClose={onClose}
      title="Exportar o robô"
      description="O modelo 3D inteiro, ou cada parte pronta para o corte a laser e para a impressora 3D."
      size="lg"
      footer={
        <ToolButton variant="primary" icon={<Download />} disabled={!pieces.length || !!busy} onClick={() => run("zip", async () => download(await piecesZip(robot, pieces, { w, h }, { marks }), `${name}-partes.zip`))}>
          {busy === "zip" ? "Preparando…" : "Baixar todas as partes (.zip)"}
        </ToolButton>
      }
    >
      <div className="flex flex-col gap-6 pb-2">
        <section aria-labelledby="exportar-inteiro">
          <h3 id="exportar-inteiro" className="mb-2 flex items-center gap-2 font-bold">
            <Box className="size-4" aria-hidden /> Robô inteiro em 3D
          </h3>
          <ul className="divide-y divide-base-300 rounded-lg border border-base-300">
            {WHOLE.map((x) => (
              <li key={x.format} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <b>{x.label}</b>: {x.use}
                </span>
                <ToolButton size="sm" icon={<Download />} aria-label={`Baixar o robô em ${x.label}`} disabled={!!busy} onClick={() => run(x.format, async () => save(await robotFile(robot, x.format, wires)))}>
                  {busy === x.format ? "Preparando…" : "Baixar"}
                </ToolButton>
              </li>
            ))}
          </ul>
          {robot.wiring.length > 0 && <ToolSwitch label="Levar os fios" className="mt-2 gap-2" checked={wires} onChange={setWires} />}
        </section>

        <section aria-labelledby="exportar-partes">
          <h3 id="exportar-partes" className="mb-1 flex items-center gap-2 font-bold">
            <Scissors className="size-4" aria-hidden /> Bases e partes para fazer
          </h3>
          {pieces.length ? (
            <>
              <p className="mb-3 text-sm text-base-content/70">As chapas já saem com os furos das placas eletrônicas e dos espaçadores, na posição em que estão no robô.</p>
              <ul className="divide-y divide-base-300 rounded-lg border border-base-300">
                {pieces.map((p) => (
                  <li key={p.key} className="flex flex-wrap items-center gap-3 px-3 py-2">
                    <Outline piece={p} />
                    <span className="min-w-40 flex-1 text-sm">
                      <span className="block font-semibold">{`${p.n} × ${p.name}`}</span>
                      <span className="block text-xs text-base-content/65">{sizeText(p.size)}</span>
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                      {p.flat && (
                        <>
                          <ToolButton size="xs" aria-label={`Baixar ${p.name} em DXF`} onClick={() => save(pieceDxf(p, { marks }))}>
                            DXF
                          </ToolButton>
                          <ToolButton size="xs" aria-label={`Baixar ${p.name} em SVG`} onClick={() => save(pieceSvg(p, { marks }))}>
                            SVG
                          </ToolButton>
                        </>
                      )}
                      <ToolButton size="xs" aria-label={`Baixar ${p.name} em STL`} onClick={() => save(pieceStl(p))}>
                        STL
                      </ToolButton>
                      <ToolButton size="xs" aria-label={`Baixar ${p.name} em 3MF`} onClick={() => run(p.key, async () => download(await pieces3mf([p]), `${slugify(p.name, "peca")}.3mf`))}>
                        3MF
                      </ToolButton>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <ToolEmpty title="Nenhuma parte para cortar ou imprimir" description="As peças deste robô se compram prontas. Ponha uma chapa ou use “Criar peça” para fazer a sua." />
          )}
        </section>

        {flat.length > 0 && (
          <section aria-labelledby="exportar-folha">
            <h3 id="exportar-folha" className="mb-2 flex items-center gap-2 font-bold">
              <Layers className="size-4" aria-hidden /> Folha para o laser
            </h3>
            <div className="mb-3 flex flex-wrap items-end gap-x-4 gap-y-2">
              <label className="flex flex-col gap-1 text-sm">
                Tamanho da chapa
                <ToolSelectBox className="h-9 w-44" value={sheet} onChange={(e) => setSheet(Number(e.target.value))}>
                  {SHEETS.map((s, i) => (
                    <option key={s.label} value={i}>
                      {s.label}
                    </option>
                  ))}
                </ToolSelectBox>
              </label>
              <ToolSwitch label="Gravar o nome na peça" className="h-9 gap-2" checked={marks} onChange={setMarks} />
            </div>
            <ul className="flex flex-wrap gap-3">
              {plan.sheets.map((s, i) => (
                <li key={i} className="flex flex-col gap-1.5 rounded-lg border border-base-300 p-2">
                  <svg viewBox={`0 ${-h} ${w} ${h}`} className="h-36 rounded bg-white" style={{ aspectRatio: `${w} / ${h}` }} role="img" aria-label={`Folha ${i + 1}, com ${s.items.length} peças`}>
                    <path d={s.items.flatMap((d) => d.contours.map(svgPath)).join("")} fill="#2563eb22" stroke="#d3262b" strokeWidth={w / 400} fillRule="evenodd" />
                  </svg>
                  <span className="flex items-center justify-between gap-2 text-xs">
                    {`Folha ${i + 1}: chapa de ${s.t.toLocaleString("pt-BR")} mm`}
                    <span className="flex gap-1.5">
                      <ToolButton size="xs" aria-label={`Baixar a folha ${i + 1} em DXF`} onClick={() => download(new Blob([toDxf(s.items, { marks })], { type: "image/vnd.dxf" }), `${name}-folha-${i + 1}.dxf`)}>
                        DXF
                      </ToolButton>
                      <ToolButton size="xs" aria-label={`Baixar a folha ${i + 1} em SVG`} onClick={() => download(new Blob([toSvg(s.items, { marks }, { w, h })], { type: "image/svg+xml" }), `${name}-folha-${i + 1}.svg`)}>
                        SVG
                      </ToolButton>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            {plan.tooBig.length > 0 && <InlineAlert type="warning">{`Não cabe nesta chapa: ${plan.tooBig.join(", ")}. Escolha uma maior.`}</InlineAlert>}
            <p className="mt-2 text-xs leading-relaxed text-base-content/65">Medidas em mm. Se o programa do laser perguntar a unidade do DXF, escolha milímetro. Vermelho corta e azul grava.</p>
          </section>
        )}

        {pieces.length > 0 && (
          <section aria-label="Impressora 3D" className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-sm">
              Mesa da impressora 3D
              <ToolSelectBox className="h-9 w-36" value={bed} onChange={(e) => setBed(Number(e.target.value))}>
                {BEDS.map((b) => (
                  <option key={b} value={b}>
                    {`${b} × ${b} mm`}
                  </option>
                ))}
              </ToolSelectBox>
            </label>
            {wide.length > 0 && <InlineAlert type="warning">{`Não cabe na mesa: ${wide.map((p) => p.name).join(", ")}. Corte a laser ou divida no fatiador.`}</InlineAlert>}
          </section>
        )}
      </div>
    </ToolDialog>
  );
}

/** cabe reta ou na diagonal da mesa */
function fitsBed({ size: [w, l] }: Piece, bed: number) {
  if (Math.max(w, l) <= bed) return true;
  return (w + l) / Math.SQRT2 <= bed;
}

function Outline({ piece }: { piece: Piece }) {
  if (!piece.flat) return <Box className="size-12 shrink-0 rounded bg-base-200 p-2.5 text-base-content/60" aria-hidden />;
  const { box, contours } = piece.flat.drawing;
  const pad = Math.max(box.w, box.h) * 0.04;
  return (
    <svg viewBox={`${box.x - pad} ${-box.y - box.h - pad} ${box.w + 2 * pad} ${box.h + 2 * pad}`} className="size-12 shrink-0 rounded bg-white p-0.5" aria-hidden>
      <path d={contours.map(svgPath).join("")} fill="#2563eb" fillRule="evenodd" />
    </svg>
  );
}
