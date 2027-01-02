"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ChartNoAxesCombined,
  ExternalLink,
  Feather,
  Gauge,
  GraduationCap,
  Keyboard,
  LayoutDashboard,
  Lock,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Puzzle,
  Radio,
  Sparkles,
  Terminal,
} from "lucide-react";
import { useToast } from "@/components/providers/ToastContext";
import { TEACHING_AREAS, isOptionalFor } from "@/features/account/lib/capabilities";
import type { PersonaType } from "@/features/stagebook/lib/persona";
import { updatePreferences } from "@/features/stagebook/actions/preferences";
import type { UserPreferences } from "@/features/stagebook/types/preferences";
import { Segmented, ToolBadge, ToolButton } from "@robostage/stageui/tool/Tool";
import {
  getPerfPreference,
  isLowPower,
  setPerfPreference,
  type PerfPreference,
} from "@robostage/stageui/core/Perf";
import {
  areShortcutsEnabled,
  getContrastPreference,
  getMotionPreference,
  setContrastPreference,
  setMotionPreference,
  setShortcutsEnabled,
  type ContrastPreference,
  type MotionPreference,
} from "@robostage/stageui/core/a11y-prefs";
import { openShortcuts } from "@/features/stagebook/shell/lib/shortcuts";
import { FieldRow, SettingsGroup, ToggleField } from "./settings-card";
import { ToolToggle, toolButton } from "@/components/kit";

/** Salva na hora (otimista, desfaz se o servidor recusar). */
function usePreferences(initial: UserPreferences) {
  const router = useRouter();
  const { addToast } = useToast();
  const [prefs, setPrefs] = useState(initial);
  const [isPending, startTransition] = useTransition();

  function change(patch: Partial<UserPreferences>, message: string) {
    const previous = prefs;
    setPrefs({ ...prefs, ...patch });
    startTransition(async () => {
      const result = await updatePreferences(patch);
      if (!result.ok) {
        setPrefs(previous);
        addToast(result.error, "error");
        return;
      }
      addToast(message, "success");
      router.refresh();
    });
  }

  return { prefs, change, isPending };
}

