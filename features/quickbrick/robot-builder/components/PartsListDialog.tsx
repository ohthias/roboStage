"use client";

import { Download } from "lucide-react";
import { ToolButton, ToolDialog } from "@robostage/stageui";
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import { countParts } from "@/features/quickbrick/shared/lib/robot-core/bench";
import { screws } from "@/features/quickbrick/shared/lib/robot-core/engineering";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { slugify } from "@/features/quickbrick/shared/lib/stage-core/raster";
import { Thumb } from "./PartsTray";

const br = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const cell = (v: string | number) => `"${String(v).replaceAll('"', '""')}"`;

/** Tudo o que a equipe precisa separar para montar o robô. */
export default function PartsListDialog({ open, robot, onClose, onShow }: { open: boolean; robot: RobotSpec; onClose: () => void; onShow: (id: string) => void }) {
  const list = countParts(robot.parts);
  const fixings = screws(robot);
  const over = list.filter((x) => x.def.kit && x.n > x.def.kit);
  const spike = robot.parts.some((p) => p.ref === "spike-hub");
  const extra = spike ? list.filter((x) => !x.def.kit) : [];
  function csv() {
    const rows = [["Peça", "Número LEGO", "Quantidade", "Peso de cada (g)"], ...list.map(({ def, n }) => [def.name, def.design ?? "", n, br(def.mass)]), ...fixings.flatMap((s) => [[`Parafuso ${s.size} (estimado)`, "", s.screws, ""], ...(s.nuts ? [[`Porca ${s.size.split(" ")[0]} (estimada)`, "", s.nuts, ""]] : [])])];
    download(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }), `${slugify(robot.name, "robo")}-pecas.csv`);
  }
  return (
    <ToolDialog
      open={open}
      onClose={onClose}
      title="Lista de peças"
      description={`${robot.parts.length} ${robot.parts.length === 1 ? "peça" : "peças"}, ${Math.round(robot.mass)} g sem cabos e parafusos.`}
      size="md"
      footer={
        <ToolButton icon={<Download />} disabled={!list.length} onClick={csv}>
          Baixar planilha
        </ToolButton>
      }
    >
      {over.length > 0 && spike && <p className="mb-3 text-sm text-error">{`Passa do que vem em uma caixa do SPIKE Prime: ${over.map((x) => `${x.def.name} (${x.n} de ${x.def.kit})`).join(", ")}.`}</p>}
      {extra.length > 0 && <p className="mb-3 text-sm text-base-content/70">{`Não vem no conjunto 45678: ${extra.map((x) => x.def.name).join(", ")}.`}</p>}
      <ul className="pb-2">
        {list.map(({ def, n }) => (
          <li key={def.id} className="border-b border-base-300/70 last:border-0">
            <button type="button" className="flex w-full items-center gap-3 py-1.5 text-left hover:bg-base-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary" onClick={() => onShow(robot.parts.find((p) => p.ref === def.id)!.id)}>
              <Thumb id={def.id} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{def.name}</span>
                {def.design && <span className="block text-xs text-base-content/55">{`nº ${def.design}`}</span>}
              </span>
              <span className="pr-1 text-sm font-semibold tabular-nums">{n}×</span>
            </button>
          </li>
        ))}
      </ul>
      {fixings.length > 0 && (
        <p className="mb-3 text-sm leading-relaxed">
          <b>Parafusos, estimados: </b>
          {fixings.map((s) => `${s.screws} de ${s.size}${s.nuts ? ` com ${s.nuts} porcas` : ""}`).join("; ")}.
        </p>
      )}
      <p className="pb-2 text-xs leading-relaxed text-base-content/55">
        Medidas das fichas dos fabricantes; as de peças vendidas por várias marcas são aproximadas. Formas das peças LEGO: biblioteca LDraw.org, CC BY 2.0. LEGO®, SPIKE™ e MINDSTORMS® são marcas do LEGO Group, que não patrocina nem apoia este site.
      </p>
    </ToolDialog>
  );
}
