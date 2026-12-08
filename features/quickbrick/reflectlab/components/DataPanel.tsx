"use client";

import { useRef } from "react";
import { Circle, FileDown, FileUp, RotateCcw, Square, Table2 } from "lucide-react";
import { InlineAlert, ToolButton, ToolSection, useToast, useToolConfirm } from "@/components/stage";
import type { ReflectLabConfig } from "../types";
import { RECORD_LIMIT, type ReadingsSnapshot } from "../hooks/useSensorReadings";
import { defaultConfig, downloadText, exportConfigJson, parseConfig, rowsToCsv, type RecordedRow } from "../lib/storage";

type Props = {
  config: ReflectLabConfig;
  snapshot: ReadingsSnapshot;
  saveFailed: boolean;
  onReplace: (c: ReflectLabConfig) => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  getRows: () => RecordedRow[];
};

const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");

/** Exportação e importação (JSON), gravação de amostras (CSV) e linhas cruas da serial. */
export function DataPanel({ config, snapshot, saveFailed, onReplace, onStartRecording, onStopRecording, getRows }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();

  const importFile = async (f: File) => {
    if (f.size > 2_000_000) {
      addToast("Arquivo grande demais para uma configuração.", "error");
      return;
    }
    try {
      const next = parseConfig(JSON.parse(await f.text()));
      const ok = await confirm({
        title: "Importar configuração?",
        message: `Os ${config.sensors.length} sensores, calibrações e superfícies atuais serão substituídos pelos do arquivo (${next.sensors.length} sensores).`,
        confirmLabel: "Importar",
        intent: "default",
      });
      if (ok) {
        onReplace(next);
        addToast("Configuração importada.", "success");
      }
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Não foi possível ler o arquivo.", "error");
    }
  };

  const exportCsv = () => {
    const rows = getRows();
    if (!rows.length) {
      addToast("Nenhuma amostra gravada ainda.", "info");
      return;
    }
    downloadText(`reflectlab-amostras-${stamp()}.csv`, rowsToCsv(rows, config.sensors), "text/csv;charset=utf-8");
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-4">
        <ToolSection title="Configuração (JSON)">
          <p className="text-[12px] text-base-content/60">Sensores, portas, calibrações, limiares, inversões e superfícies ficam salvos neste navegador automaticamente. Exporte para levar a outro computador ou guardar uma versão.</p>
          {saveFailed && <InlineAlert type="warning">O navegador não deixou salvar (modo privado ou armazenamento cheio). Exporte o JSON para não perder a configuração.</InlineAlert>}
          <div className="flex flex-wrap gap-2">
            <ToolButton icon={<FileDown />} onClick={() => downloadText(`reflectlab-config-${stamp()}.json`, exportConfigJson(config), "application/json")}>
              Exportar JSON
            </ToolButton>
            <ToolButton icon={<FileUp />} onClick={() => file.current?.click()}>
              Importar JSON
            </ToolButton>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void importFile(f);
              }}
            />
            <ToolButton
              variant="danger"
              icon={<RotateCcw />}
              onClick={async () => {
                if (await confirm({ title: "Restaurar configuração padrão?", message: "Volta para 5 sensores analógicos no Arduino Uno, sem calibração nem superfícies.", confirmLabel: "Restaurar" })) onReplace(defaultConfig());
              }}
            >
              Restaurar padrão
            </ToolButton>
          </div>
        </ToolSection>

        <ToolSection title="Amostras registradas (CSV)">
          <p className="text-[12px] text-base-content/60">
            Grava cada leitura com o valor bruto, o normalizado e a superfície interpretada de cada sensor, e diz se o dado veio do dispositivo ou da simulação. Limite de {RECORD_LIMIT.toLocaleString("pt-BR")} linhas.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {snapshot.recording ? (
              <ToolButton variant="danger" icon={<Square />} onClick={onStopRecording}>
                Parar gravação
              </ToolButton>
            ) : (
              <ToolButton icon={<Circle className="fill-error text-error" />} onClick={onStartRecording}>
                {snapshot.recordedRows ? "Gravar de novo" : "Gravar amostras"}
              </ToolButton>
            )}
            <ToolButton icon={<Table2 />} onClick={exportCsv} disabled={!snapshot.recordedRows}>
              Exportar CSV
            </ToolButton>
            <span className="font-mono text-[12px] text-base-content/60" aria-live="polite">
              {snapshot.recordedRows.toLocaleString("pt-BR")} linhas{snapshot.recording ? " · gravando" : ""}
            </span>
          </div>
        </ToolSection>
      </div>

      <ToolSection title="Linhas recebidas da serial">
        <p className="text-[12px] text-base-content/60">
          As últimas linhas como chegaram, para conferir o formato do firmware. Pacotes inválidos: <strong className="font-mono">{snapshot.stats.invalid}</strong>
          {snapshot.stats.lastInvalid ? ` · último: ${snapshot.stats.lastInvalid}` : ""}
        </p>
        <pre className="h-56 overflow-auto rounded-md border border-base-300 bg-base-200/50 p-2 font-mono text-[11px] leading-relaxed" tabIndex={0} aria-label="Linhas recebidas">
          {snapshot.source === "demo" ? "No modo de demonstração não há linhas da serial." : snapshot.log.length ? snapshot.log.join("\n") : "Nada recebido ainda."}
        </pre>
      </ToolSection>
      {dialog}
    </div>
  );
}
