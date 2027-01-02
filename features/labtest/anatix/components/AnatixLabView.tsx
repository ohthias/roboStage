"use client";

import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  Bluetooth,
  Cable,
  Database,
  LayoutDashboard,
  Map as MapIcon,
  Pause,
  Play,
  Plug,
  RotateCcw,
  Settings2,
  Square,
  Table2,
  ToyBrick,
  Trash2,
  Unplug,
  Zap,
} from "lucide-react";
import {
  appendAnatixFrames,
  deleteAnatixLab,
  deleteAnatixSession,
  endAnatixSession,
  getAnatixSessionFrames,
  startAnatixSession,
  updateAnatixLab,
} from "@/features/labtest/anatix/actions";
import { useAnatixSerial, type AnatixSerialHandlers, type AnatixStatus } from "@/features/labtest/anatix/hooks/useAnatixSerial";
import { useAnatixPybricks } from "@/features/labtest/anatix/hooks/useAnatixPybricks";
import type { PybricksTransportKind } from "@/features/labtest/anatix/lib/pybricks";
import { ANATIX_COMMANDS } from "@/features/labtest/anatix/lib/protocol";
import { AnatixStore } from "@/features/labtest/anatix/lib/store";
import { fmtMs, fmtNum } from "@/features/labtest/anatix/lib/analysis";
import { fmtDate } from "@/features/labtest/components/shared";
import type {
  AnatixFrame,
  AnatixLabConfig,
  AnatixLabRecord,
  AnatixSessionRecord,
  AnatixViewKey,
} from "@/features/labtest/anatix/types";
import { AnatixCharts } from "./AnatixCharts";
import { AnatixDashboard } from "./AnatixDashboard";
import { AnatixMaps } from "./AnatixMaps";
import { AnatixTables } from "./AnatixTables";
import { AnatixLabForm } from "./AnatixLabForm";

import { unwrapAction } from "@/lib/action-result";
import { IconButton, InfoTile, InlineAlert, Panel, ToolBadge, ToolButton, ToolDialog, ToolSelect, ToolSwitch, ToolTabs } from "@robostage/stageui/tool/Tool";
import { kit } from "@robostage/stageui/tool/kit-classes";
import { Code, Highlight, Kbd } from "@robostage/stageui/core/Typography";
import type { Tone } from "@robostage/stageui/lib";
import { useHotkey } from "@/features/labtest/hooks/useHotkey";
import { ToolSpinner, ToolTable } from "@/components/kit";

const FLUSH_MS = 2000;
const BATCH_SIZE = 1500;
const UI_TICK_MS = 250;
/** Tentativas de gravar um lote (uma a cada FLUSH_MS) antes de desistir dele. */
const MAX_TRIES = 15;

/** Estado da conexão: rótulo + tom do ToolBadge (+ pulso enquanto espera). */
const STATUS_META: Record<AnatixStatus, { label: string; tone: Tone; pulse?: boolean }> = {
  unsupported: { label: "Navegador sem Web Serial", tone: "warning" },
  idle: { label: "Desconectado", tone: "ink" },
  opening: { label: "Abrindo porta…", tone: "info", pulse: true },
  handshake: { label: "Verificando conexão…", tone: "info", pulse: true },
  connected: { label: "Conectado", tone: "success" },
  silent: { label: "Sem dados do robô", tone: "warning", pulse: true },
  error: { label: "Falha na conexão", tone: "primary" },
};

/** Rótulos que mudam quando o robô é um hub LEGO com Pybricks. */
const PYBRICKS_STATUS_LABEL: Partial<Record<AnatixStatus, string>> = {
  unsupported: "Navegador sem Web Bluetooth/WebUSB",
  opening: "Conectando ao hub…",
};

const HUB_KIND_LABEL: Record<PybricksTransportKind, string> = { ble: "Bluetooth", usb: "Cabo USB" };

