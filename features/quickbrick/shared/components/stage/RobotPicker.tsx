"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, RefreshCw } from "lucide-react";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox, toolButton } from "@/components/kit";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { listRobots, robotBuilderUrl, ROBOTS_CHANGED } from "@/features/quickbrick/shared/lib/robot-core/library";
import { ROBOT_TEMPLATES, robotTemplate } from "@/features/quickbrick/shared/lib/robot-core/templates";

/** robôs salvos neste navegador; atualiza ao voltar de outra aba */
export function useRobotLibrary() {
  const [robots, setRobots] = useState<RobotSpec[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => listRobots().then((r) => alive && setRobots(r)).catch(() => {});
    load();
    window.addEventListener("focus", load);
    window.addEventListener(ROBOTS_CHANGED, load);
    return () => {
      alive = false;
      window.removeEventListener("focus", load);
      window.removeEventListener(ROBOTS_CHANGED, load);
    };
  }, []);
  return robots;
}

/**
 * Escolha de um robô do Criador de Robôs. A ferramenta guarda uma cópia: se o
 * original mudar, o botão "Atualizar" aparece e a pessoa decide.
 */
export default function RobotPicker({
  value,
  onChange,
  emptyLabel = "Robô genérico",
  label = "Robô do Criador de Robôs",
}: {
  value: RobotSpec | null;
  onChange: (r: RobotSpec | null) => void;
  /** opção sem robô; `null` = a escolha é obrigatória */
  emptyLabel?: string | null;
  label?: string;
}) {
  const robots = useRobotLibrary();
  const own = value ? robots.find((r) => r.id === value.id) : undefined;
  const known = !value || !!own || ROBOT_TEMPLATES.some((t) => t.id === value.id);
  const newer = own && value && own.revision !== value.revision ? own : null;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-[10px] font-medium uppercase tracking-wide opacity-60">{label}</span>
        <ToolSelectBox
          className="h-7 w-full text-xs"
          aria-label={label}
          value={value?.id ?? ""}
          onChange={(e) => {
            const id = e.target.value;
            if (id === value?.id) return;
            onChange(id ? (robots.find((r) => r.id === id) ?? robotTemplate(id)) : null);
          }}
        >
          {emptyLabel !== null && <option value="">{emptyLabel}</option>}
          {!known && value && <option value={value.id}>{value.name} (guardado aqui)</option>}
          {robots.length > 0 && (
            <optgroup label="Meus robôs">
              {robots.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Modelos prontos">
            {ROBOT_TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </optgroup>
        </ToolSelectBox>
      </label>
      <div className="flex flex-wrap gap-1">
        {newer && (
          <ToolButton size="xs" variant="secondary" icon={<RefreshCw />} onClick={() => onChange(newer)} title="O robô mudou no Criador de Robôs depois que foi colocado aqui">
            Atualizar robô
          </ToolButton>
        )}
        <Link href={robotBuilderUrl(own?.id)} target="_blank" className={toolButton({ variant: "ghost", size: "xs" })}>
          <ExternalLink /> {own ? "Editar robô" : "Criar robô"}
        </Link>
      </div>
    </div>
  );
}
