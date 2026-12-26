"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { BarChart3, Code2, Database, FlaskConical, Layers, Pause, Play, Plug, RotateCcw, ScanLine, SlidersHorizontal } from "lucide-react";
import { InlineAlert, Panel, Segmented, ToolButton, ToolScope, ToolTabs, Toolbar, ToolbarDivider, ToolbarGroup, ToolbarSpacer, useToast, useToolConfirm } from "@robostage/stageui";
import { cn } from "@robostage/stageui/lib";
import type { BoardId, DataSource, DetectionMode, ReflectLabConfig } from "../types";
import { BOARDS } from "../lib/boards";
import { floorRects, routeSway } from "../lib/demo";
import { presetSensors } from "../lib/sensors";
import type { CalibrationSurface } from "../hooks/useSensorCalibration";
import { useDemoSource } from "../hooks/useDemoSource";
import { useReflectLabConfig } from "../hooks/useReflectLabConfig";
import { useSensorReadings } from "../hooks/useSensorReadings";
import { useSerialConnection } from "../hooks/useSerialConnection";
import { staleAfterMs, useSurfaceDetection } from "../hooks/useSurfaceDetection";
import { ArduinoCodeGenerator } from "./ArduinoCodeGenerator";
import { CalibrationWizard } from "./CalibrationWizard";
import { DataPanel } from "./DataPanel";
import { DemoControls } from "./DemoControls";
import { SensorArrayPreview } from "./SensorArrayPreview";
import { SensorCard } from "./SensorCard";
import { SensorConfiguration } from "./SensorConfiguration";
import { SerialConnectionPanel, type LinkHealth } from "./SerialConnectionPanel";
import { SurfacesPanel } from "./SurfacesPanel";
import { ToolSpinner } from "@/components/kit";

const LiveReadingsChart = dynamic(() => import("./LiveReadingsChart"), {
  ssr: false,
  loading: () => <div className="grid h-64 place-items-center text-[13px] text-base-content/55">Carregando o gráfico…</div>,
});

type ToolTab = "calibration" | "chart" | "surfaces" | "code" | "data";

/** Ponto de entrada: espera a configuração salva (só existe no navegador). */
export default function ReflectLab() {
  const store = useReflectLabConfig();
  if (!store.config) {
    return (
      <div className="grid h-[480px] place-items-center rounded-xl border border-base-300 bg-base-100 text-[13px] text-base-content/55">
        <span className="flex items-center gap-2">
          <ToolSpinner /> Carregando o ReflectLab…
        </span>
      </div>
    );
  }
  return <ReflectLabWorkspace config={store.config} store={store} />;
}

