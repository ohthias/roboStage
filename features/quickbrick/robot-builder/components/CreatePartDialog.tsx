"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { Box, Download, Trash2 } from "lucide-react";
import { IconButton, ToolButton, ToolDialog, ToolInput } from "@robostage/stageui";
import { ToolRange, ToolSelectBox, ToolSpinner } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import { newPart, withParts } from "@/features/quickbrick/shared/lib/robot-core/assembly";
import { partDef } from "@/features/quickbrick/shared/lib/robot-core/catalog";
import { CUSTOM_KINDS, customRef, readCustom, type CustomField } from "@/features/quickbrick/shared/lib/robot-core/custom";
import { deleteMyPart, listMyParts, saveMyPart, type MyPart } from "@/features/quickbrick/shared/lib/robot-core/library";
import { defaultRobot } from "@/features/quickbrick/shared/lib/robot-core/spec";
import { slugify } from "@/features/quickbrick/shared/lib/stage-core/raster";
import { facts } from "./PartsTray";

const RobotView3D = dynamic(() => import("./RobotView3D"), {
  ssr: false,
  loading: () => (
    <div className="grid size-full place-items-center">
      <ToolSpinner size="md" aria-label="Desenhando a peça" />
    </div>
  ),
});

/** Peça por medidas: vê em 3D, põe no robô, guarda e baixa para imprimir. */
export default function CreatePartDialog({ initial, onClose, onUse }: { initial: string | null; onClose: () => void; onUse: (ref: string, name: string) => void }) {
  const start = (initial && readCustom(initial)) || null;
  const [kindId, setKind] = useState(start?.kind.id ?? CUSTOM_KINDS[0].id);
  const [values, setValues] = useState<Record<string, number>>(start?.values ?? {});
  const [name, setName] = useState("");
  const [mine, setMine] = useState<MyPart[]>([]);
  const { addToast } = useToast();
  const ref = customRef(kindId, values);
  const part = readCustom(ref)!;
  const def = partDef(ref)!;
  const title = name.trim() || def.name;

  const refresh = () => void listMyParts().then(setMine, () => setMine([]));
  useEffect(refresh, []);

  async function files(kind: "stl" | "3mf") {
    const [{ printables }, print] = await Promise.all([import("@/features/quickbrick/shared/lib/stage3d/custom-parts"), import("@/features/quickbrick/shared/lib/stage3d/print-files")]);
    const items = printables(ref);
    const file = slugify(title, "peca");
    if (kind === "3mf") return download(await print.to3mf(items), `${file}.3mf`);
    // STL não tem lista de peças: um arquivo para cada
    for (const i of items) download(new Blob([print.toStl(i.solids)], { type: "model/stl" }), `${items.length > 1 ? `${file}-${slugify(i.name, "parte")}` : file}.stl`);
  }

  return (
    <ToolDialog
      open
      onClose={onClose}
      title={initial ? "Mudar as medidas" : "Criar peça"}
      description="A peça entra no robô com tamanho e peso, e o arquivo sai pronto para a impressora 3D."
      size="lg"
      footer={
        <>
          <ToolButton icon={<Download />} onClick={() => void files("stl")}>
            Baixar STL
          </ToolButton>
          <ToolButton icon={<Download />} onClick={() => void files("3mf")}>
            Baixar 3MF
          </ToolButton>
          <ToolButton variant="primary" icon={<Box />} onClick={() => onUse(ref, name.trim())}>
            {initial ? "Aplicar" : "Pôr no robô"}
          </ToolButton>
        </>
      }
    >
      <div className="grid gap-4 pb-2 md:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="h-64 overflow-hidden rounded-md border border-base-300 md:h-80">
            <Preview key={kindId} code={ref} />
          </div>
          <p className="text-sm text-base-content/70">{`${def.name}: ${facts(def)}.${def.note ? ` ${def.note}` : ""}`}</p>
          {mine.length > 0 && (
            <section>
              <h3 className="mb-1 text-sm font-bold">Peças guardadas neste navegador</h3>
              <ul className="flex flex-wrap gap-2">
                {mine.map((m) => (
                  <li key={m.id} className="flex items-center rounded-md border border-base-300 pl-2.5 text-sm">
                    <button
                      type="button"
                      className="py-1 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                      onClick={() => {
                        const c = readCustom(m.ref);
                        if (!c) return;
                        setKind(c.kind.id);
                        setValues(c.values);
                        setName(m.name);
                      }}
                    >
                      {m.name}
                    </button>
                    <IconButton size="xs" label={`Excluir ${m.name}`} icon={<Trash2 />} onClick={() => void deleteMyPart(m.id).then(refresh)} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <div className="flex flex-col gap-3">
          {!initial && (
            <label className="flex flex-col gap-1 text-sm">
              Tipo
              <ToolSelectBox
                className="h-9 w-full"
                value={kindId}
                onChange={(e) => {
                  setKind(e.target.value);
                  setValues({});
                }}
              >
                {CUSTOM_KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </ToolSelectBox>
            </label>
          )}
          <p className="text-xs leading-relaxed text-base-content/70">{part.kind.description}</p>
          {part.kind.fields.map((f) => (
            <Field key={f.key} f={f} value={part.values[f.key]} onChange={(v) => setValues({ ...part.values, [f.key]: v })} />
          ))}
          <div className="flex items-end gap-2 border-t border-base-300 pt-3">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
              Nome
              <ToolInput value={name} maxLength={60} placeholder={def.name} onChange={(e) => setName(e.target.value)} />
            </label>
            <ToolButton
              onClick={() =>
                void saveMyPart(title, ref).then(
                  () => {
                    refresh();
                    addToast(`“${title}” guardada em Minhas peças.`);
                  },
                  () => addToast("Não foi possível guardar neste navegador.", "error"),
                )
              }
            >
              Guardar
            </ToolButton>
          </div>
          <p className="text-xs leading-relaxed text-base-content/60">Imprima um furo de teste antes: cada impressora deixa uma folga diferente. As contas de peso são para PLA com miolo aberto.</p>
        </div>
      </div>
    </ToolDialog>
  );
}

/** a peça sozinha, num robô vazio; `code` é a referência com as medidas */
function Preview({ code }: { code: string }) {
  const robot = useMemo(() => {
    const { size, gripper } = partDef(code)!;
    return withParts(defaultRobot(), [newPart(code, { y: gripper ? -size[1] / 2 : 0, z: gripper ? Math.max(0, 46 - size[2] / 2) : 0 })]);
  }, [code]);
  return <RobotView3D robot={robot} selected={null} onSelect={() => {}} beams={false} onBeams={() => {}} plain />;
}

function Field({ f, value, onChange }: { f: CustomField; value: number; onChange: (v: number) => void }) {
  if (f.options)
    return (
      <label className="flex flex-col gap-1 text-sm">
        {f.label}
        <ToolSelectBox className="h-9 w-full" value={value} onChange={(e) => onChange(Number(e.target.value))}>
          {f.options.map((o, i) => (
            <option key={o} value={i + 1}>
              {o}
            </option>
          ))}
        </ToolSelectBox>
      </label>
    );
  const said = `${value.toLocaleString("pt-BR")}${f.unit ? ` ${f.unit}` : ""}`;
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="flex justify-between">
        {f.label} <b className="tabular-nums">{said}</b>
      </span>
      <ToolRange min={f.min} max={f.max} step={f.step ?? 1} value={value} aria-valuetext={said} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
