"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, Check, Cpu, LayoutDashboard, Map as MapIcon, Table2, ToyBrick } from "lucide-react";
import { InlineAlert, ToolButton, ToolInput, ToolSelect } from "@/components/stage/tool/Tool";
import { Code } from "@/components/stage/core/Typography";
import {
  createAnatixLab,
  updateAnatixLab,
} from "@/features/labtest/anatix/actions";
import {
  ANATIX_BAUD_RATES,
  DEFAULT_ANATIX_CONFIG,
  type AnatixLabConfig,
  type AnatixLabRecord,
  type AnatixTransport,
  type AnatixViewKey,
} from "@/features/labtest/anatix/types";

import { unwrapAction } from "@/lib/action-result";
const VIEW_OPTIONS: { key: AnatixViewKey; label: string; hint: string; icon: typeof BarChart3 }[] = [
  {
    key: "custom",
    label: "Meu painel",
    hint: "Blocos que você monta: linhas, área, barras, dispersão, histograma, medidores, radar e tabelas",
    icon: LayoutDashboard,
  },
  { key: "charts", label: "Gráficos", hint: "Métricas no tempo, loop, seções e eventos", icon: BarChart3 },
  { key: "maps", label: "Mapas", hint: "Mapa XY, mapa de calor e mapa de estados", icon: MapIcon },
  { key: "tables", label: "Tabelas", hint: "Resumo das métricas, eventos e console", icon: Table2 },
];

const TRANSPORT_OPTIONS: { key: AnatixTransport; label: string; hint: string; icon: typeof Cpu }[] = [
  {
    key: "serial",
    label: "Arduino, ESP32 e outras placas",
    hint: "Biblioteca Anatix em C, pelo cabo USB (OBR e projetos próprios)",
    icon: Cpu,
  },
  {
    key: "pybricks",
    label: "LEGO com Pybricks",
    hint: "SPIKE, Robot Inventor e hubs Powered Up, por Bluetooth ou cabo USB (FLL)",
    icon: ToyBrick,
  },
];

export function AnatixLabForm({
  lab,
  onDone,
  defaultTransport,
}: {
  lab?: AnatixLabRecord;
  onDone?: (lab: AnatixLabRecord) => void;
  /** Conexão pré-selecionada ao criar (ex.: "pybricks" vindo da página da FLL). */
  defaultTransport?: AnatixTransport;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(lab?.name ?? "");
  const [description, setDescription] = useState(lab?.description ?? "");
  const [config, setConfig] = useState<AnatixLabConfig>(
    lab?.config ?? { ...DEFAULT_ANATIX_CONFIG, transport: defaultTransport ?? DEFAULT_ANATIX_CONFIG.transport },
  );

  const noView = !Object.values(config.views).some(Boolean);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (noView) return setError("Escolha ao menos uma forma de análise.");
    setError(null);
    startTransition(async () => {
      try {
        const saved = lab
          ? unwrapAction(await updateAnatixLab({ labId: lab.id, name, description, config }))
          : unwrapAction(await createAnatixLab({ name, description, config }));
        onDone?.(saved);
        if (!lab) router.push(`/dashboard/labtest/anatix/${saved.id}`);
        else router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível salvar.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold text-base-content/70">Nome do laboratório</span>
        <ToolInput
          className="w-full"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          placeholder="Ex.: Seguidor de linha — PID"
          required
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold text-base-content/70">Descrição (opcional)</span>
        <textarea
          className="w-full resize-none rounded-md border border-base-300 bg-base-100 px-2.5 py-2 text-[13px] transition-colors placeholder:text-base-content/40 hover:border-base-content/30 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={400}
          rows={2}
          placeholder="O que este laboratório vai analisar?"
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-xs font-semibold text-base-content/70">Robô</legend>
        {TRANSPORT_OPTIONS.map(({ key, label, hint, icon: Icon }) => (
          <label
            key={key}
            className="flex cursor-pointer items-center gap-3 rounded-md border border-base-300 bg-base-100 p-2.5 transition-colors duration-[var(--duration-fast)] hover:border-base-content/25 has-[:checked]:border-primary/50 has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/30"
          >
            <input
              type="radio"
              name="anatix-transport"
              className="radio radio-primary radio-xs"
              checked={config.transport === key}
              onChange={() => setConfig({ ...config, transport: key })}
            />
            <Icon className="size-4 text-base-content/60" />
            <span className="flex flex-col">
              <span className="text-[13px] font-semibold">{label}</span>
              <span className="text-[11px] text-base-content/50">{hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {config.transport === "serial" ? (
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-base-content/70">Baud rate</span>
          <ToolSelect
            className="w-full"
            value={config.baudRate}
            onChange={(e) => setConfig({ ...config, baudRate: Number(e.target.value) })}
          >
            {ANATIX_BAUD_RATES.map((b) => (
              <option key={b} value={b}>
                {b.toLocaleString("pt-BR")} {b === 115200 ? "(padrão)" : ""}
              </option>
            ))}
          </ToolSelect>
          <span className="text-[11px] text-base-content/50">
            Precisa ser igual ao <Code>Serial.begin()</Code> do robô.
          </span>
        </label>
      ) : (
        <InlineAlert type="info">
          No Pybricks Code, adicione o arquivo <Code>anatix.py</Code> ao projeto e use{" "}
          <Code>anx.begin(&quot;MeuRobo&quot;, hub)</Code>. Biblioteca e exemplos em{" "}
          <Link href="/fll/anatix" className="font-semibold text-primary hover:underline" target="_blank">
            /fll/anatix
          </Link>
          .
        </InlineAlert>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-xs font-semibold text-base-content/70">Formas de análise</legend>
        {VIEW_OPTIONS.map(({ key, label, hint, icon: Icon }) => (
          <label
            key={key}
            className="flex cursor-pointer items-center gap-3 rounded-md border border-base-300 bg-base-100 p-2.5 transition-colors duration-[var(--duration-fast)] hover:border-base-content/25 has-[:checked]:border-primary/50 has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/30"
          >
            <input
              type="checkbox"
              className="checkbox checkbox-primary checkbox-xs"
              checked={config.views[key]}
              onChange={(e) =>
                setConfig({ ...config, views: { ...config.views, [key]: e.target.checked } })
              }
            />
            <Icon className="size-4 text-base-content/60" />
            <span className="flex flex-col">
              <span className="text-[13px] font-semibold">{label}</span>
              <span className="text-[11px] text-base-content/50">{hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {(error || noView) && (
        <InlineAlert type={error ? "error" : "warning"}>{error ?? "Escolha ao menos uma forma de análise."}</InlineAlert>
      )}

      <div className="sticky bottom-0 -mx-1 bg-base-100 px-1 pt-1">
        <ToolButton
          type="submit"
          variant="primary"
          size="md"
          className="w-full"
          disabled={pending || noView}
          icon={pending ? <span className="loading loading-spinner loading-xs" /> : <Check />}
        >
          {lab ? "Salvar alterações" : "Criar laboratório"}
        </ToolButton>
      </div>
    </form>
  );
}