function ReflectLabWorkspace({ config, store }: { config: ReflectLabConfig; store: ReturnType<typeof useReflectLabConfig> }) {
  const { update, setSensors, updateSensor, setBoard, setLayout, replace, saveFailed } = store;
  const { sensors, board, mode, surfaces, layout, intervalMs, baudRate } = config;
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const [source, setSource] = useState<DataSource>("serial");
  const [selectedPort, setSelectedPort] = useState<number | null>(null);
  const [openedAt, setOpenedAt] = useState<number | null>(null);
  const [tab, setTab] = useState<ToolTab>("calibration");
  const toolsRef = useRef<HTMLElement>(null);

  const readings = useSensorReadings({ sensors, mode, surfaces });
  const { snapshot, ingest, ingestLine, switchSource } = readings;

  const sourceRef = useRef(source);
  useEffect(() => {
    sourceRef.current = source;
  }, [source]);

  const serial = useSerialConnection({
    baudRate,
    onLine: (line) => {
      if (sourceRef.current === "serial") ingestLine(line);
    },
    onOpen: () => {
      switchSource("serial");
      setOpenedAt(performance.now());
    },
  });

  // Sem Web Serial (celular, Firefox, Safari): abre direto na demonstração.
  const autoDemo = useRef(false);
  useEffect(() => {
    if (autoDemo.current || serial.support.supported || !serial.support.reason) return;
    autoDemo.current = true;
    setSource("demo");
    switchSource("demo");
  }, [serial.support, switchSource]);

  const demoSrc = useDemoSource({
    active: source === "demo",
    sensors,
    board,
    focusY: layout.forward,
    intervalMs,
    onPacket: useCallback((v) => ingest(v, "demo"), [ingest]),
  });

  const detection = useSurfaceDetection({ sensors, snapshot, mode, surfaces, intervalMs });

  const changeSource = async (next: DataSource) => {
    if (next === source) return;
    if (next === "demo" && serial.isOpen) await serial.disconnect();
    setSource(next);
    switchSource(next);
  };

  /* ------------------------------------------------- estado do link */
  const sinceLast = snapshot.stats.lastPacketAt != null ? (snapshot.now - snapshot.stats.lastPacketAt) / 1000 : null;
  let health: LinkHealth;
  if (source === "demo") health = { kind: "demo" };
  else if (serial.status === "requesting") health = { kind: "busy", label: "Escolhendo porta…" };
  else if (serial.status === "opening") health = { kind: "busy", label: "Abrindo porta…" };
  else if (serial.status === "closing") health = { kind: "busy", label: "Desconectando…" };
  else if (serial.status === "error") health = { kind: "error" };
  else if (serial.status !== "open") health = { kind: "idle" };
  else if (sinceLast == null) health = snapshot.stats.invalid > 0 ? { kind: "garbage" } : { kind: "waiting", seconds: openedAt ? Math.max(0, Math.floor((snapshot.now - openedAt) / 1000)) : 0 };
  else if (sinceLast * 1000 > staleAfterMs(intervalMs)) health = { kind: "silent", seconds: Math.floor(sinceLast) };
  else health = { kind: "receiving", rateHz: snapshot.stats.rateHz };
  const receiving = source === "demo" ? snapshot.running : health.kind === "receiving";

  /* ------------------------------------------------------- ações */
  const applyPreset = async (n: number) => {
    if (n === sensors.length && sensors.every((s, i) => s.name === presetSensors(board, n)[i]?.name)) return;
    const ok =
      !config.calibratedAt && sensors.length <= 1
        ? true
        : await confirm({
            title: `Usar o conjunto de ${n} sensores?`,
            message: "Nomes, portas, limiares e calibração atuais dos sensores serão substituídos. As superfícies cadastradas ficam.",
            confirmLabel: "Trocar conjunto",
            intent: "default",
          });
    if (!ok) return;
    setSensors(presetSensors(board, n, layout));
    update({ calibratedAt: null });
  };

  const changeBoard = (b: BoardId) => {
    setBoard(b);
    if (BOARDS[b].defaultBaud !== baudRate && !serial.isOpen) update({ baudRate: BOARDS[b].defaultBaud });
  };

  const simulateSurface = (s: CalibrationSurface) => {
    demoSrc.patch({ preset: "fill", fill: s });
  };

  const goToTab = (t: ToolTab) => {
    setTab(t);
    requestAnimationFrame(() => toolsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const hello = snapshot.hello;
  const helloBoardMismatch = source === "serial" && hello?.board && hello.board in BOARDS && hello.board !== board ? (hello.board as BoardId) : null;
  const showMissing = source === "serial" && health.kind === "receiving" && detection.missingPorts.length > 0;
  const showQuickStart = source === "serial" && snapshot.stats.lastPacketAt == null && serial.status !== "open";
  const floor = source === "demo" ? (demoSrc.demo.preset === "custom" ? null : floorRects(demoSrc.demo.preset, demoSrc.demo.lineOffset - (demoSrc.demo.preset === "route" ? routeSway(demoSrc.time) : 0), layout.forward, demoSrc.demo.fill)) : null;

  return (
    <ToolScope className="overflow-hidden rounded-xl border border-base-300 bg-base-100">
      <SerialConnectionPanel
        source={source}
        onSourceChange={(s) => void changeSource(s)}
        board={board}
        onBoardChange={changeBoard}
        baudRate={baudRate}
        onBaudChange={(b) => update({ baudRate: b })}
        status={serial.status}
        supported={serial.support.supported}
        authorized={serial.authorized}
        selectedPort={selectedPort}
        onSelectPort={setSelectedPort}
        onConnect={() => void serial.connect(selectedPort ?? undefined)}
        onDisconnect={() => void serial.disconnect()}
        onRefreshPorts={() => void serial.refreshPorts()}
        health={health}
      />

      {source === "demo" && (
        <div className="flex items-center gap-2 border-b border-accent/40 bg-accent/15 px-3 py-1.5 text-[12px] font-semibold">
          <FlaskConical size={14} /> Modo de demonstração: todos os valores na tela são simulados.
          {serial.support.supported && (
            <button type="button" onClick={() => void changeSource("serial")} className="ml-auto underline-offset-2 hover:underline">
              Usar o robô
            </button>
          )}
        </div>
      )}

      <div className="space-y-2 px-3 pt-3 empty:hidden">
        {source === "serial" && !serial.support.supported && serial.support.reason && (
          <InlineAlert
            type="warning"
            title="Conexão USB indisponível neste navegador"
            action={
              <ToolButton size="xs" icon={<FlaskConical />} onClick={() => void changeSource("demo")}>
                Usar demonstração
              </ToolButton>
            }
          >
            {serial.support.reason}
          </InlineAlert>
        )}
        {source === "serial" && serial.error && (
          <InlineAlert type="error" onClose={serial.clearError}>
            {serial.error}
          </InlineAlert>
        )}
        {source === "serial" && health.kind === "waiting" && health.seconds >= 4 && (
          <InlineAlert type="warning" title="A porta abriu, mas nenhuma leitura chegou">
            Confira se o código do ReflectLab foi carregado na placa e se o baud rate é {baudRate} bps (o mesmo do <code className="font-mono">Serial.begin</code>). {BOARDS[board].tip}
          </InlineAlert>
        )}
        {source === "serial" && health.kind === "garbage" && (
          <InlineAlert type="warning" title="Chegam dados, mas fora do formato esperado" action={<ToolButton size="xs" onClick={() => goToTab("data")}>Ver linhas</ToolButton>}>
            {snapshot.stats.lastInvalid} Se aparecem caracteres estranhos, o baud rate está diferente do código. Se for texto do seu programa, carregue o código do ReflectLab.
          </InlineAlert>
        )}
        {helloBoardMismatch && (
          <InlineAlert type="info" action={<ToolButton size="xs" onClick={() => changeBoard(helloBoardMismatch)}>Trocar para {BOARDS[helloBoardMismatch].name}</ToolButton>}>
            O firmware diz que a placa é {BOARDS[helloBoardMismatch].name}, mas está selecionado {BOARDS[board].name}.
          </InlineAlert>
        )}
        {showMissing && (
          <InlineAlert type="warning" title="A placa não está enviando algumas portas" action={<ToolButton size="xs" icon={<Code2 />} onClick={() => goToTab("code")}>Gerar código</ToolButton>}>
            Sem leitura de {detection.missingPorts.join(", ")}. O código carregado na placa não corresponde às portas configuradas: gere e carregue de novo, ou ligue o envio de todas as portas analógicas.
            {snapshot.stats.unknownKeys.length > 0 && ` A placa envia ${snapshot.stats.unknownKeys.join(", ")}, que não estão em nenhum sensor.`}
          </InlineAlert>
        )}
      </div>

      <div className="grid lg:grid-cols-[minmax(280px,320px)_1fr]">
        {/* Visualização (primeiro no celular) */}
        <section aria-label="Visualização em tempo real" className="order-1 min-w-0 lg:order-2">
          <Toolbar label="Teste rápido" className="border-b-0 bg-transparent px-3 pt-2">
            <ToolbarGroup className="gap-1">
              {snapshot.running ? (
                <ToolButton icon={<Pause />} onClick={() => readings.setRunning(false)}>
                  Pausar
                </ToolButton>
              ) : (
                <ToolButton variant="primary" icon={<Play />} onClick={() => readings.setRunning(true)}>
                  Iniciar
                </ToolButton>
              )}
              <ToolButton icon={<RotateCcw />} onClick={readings.reset} title="Zera mínimos, máximos, histórico e contadores">
                Reiniciar
              </ToolButton>
            </ToolbarGroup>
            <ToolbarDivider />
            <Segmented<DetectionMode>
              label="Modo de detecção"
              value={mode}
              onChange={(m) => update({ mode: m })}
              options={[
                { value: "reflectance", label: "Refletância", icon: <ScanLine />, title: "Claro, escuro e intermediário (sensores IR)" },
                { value: "color", label: "Cores", icon: <Layers />, title: "Sensores RGB ou de identificação de cor" },
              ]}
            />
            <ToolbarSpacer />
            <span className="font-mono text-[11px] text-base-content/50">
              {snapshot.stats.packets.toLocaleString("pt-BR")} pacotes
              {snapshot.stats.invalid ? ` · ${snapshot.stats.invalid} inválidos` : ""}
            </span>
          </Toolbar>

          <div className="space-y-3 p-3 pt-1">
            {source === "demo" && <DemoControls demo={demoSrc.demo} sensors={sensors} board={board} onPatch={demoSrc.patch} onManual={demoSrc.setManual} onResetRoute={demoSrc.resetRoute} />}

            {showQuickStart && (
              <ol className="grid gap-2 sm:grid-cols-3" aria-label="Como começar">
                {[
                  { n: 1, title: "Carregue o código", body: "Gere o código com as portas configuradas e carregue pela Arduino IDE.", action: <ToolButton size="xs" icon={<Code2 />} onClick={() => goToTab("code")}>Ver código Arduino</ToolButton> },
                  { n: 2, title: "Conecte o robô", body: "Cabo USB, placa e baud rate certos, e clique em Conectar.", action: <ToolButton size="xs" variant="primary" icon={<Plug />} disabled={!serial.support.supported} onClick={() => void serial.connect(selectedPort ?? undefined)}>Conectar</ToolButton> },
                  { n: 3, title: "Passe sobre a linha", body: "Os sensores mudam de cor sozinhos. Sem robô? Use a demonstração.", action: <ToolButton size="xs" icon={<FlaskConical />} onClick={() => void changeSource("demo")}>Experimentar sem robô</ToolButton> },
                ].map((s) => (
                  <li key={s.n} className="flex flex-col gap-1.5 rounded-lg border border-base-300 bg-base-100 p-3">
                    <span className="flex items-center gap-2 text-[13px] font-bold">
                      <span className="grid size-5 place-items-center rounded-full bg-primary text-[11px] text-primary-content">{s.n}</span>
                      {s.title}
                    </span>
                    <span className="flex-1 text-[12px] text-base-content/65">{s.body}</span>
                    <span>{s.action}</span>
                  </li>
                ))}
              </ol>
            )}

            <div className="grid gap-3 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <SensorArrayPreview views={detection.views} mode={mode} floor={floor} travel={demoSrc.travel} connected={serial.isOpen} />
              <div className="flex flex-col gap-2">
                <div className="rounded-lg border border-base-300 bg-base-100 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Leitura do conjunto</p>
                  {detection.hint ? (
                    <>
                      <p className={cn("mt-1 text-[15px] font-bold", detection.hint.tone === "warning" && "text-warning", detection.hint.tone === "success" && "text-success")}>{detection.hint.title}</p>
                      <p className="mt-0.5 text-[12px] text-base-content/65">{detection.hint.detail}</p>
                    </>
                  ) : (
                    <p className="mt-1 text-[13px] text-base-content/55">{sensors.length < 2 ? "Com um sensor só, cada leitura vale sozinha." : "Aguardando leituras."}</p>
                  )}
                  <p className="mt-2 border-t border-base-300 pt-2 text-[11px] text-base-content/50">
                    Curva, cruzamento e descontinuidade nunca saem de um sensor só: dependem da combinação das leituras, da posição dos sensores e da sequência no tempo.
                  </p>
                </div>
                <ul className="grid grid-cols-2 gap-2 text-[12px]" aria-label="Legenda">
                  <li className="flex items-center gap-2 rounded-md border border-base-300 bg-base-100 px-2 py-1.5">
                    <span className="size-3.5 rounded-sm border border-base-content/20 bg-[#f5f5f4]" /> Claro (0)
                  </li>
                  <li className="flex items-center gap-2 rounded-md border border-base-300 bg-base-100 px-2 py-1.5">
                    <span className="size-3.5 rounded-sm border border-base-content/20 bg-[#18181b]" /> Escuro (1)
                  </li>
                  <li className="flex items-center gap-2 rounded-md border border-base-300 bg-base-100 px-2 py-1.5">
                    <span className="size-3.5 rounded-sm border border-base-content/20 bg-[#8a8a8a]" /> Intermediário
                  </li>
                  <li className="flex items-center gap-2 rounded-md border border-base-300 bg-base-100 px-2 py-1.5">
                    <span className="size-3.5 rounded-sm border border-dashed border-base-content/40" /> Sem leitura
                  </li>
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 2xl:grid-cols-4 min-[1800px]:grid-cols-5">
              {detection.views.map((v) => (
                <SensorCard key={v.sensor.id} view={v} mode={mode} source={snapshot.source} running={snapshot.running} onChange={updateSensor} />
              ))}
            </div>
          </div>
        </section>

        {/* Configuração */}
        <aside aria-label="Configuração dos sensores" className="order-2 border-t border-base-300 lg:order-1 lg:border-r lg:border-t-0">
          <Panel title="Configuração dos sensores" icon={<SlidersHorizontal />} collapsible padded={false} className="rounded-none border-0">
            <SensorConfiguration
              board={board}
              sensors={sensors}
              layout={layout}
              onSensors={setSensors}
              onSensor={updateSensor}
              onLayout={setLayout}
              onPreset={(n) => void applyPreset(n)}
            />
          </Panel>
        </aside>
      </div>

      {/* Ferramentas complementares */}
      <section ref={toolsRef} aria-label="Ferramentas complementares" className="scroll-mt-4 border-t border-base-300 bg-base-200/30">
        <div className="overflow-x-auto px-3">
          <ToolTabs<ToolTab>
            value={tab}
            onChange={setTab}
            className="min-w-max"
            tabs={[
              { value: "calibration", label: <span className="inline-flex items-center gap-1.5"><SlidersHorizontal size={14} />Calibração</span> },
              { value: "chart", label: <span className="inline-flex items-center gap-1.5"><BarChart3 size={14} />Gráfico</span> },
              { value: "surfaces", label: <span className="inline-flex items-center gap-1.5"><Layers size={14} />Superfícies</span>, count: surfaces.length || undefined },
              { value: "code", label: <span className="inline-flex items-center gap-1.5"><Code2 size={14} />Código Arduino</span> },
              { value: "data", label: <span className="inline-flex items-center gap-1.5"><Database size={14} />Exportar e importar</span> },
            ]}
          />
        </div>
        <div className="p-3 sm:p-4">
          {tab === "calibration" && (
            <CalibrationWizard
              sensors={sensors}
              surfaces={surfaces}
              subscribe={readings.subscribe}
              source={source}
              receiving={receiving}
              onSimulateSurface={source === "demo" ? simulateSurface : undefined}
              onApply={({ sensors: next, surfaces: nextSurfaces }) => {
                update({ sensors: next, surfaces: nextSurfaces, calibratedAt: Date.now() });
                addToast("Calibração aplicada aos sensores.", "success");
              }}
            />
          )}
          {tab === "chart" && <LiveReadingsChart sensors={sensors} history={snapshot.history} onClear={readings.clearHistory} />}
          {tab === "surfaces" && <SurfacesPanel sensors={sensors} surfaces={surfaces} mode={mode} receiving={receiving} subscribe={readings.subscribe} onChange={(next) => update({ surfaces: next })} />}
          {tab === "code" && (
            <ArduinoCodeGenerator
              board={board}
              baudRate={baudRate}
              intervalMs={intervalMs}
              sensors={sensors}
              scanAllPorts={config.scanAllPorts}
              calibratedAt={config.calibratedAt}
              onInterval={(ms) => update({ intervalMs: ms })}
              onScanAll={(v) => update({ scanAllPorts: v })}
              canSendInterval={serial.isOpen && hello?.firmware === "reflectlab"}
              onSendInterval={async () => {
                const ok = await serial.send(`INTERVAL ${intervalMs}`);
                addToast(ok ? `Intervalo de ${intervalMs} ms enviado à placa.` : "Não foi possível enviar à placa.", ok ? "success" : "error");
              }}
            />
          )}
          {tab === "data" && (
            <DataPanel
              config={config}
              snapshot={snapshot}
              saveFailed={saveFailed}
              onReplace={replace}
              onStartRecording={readings.startRecording}
              onStopRecording={readings.stopRecording}
              getRows={readings.getRecordedRows}
            />
          )}
        </div>
      </section>
      {dialog}
    </ToolScope>
  );
}
