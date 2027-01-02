"use client";

import { useSyncExternalStore } from "react";
import { ClipboardCheck, Drama, GraduationCap } from "lucide-react";
import { DisplayHeading, InlineAlert, SkeletonBlock, ToolScope, cn } from "@robostage/stageui";
import { useArtistica } from "../hooks/useArtistica";
import TeamView from "./TeamView";
import CoachView from "./CoachView";
import OrganizerView from "./OrganizerView";

export const ROLES = [
  { id: "competidor", label: "Competidor", text: "Preparar e ensaiar", icon: Drama },
  { id: "tecnico", label: "Técnico", text: "Avaliar e dar retorno", icon: GraduationCap },
  { id: "organizador", label: "Organizador", text: "Conduzir a etapa", icon: ClipboardCheck },
] as const;
type Role = (typeof ROLES)[number]["id"];

// O papel mora na URL: dá para salvar o link e o "voltar" funciona.
const roleListeners = new Set<() => void>();
const subscribeRole = (l: () => void) => {
  roleListeners.add(l);
  window.addEventListener("popstate", l);
  return () => {
    roleListeners.delete(l);
    window.removeEventListener("popstate", l);
  };
};
const readRole = (): Role => {
  const v = new URLSearchParams(window.location.search).get("papel");
  return ROLES.find((r) => r.id === v)?.id ?? "competidor";
};
function setRole(role: Role) {
  window.history.pushState(null, "", `${window.location.pathname}?papel=${role}`);
  roleListeners.forEach((l) => l());
}

export default function ArtisticaHub() {
  const role = useSyncExternalStore<Role>(subscribeRole, readRole, () => "competidor");
  const { loaded, unsaved } = useArtistica();

  return (
    <main id="conteudo" className="mx-auto min-h-screen w-full max-w-6xl space-y-5 px-4 pb-24 pt-8">
      <header>
        <DisplayHeading as="h1" size="sm" highlight="Artística">Central da</DisplayHeading>
        <p className="mt-3 max-w-2xl text-base leading-7 text-base-content/70">
          Preparar, avaliar e conduzir apresentações da OBR com as mesmas fichas e o mesmo cronômetro.
        </p>
      </header>

      <div role="tablist" aria-label="Eu sou" className="grid grid-cols-3 gap-2 sm:gap-3">
        {ROLES.map(({ id, label, text, icon: Icon }) => {
          const on = role === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`papel-${id}`}
              aria-selected={on}
              aria-controls="papel-painel"
              tabIndex={on ? 0 : -1}
              onClick={() => setRole(id)}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-tl-xl rounded-br-xl border px-2 py-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex-row sm:gap-3 sm:px-4 sm:text-left",
                on ? "border-secondary bg-secondary text-secondary-content" : "border-base-300 bg-base-100 hover:border-secondary/50",
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className="min-w-0">
                <span className="block text-[13px] font-black sm:text-base">{label}</span>
                <span className={cn("hidden text-xs sm:block", !on && "text-base-content/60")}>{text}</span>
              </span>
            </button>
          );
        })}
      </div>

      {unsaved && <InlineAlert type="warning" title="Não foi possível salvar neste navegador">Use “Salvar arquivo” antes de fechar a página.</InlineAlert>}

      <div role="tabpanel" id="papel-painel" aria-labelledby={`papel-${role}`}>
        <ToolScope className="bg-transparent">
          {!loaded ? <SkeletonBlock className="h-64 w-full" /> : role === "tecnico" ? <CoachView /> : role === "organizador" ? <OrganizerView /> : <TeamView />}
        </ToolScope>
      </div>
      {role !== "organizador" && (
        <p className="text-xs text-base-content/60">Tudo fica neste navegador, sem conta. Use os arquivos para passar de um aparelho a outro.</p>
      )}
    </main>
  );
}