export function PreferencesSection({ initial, persona }: { initial: UserPreferences; persona: PersonaType | null }) {
  const { prefs, change, isPending } = usePreferences(initial);

  return (
    <div className="space-y-8">
      {isOptionalFor(persona, "exams.create") && (
        <SettingsGroup title="Ensino" description="Recursos que o seu tipo de conta pode ligar.">
          <FieldRow
            title="Provas e simulados"
            badge={!TEACHING_AREAS.exams && <ToolBadge>Em breve</ToolBadge>}
            description={
              TEACHING_AREAS.exams
                ? "A área Ensino aparece no menu, abaixo das ferramentas da equipe."
                : "A área ainda não foi publicada. Você já pode deixar ligado: ela aparece no menu quando chegar."
            }
          >
            <ToggleField
              label="Criar provas e simulados"
              hint="Libera provas, simulados e questões próprias. Desligar não apaga nada do que você criou."
              checked={prefs.examsEnabled}
              disabled={isPending}
              onChange={(v) => change({ examsEnabled: v }, v ? "Criação de provas ligada." : "Criação de provas desligada.")}
            />
          </FieldRow>
        </SettingsGroup>
      )}
      <SettingsGroup
        title="Interface"
        description="Posição e comportamento dos menus e painéis no computador."
      >
        <FieldRow
          title="Menu lateral"
          description="Como o menu aparece ao abrir o RoboStage."
        >
          <Segmented<"expanded" | "icons">
            label="Posição do menu lateral"
            value={prefs.sidebarExpanded ? "expanded" : "icons"}
            onChange={(v) =>
              !isPending &&
              change(
                { sidebarExpanded: v === "expanded" },
                v === "expanded"
                  ? "Menu lateral expandido."
                  : "Menu lateral recolhido.",
              )
            }
            options={[
              {
                value: "expanded",
                label: "Expandido",
                icon: <PanelLeftOpen />,
                disabled: isPending,
              },
              {
                value: "icons",
                label: "Só ícones",
                icon: <PanelLeftClose />,
                disabled: isPending,
              },
            ]}
          />
        </FieldRow>

        <FieldRow
          title="Travar painéis e menus"
          badge={
            prefs.layoutLocked && (
              <Lock size={12} className="text-base-content/50" />
            )
          }
          description="O menu deixa de expandir/recolher e painéis não podem ser movidos por engano."
        >
          <ToggleField
            label="Travar"
            hint="Útil em telas compartilhadas no box da equipe."
            checked={prefs.layoutLocked}
            disabled={isPending}
            onChange={(v) =>
              change(
                { layoutLocked: v },
                v
                  ? "Painéis e menus travados."
                  : "Painéis e menus destravados.",
              )
            }
          />
        </FieldRow>
        <PerformanceField />
      </SettingsGroup>

      <AccessibilityGroup />

      <SettingsGroup
        title="Equipes e privacidade"
        description="Quem pode te adicionar a equipes e o que chega no seu e-mail."
      >
        <FieldRow
          title="Convites de equipe"
          description="Desativado, ninguém te convida — nem pelo e-mail. Equipes de que você já faz parte não mudam."
        >
          <ToggleField
            label="Permitir que me adicionem a equipes"
            checked={prefs.allowTeamInvites}
            disabled={isPending}
            onChange={(v) =>
              change(
                { allowTeamInvites: v },
                v
                  ? "Você pode receber convites de equipe."
                  : "Convites de equipe bloqueados.",
              )
            }
          />
        </FieldRow>
        <FieldRow
          title="E-mails de novidades"
          description="Desligar vale na hora. Avisos importantes sobre a sua conta continuam chegando."
        >
          <ToggleField
            label="Receber novidades do RoboStage"
            hint="Só para maiores de 18 anos."
            checked={prefs.emailProductUpdates}
            disabled={isPending}
            onChange={(v) =>
              change({ emailProductUpdates: v }, v ? "Você vai receber as novidades." : "E-mails de novidades desligados.")
            }
          />
        </FieldRow>
      </SettingsGroup>
    </div>
  );
}

/**
 * Acessibilidade. Como o modo leve, fica salvo neste navegador: a necessidade
 * muda com o aparelho e vale também nas páginas públicas, sem login.
 */
