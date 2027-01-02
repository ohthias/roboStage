"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Clock, Loader2, Lock, Mail } from "lucide-react";
import { useToolConfirm } from "@robostage/stageui";
import { InlineAlert, ToolBadge, ToolButton } from "@robostage/stageui/tool/Tool";
import { ToolRadio, toolButton } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { PersonaAccess } from "@/features/account/components/PersonaAccess";
import { capabilityChanges, capabilityLabel, type AccessPreferences } from "@/features/account/lib/capabilities";
import { updatePersonaType } from "@/features/stagebook/actions/account";
import { PERSONA_META, PERSONA_TYPES, personaCanCreateTeam, type PersonaType } from "@/features/stagebook/lib/persona";
import { PERSONA_LOCK_HOURS, PERSONA_SUPPORT_EMAIL, formatLockCountdown, type personaChoices } from "@/features/stagebook/lib/persona-lock";
import { FieldRow, SettingsGroup } from "./settings-card";

type Choices = ReturnType<typeof personaChoices>;

const DESCRIPTION: Record<Choices["mode"], string> = {
  free: `Você pode trocar à vontade nas primeiras ${PERSONA_LOCK_HOURS} horas. Depois disso, só pela equipe do RoboStage.`,
  professor: `As ${PERSONA_LOCK_HOURS} horas de troca livre já passaram. Você ainda pode mudar uma vez para Professor e tem ${PERSONA_LOCK_HOURS} horas para voltar atrás.`,
  undo: "Você mudou para Professor há pouco. Ainda dá para voltar ao tipo de antes.",
  locked: `A troca é livre só nas primeiras ${PERSONA_LOCK_HOURS} horas da conta. Para mudar agora, fale com a equipe.`,
};

const list = (items: string[]) => new Intl.ListFormat("pt-BR").format(items);

/**
 * Tipo de conta. Mostra o que cada um usa e, antes de trocar, o que muda.
 * O servidor confere a trava e as regras de novo.
 */
export function PersonaSection({ current, choices, prefs }: { current: PersonaType | null; choices: Choices; prefs: AccessPreferences }) {
  const router = useRouter();
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const [selected, setSelected] = useState<PersonaType | null>(current);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const frozen = choices.allowed.length === 0;
  const dirty = selected !== null && selected !== current;

  async function save() {
    if (!selected || !choices.allowed.includes(selected)) return;
    setError(null);
    if (current) {
      const { gains, losses } = capabilityChanges(current, selected, prefs);
      const lines = [
        gains.length ? `Você passa a usar: ${list(gains.map(capabilityLabel))}.` : "",
        losses.length ? `Deixa de aparecer: ${list(losses.map(capabilityLabel))}.` : "",
        !gains.length && !losses.length ? "Os recursos são os mesmos: mudam a página inicial e a ordem do menu." : "",
        "Nada do que você criou é apagado.",
      ];
      const ok = await confirm({ title: `Mudar para ${PERSONA_META[selected].label}?`, message: lines.filter(Boolean).join(" "), confirmLabel: "Mudar tipo de conta" });
      if (!ok) return;
    }
    startTransition(async () => {
      const result = await updatePersonaType(selected);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      addToast("Tipo de conta atualizado.", "success");
      router.refresh();
    });
  }

  const subject = encodeURIComponent("Trocar tipo de conta no RoboStage");
  const body = encodeURIComponent(`Olá! Quero trocar meu tipo de conta de "${current ? PERSONA_META[current].label : "—"}" para: \n\nMotivo: `);

  return (
    <SettingsGroup title="Tipo de conta" description="Define a página inicial, o menu, os recursos que você usa e se pode criar equipes.">
      {dialog}
      <FieldRow
        title="Perfil"
        badge={
          choices.mode === "locked" || choices.mode === "professor" ? (
            <ToolBadge tone="paper" className="gap-1">
              <Lock size={11} /> Travado
            </ToolBadge>
          ) : current ? (
            <ToolBadge tone="warning" className="gap-1">
              <Clock size={11} /> Trava em {formatLockCountdown(choices.msLeft)}
            </ToolBadge>
          ) : null
        }
        description={DESCRIPTION[choices.mode]}
      >
        <div role="radiogroup" aria-label="Tipo de conta" className="grid gap-2.5 sm:grid-cols-2">
          {PERSONA_TYPES.map((persona) => {
            const active = selected === persona;
            const disabled = persona !== current && !choices.allowed.includes(persona);
            return (
              <label
                key={persona}
                className={`flex items-start gap-3 rounded-box border p-3.5 transition-colors ${
                  active ? "border-primary bg-primary/5" : "border-base-300"
                } ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:border-primary/40"}`}
              >
                <ToolRadio
                  name="persona"
                  className="mt-0.5"
                  checked={active}
                  disabled={disabled}
                  onChange={() => {
                    setSelected(persona);
                    setError(null);
                  }}
                />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {PERSONA_META[persona].label}
                    {persona === current && (
                      <ToolBadge tone="primary" className="h-4 px-1 text-[10px]">
                        Atual
                      </ToolBadge>
                    )}
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-base-content/65">{PERSONA_META[persona].description}</span>
                </span>
              </label>
            );
          })}
        </div>

        {selected && (
          <div className="mt-4 rounded-md bg-base-200/60 p-3.5" aria-live="polite">
            <p className="mb-2 text-xs font-bold">
              {PERSONA_META[selected].label}: {personaCanCreateTeam(selected) ? "pode criar equipes" : "não cria equipes"}
            </p>
            <PersonaAccess persona={selected} />
          </div>
        )}

        {error && (
          <InlineAlert type="error" className="mt-3">
            {error}
          </InlineAlert>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
          {(choices.mode === "locked" || choices.mode === "professor") && (
            <a className={toolButton({ className: "gap-2" })} href={`mailto:${PERSONA_SUPPORT_EMAIL}?subject=${subject}&body=${body}`}>
              <Mail size={14} /> Pedir troca à equipe
            </a>
          )}
          {!frozen && (
            <ToolButton type="button" variant="primary" onClick={() => void save()} disabled={!dirty || isPending}>
              {isPending && <Loader2 size={14} className="animate-spin" />}
              Salvar tipo de conta
            </ToolButton>
          )}
        </div>
      </FieldRow>
    </SettingsGroup>
  );
}
