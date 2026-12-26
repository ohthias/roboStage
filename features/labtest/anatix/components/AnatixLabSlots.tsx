"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Cpu, Plug, Plus, Radio, Trash2 } from "lucide-react";
import { IconButton, PlainCard, ToolBadge, ToolButton, ToolDialog } from "@robostage/stageui/tool/Tool";
import { riseDelay } from "@/features/labtest/components/shared";
import { deleteAnatixLab } from "@/features/labtest/anatix/actions";
import { fmtDate } from "@/features/labtest/components/shared";
import type { AnatixLabRecord, AnatixTransport } from "@/features/labtest/anatix/types";
import { AnatixLabForm } from "./AnatixLabForm";

import { unwrapAction } from "@/lib/action-result";
import { ToolSpinner } from "@/components/kit";
const VIEW_LABEL = { custom: "Meu painel", charts: "Gráficos", maps: "Mapas", tables: "Tabelas" } as const;

function LabCard({ lab, index }: { lab: AnatixLabRecord; index: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function remove() {
    startTransition(async () => {
      try {
        unwrapAction(await deleteAnatixLab(lab.id));
        setConfirm(false);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível excluir.");
      }
    });
  }

  const views = (Object.keys(VIEW_LABEL) as (keyof typeof VIEW_LABEL)[]).filter((k) => lab.config.views[k]);
  const pybricks = lab.config.transport === "pybricks";

  return (
    <div className="h-full motion-safe:animate-rise" style={riseDelay(index)}>
      <PlainCard
        className="flex h-full flex-col focus-within:ring-2 focus-within:ring-primary/30 [&>div:last-child]:flex [&>div:last-child]:flex-1 [&>div:last-child]:flex-col"
        media={
          <div className="relative flex h-20 items-center gap-3 bg-secondary/[0.07] px-3">
            <span className="grid size-10 place-items-center rounded-tl-lg rounded-br-lg bg-secondary text-secondary-content">
              <Radio className="size-5" />
            </span>
            <span className="flex flex-col gap-1">
              <ToolBadge tone={pybricks ? "accent" : "secondary"}>
                {pybricks ? "LEGO · Pybricks" : "Serial · USB"}
              </ToolBadge>
              <span className="font-mono text-[10px] text-base-content/50">
                {pybricks ? "Bluetooth ou cabo USB" : `${lab.config.baudRate.toLocaleString("pt-BR")} baud`}
              </span>
            </span>
          </div>
        }
        title={
          <Link href={`/dashboard/labtest/anatix/${lab.id}`} className="outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline">
            {lab.name}
          </Link>
        }
        actions={
          <IconButton
            label={`Excluir ${lab.name}`}
            icon={<Trash2 />}
            size="xs"
            className="relative z-10 text-base-content/45 hover:text-error"
            onClick={() => setConfirm(true)}
          />
        }
        description={lab.description || "Sem descrição."}
      >
        <div className="flex flex-wrap gap-1 my-2">
          {views.map((v) => (
            <ToolBadge key={v}>{VIEW_LABEL[v]}</ToolBadge>
          ))}
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-base-300 pt-2 text-[11px] text-base-content/55">
          <span className="flex min-w-0 items-center gap-1.5 truncate">
            <Cpu size={12} />
            {lab.robotName ? `${lab.robotName} · ${lab.board ?? "?"}` : "Nenhum robô conectado ainda"}
          </span>
          <span className="shrink-0 font-mono">
            {lab.sessionCount} {lab.sessionCount === 1 ? "sessão" : "sessões"}
            {lab.lastConnectedAt ? ` · ${fmtDate(lab.lastConnectedAt)}` : ""}
          </span>
        </div>
      </PlainCard>

      <ToolDialog
        open={confirm}
        onClose={() => !pending && setConfirm(false)}
        title="Excluir este laboratório?"
        description={`"${lab.name}" e as ${lab.sessionCount} sessões gravadas somem para sempre.`}
        footer={
          <>
            <ToolButton onClick={() => setConfirm(false)} disabled={pending}>
              Cancelar
            </ToolButton>
            <ToolButton
              variant="danger"
              icon={pending ? <ToolSpinner size="xs" /> : <Trash2 />}
              onClick={remove}
              disabled={pending}
            >
              Excluir
            </ToolButton>
          </>
        }
      >
        {error && <p className="text-sm text-error">{error}</p>}
      </ToolDialog>
    </div>
  );
}

export function AnatixLabSlots({
  labs,
  max,
  createTransport,
}: {
  labs: AnatixLabRecord[];
  max: number;
  /** Abre o formulário de criação já com esta conexão (link `?novo=pybricks`). */
  createTransport?: AnatixTransport;
}) {
  const [creating, setCreating] = useState(Boolean(createTransport) && labs.length < max);
  const [formKey, setFormKey] = useState(0);
  const free = Math.max(0, max - labs.length);

  function openCreate() {
    setFormKey((k) => k + 1);
    setCreating(true);
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {labs.map((lab, index) => (
          <LabCard key={lab.id} lab={lab} index={index} />
        ))}
        {free > 0 && (
          <button
            type="button"
            onClick={openCreate}
            style={riseDelay(labs.length)}
            className="flex min-h-48 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-base-300 bg-base-100 p-5 text-base-content/65 transition-colors duration-[var(--duration-base)] hover:border-primary/50 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-safe:animate-rise"
          >
            <Plus className="size-6" />
            <span className="text-[13px] font-semibold">Novo laboratório Anatix</span>
            <span className="flex items-center gap-1 font-mono text-[11px] text-base-content/45">
              <Plug size={11} /> {free} {free === 1 ? "espaço livre" : "espaços livres"} de {max}
            </span>
          </button>
        )}
      </div>

      <ToolDialog open={creating} onClose={() => setCreating(false)} title="Novo laboratório Anatix" size="md">
        <AnatixLabForm key={formKey} defaultTransport={createTransport} onDone={() => setCreating(false)} />
      </ToolDialog>
    </>
  );
}