function AccessibilityGroup() {
  const { addToast } = useToast();
  const [motion, setMotion] = useState<MotionPreference>("auto");
  const [contrast, setContrast] = useState<ContrastPreference>("auto");
  const [shortcuts, setShortcuts] = useState(true);

  useEffect(() => {
    // Só existe no navegador: ler depois de hidratar.
    /* eslint-disable react-hooks/set-state-in-effect */
    setMotion(getMotionPreference());
    setContrast(getContrastPreference());
    setShortcuts(areShortcutsEnabled());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  return (
    <SettingsGroup
      title="Acessibilidade"
      description="Valem em todo o RoboStage, só neste navegador."
      action={
        <ToolButton type="button" className="gap-2" onClick={openShortcuts}>
          <Keyboard size={14} aria-hidden="true" /> Ver atalhos de teclado
        </ToolButton>
      }
    >
      <FieldRow title="Movimento" description="“Do sistema” segue a opção de reduzir movimento do seu aparelho.">
        <Segmented<MotionPreference>
          label="Movimento e animações"
          value={motion}
          onChange={(v) => {
            setMotionPreference(v);
            setMotion(v);
            addToast(
              { auto: "Movimento seguindo o sistema.", off: "Animações reduzidas.", full: "Animações sempre ligadas." }[v],
              "success",
            );
          }}
          options={[
            { value: "auto", label: "Do sistema" },
            { value: "off", label: "Reduzir" },
            { value: "full", label: "Sempre animar" },
          ]}
        />
      </FieldRow>
      <FieldRow title="Contraste" description="Escurece textos de apoio e reforça as bordas.">
        <Segmented<ContrastPreference>
          label="Contraste"
          value={contrast}
          onChange={(v) => {
            setContrastPreference(v);
            setContrast(v);
            addToast(v === "more" ? "Contraste reforçado." : "Contraste seguindo o sistema.", "success");
          }}
          options={[
            { value: "auto", label: "Do sistema" },
            { value: "more", label: "Reforçado" },
          ]}
        />
      </FieldRow>
      <FieldRow title="Atalhos de teclado" description="“?” abre a lista; “G” e depois uma letra vai para uma página.">
        <ToggleField
          label="Usar atalhos de uma tecla"
          hint="Desligue se você usa comando de voz ou aperta teclas sem querer."
          checked={shortcuts}
          onChange={(v) => {
            setShortcutsEnabled(v);
            setShortcuts(v);
            addToast(v ? "Atalhos de uma tecla ligados." : "Atalhos de uma tecla desligados.", "success");
          }}
        />
      </FieldRow>
    </SettingsGroup>
  );
}

/**
 * Modo leve da Stage UI. Fica salvo neste navegador (não na conta): o mesmo
 * usuário pode querer tudo no computador e o modo leve no celular velho.
 */
function PerformanceField() {
  const { addToast } = useToast();
  const [pref, setPref] = useState<PerfPreference>("auto");
  const [lite, setLite] = useState(false);

  useEffect(() => {
    // Só existe no navegador: ler depois de hidratar.
    /* eslint-disable react-hooks/set-state-in-effect */
    setPref(getPerfPreference());
    setLite(isLowPower());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const messages: Record<PerfPreference, string> = {
    auto: "Desempenho automático neste navegador.",
    lite: "Modo leve ligado neste navegador.",
    full: "Efeitos completos neste navegador.",
  };

  return (
    <FieldRow
      title="Desempenho"
      description={
        pref === "auto"
          ? `Automático: ${lite ? "este aparelho está no modo leve" : "efeitos completos neste aparelho"}. O modo leve tira texturas, desfoques e enfeites animados para a tela não travar em aparelhos com pouca memória. Vale só neste navegador.`
          : "O modo leve tira texturas, desfoques e enfeites animados para a tela não travar em aparelhos com pouca memória. Vale só neste navegador."
      }
    >
      <Segmented<PerfPreference>
        label="Desempenho da interface"
        value={pref}
        onChange={(v) => {
          setPerfPreference(v);
          setPref(v);
          setLite(isLowPower());
          addToast(messages[v], "success");
        }}
        options={[
          { value: "auto", label: "Automático", icon: <Gauge /> },
          { value: "lite", label: "Leve", icon: <Feather /> },
          { value: "full", label: "Completo", icon: <Sparkles /> },
        ]}
      />
    </FieldRow>
  );
}

/** Integrações e extensões do ecossistema RoboStage. */

const upcomingIntegrations = [
  {
    id: "bora",
    title: "Bora!",
    icon: LayoutDashboard,
    description:
      "Espaço de criação, organização e produtividade colaborativa integrado ao Engrena.",
    detail:
      "Crie apresentações, documentos e páginas interativas, acompanhe metas, visualize kanbans e conecte informações das ferramentas do RoboStage.",
  },
  {
    id: "encaixa",
    title: "Encaixa!",
    icon: Puzzle,
    description:
      "Central de plugins e extensões criados pela comunidade para expandir o ecossistema RoboStage.",
    detail:
      "Desenvolva, publique, descubra e instale novas funcionalidades, personalize suas ferramentas e compartilhe suas criações com a comunidade.",
  },
  {
    id: "gaveta",
    title: "Gaveta",
    icon: Package,
    description:
      "Gerenciamento de peças, componentes, ferramentas e equipamentos de robótica da sua equipe.",
    detail:
      "Organize seu inventário, acompanhe empréstimos, manutenção e reposição de componentes.",
  },
    {
    id: "openlab",
    title: "OpenLab",
    icon: GraduationCap,
    description:
      "Ambiente de ensino e aprendizagem voltado à robótica, programação e desenvolvimento de equipes.",
    detail:
      "Crie trilhas de aprendizagem, atividades, desafios e acompanhe o desenvolvimento dos integrantes.",
  },
  {
    id: "stage-dev",
    title: "Stage.dev",
    icon: Terminal,
    description:
      "Ambiente para desenvolvedores criarem extensões, automações e aplicações integradas ao ecossistema RoboStage.",
    detail: "Acesse APIs, SDKs, webhooks e ferramentas de desenvolvimento.",
  },
  {
    id: "stage-data",
    title: "Stage.data",
    icon: ChartNoAxesCombined,
    description:
      "Central de dados e inteligência de desempenho integrada às ferramentas do RoboStage.",
    detail:
      "Explore indicadores, compare resultados e transforme dados de testes e competições em análises.",
  },
];

export function IntegrationsSection({
  initial,
  showliveUrl,
}: {
  initial: UserPreferences;
  showliveUrl: string;
}) {
  const { prefs, change, isPending } = usePreferences(initial);
  const on = prefs.showliveEnabled;

  return (
    <SettingsGroup
      title="Integrações"
      description="Conecte ferramentas e amplie as possibilidades da sua conta com o ecossistema RoboStage."
    >
      {/* ShowLive */}
      <FieldRow
        title="ShowLive"
        badge={
          on && (
            <ToolBadge tone="success">
              Ativo
            </ToolBadge>
          )
        }
        description="Placar ao vivo, telão, mesas de arbitragem e avaliação por rubricas para os seus eventos. Usa a mesma conta do RoboStage."
      >
        <div
          className={`flex flex-col gap-4 rounded-box border p-4 sm:flex-row sm:items-center ${
            on ? "border-primary/40 bg-primary/5" : "border-base-300"
          }`}
        >
          <span
            className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
              on
                ? "bg-primary text-primary-content"
                : "bg-base-200 text-base-content/50"
            }`}
          >
            <Radio size={20} />
          </span>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">
              {on ? "ShowLive ativado" : "Ativar o ShowLive"}
            </p>

            <p className="mt-0.5 text-xs leading-5 text-base-content/55">
              {on
                ? "O ShowLive aparece no menu do painel. Desligar não apaga seus eventos."
                : "Adiciona o ShowLive ao menu do painel para criar e acompanhar eventos."}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {on && (
              <a
                href={showliveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={toolButton({ className: "gap-2" })}
              >
                Abrir <ExternalLink size={13} />
              </a>
            )}

            <ToolToggle
              size="sm"
              checked={on}
              disabled={isPending}
              aria-label="Ativar ShowLive"
              onChange={(e) =>
                change(
                  { showliveEnabled: e.target.checked },
                  e.target.checked
                    ? "ShowLive ativado."
                    : "ShowLive desativado.",
                )
              }
            />
          </div>
        </div>
      </FieldRow>

      {/* Próximas integrações */}
      {upcomingIntegrations.map((integration) => {
        const Icon = integration.icon;

        return (
          <FieldRow
            key={integration.id}
            title={integration.title}
            badge={
              <ToolBadge tone="warning">
                Em breve
              </ToolBadge>
            }
            description={integration.description}
          >
            <div className="flex flex-col gap-4 rounded-box border border-dashed border-base-300 bg-base-200/30 p-4 sm:flex-row sm:items-center">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-base-200 text-base-content/50">
                <Icon size={20} />
              </span>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-base-content/70">
                  Ainda não disponível
                </p>

                <p className="mt-0.5 text-xs leading-5 text-base-content/55">
                  {integration.detail}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                <ToolToggle
                  size="sm"
                  checked={false}
                  disabled
                  aria-label={`${integration.title} ainda não disponível`}
                />
              </div>
            </div>
          </FieldRow>
        );
      })}
    </SettingsGroup>
  );
}
