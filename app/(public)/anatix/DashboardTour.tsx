"use client";

import { useState, type ReactNode } from "react";
import {
  Activity,
  BarChart3,
  CircleDot,
  FlaskConical,
  GitCompare,
  HeartPulse,
  ListTree,
  Radio,
} from "lucide-react";
import { Tabs, cn } from "@robostage/stageui";
import { Button } from "@robostage/stageui/core/Button";

/*
 * Tour pelo Anatix dentro do dashboard (LabTest → Anatix): cada aba tem o
 * passo a passo à esquerda e uma miniatura da tela à direita.
 */

type Stop = {
  value: string;
  label: string;
  icon: typeof Activity;
  title: string;
  steps: ReactNode[];
  where: string;
  mock: ReactNode;
};

function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="stage-paper overflow-hidden rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 shadow-sm">
      <div className="flex items-center gap-1.5 border-b border-base-300 bg-base-200/60 px-4 py-2.5">
        <span className="size-2 rounded-full bg-error/60" />
        <span className="size-2 rounded-full bg-warning/60" />
        <span className="size-2 rounded-full bg-success/60" />
        <span className="ml-2 truncate font-mono text-[11px] text-base-content/50">{title}</span>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function Pill({ children, active, tone = "primary" }: { children: ReactNode; active?: boolean; tone?: "primary" | "secondary" | "accent" }) {
  const on = { primary: "bg-primary text-primary-content", secondary: "bg-secondary text-secondary-content", accent: "bg-accent text-accent-content" }[tone];
  return (
    <span className={cn("rounded-tl-lg rounded-br-lg px-2.5 py-1 text-xs font-semibold", active ? on : "bg-base-200 text-base-content/60")}>
      {children}
    </span>
  );
}

function Spark({ seed, tone = "bg-primary/40", height = "h-12" }: { seed: number; tone?: string; height?: string }) {
  return (
    <div className={cn("flex items-end gap-[2px]", height)} aria-hidden="true">
      {Array.from({ length: 28 }, (_, i) => (
        <div key={i} className={cn("flex-1 rounded-t-sm", tone)} style={{ height: `${30 + 60 * Math.abs(Math.sin((i + seed) / 3.3))}%` }} />
      ))}
    </div>
  );
}

const LEVEL: Record<string, string> = {
  info: "bg-info/15 text-info",
  state: "bg-base-300 text-base-content/70",
  warning: "bg-warning/20 text-warning",
  decision: "bg-secondary/15 text-secondary",
  action: "bg-accent/20 text-base-content/80",
  success: "bg-success/15 text-success",
  error: "bg-error/15 text-error",
};

