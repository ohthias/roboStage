"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Pencil, Plus } from "lucide-react";
import { Modal } from "@/features/stagebook/components/modal";
import { useToast } from "@/components/providers/ToastContext";
import { createProject, updateProject } from "../actions";
import {
  MODALITY_LABEL,
  PROJECT_MODALITIES,
  PROJECT_STATUSES,
  STATUS_META,
  templatesFor,
  type ProjectModality,
  type ProjectStatus,
} from "../lib/project-core";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox, ToolTextarea } from "@/components/kit";

type Values = {
  name: string;
  description: string;
  icon: string;
  modality: ProjectModality;
  season: string;
  status: ProjectStatus;
  template: string;
};

const EMPTY: Values = { name: "", description: "", icon: "", modality: "geral", season: "", status: "ativo", template: "em-branco" };

function ProjectFields({ values, set, creating }: { values: Values; set: (patch: Partial<Values>) => void; creating: boolean }) {
  const templates = templatesFor(values.modality);
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-[4.5rem_1fr] gap-2">
        <label className="flex flex-col">
          <span className="mb-1 text-xs font-medium text-base-content/60">Ícone</span>
          <ToolInput className="w-full text-center" value={values.icon} maxLength={8} onChange={(e) => set({ icon: e.target.value })} placeholder="🤖" aria-label="Ícone (emoji)" />
        </label>
        <label className="flex flex-col">
          <span className="mb-1 text-xs font-medium text-base-content/60">Nome</span>
          <ToolInput className="w-full" value={values.name} maxLength={80} required autoFocus onChange={(e) => set({ name: e.target.value })} placeholder="Ex.: Robô da temporada 2027" />
        </label>
      </div>
      <label className="flex flex-col">
        <span className="mb-1 text-xs font-medium text-base-content/60">Descrição</span>
        <ToolTextarea className="w-full" rows={2} maxLength={600} value={values.description} onChange={(e) => set({ description: e.target.value })} placeholder="Qual problema o projeto resolve?" />
      </label>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="flex flex-col">
          <span className="mb-1 text-xs font-medium text-base-content/60">Modalidade</span>
          <ToolSelectBox
            className="w-full"
            value={values.modality}
            onChange={(e) => {
              const modality = e.target.value as ProjectModality;
              const stillValid = templatesFor(modality).some((t) => t.id === values.template);
              set({ modality, template: stillValid ? values.template : "em-branco" });
            }}
          >
            {PROJECT_MODALITIES.map((m) => (
              <option key={m} value={m}>
                {MODALITY_LABEL[m]}
              </option>
            ))}
          </ToolSelectBox>
        </label>
        <label className="flex flex-col">
          <span className="mb-1 text-xs font-medium text-base-content/60">Temporada</span>
          <ToolInput className="w-full" maxLength={40} value={values.season} onChange={(e) => set({ season: e.target.value })} placeholder="2026/27" />
        </label>
        <label className="flex flex-col">
          <span className="mb-1 text-xs font-medium text-base-content/60">Status</span>
          <ToolSelectBox className="w-full" value={values.status} onChange={(e) => set({ status: e.target.value as ProjectStatus })}>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </ToolSelectBox>
        </label>
      </div>
      {creating && (
        <fieldset>
          <legend className="mb-1.5 text-xs font-medium text-base-content/60">Modelo (opcional)</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {templates.map((t) => (
              <label
                key={t.id}
                className={`flex cursor-pointer gap-2.5 rounded-xl border p-2.5 transition-colors ${
                  values.template === t.id ? "border-[#D96936] bg-[#D96936]/5" : "border-base-300 hover:border-base-content/30"
                }`}
              >
                <input type="radio" name="template" className="sr-only" checked={values.template === t.id} onChange={() => set({ template: t.id })} />
                <span className="text-lg leading-none" aria-hidden="true">
                  {t.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{t.name}</span>
                  <span className="block text-xs text-base-content/55">{t.description}</span>
                  {(t.board || t.document) && (
                    <span className="mt-1 block text-[11px] text-base-content/45">
                      Cria {[t.board && "um quadro Kanban", t.document && "uma página"].filter(Boolean).join(" e ")} e {t.objectives.length} objetivos
                    </span>
                  )}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

/** Botão + diálogo de novo projeto. Abre sozinho com `?novo=1` (criação rápida). */
export function NewProjectButton() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { addToast } = useToast();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Values>(EMPTY);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (params.get("novo") === "1") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- abre o diálogo pedido pela URL (criação rápida) e limpa o parâmetro
      setValues(EMPTY);
      setOpen(true);
      router.replace(pathname, { scroll: false });
    }
  }, [params, pathname, router]);

  const submit = () =>
    start(async () => {
      const result = await createProject(values);
      if (!result.ok) {
        addToast(result.error, "error");
        return;
      }
      setOpen(false);
      router.push(`/dashboard/engrena/projetos/${result.data.id}`);
    });

  return (
    <>
      <ToolButton
        type="button"
        variant="primary" className="gap-1.5"
        onClick={() => {
          setValues(EMPTY);
          setOpen(true);
        }}
      >
        <Plus size={16} /> Novo projeto
      </ToolButton>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Novo projeto"
        description="Um projeto reúne recursos de várias ferramentas. Nada é copiado: tudo continua onde está."
        size="lg"
        footer={
          <div className="flex w-full justify-end gap-2">
            <ToolButton type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancelar
            </ToolButton>
            <ToolButton type="button" variant="primary" onClick={submit} disabled={pending || !values.name.trim()}>
              {pending && <Loader2 size={14} className="animate-spin" />} Criar projeto
            </ToolButton>
          </div>
        }
      >
        <ProjectFields values={values} set={(patch) => setValues((v) => ({ ...v, ...patch }))} creating />
      </Modal>
    </>
  );
}

export function EditProjectButton({ project }: { project: Omit<Values, "template"> & { id: string } }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Values>({ ...project, template: "em-branco" });
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      const { template: _template, ...patch } = values;
      const result = await updateProject(project.id, patch);
      if (!result.ok) {
        addToast(result.error, "error");
        return;
      }
      setOpen(false);
      router.refresh();
    });

  return (
    <>
      <ToolButton
        type="button"
        className="gap-1.5"
        onClick={() => {
          setValues({ ...project, template: "em-branco" });
          setOpen(true);
        }}
      >
        <Pencil size={14} /> Editar
      </ToolButton>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Editar projeto"
        size="lg"
        footer={
          <div className="flex w-full justify-end gap-2">
            <ToolButton type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancelar
            </ToolButton>
            <ToolButton type="button" variant="primary" onClick={submit} disabled={pending || !values.name.trim()}>
              {pending && <Loader2 size={14} className="animate-spin" />} Salvar
            </ToolButton>
          </div>
        }
      >
        <ProjectFields values={values} set={(patch) => setValues((v) => ({ ...v, ...patch }))} creating={false} />
      </Modal>
    </>
  );
}