const VIEW_TABS: { key: AnatixViewKey; label: string; icon: typeof BarChart3 }[] = [
  { key: "custom", label: "Meu painel", icon: LayoutDashboard },
  { key: "charts", label: "Gráficos", icon: BarChart3 },
  { key: "maps", label: "Mapas", icon: MapIcon },
  { key: "tables", label: "Tabelas", icon: Table2 },
];

type Source = { kind: "live" } | { kind: "saved"; session: AnatixSessionRecord; store: AnatixStore };

export function AnatixLabView({
  lab,
  sessions,
  banner,
}: {
  lab: AnatixLabRecord;
  sessions: AnatixSessionRecord[];
  /** Faixa da sessão de treino em andamento (laboratórios de equipe). */
  banner?: ReactNode;
}) {
  const router = useRouter();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [config, setConfig] = useState<AnatixLabConfig>(lab.config);

  // Store ao vivo: objeto mutável, a UI lê com throttle via `version`.
  const [live] = useState(() => new AnatixStore());
  const [version, setVersion] = useState(0);
  const [paused, setPaused] = useState(false);
  const [source, setSource] = useState<Source>({ kind: "live" });
  const [loadingSession, setLoadingSession] = useState<string | null>(null);

  const enabledViews = VIEW_TABS.filter((v) => config.views[v.key]);
  const [view, setView] = useState<AnatixViewKey>(enabledViews[0]?.key ?? "charts");
  const currentView = config.views[view] ? view : (enabledViews[0]?.key ?? "charts");

  // ---- Gravação no banco ----------------------------------------------------
  const [record, setRecord] = useState(true);
  const [saveInfo, setSaveInfo] = useState({ saved: 0, failed: 0, active: false });
  const [saveError, setSaveError] = useState<string | null>(null);
  const sessionIdRef = useRef<Promise<string | null> | null>(null);
  const pendingRef = useRef<AnatixFrame[]>([]);
  const batchRef = useRef(0);
  const lotRef = useRef<AnatixFrame[] | null>(null);
  const triesRef = useRef(0);
  const flushingRef = useRef<Promise<void> | null>(null);
  const recordRef = useRef(record);
  useEffect(() => {
    recordRef.current = record;
  }, [record]);

  const flush = useCallback(async () => {
    if (flushingRef.current) return flushingRef.current;
    const run = (async () => {
      const sessionId = await sessionIdRef.current;
      if (!sessionId) return;
      while (lotRef.current || pendingRef.current.length) {
        // O lote que falhou volta igual, com o mesmo número: o servidor
        // reconhece se ele já tinha sido gravado.
        const chunk = (lotRef.current ??= pendingRef.current.splice(0, BATCH_SIZE));
        try {
          unwrapAction(await appendAnatixFrames({ sessionId, batch: batchRef.current, frames: chunk }));
          setSaveInfo((s) => ({ ...s, saved: s.saved + chunk.length }));
          setSaveError(null);
        } catch (err) {
          if (++triesRef.current < MAX_TRIES) {
            setSaveError("Sem conexão com o servidor. Os dados ficam aqui e serão reenviados.");
            break;
          }
          setSaveInfo((s) => ({ ...s, failed: s.failed + chunk.length }));
          setSaveError(err instanceof Error ? err.message : "Falha ao gravar frames.");
        }
        lotRef.current = null;
        triesRef.current = 0;
        batchRef.current++;
      }
    })();
    flushingRef.current = run;
    await run;
    flushingRef.current = null;
  }, []);

  const isPybricks = config.transport === "pybricks";

  const handlers: AnatixSerialHandlers = {
    onFrame: (frame) => {
      live.add(frame);
      if (recordRef.current && sessionIdRef.current) pendingRef.current.push(frame);
    },
    onConsole: (text) => live.addConsole(text, "serial"),
    onInvalid: () => live.addInvalid(),
    onConnected: (hello) => {
      // Pybricks: cada execução do programa é uma sessão; começa a tela do zero.
      if (isPybricks && live.frameCount > 0) {
        live.reset();
        setVersion(live.version);
      }
      live.addConsole(
        hello
          ? `Conectado: ${hello.robot} (${hello.board}), protocolo v${hello.version}, relatórios a cada ${hello.periodMs} ms.`
          : "Conectado (o robô não enviou o frame H).",
        "system",
      );
      if (!recordRef.current) return;
      setSaveError(null);
      batchRef.current = 0;
      lotRef.current = null;
      triesRef.current = 0;
      pendingRef.current = []; // o frame H chega logo em seguida via onFrame
      setSaveInfo({ saved: 0, failed: 0, active: true });
      sessionIdRef.current = startAnatixSession({
        labId: lab.id,
        robotName: hello?.robot ?? null,
        board: hello?.board ?? null,
        protocolVersion: hello?.version ?? null,
        baudRate: isPybricks ? null : config.baudRate,
      })
        .then((r) => unwrapAction(r).sessionId)
        .catch((err) => {
          setSaveError(err instanceof Error ? err.message : "Não foi possível criar a sessão.");
          return null;
        });
    },
    onClosed: async (reason) => {
      live.addConsole(reason ?? "Desconectado.", "system");
      const pendingSession = sessionIdRef.current;
      if (!pendingSession) return;
      const totals = {
        frameCount: live.frameCount,
        invalidFrames: live.invalidFrames,
        droppedFrames: live.droppedByRobot,
        summary: live.summary(),
      };
      // Última chance de gravar o que ficou para trás.
      for (let i = 0; i < 3; i++) {
        await flush();
        if (!lotRef.current && !pendingRef.current.length) break;
        await new Promise((r) => setTimeout(r, 1000));
      }
      const sessionId = await pendingSession;
      // Se o programa já recomeçou, os lotes na fila são da sessão nova.
      if (sessionIdRef.current === pendingSession) {
        const lost = (lotRef.current?.length ?? 0) + pendingRef.current.length;
        sessionIdRef.current = null;
        lotRef.current = null;
        pendingRef.current = [];
        setSaveInfo((s) => ({ ...s, failed: s.failed + lost, active: false }));
      }
      if (!sessionId) return;
      try {
        unwrapAction(await endAnatixSession({
          sessionId,
          ...totals,
        }));
        router.refresh();
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : "Não foi possível encerrar a sessão.");
      }
    },
  };

  // Os dois hooks ficam montados; só o da conexão escolhida no laboratório é usado.
  const serial = useAnatixSerial(config.baudRate, handlers);
  const pybricks = useAnatixPybricks(handlers);
  const conn = isPybricks ? pybricks : serial;

  // Gravação periódica em lotes.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (lotRef.current || pendingRef.current.length) void flush();
    }, FLUSH_MS);
    return () => window.clearInterval(id);
  }, [flush]);

  // Redesenho com throttle.
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setVersion((v) => (v === live.version ? v : live.version));
    }, UI_TICK_MS);
    return () => window.clearInterval(id);
  }, [live, paused]);

  const connected = conn.status === "connected" || conn.status === "silent";
  const busy = conn.status === "opening" || (!isPybricks && conn.status === "handshake");
  const hubLinked = isPybricks && pybricks.hub !== null;

  function resetLive() {
    live.reset();
    setVersion(live.version);
    setSource({ kind: "live" });
  }

  function startConnection(reuseKnown: boolean) {
    resetLive();
    void serial.connect({ reuseKnown });
  }

  function startPybricks(kind: PybricksTransportKind) {
    resetLive();
    void pybricks.connect(kind);
  }

  // Cada execução do programa no hub é uma sessão nova: limpa a tela ao iniciar.
  function startHubProgram() {
    resetLive();
    void pybricks.startProgram();
  }

  // ---- Configuração persistida (métricas do gráfico, eixos do mapa) ---------
  const saveTimer = useRef<number | null>(null);
  function patchConfig(patch: Partial<AnatixLabConfig>) {
    const next = { ...config, ...patch };
    setConfig(next);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      updateAnatixLab({ labId: lab.id, config: next })
        .then(unwrapAction)
        .catch(() => setSaveError("Não foi possível salvar a configuração do painel."));
    }, 800);
  }

  // ---- Sessões salvas -------------------------------------------------------
  const [, startTransition] = useTransition();
  async function openSession(session: AnatixSessionRecord) {
    setLoadingSession(session.id);
    try {
      const { frames } = unwrapAction(await getAnatixSessionFrames(session.id));
      const store = new AnatixStore();
      for (const f of frames) store.add(f);
      setSource({ kind: "saved", session, store });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Não foi possível abrir a sessão.");
    } finally {
      setLoadingSession(null);
    }
  }

  // Confirmações no ToolDialog (no lugar de confirm()).
  const [confirmSession, setConfirmSession] = useState<AnatixSessionRecord | null>(null);
  const [confirmLab, setConfirmLab] = useState(false);
  const [removing, setRemoving] = useState(false);

  function removeSession(session: AnatixSessionRecord) {
    if (source.kind === "saved" && source.session.id === session.id) setSource({ kind: "live" });
    setRemoving(true);
    startTransition(async () => {
      try {
        unwrapAction(await deleteAnatixSession(session.id));
        router.refresh();
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : "Não foi possível excluir a sessão.");
      } finally {
        setRemoving(false);
        setConfirmSession(null);
      }
    });
  }

  function removeLab() {
    setRemoving(true);
    startTransition(async () => {
      try {
        await conn.disconnect();
        unwrapAction(await deleteAnatixLab(lab.id));
        router.push("/dashboard/labtest/anatix");
      } catch (err) {
        setSaveError(err instanceof Error ? err.message : "Não foi possível excluir o laboratório.");
        setRemoving(false);
        setConfirmLab(false);
      }
    });
  }

  const store = source.kind === "saved" ? source.store : live;
  const shownVersion = source.kind === "saved" ? source.store.version : version;
  const loop = store.loop.at(-1);
  const baseStatus = STATUS_META[conn.status];
  const status: { label: string; tone: Tone; pulse?: boolean } =
    isPybricks && conn.status === "handshake"
      ? pybricks.programRunning
        ? { label: "Aguardando o Anatix…", tone: "info", pulse: true }
        : { label: "Hub conectado · programa parado", tone: "info" }
      : { ...baseStatus, label: (isPybricks && PYBRICKS_STATUS_LABEL[conn.status]) || baseStatus.label };
  const hub = pybricks.hub;
  const hello = live.hello;
  const fileName = `anatix-${lab.name.replace(/\W+/g, "_")}`;

  // Atalhos: Espaço pausa/retoma a tela ao vivo · 1–4 trocam a análise.
  useHotkey(" ", () => source.kind === "live" && setPaused((p) => !p));
  useHotkey("1", () => enabledViews[0] && setView(enabledViews[0].key));
  useHotkey("2", () => enabledViews[1] && setView(enabledViews[1].key));
  useHotkey("3", () => enabledViews[2] && setView(enabledViews[2].key));
  useHotkey("4", () => enabledViews[3] && setView(enabledViews[3].key));

  const connectionLine = isPybricks
    ? connected && hello && hub
      ? `${hello.robot} · ${hello.board} · ${HUB_KIND_LABEL[hub.kind]}`
      : hub
        ? `${hub.name} · ${HUB_KIND_LABEL[hub.kind]}${hub.firmware ? ` · Pybricks ${hub.firmware}` : ""}`
        : "LEGO com Pybricks · Bluetooth ou cabo USB"
    : connected && hello
      ? `${hello.robot} · ${hello.board} · ${serial.portLabel ?? ""}`
      : `${config.baudRate.toLocaleString("pt-BR")} baud${serial.knownPorts ? ` · ${serial.knownPorts} porta(s) já autorizada(s)` : ""}`;

  const liveOn = source.kind === "live" && connected && !paused;

  return (
    <div className="min-h-full bg-base-200/40 px-4 py-8 text-base-content sm:px-6 lg:px-8">
      {banner}
      {/* Cabeçalho */}
      <header className="flex flex-col gap-4 motion-safe:animate-rise sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Link href="/dashboard/labtest/anatix" className={`${kit.btn} ${kit.xs} ${kit.ghost} -ml-2 mb-2 text-base-content/60`}>
            <ArrowLeft /> Laboratórios Anatix
          </Link>
          <div className="mb-2 flex flex-wrap items-center gap-1">
            <ToolBadge tone={isPybricks ? "accent" : "secondary"}>
              {isPybricks ? <ToyBrick className="size-3" /> : <Cable className="size-3" />}
              {isPybricks ? "LEGO · Pybricks" : "Serial · USB"}
            </ToolBadge>
            <ToolBadge tone={status.tone} dot className={status.pulse ? "[&>span:first-child]:animate-pulse" : ""}>
              {status.label}
            </ToolBadge>
            {sessions.length > 0 && <ToolBadge>{sessions.length} {sessions.length === 1 ? "sessão" : "sessões"}</ToolBadge>}
          </div>
          <h1 className="truncate text-3xl font-black tracking-tight">{lab.name}</h1>
          {lab.description && <p className="mt-1 max-w-2xl text-sm text-base-content/60">{lab.description}</p>}
        </div>
        <div className="flex gap-1.5">
          <ToolButton icon={<Settings2 />} onClick={() => setSettingsOpen(true)}>
            Configurar
          </ToolButton>
          <IconButton label="Excluir laboratório" icon={<Trash2 />} variant="danger" onClick={() => setConfirmLab(true)} />
        </div>
      </header>

      {/* Conexão + indicadores */}
      <section className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="motion-safe:animate-rise" style={{ animationDelay: "60ms" }}>
          <Panel
            title={
              <span className="flex min-w-0 items-center gap-2">
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                  {isPybricks ? <ToyBrick size={14} /> : <Cable size={14} />}
                </span>
                <span className="truncate">Conexão</span>
              </span>
            }
            actions={
              isPybricks ? (
                hubLinked || busy ? (
                  <>
                    {hubLinked &&
                      (pybricks.programRunning ? (
                        <ToolButton icon={<Square />} onClick={() => void pybricks.stopProgram()}>
                          Parar programa
                        </ToolButton>
                      ) : (
                        <ToolButton variant="primary" icon={<Play />} onClick={startHubProgram}>
                          Iniciar programa
                        </ToolButton>
                      ))}
                    <ToolButton variant="danger" icon={<Unplug />} onClick={() => void pybricks.disconnect()}>
                      Desconectar
                    </ToolButton>
                  </>
                ) : (
                  <>
                    <ToolButton icon={<Cable />} disabled={!pybricks.supports.usb} onClick={() => startPybricks("usb")}>
                      Cabo USB
                    </ToolButton>
                    <ToolButton variant="primary" icon={<Bluetooth />} disabled={!pybricks.supports.bluetooth} onClick={() => startPybricks("ble")}>
                      Bluetooth
                    </ToolButton>
                  </>
                )
              ) : connected || busy ? (
                <ToolButton variant="danger" icon={<Unplug />} onClick={() => void serial.disconnect()}>
                  Desconectar
                </ToolButton>
              ) : (
                <>
                  {serial.knownPorts > 0 && (
                    <ToolButton icon={<RotateCcw />} disabled={serial.status === "unsupported"} onClick={() => startConnection(true)}>
                      Reconectar
                    </ToolButton>
                  )}
                  <ToolButton variant="primary" icon={<Plug />} disabled={serial.status === "unsupported"} onClick={() => startConnection(false)}>
                    Conectar robô
                  </ToolButton>
                </>
              )
            }
            footer={
              <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2">
                <ToolSwitch
                  label="Salvar sessão no banco"
                  checked={record}
                  disabled={connected || busy}
                  onChange={setRecord}
                  className="flex-row-reverse justify-end gap-2 py-0"
                />
                {(saveInfo.active || saveInfo.saved > 0) && (
                  <ToolBadge tone={saveInfo.failed > 0 ? "warning" : saveInfo.active ? "success" : "ink"} dot>
                    {saveInfo.saved.toLocaleString("pt-BR")} frames gravados
                    {saveInfo.failed > 0 && ` · ${saveInfo.failed} falharam`}
                  </ToolBadge>
                )}
                {connected && (
                  <div className="ml-auto flex items-center gap-1.5">
                    <ToolSelect
                      className="w-auto"
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) void conn.send(ANATIX_COMMANDS.rate(Number(e.target.value)));
                        e.target.value = "";
                      }}
                      aria-label="Período dos relatórios"
                    >
                      <option value="" disabled>
                        Relatórios a cada…
                      </option>
                      {[100, 250, 500, 1000].map((ms) => (
                        <option key={ms} value={ms}>
                          {ms} ms
                        </option>
                      ))}
                    </ToolSelect>
                    <ToolButton size="xs" icon={<RotateCcw />} onClick={() => void conn.send(ANATIX_COMMANDS.reset)}>
                      Zerar estatísticas
                    </ToolButton>
                  </div>
                )}
              </div>
            }
          >
            <p className="truncate font-mono text-xs text-base-content/60">{connectionLine}</p>

            <div className="mt-3 flex flex-col gap-2 empty:hidden">
              {conn.status === "unsupported" && (
                <InlineAlert type="warning" title="Navegador sem suporte">
                  {isPybricks
                    ? "A conexão com o hub usa Web Bluetooth e WebUSB. Abra o RoboStage no Chrome ou Edge em um computador."
                    : "A conexão USB usa a Web Serial API. Abra o RoboStage no Chrome, Edge ou Opera em um computador."}
                </InlineAlert>
              )}
              {conn.error && <InlineAlert type="error">{conn.error}</InlineAlert>}
              {isPybricks && conn.status === "handshake" && (
                <InlineAlert type="info">
                  {pybricks.programRunning ? (
                    <>
                      Programa rodando. Enviando <Code>ANX PING</Code> e aguardando o robô se apresentar… Confira se o
                      programa importa o <Code>anatix.py</Code> e chama <Code>anx.update()</Code> (ou{" "}
                      <Code>anx.keep_alive()</Code> com <Code>multitask</Code>).
                    </>
                  ) : (
                    <>
                      Hub conectado. Inicie o programa pelo botão do hub ou em <b>Iniciar programa</b>; cada execução vira
                      uma sessão.
                    </>
                  )}
                </InlineAlert>
              )}
              {!isPybricks && serial.status === "handshake" && (
                <InlineAlert type="info">
                  Porta aberta. Enviando <Code>ANX PING</Code> e aguardando o robô se apresentar… (placas como o Uno
                  reiniciam ao conectar).
                </InlineAlert>
              )}
              {conn.status === "silent" && (
                <InlineAlert type="warning" title="O robô parou de enviar">
                  Ele travou, reiniciou ou o <Code>{isPybricks ? "anx.update()" : "ANX_UPDATE()"}</Code> deixou de ser
                  chamado.
                </InlineAlert>
              )}
              {saveError && (
                <InlineAlert type="error" onClose={() => setSaveError(null)}>
                  {saveError}
                </InlineAlert>
              )}
            </div>
          </Panel>
        </div>

        {/* Indicadores rápidos */}
        <div className="grid grid-cols-2 gap-3 motion-safe:animate-rise" style={{ animationDelay: "120ms" }}>
          <InfoTile label="Loops por segundo" value={fmtNum(loop?.lps)} hint={loop ? `pior loop ${fmtNum(loop.maxUs)} µs` : "—"} />
          <InfoTile
            label="RAM livre"
            value={loop && loop.freeRam >= 0 ? fmtNum(loop.freeRam) : "—"}
            unit={loop && loop.freeRam >= 0 ? "B" : undefined}
            hint={hello?.board ?? "placa desconhecida"}
          />
          <InfoTile
            label="Frames recebidos"
            value={store.frameCount.toLocaleString("pt-BR")}
            hint={`${store.invalidFrames} inválidos · ${store.droppedByRobot} descartados`}
          />
          <InfoTile
            label="Duração"
            value={fmtMs(store.firstT !== null && store.lastT !== null ? store.lastT - store.firstT : null)}
            hint={`${store.metrics.size} métricas · ${store.states.size} estados`}
          />
        </div>
      </section>

      {/* Fonte + abas de análise */}
      <nav className="mt-8 flex flex-wrap items-end justify-between gap-3">
        <ToolTabs<AnatixViewKey>
          value={currentView}
          onChange={setView}
          className="min-w-0 flex-1"
          tabs={enabledViews.map(({ key, label, icon: Icon }, i) => ({
            value: key,
            label: (
              <span className="inline-flex items-center gap-1.5" title={`Atalho: ${i + 1}`}>
                <Icon size={14} /> {label}
              </span>
            ),
          }))}
        />
        <div className="flex flex-wrap items-center gap-1.5 pb-1">
          {source.kind === "saved" ? (
            <>
              <ToolBadge tone="info" dot>
                Sessão de {new Date(source.session.startedAt).toLocaleString("pt-BR")}
              </ToolBadge>
              <ToolButton icon={<Zap />} onClick={() => setSource({ kind: "live" })}>
                Voltar ao vivo
              </ToolButton>
            </>
          ) : (
            <>
              {liveOn && (
                <ToolBadge tone="primary" dot className="[&>span:first-child]:animate-pulse">
                  Ao vivo
                </ToolBadge>
              )}
              <ToolButton icon={paused ? <Play /> : <Pause />} onClick={() => setPaused((p) => !p)} aria-keyshortcuts="Space">
                {paused ? "Retomar" : "Pausar tela"}
                <span className="ml-1 hidden sm:inline">
                  <Kbd>Espaço</Kbd>
                </span>
              </ToolButton>
            </>
          )}
        </div>
      </nav>

      {paused && source.kind === "live" && (
        <InlineAlert type="info" className="mt-3 motion-safe:animate-rise">
          Tela pausada: os dados continuam chegando e sendo gravados. <Highlight variant="marker">Espaço</Highlight> retoma.
        </InlineAlert>
      )}

      <div key={currentView} className="mt-4 motion-safe:animate-rise">
        {enabledViews.length === 0 ? (
          <InlineAlert type="warning">Ative o painel, gráficos, mapas ou tabelas em Configurar.</InlineAlert>
        ) : currentView === "custom" ? (
          <AnatixDashboard
            store={store}
            version={shownVersion}
            widgets={config.dashboard}
            onChange={(dashboard) => patchConfig({ dashboard })}
            fileName={fileName}
          />
        ) : currentView === "charts" ? (
          <AnatixCharts
            store={store}
            version={shownVersion}
            selected={config.chartMetrics}
            onSelectedChange={(chartMetrics) => patchConfig({ chartMetrics })}
          />
        ) : currentView === "maps" ? (
          <AnatixMaps
            store={store}
            version={shownVersion}
            mapX={config.mapX}
            mapY={config.mapY}
            onAxesChange={(mapX, mapY) => patchConfig({ mapX, mapY })}
          />
        ) : (
          <AnatixTables store={store} version={shownVersion} fileName={fileName} />
        )}
      </div>

      {/* Histórico */}
      <section className="mt-8">
        <Panel title="Sessões gravadas" icon={<Database />} padded={false} actions={<ToolBadge>{sessions.length}</ToolBadge>}>
          {sessions.length === 0 ? (
            <p className="px-3 py-6 text-center text-[13px] text-base-content/55">
              Nenhuma sessão ainda. Conecte o robô com <Highlight variant="marker">Salvar sessão no banco</Highlight> ligado.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <ToolTable className="text-[13px] [&_thead_th]:text-[11px] [&_thead_th]:font-semibold [&_thead_th]:uppercase [&_thead_th]:tracking-wider">
                <thead>
                  <tr>
                    <th>Início</th>
                    <th>Robô</th>
                    <th className="text-right">Duração</th>
                    <th className="text-right">Frames</th>
                    <th className="text-right">Métricas</th>
                    <th><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => {
                    const duration = s.endedAt ? new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime() : null;
                    const isOpen = source.kind === "saved" && source.session.id === s.id;
                    return (
                      <tr key={s.id} className={`transition-colors duration-[var(--duration-fast)] ${isOpen ? "bg-primary/5" : "hover:bg-base-content/[0.03]"}`}>
                        <td>
                          {fmtDate(s.startedAt)}{" "}
                          <span className="text-base-content/50">
                            {new Date(s.startedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                          </span>
                          {isOpen && (
                            <ToolBadge tone="info" className="ml-2">
                              aberta
                            </ToolBadge>
                          )}
                        </td>
                        <td>
                          {s.robotName ?? "—"} <span className="text-base-content/50">{s.board ?? ""}</span>
                        </td>
                        <td className="text-right">
                          {duration === null ? <ToolBadge tone="warning">interrompida</ToolBadge> : <span className="font-mono">{fmtMs(duration)}</span>}
                        </td>
                        <td className="text-right font-mono">{s.frameCount.toLocaleString("pt-BR")}</td>
                        <td className="text-right font-mono">{Object.keys(s.summary?.metrics ?? {}).length}</td>
                        <td className="text-right">
                          <div className="flex justify-end gap-1">
                            <ToolButton
                              size="xs"
                              active={isOpen}
                              disabled={loadingSession === s.id}
                              icon={loadingSession === s.id ? <ToolSpinner size="xs" /> : <BarChart3 />}
                              onClick={() => void openSession(s)}
                            >
                              Analisar
                            </ToolButton>
                            <IconButton
                              label="Excluir sessão"
                              icon={<Trash2 />}
                              size="xs"
                              className="text-base-content/45 hover:text-error"
                              onClick={() => setConfirmSession(s)}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </ToolTable>
            </div>
          )}
        </Panel>
      </section>

      <ToolDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Configurar laboratório" size="md">
        <AnatixLabForm
          lab={{ ...lab, config }}
          onDone={(saved) => {
            if (saved.config.transport !== config.transport) void conn.disconnect();
            setConfig(saved.config);
            setSettingsOpen(false);
          }}
        />
      </ToolDialog>

      <ToolDialog
        open={confirmSession !== null}
        onClose={() => !removing && setConfirmSession(null)}
        title="Excluir esta sessão?"
        description={
          confirmSession
            ? `Sessão de ${new Date(confirmSession.startedAt).toLocaleString("pt-BR")} com ${confirmSession.frameCount.toLocaleString("pt-BR")} frames.`
            : undefined
        }
        footer={
          <>
            <ToolButton onClick={() => setConfirmSession(null)} disabled={removing}>
              Cancelar
            </ToolButton>
            <ToolButton
              variant="danger"
              icon={removing ? <ToolSpinner size="xs" /> : <Trash2 />}
              disabled={removing}
              onClick={() => confirmSession && removeSession(confirmSession)}
            >
              Excluir sessão
            </ToolButton>
          </>
        }
      />

      <ToolDialog
        open={confirmLab}
        onClose={() => !removing && setConfirmLab(false)}
        title="Excluir este laboratório?"
        description={`"${lab.name}" e as ${sessions.length} sessões gravadas somem para sempre. A conexão com o robô é encerrada.`}
        footer={
          <>
            <ToolButton onClick={() => setConfirmLab(false)} disabled={removing}>
              Cancelar
            </ToolButton>
            <ToolButton
              variant="danger"
              icon={removing ? <ToolSpinner size="xs" /> : <Trash2 />}
              disabled={removing}
              onClick={removeLab}
            >
              Excluir laboratório
            </ToolButton>
          </>
        }
      />
    </div>
  );
}
