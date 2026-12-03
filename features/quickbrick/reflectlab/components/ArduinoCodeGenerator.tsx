"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download, Send } from "lucide-react";
import { InlineAlert, ToolButton, ToolSwitch, ToolTabs, useToast } from "@/components/stage";
import type { BoardId, SensorConfig } from "../types";
import { BOARDS } from "../lib/boards";
import { estimateLink, generateCalibrationCode, generateFirmware } from "../lib/codegen";
import { downloadText } from "../lib/storage";
import { NumberField } from "./ui";

type Props = {
  board: BoardId;
  baudRate: number;
  intervalMs: number;
  sensors: SensorConfig[];
  scanAllPorts: boolean;
  calibratedAt: number | null;
  onInterval: (ms: number) => void;
  onScanAll: (v: boolean) => void;
  /** Firmware do ReflectLab conectado: pode receber o intervalo sem recarregar. */
  canSendInterval: boolean;
  onSendInterval: () => void;
};

/** Gerador de código Arduino: firmware de leitura e funções de calibração (.ino). */
export function ArduinoCodeGenerator(p: Props) {
  const [tab, setTab] = useState<"firmware" | "calibration">("firmware");
  const [copied, setCopied] = useState(false);
  const { addToast } = useToast();

  const firmware = useMemo(
    () => generateFirmware({ board: p.board, baudRate: p.baudRate, intervalMs: p.intervalMs, sensors: p.sensors, scanAllPorts: p.scanAllPorts }),
    [p.board, p.baudRate, p.intervalMs, p.sensors, p.scanAllPorts],
  );
  const calibration = useMemo(() => generateCalibrationCode({ board: p.board, sensors: p.sensors, calibratedAt: p.calibratedAt }), [p.board, p.sensors, p.calibratedAt]);
  const link = estimateLink({ board: p.board, baudRate: p.baudRate, intervalMs: p.intervalMs, sensors: p.sensors, scanAllPorts: p.scanAllPorts });
  const code = tab === "firmware" ? firmware : calibration;
  const filename = tab === "firmware" ? "reflectlab_leitura.ino" : "reflectlab_calibracao.ino";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      addToast("Não foi possível copiar. Selecione o código e copie manualmente.", "error");
    }
  };

  return (
    <div className="space-y-3">
      <ToolTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "firmware", label: "Leitura (carregar na placa)" },
          { value: "calibration", label: "Funções de calibração" },
        ]}
      />

      {tab === "firmware" ? (
        <div className="grid gap-3 lg:grid-cols-[1fr_16rem]">
          <ol className="list-decimal space-y-1 pl-5 text-[13px] text-base-content/75">
            <li>
              Abra a Arduino IDE, crie um sketch novo e cole o código (ou baixe o <code className="font-mono">.ino</code>).
            </li>
            <li>
              Em Ferramentas, escolha a placa <strong>{BOARDS[p.board].name}</strong> e a porta, e clique em Carregar.
              {p.board === "esp32" && " Para o ESP32, instale antes o pacote “esp32” da Espressif no Gerenciador de Placas."}
            </li>
            <li>Feche o Monitor Serial e clique em Conectar aqui em cima, com {p.baudRate} bps.</li>
          </ol>
          <div className="space-y-2 rounded-md border border-base-300 bg-base-200/40 p-2.5">
            <label className="flex items-center justify-between gap-2 text-[12px]">
              <span className="text-base-content/70">Intervalo de amostragem</span>
              <NumberField value={p.intervalMs} min={5} max={1000} suffix="ms" onValue={(v) => p.onInterval(Math.round(v))} className="h-7 w-24 font-mono" aria-label="Intervalo de amostragem em milissegundos" />
            </label>
            <ToolSwitch label="Enviar todas as portas analógicas" checked={p.scanAllPorts} onChange={p.onScanAll} className="text-[12px]" />
            <p className="text-[11px] text-base-content/50">Com a varredura, trocar a porta de um sensor aqui não exige carregar o código de novo.</p>
            {p.canSendInterval && (
              <ToolButton size="xs" icon={<Send />} onClick={p.onSendInterval} className="w-full">
                Enviar intervalo à placa conectada
              </ToolButton>
            )}
          </div>
        </div>
      ) : (
        <p className="text-[13px] text-base-content/70">
          Normalização, inversão e classificação com os limites {p.calibratedAt ? "da última calibração" : "atuais (ainda sem calibração)"}, para usar no programa do seu seguidor de linha. Salve como uma aba nova
          do seu sketch (o arquivo não tem <code className="font-mono">setup()</code> nem <code className="font-mono">loop()</code>).
        </p>
      )}

      {tab === "firmware" && !link.fits && (
        <InlineAlert type="warning" title="O baud rate não comporta esse intervalo">
          Cada linha tem cerca de {link.lineBytes} bytes e leva {link.msPerLine.toFixed(1)} ms para sair a {p.baudRate} bps. Aumente o baud rate ou o intervalo (no máximo ~{link.maxRateHz} leituras por segundo).
        </InlineAlert>
      )}
      {tab === "firmware" && p.sensors.some((s) => s.readingType === "rgb") && (
        <InlineAlert type="info">Sensores RGB precisam da biblioteca do modelo (TCS34725, TCS3200…): complete a função <code className="font-mono">readColor</code> no código.</InlineAlert>
      )}

      <div className="relative overflow-hidden rounded-lg border border-base-300 bg-base-200/50">
        <div className="flex items-center justify-between gap-2 border-b border-base-300 bg-base-100 px-3 py-1.5">
          <span className="font-mono text-[12px] text-base-content/60">{filename}</span>
          <span className="flex gap-1">
            <ToolButton size="xs" icon={copied ? <Check /> : <Copy />} onClick={copy}>
              {copied ? "Copiado" : "Copiar"}
            </ToolButton>
            <ToolButton size="xs" variant="primary" icon={<Download />} onClick={() => downloadText(filename, code, "text/x-arduino;charset=utf-8")}>
              Baixar .ino
            </ToolButton>
          </span>
        </div>
        <pre className="max-h-[420px] overflow-auto p-3 font-mono text-[12px] leading-relaxed" tabIndex={0} aria-label="Código Arduino gerado">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
}
