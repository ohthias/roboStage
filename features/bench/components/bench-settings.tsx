"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Compass, GraduationCap, Loader2, Radio, SlidersHorizontal, Trophy, Users, type LucideIcon } from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { ToolCheckbox, ToolToggle } from "@/components/kit";
import { TextLink } from "@/components/kit/TextLink";
import { useAccountCapabilities } from "@/features/account/components/AccountAccess";
import { PERSONA_META, type PersonaType } from "@/features/stagebook/lib/persona";
import { IconButton, ToolButton, ToolDialog, ToolTabs } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { setBenchBlocks, setBenchFunction } from "../actions";
import { BLOCKS, baseFunction, blockAllowed, extraFunctions, type BlockId, type BlockLayout, type FunctionId } from "../lib/profile";

export const PROFILE_ICON: Record<PersonaType, LucideIcon> = {
  competidor: Trophy,
  mentor_tecnico: Users,
  professor: GraduationCap,
  organizador: Radio,
  entusiasta: Compass,
};
const profileLabel = (persona: PersonaType | null) => (persona ? PERSONA_META[persona].label : "Sem perfil");

export type BenchSettingsProps = {
  persona: PersonaType | null;
  /** Funções a mais que estão ligadas. */
  on: FunctionId[];
  blocks: BlockLayout;
  inTeam: boolean;
};
type Tab = "funcoes" | "blocos";

/**
 * O perfil (fixo, vem do tipo de conta) e o que a pessoa liga e arruma. O mesmo
 * diálogo abre pela barra, em Funções, e pela página inicial, em Blocos.
 */
export function BenchSettings({ trigger, ...props }: BenchSettingsProps & { trigger: "sidebar" | "page" | "text" }) {
  const [tab, setTab] = useState<Tab | null>(null);
  const Icon = props.persona ? PROFILE_ICON[props.persona] : Compass;
  const label = profileLabel(props.persona);
  const count = props.on.length;
  const summary = count ? `${count} ${count === 1 ? "função a mais" : "funções a mais"}` : "Só a função principal";
  return (
    <>
      {trigger === "sidebar" ? (
        <button
          type="button"
          onClick={() => setTab("funcoes")}
          aria-label={`Perfil ${label}, ${summary}. Ligar ou desligar funções`}
          data-tip={`${label}: funções`}
          className="flex h-11 w-full items-center gap-2.5 rounded-md border border-base-300 bg-base-100 px-2.5 text-left transition-colors hover:border-base-content/30 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary lg:is-drawer-close:h-9 lg:is-drawer-close:justify-center lg:is-drawer-close:px-0"
        >
          <Icon className="size-4 shrink-0 text-base-content/70" aria-hidden="true" />
          <span className="min-w-0 flex-1 lg:is-drawer-close:hidden">
            <span className="block truncate text-sm font-semibold leading-tight">{label}</span>
            <span className="block truncate text-xs leading-tight text-base-content/70">{summary}</span>
          </span>
          <SlidersHorizontal className="size-3.5 shrink-0 text-base-content/60 lg:is-drawer-close:hidden" aria-hidden="true" />
        </button>
      ) : (
        <ToolButton icon={<SlidersHorizontal />} className={trigger === "page" ? "h-9" : undefined} onClick={() => setTab(trigger === "page" ? "blocos" : "funcoes")}>
          {trigger === "page" ? "Organizar" : "Funções"}
        </ToolButton>
      )}
      {tab && <SettingsDialog {...props} tab={tab} onTab={setTab} onClose={() => setTab(null)} />}
    </>
  );
}

function SettingsDialog({ persona, on, blocks, inTeam, tab, onTab, onClose }: BenchSettingsProps & { tab: Tab; onTab: (t: Tab) => void; onClose: () => void }) {
  return (
    <ToolDialog open onClose={onClose} title="Organizar a bancada" size="md">
      <ToolTabs<Tab>
        label="O que organizar"
        value={tab}
        onChange={onTab}
        className="mb-4"
        tabs={[
          { value: "funcoes", label: "Funções" },
          { value: "blocos", label: "Página inicial" },
        ]}
      />
      {tab === "funcoes" ? <Functions persona={persona} on={on} /> : <Blocks blocks={blocks} inTeam={inTeam} onDone={onClose} />}
    </ToolDialog>
  );
}

