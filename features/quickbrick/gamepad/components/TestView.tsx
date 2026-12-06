"use client";

import { InlineAlert } from "@/components/stage";
import type { PadFrame } from "../types";
import { buttonOf, isStandard, stickOf } from "../lib/layout";
import { ControllerSvg } from "./ControllerSvg";
import { GenericPad, RawValues, StickPad, TriggerBar } from "./Readouts";

export default function TestView({ pad, deadzone }: { pad: PadFrame; deadzone: number }) {
  if (!isStandard(pad)) {
    return (
      <div className="space-y-4">
        <InlineAlert type="info" title="Mapeamento não padrão">
          O navegador não reconhece o layout deste controle, então mostramos os botões e eixos pelo número, sem presumir onde ficam no controle. Aperte cada
          botão para descobrir qual número ele usa.
        </InlineAlert>
        <GenericPad pad={pad} />
        <RawValues pad={pad} />
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ControllerSvg pad={pad} className="mx-auto w-full max-w-2xl" title="Controle respondendo em tempo real" />
        <div className="grid grid-cols-2 gap-3">
          <StickPad label="Analógico esquerdo" value={stickOf(pad, "lstick")} deadzone={deadzone} />
          <StickPad label="Analógico direito" value={stickOf(pad, "rstick")} deadzone={deadzone} />
          <TriggerBar label="LT · left_trigger" value={buttonOf(pad, "lt").value} />
          <TriggerBar label="RT · right_trigger" value={buttonOf(pad, "rt").value} />
        </div>
      </div>
      <p className="text-[12px] text-base-content/55">
        Ponto cheio: valor bruto. Anel: valor depois da deadzone virtual ({Math.round(deadzone * 100)}%). No FTC SDK o eixo Y aponta para baixo: empurrar para frente dá
        valores negativos.
      </p>
      <RawValues pad={pad} />
    </div>
  );
}
