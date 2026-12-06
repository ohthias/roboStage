"use client";

import { ChevronDown, Cpu, ExternalLink, Gauge, Laptop, MonitorSmartphone, Radio } from "lucide-react";
import type { ReactNode } from "react";

type Source = { id: string; icon: ReactNode; title: string; file: string; steps: ReactNode[]; link?: { label: string; url: string } };

const code = (s: string) => <code className="rounded bg-base-200 px-1 py-0.5 font-mono text-[11px]">{s}</code>;

const SOURCES: Source[] = [
  {
    id: "rc",
    icon: <Cpu />,
    title: "Robot Controller (Control Hub ou celular)",
    file: "robotControllerLog.txt",
    steps: [
      <>No Control Hub, conecte-se à rede do robô, abra a página de gerenciamento (Manage) e use <strong>Download Logs</strong>.</>,
      <>Em um celular Robot Controller, o arquivo fica na raiz do armazenamento interno: {code("/sdcard/ftcRobotControllerLog.txt")} (o gerenciador de arquivos pode mostrar {code("robotControllerLog.txt")}, às vezes com um número no fim).</>,
      <>Match logs, mais curtos e separados por partida, ficam na pasta {code("FIRST/matchlogs")}.</>,
    ],
    link: { label: "FTC Docs — Using Log Files", url: "https://ftc-docs.firstinspires.org/en/latest/control_system_troubleshooting/using_log_files/using-log-files.html" },
  },
  {
    id: "ds",
    icon: <MonitorSmartphone />,
    title: "Driver Station (Driver Hub ou celular)",
    file: "driverStationLog.txt",
    steps: [
      <>O log fica em {code("/sdcard/ftcDriverStationLog.txt")} (ou {code("driverStationLog.txt")} no gerenciador de arquivos).</>,
      <>Copie pelo cabo USB em modo de transferência de arquivos (MTP) ou com {code("adb pull /sdcard/ftcDriverStationLog.txt")}.</>,
      <>Útil para quedas de conexão: compare o horário com o log do Robot Controller.</>,
    ],
  },
  {
    id: "rev",
    icon: <Radio />,
    title: "REV Hardware Client",
    file: "logs do Control Hub / Driver Hub",
    steps: [
      <>Conecte o hub por USB e abra o <strong>Log Viewer</strong>, que lista os logs padrão e os de partidas (matches).</>,
      <>Baixe o arquivo para o computador e importe aqui para filtrar, agrupar erros e gerar o relatório.</>,
    ],
    link: { label: "REV — Using the Log Viewer", url: "https://docs.revrobotics.com/rev-hardware-client/control-hub/using-the-log-viewer" },
  },
  {
    id: "studio",
    icon: <Laptop />,
    title: "Android Studio (Logcat)",
    file: "texto copiado do Logcat",
    steps: [
      <>Com o robô conectado por USB ou ADB sem fio, abra a janela <strong>Logcat</strong> e filtre pelo pacote {code("com.qualcomm.ftcrobotcontroller")}.</>,
      <>Selecione as linhas (Ctrl+A), copie e use <strong>Colar conteúdo</strong> nesta página. Os formatos novo e antigo do Logcat são reconhecidos.</>,
      <>Pelo terminal: {code("adb logcat -v threadtime > log.txt")}.</>,
    ],
  },
  {
    id: "dash",
    icon: <Gauge />,
    title: "FTC Dashboard e telemetria",
    file: "CSV ou JSON gravado pelo seu código",
    steps: [
      <>O FTC Dashboard mostra a telemetria ao vivo. Para analisar depois, grave os mesmos valores em um CSV pelo seu código (uma coluna de tempo e uma coluna por variável).</>,
      <>Use cabeçalhos com unidade, como {code("tempo_ms")}, {code("Bateria (V)")} ou {code("loop_ms")}: o DebugDeck usa só as unidades escritas no arquivo.</>,
      <>Para marcar erros no gráfico, a coluna de tempo precisa usar o mesmo relógio do log (ex.: {code("12-04 14:03:00.050")}).</>,
    ],
  },
];

/** Tutorial compacto: onde encontrar os logs do robô. */
export default function LogSourcesGuide() {
  return (
    <div className="space-y-1.5">
      {SOURCES.map((s) => (
        <details key={s.id} className="group rounded-lg border border-base-300 bg-base-100 open:border-base-content/20">
          <summary className="flex cursor-pointer list-none items-center gap-2.5 px-3 py-2 focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-base-200 text-base-content/70 [&>svg]:size-4">{s.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-bold">{s.title}</span>
              <span className="block truncate font-mono text-[11px] text-base-content/50">{s.file}</span>
            </span>
            <ChevronDown size={14} className="shrink-0 text-base-content/45 transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-1.5 border-t border-base-300 px-3 py-2.5 text-[12px] leading-relaxed text-base-content/75">
            <ol className="list-decimal space-y-1 pl-4">
              {s.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
            {s.link && (
              <a href={s.link.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] font-semibold text-primary hover:underline">
                {s.link.label} <ExternalLink size={12} />
              </a>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}