function Functions({ persona, on }: { persona: PersonaType | null; on: FunctionId[] }) {
  const router = useRouter();
  const { addToast } = useToast();
  const caps = useAccountCapabilities();
  const [active, setActive] = useState(on);
  const [saving, setSaving] = useState<FunctionId | null>(null);
  const base = baseFunction(persona);
  const Icon = persona ? PROFILE_ICON[persona] : Compass;

  const toggle = async (id: FunctionId, next: boolean) => {
    const before = active;
    setActive(next ? [...active, id] : active.filter((f) => f !== id));
    setSaving(id);
    const result = await setBenchFunction(id, next);
    setSaving(null);
    if (!result.ok) {
      setActive(before);
      addToast(result.error, "error");
    } else router.refresh();
  };

  return (
    <>
      <div className="flex items-start gap-3 rounded-md bg-base-200 p-3">
        <Icon className="mt-0.5 size-5 shrink-0 text-base-content/70" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            {base.label} <span className="font-normal text-base-content/75">é a função principal {persona ? `do perfil ${profileLabel(persona)}` : "até você escolher um perfil"}</span>
          </p>
          <p className="mt-0.5 text-[13px] leading-snug text-base-content/75">
            {base.hint} <TextLink href="/dashboard/settings?tab=perfil">{persona ? "Ver tipo de conta" : "Escolher perfil"}</TextLink>
          </p>
        </div>
      </div>
      <h3 className="mb-1 mt-5 text-sm font-bold">Funções a mais</h3>
      <p className="text-[13px] leading-relaxed text-base-content/75">Cada uma acrescenta ferramentas à barra e blocos à página inicial. Desligar não apaga nada.</p>
      <ul className="mt-2 divide-y divide-base-300 border-y border-base-300">
        {extraFunctions(persona, caps).map((f) => (
          <li key={f.id} className="py-3">
            <label className={cn("flex items-start gap-3", !f.blocked && "cursor-pointer")}>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{f.label}</span>
                <span className="block text-[13px] leading-snug text-base-content/75">{f.hint}</span>
              </span>
              {saving === f.id && <Loader2 className="mt-1 size-4 animate-spin text-base-content/60" aria-hidden="true" />}
              <ToolToggle size="sm" className="mt-0.5" checked={active.includes(f.id)} disabled={f.blocked || saving !== null} onChange={(e) => void toggle(f.id, e.target.checked)} />
            </label>
            {f.blocked && (
              <p className="mt-1 text-[13px]">
                <TextLink href="/dashboard/settings?tab=preferencias">Ligue “Criar provas” nas preferências</TextLink> para usar.
              </p>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] leading-relaxed text-base-content/75">
        Para escolher ferramenta por ferramenta, abra <TextLink href="/dashboard/ferramentas">Todas as ferramentas</TextLink>.
      </p>
    </>
  );
}

function Blocks({ blocks, inTeam, onDone }: { blocks: BlockLayout; inTeam: boolean; onDone: () => void }) {
  const caps = useAccountCapabilities();
  const router = useRouter();
  const { addToast } = useToast();
  const [draft, setDraft] = useState(blocks);
  const [pending, start] = useTransition();
  const shown = draft.order.filter((id) => blockAllowed(id, inTeam, caps));

  const move = (id: BlockId, delta: number) =>
    setDraft((d) => {
      // Anda sobre o que está na lista: um bloco só de equipe não pode "comer" um passo no espaço pessoal.
      const other = shown[shown.indexOf(id) + delta];
      return other ? { ...d, order: d.order.map((x) => (x === id ? other : x === other ? id : x)) } : d;
    });
  const toggle = (id: BlockId) => setDraft((d) => ({ ...d, hidden: d.hidden.includes(id) ? d.hidden.filter((x) => x !== id) : [...d.hidden, id] }));
  const save = (value: BlockLayout | null) =>
    start(async () => {
      const result = await setBenchBlocks(value);
      if (!result.ok) return void addToast(result.error, "error");
      onDone();
      router.refresh();
    });

  return (
    <>
      <ul className="divide-y divide-base-300 border-y border-base-300">
        {shown.map((id, i) => (
          <li key={id} className="flex items-center gap-3 py-2.5">
            <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
              <ToolCheckbox checked={!draft.hidden.includes(id)} onChange={() => toggle(id)} className="mt-0.5" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{BLOCKS[id].label}</span>
                <span className="block text-[13px] leading-snug text-base-content/75">{BLOCKS[id].description}</span>
              </span>
            </label>
            <IconButton label={`Subir ${BLOCKS[id].label}`} icon={<ArrowUp />} disabled={i === 0} onClick={() => move(id, -1)} />
            <IconButton label={`Descer ${BLOCKS[id].label}`} icon={<ArrowDown />} disabled={i === shown.length - 1} onClick={() => move(id, 1)} />
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <ToolButton variant="ghost" disabled={pending} onClick={() => save(null)}>
          Voltar ao padrão
        </ToolButton>
        <span className="flex-1" />
        <ToolButton disabled={pending} onClick={onDone}>
          Cancelar
        </ToolButton>
        <ToolButton variant="primary" disabled={pending} icon={pending ? <Loader2 className="animate-spin" /> : undefined} onClick={() => save(draft)}>
          Salvar
        </ToolButton>
      </div>
    </>
  );
}
