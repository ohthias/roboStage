"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { ToolBadge, ToolButton, ToolDialog } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox } from "@/components/kit";
import { FINDING_LABEL, findPersonalData, textOf, type Finding } from "../lib/data-guard";

/** A conta é de menor de 18 anos? Nela o aviso sempre pede confirmação. */
const Minor = createContext(false);
export function MinorAccountProvider({ value, children }: { value: boolean; children: ReactNode }) {
  return <Minor.Provider value={value}>{children}</Minor.Provider>;
}

export type GuardRequest = {
  /** Qualquer objeto: todos os textos dentro dele são conferidos, aqui no navegador. */
  content?: unknown;
  /** O que o servidor já achou (`actions/guard.ts`), quando a tela não tem o texto. */
  found?: Finding[];
  /** Quem vai ver depois. `public` pede confirmação marcada; os outros só avisam. */
  audience: "public" | "team" | "file";
  /** O botão que segue: "Publicar mesmo assim". */
  action: string;
};

const EXPLAIN: Record<GuardRequest["audience"], string> = {
  public: "Qualquer pessoa com o endereço ou o código vai poder ver.",
  team: "Todas as pessoas da equipe vão poder ver.",
  file: "Depois de baixado, o arquivo pode ser enviado para qualquer pessoa.",
};

/**
 * Aviso antes de algo sair da plataforma (Data Guard, níveis 1 e 2). Sem dados
 * pessoais no texto, segue direto e ninguém vê nada.
 *
 *   const { guard, dialog } = useDataGuard();
 *   if (!(await guard({ content, audience: "file", action: "Exportar" }))) return;
 */
export function useDataGuard() {
  const minor = useContext(Minor);
  const [state, setState] = useState<{ findings: Finding[]; request: GuardRequest } | null>(null);
  const [checked, setChecked] = useState(false);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const guard = useCallback((request: GuardRequest) => {
    const findings = request.found ?? findPersonalData(textOf(request.content));
    if (!findings.length) return Promise.resolve(true);
    resolver.current?.(false);
    setChecked(false);
    setState({ findings, request });
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const answer = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setState(null);
  };

  const mustConfirm = minor || state?.request.audience === "public";
  const dialog = (
    <ToolDialog
      open={state !== null}
      onClose={() => answer(false)}
      title="Tem dado pessoal aqui"
      icon={<ShieldAlert size={18} />}
      footer={
        <>
          <ToolButton type="button" variant="ghost" onClick={() => answer(false)}>
            Voltar e revisar
          </ToolButton>
          <ToolButton type="button" variant="primary" disabled={mustConfirm && !checked} onClick={() => answer(true)}>
            {state?.request.action ?? "Continuar"} mesmo assim
          </ToolButton>
        </>
      }
    >
      {state && (
        <div className="space-y-4 text-sm leading-6">
          <p>
            {EXPLAIN[state.request.audience]} Confira se estes dados precisam mesmo aparecer:
          </p>
          <ul className="divide-y divide-base-300 rounded-md border border-base-300">
            {state.findings.slice(0, 8).map((f, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="min-w-0 break-words font-mono text-[13px]">{f.sample}</span>
                <ToolBadge tone="warning">{FINDING_LABEL[f.kind]}</ToolBadge>
              </li>
            ))}
          </ul>
          {state.findings.length > 8 && <p className="text-base-content/70">E mais {state.findings.length - 8}.</p>}
          {minor && <p>Não publique telefone, endereço ou documento seu ou de colegas. Na dúvida, mostre para um adulto da equipe.</p>}
          {mustConfirm && (
            <label className="flex cursor-pointer items-start gap-3 rounded-md border border-base-300 p-3">
              <ToolCheckbox className="mt-0.5" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
              <span>Conferi a lista, e quem aparece nela sabe e concorda.</span>
            </label>
          )}
          <p className="text-xs leading-5 text-base-content/70">A conferência é automática e pode deixar passar algum dado. Nada do que ela acha é guardado.</p>
        </div>
      )}
    </ToolDialog>
  );
  return { guard, dialog };
}