const stops: Stop[] = [
  {
    value: "lab",
    label: "Laboratório",
    icon: FlaskConical,
    title: "Crie um laboratório para o robô",
    where: "Dashboard → LabTest → Anatix",
    steps: [
      <>Abra a aba <b>Anatix</b> no LabTest e clique em <b>Novo laboratório</b>.</>,
      <>Escolha a placa: <b>Arduino</b> (cabo USB) ou <b>LEGO com Pybricks</b> (Bluetooth ou USB).</>,
      <>Deixe o protocolo em <b>Automático</b>: o Anatix tenta o ATP e cai para o v1 se o robô for antigo. Dá para fixar ATP ou v1 por laboratório.</>,
      <>Escreva a <b>hipótese</b> que o teste vai responder. Ela fica salva junto das sessões.</>,
    ],
    mock: (
      <Frame title="/dashboard/labtest/anatix · novo laboratório">
        <div className="space-y-3 text-sm">
          <div>
            <p className="mb-1.5 text-[11px] font-semibold text-base-content/50">Placa</p>
            <div className="flex flex-wrap gap-1.5"><Pill active>Arduino · USB</Pill><Pill>LEGO · Pybricks</Pill></div>
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-semibold text-base-content/50">Protocolo</p>
            <div className="flex flex-wrap gap-1.5"><Pill active tone="secondary">Automático</Pill><Pill>ATP 1.0</Pill><Pill>v1</Pill></div>
          </div>
          <div>
            <p className="mb-1.5 text-[11px] font-semibold text-base-content/50">Hipótese</p>
            <div className="rounded-lg border border-base-300 bg-base-200/50 px-3 py-2 text-xs text-base-content/75">
              Com kd = 1,8 o robô perde menos a linha nas curvas de 90°.
            </div>
          </div>
          <div className="flex justify-end"><span className="rounded-tl-lg rounded-br-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-content">Criar laboratório</span></div>
        </div>
      </Frame>
    ),
  },
  {
    value: "live",
    label: "Ao vivo",
    icon: Activity,
    title: "Conecte e monte o painel",
    where: "Laboratório → Conectar robô",
    steps: [
      <>Clique em <b>Conectar robô</b> e escolha a porta (Web Serial) ou o hub (Bluetooth).</>,
      <>Com o <b>schema</b>, as variáveis chegam com nome, unidade e grupo. Sem ele, aparecem pela chave.</>,
      <>Comece por um modelo de painel: <b>Visão geral</b>, <b>Controle (PID / seguidor)</b>, <b>Navegação</b>, <b>Sensores</b> ou <b>Eventos e estados</b>.</>,
      <>Troque ou adicione widgets: linhas, área, medidor, histograma, dispersão X × Y, radar, correlação, tempo em cada estado e mais.</>,
    ],
    mock: (
      <Frame title="Seguidor-OBR · ao vivo · Controle (PID / seguidor)">
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2 rounded-lg border border-base-300 p-2.5">
            <p className="text-[10px] font-bold tracking-wider text-primary">LINE.ERROR × PID.OUTPUT</p>
            <Spark seed={1} />
          </div>
          <div className="rounded-lg border border-base-300 p-2.5 text-center">
            <p className="text-[10px] font-bold tracking-wider text-secondary">LOOP</p>
            <p className="mt-2 font-mono text-2xl font-bold">529</p>
            <p className="text-[10px] text-base-content/50">loops/s</p>
          </div>
          <div className="rounded-lg border border-base-300 p-2.5">
            <p className="text-[10px] font-bold tracking-wider text-base-content/60">AUTO.STATE</p>
            <p className="mt-1.5 font-mono text-xs font-bold">seguir_linha</p>
          </div>
          <div className="col-span-2 rounded-lg border border-base-300 p-2.5">
            <p className="text-[10px] font-bold tracking-wider text-base-content/60">SENSOR.LEFT · SENSOR.RIGHT</p>
            <Spark seed={7} tone="bg-secondary/40" height="h-8" />
          </div>
        </div>
      </Frame>
    ),
  },
  {
    value: "rec",
    label: "Gravação",
    icon: CircleDot,
    title: "Escolha quem decide o que gravar",
    where: "Barra de gravação do laboratório",
    steps: [
      <><b>Manual:</b> você aperta gravar e parar. Bom para explorar.</>,
      <><b>Automático:</b> o próprio robô abre e fecha a sessão com <code>ANX_SESSION_START</code> e <code>ANX_SESSION_END</code>, já com o resultado. Uma corrida, uma sessão.</>,
      <><b>Por tentativa:</b> cada execução registrada no LabTest leva a sua telemetria junto, no painel <b>Telemetria Anatix</b> da nova execução.</>,
    ],
    mock: (
      <Frame title="Gravação">
        <div className="grid gap-2 sm:grid-cols-3">
          {[
            ["Manual", "você decide", false],
            ["Automático", "o robô decide · ATP", true],
            ["Por tentativa", "o LabTest decide", false],
          ].map(([t, s, on]) => (
            <div key={t as string} className={cn("rounded-lg border p-3", on ? "border-primary bg-primary/10" : "border-base-300")}>
              <p className="text-sm font-bold">{t}</p>
              <p className="mt-0.5 text-[11px] text-base-content/55">{s}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-base-200/60 px-3 py-2 font-mono text-[11px]">
          <span className="size-2 animate-pulse rounded-full bg-error" />
          Gravando “Corrida 7” · 00:18 · 361 amostras · 6 eventos
        </div>
      </Frame>
    ),
  },
  {
    value: "health",
    label: "Saúde",
    icon: HeartPulse,
    title: "Separe falha do robô de falha do cabo",
    where: "Painel de saúde do laboratório",
    steps: [
      <><b>Latência</b> medida pelo pong de cada PING.</>,
      <><b>Perdas</b> pelas lacunas de <code>sequence</code>, desenhadas como buracos no gráfico, nunca preenchidas.</>,
      <><b>Descartes e buffer</b> vindos do heartbeat: mostram quando o robô ficou sem banda.</>,
      <><b>Reinício</b> do robô quando o <code>timestamp</code> volta para trás, e <b>desconexão</b> após 3 heartbeats sem pacote.</>,
    ],
    mock: (
      <Frame title="Saúde da conexão">
        <div className="grid grid-cols-2 gap-2 text-sm">
          {[
            ["Latência", "12 ms", "text-success"],
            ["Perdas", "0,4 %", "text-success"],
            ["Descartes", "3 / min", "text-warning"],
            ["Buffer (pico)", "176 / 512 B", "text-success"],
            ["Recepção", "19,6 / 20 Hz", "text-success"],
            ["Reinícios", "0", "text-success"],
          ].map(([k, v, cls]) => (
            <div key={k} className="flex items-center justify-between rounded-lg border border-base-300 px-3 py-2">
              <span className="text-xs text-base-content/60">{k}</span>
              <span className={cn("font-mono text-xs font-bold", cls)}>{v}</span>
            </div>
          ))}
        </div>
      </Frame>
    ),
  },
  {
    value: "events",
    label: "Eventos",
    icon: ListTree,
    title: "Leia a história da execução",
    where: "Aba Eventos",
    steps: [
      <>Cada <code>ANX_WARNING</code>, <code>ANX_DECISION</code> ou <code>ANX_SUCCESS</code> vira uma linha com tempo e nível.</>,
      <>Filtre por nível para achar só os erros ou só as decisões.</>,
      <>Os mesmos eventos aparecem como marcadores sobre os gráficos, para ver o que os sensores mostravam naquele instante.</>,
    ],
    mock: (
      <Frame title="Eventos · Corrida 7">
        <ul className="space-y-1.5 font-mono text-[11px]">
          {[
            ["00:00.4", "info", "programa iniciado"],
            ["00:03.1", "state", "auto.state → seguir_linha"],
            ["00:07.8", "warning", "linha perdida"],
            ["00:08.2", "decision", "girar à direita"],
            ["00:08.9", "action", "linha recuperada"],
            ["00:21.5", "success", "área de resgate"],
          ].map(([t, lvl, msg]) => (
            <li key={t} className="flex items-center gap-2">
              <span className="w-14 shrink-0 text-base-content/45">{t}</span>
              <span className={cn("w-16 shrink-0 rounded px-1.5 py-0.5 text-center text-[10px] font-bold", LEVEL[lvl])}>{lvl}</span>
              <span className="truncate">{msg}</span>
            </li>
          ))}
        </ul>
      </Frame>
    ),
  },
  {
    value: "compare",
    label: "Comparar",
    icon: GitCompare,
    title: "Compare sessões lado a lado",
    where: "Biblioteca de sessões → Compare",
    steps: [
      <>A biblioteca guarda cada sessão com nome, resultado, notas, tags, favorito, perfil e versões do código e do robô.</>,
      <>Filtre por resultado, perfil ou versão e marque até <b>6 sessões</b> para o <b>Compare</b>.</>,
      <>Compartilhe a análise com a equipe pelo link: <code>?sessao=</code> abre uma sessão e <code>?comparar=</code> abre a comparação.</>,
    ],
    mock: (
      <Frame title="Compare · 3 sessões">
        <div className="space-y-2">
          {[
            ["pid-v3 · chassi-b", "failure", "bg-error/50", 3],
            ["pid-v4 · chassi-b", "partial", "bg-warning/60", 9],
            ["pid-v4 · chassi-c", "success", "bg-success/60", 14],
          ].map(([name, res, tone, seed]) => (
            <div key={name as string} className="grid grid-cols-[8.5rem_1fr] items-center gap-3">
              <div className="min-w-0">
                <p className="truncate font-mono text-[11px] font-bold">{name}</p>
                <p className="text-[10px] text-base-content/50">{res}</p>
              </div>
              <Spark seed={seed as number} tone={tone as string} height="h-7" />
            </div>
          ))}
        </div>
      </Frame>
    ),
  },
  {
    value: "insights",
    label: "Insights",
    icon: BarChart3,
    title: "Ligue a telemetria às tentativas do LabTest",
    where: "Teste → aba Anatix",
    steps: [
      <>No teste, a aba <b>Anatix</b> mostra o laboratório, a hipótese e as sessões ligadas a cada tentativa.</>,
      <><b>Anatix Insights</b> separa as tentativas de sucesso das de falha e mostra o que muda na telemetria entre elas.</>,
      <>Compare tentativas específicas para decidir o próximo ajuste com dados, não com palpite.</>,
    ],
    mock: (
      <Frame title="Teste · Anatix Insights">
        <div className="grid grid-cols-2 gap-3">
          {[
            ["Sucesso", "8 tentativas", "text-success", "bg-success/50", 2, "erro médio 6,1"],
            ["Falha", "4 tentativas", "text-error", "bg-error/50", 11, "erro médio 14,8"],
          ].map(([t, n, cls, bar, seed, stat]) => (
            <div key={t as string} className="rounded-lg border border-base-300 p-3">
              <p className={cn("text-xs font-bold", cls as string)}>{t}</p>
              <p className="text-[10px] text-base-content/50">{n}</p>
              <Spark seed={seed as number} tone={bar as string} height="h-10" />
              <p className="mt-1.5 font-mono text-[11px]">{stat}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 rounded-lg bg-base-200/60 px-3 py-2 text-[11px] leading-5 text-base-content/70">
          Nas falhas, <b>linha perdida</b> aparece 3× mais e o pior loop sobe para 4,2 ms.
        </p>
      </Frame>
    ),
  },
];

export function DashboardTour() {
  const [active, setActive] = useState(stops[0].value);
  const stop = stops.find((s) => s.value === active) ?? stops[0];
  const index = stops.indexOf(stop);

  return (
    <div className="min-w-0">
      <Tabs
        tone="primary"
        value={active}
        onChange={setActive}
        tabs={stops.map((s) => ({ value: s.value, label: s.label, icon: <s.icon size={15} aria-hidden /> }))}
        className="w-full"
      />

      <div role="tabpanel" aria-label={stop.label} className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_1.15fr] [&>*]:min-w-0">
        <div>
          <p className="flex items-center gap-2 font-mono text-xs text-base-content/45">
            <Radio size={13} aria-hidden />
            {String(index + 1).padStart(2, "0")} / {String(stops.length).padStart(2, "0")} · {stop.where}
          </p>
          <h3 className="stage-display mt-3 text-2xl">{stop.title}</h3>
          <ol className="mt-5 space-y-3 text-sm leading-6 text-base-content/70">
            {stop.steps.map((s, n) => (
              <li key={n} className="flex gap-3">
                <span className="mt-0.5 font-mono text-xs font-bold text-primary">{n + 1}.</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex gap-2">
            <Button
              tone="ghost"
              size="sm"
              disabled={index === 0}
              onClick={() => setActive(stops[index - 1].value)}
            >
              ← Anterior
            </Button>
            <Button
              tone="outline"
              size="sm"
              disabled={index === stops.length - 1}
              onClick={() => setActive(stops[index + 1].value)}
            >
              Próximo →
            </Button>
          </div>
        </div>
        <div>{stop.mock}</div>
      </div>
    </div>
  );
}
