import { Panel } from "@robostage/stageui/tool/Tool";
import { StepButton } from "./step-button";

/** Na página do teste: leva o resultado para o Kanban ou para uma página, já com o vínculo. */
export function PassAlong({ testId }: { testId: string }) {
  return (
    <Panel title="Levar adiante">
      <p className="text-[13px] leading-relaxed text-base-content/75">O resultado e a conclusão vão junto, e o que for criado fica ligado a este teste.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <StepButton action={{ kind: "tarefa", label: "Criar tarefa", testId }} />
        <StepButton action={{ kind: "pagina", label: "Gerar página", testId }} />
      </div>
    </Panel>
  );
}
