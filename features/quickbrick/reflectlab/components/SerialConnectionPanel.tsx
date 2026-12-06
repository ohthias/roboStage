"use client";

import { Cable, FlaskConical, Plug, PlugZap, RefreshCw, Unplug, Usb } from "lucide-react";
import { Segmented, ToolBadge, ToolButton, ToolSelect, Toolbar, ToolbarDivider, ToolbarGroup, ToolbarSpacer } from "@/components/stage";
import type { BoardId, DataSource } from "../types";
import { BAUD_RATES, BOARD_LIST, usbVendorName } from "../lib/boards";
import type { AuthorizedPort, SerialStatus } from "../hooks/useSerialConnection";

export type LinkHealth =
  | { kind: "demo" }
  | { kind: "idle" }
  | { kind: "busy"; label: string }
  | { kind: "waiting"; seconds: number }
  | { kind: "receiving"; rateHz: number }
  | { kind: "silent"; seconds: number }
  | { kind: "garbage" }
  | { kind: "error" };

type Props = {
  source: DataSource;
  onSourceChange: (s: DataSource) => void;
  board: BoardId;
  onBoardChange: (b: BoardId) => void;
  baudRate: number;
  onBaudChange: (b: number) => void;
  status: SerialStatus;
  supported: boolean;
  authorized: AuthorizedPort[];
  selectedPort: number | null;
  onSelectPort: (i: number | null) => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onRefreshPorts: () => void;
  health: LinkHealth;
};

function HealthBadge({ health }: { health: LinkHealth }) {
  switch (health.kind) {
    case "demo":
      return (
        <ToolBadge tone="accent" dot>
          Demonstração · dados simulados
        </ToolBadge>
      );
    case "idle":
      return <ToolBadge tone="ink">Desconectado</ToolBadge>;
    case "busy":
      return (
        <ToolBadge tone="info">
          <span className="loading loading-spinner loading-xs" /> {health.label}
        </ToolBadge>
      );
    case "waiting":
      return (
        <ToolBadge tone={health.seconds >= 4 ? "warning" : "info"} dot>
          {health.seconds >= 4 ? "Conectado, mas sem dados" : "Conectado · aguardando dados"}
        </ToolBadge>
      );
    case "receiving":
      return (
        <ToolBadge tone="success" dot>
          Recebendo · {health.rateHz} Hz
        </ToolBadge>
      );
    case "silent":
      return (
        <ToolBadge tone="warning" dot>
          Sem dados há {health.seconds} s
        </ToolBadge>
      );
    case "garbage":
      return (
        <ToolBadge tone="warning" dot>
          Dados fora do formato
        </ToolBadge>
      );
    case "error":
      return (
        <ToolBadge tone="secondary" dot>
          Erro na conexão
        </ToolBadge>
      );
  }
}

/** Barra superior: fonte dos dados, placa, porta, baud rate, conexão e estado. */
export function SerialConnectionPanel(p: Props) {
  const open = p.status === "open";
  const busy = p.status === "requesting" || p.status === "opening" || p.status === "closing";
  return (
    <Toolbar label="Conexão" className="gap-x-2 gap-y-2 px-3 py-2">
      <ToolbarGroup>
        <Segmented<DataSource>
          label="Fonte dos dados"
          value={p.source}
          onChange={p.onSourceChange}
          options={[
            { value: "serial", label: "Robô via USB", icon: <Usb /> },
            { value: "demo", label: "Demonstração", icon: <FlaskConical /> },
          ]}
        />
      </ToolbarGroup>
      <ToolbarDivider />
      <ToolbarGroup className="gap-1.5">
        <label className="sr-only" htmlFor="rl-board">
          Placa
        </label>
        <ToolSelect id="rl-board" value={p.board} onChange={(e) => p.onBoardChange(e.target.value as BoardId)} className="w-[9.5rem]" title="Placa">
          {BOARD_LIST.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </ToolSelect>
        <label className="sr-only" htmlFor="rl-baud">
          Baud rate
        </label>
        <ToolSelect id="rl-baud" value={p.baudRate} onChange={(e) => p.onBaudChange(Number(e.target.value))} className="w-[7.5rem] font-mono" title="Baud rate (velocidade da serial)">
          {BAUD_RATES.map((b) => (
            <option key={b} value={b}>
              {b} bps
            </option>
          ))}
        </ToolSelect>
      </ToolbarGroup>

      {p.source === "serial" && (
        <>
          <ToolbarDivider />
          <ToolbarGroup className="gap-1.5">
            <label className="sr-only" htmlFor="rl-port">
              Porta serial
            </label>
            <ToolSelect
              id="rl-port"
              value={p.selectedPort ?? ""}
              onChange={(e) => p.onSelectPort(e.target.value === "" ? null : Number(e.target.value))}
              disabled={!p.supported || open || busy}
              className="w-[11.5rem]"
              title="Porta serial"
            >
              <option value="">Escolher porta no navegador…</option>
              {p.authorized.map((a) => (
                <option key={a.index} value={a.index}>
                  Porta {a.index + 1}
                  {usbVendorName(a.info.usbVendorId) ? ` · ${usbVendorName(a.info.usbVendorId)}` : ""}
                </option>
              ))}
            </ToolSelect>
            {p.supported && p.authorized.length > 0 && !open && <ToolButton variant="ghost" size="sm" className="px-1.5" aria-label="Atualizar portas" title="Atualizar portas" icon={<RefreshCw />} onClick={p.onRefreshPorts} />}
            {open ? (
              <ToolButton variant="outline" icon={<Unplug />} onClick={p.onDisconnect}>
                Desconectar
              </ToolButton>
            ) : (
              <ToolButton variant="primary" icon={busy ? <span className="loading loading-spinner loading-xs" /> : p.selectedPort != null ? <Plug /> : <PlugZap />} onClick={p.onConnect} disabled={!p.supported || busy}>
                Conectar
              </ToolButton>
            )}
          </ToolbarGroup>
        </>
      )}

      <ToolbarSpacer />
      <span className="flex items-center gap-1.5" role="status" aria-live="polite">
        <Cable size={14} className="text-base-content/40" aria-hidden />
        <HealthBadge health={p.health} />
      </span>
    </Toolbar>
  );
}
