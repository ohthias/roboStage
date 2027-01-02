"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, Cpu, ExternalLink, ToyBrick } from "lucide-react";
import { IconButton, Panel, ToolTabs } from "@robostage/stageui/tool/Tool";
import { kit } from "@robostage/stageui/tool/kit-classes";
import { Code, Highlight, Kbd } from "@robostage/stageui/core/Typography";

const SNIPPET_ARDUINO = `#include <Anatix.h>

void setup() {
  Serial.begin(115200);
  ANX_BEGIN(Serial, "MeuRobo");
}

void loop() {
  ANX_UPDATE();
  ANX_VALUE("distancia_cm", dist);
  ANX_STATE("modo", "seguindo");
}`;

const SNIPPET_PYBRICKS = `from pybricks.hubs import PrimeHub
from anatix import anx

hub = PrimeHub()
anx.begin("MeuRobo", hub)

while True:
    anx.update()
    anx.value("heading", hub.imu.heading())
    anx.state("missao", "m01")`;

type Board = "serial" | "pybricks";

const GUIDES: Record<
  Board,
  { steps: React.ReactNode[]; code: string; file: string; link: { href: string; label: string; external?: boolean } }
> = {
  serial: {
    steps: [
      <>
        Instale a biblioteca <b>Anatix</b> na Arduino IDE e grave o sketch no robô.
      </>,
      <>Ligue o robô pelo cabo USB e feche o Monitor Serial da IDE (a porta só aceita um programa).</>,
      <>
        Abra um laboratório e clique em <Highlight variant="marker">Conectar robô</Highlight> (Chrome ou Edge no computador).
      </>,
    ],
    code: SNIPPET_ARDUINO,
    file: "robo.ino",
    link: { href: "https://github.com/ohthias/Anatix_C", label: "Biblioteca no GitHub", external: true },
  },
  pybricks: {
    steps: [
      <>
        No Pybricks Code, crie o arquivo <Code>anatix</Code> com o conteúdo do <Code>anatix.py</Code>.
      </>,
      <>Feche o Pybricks Code depois de enviar o programa (o hub aceita um aplicativo por vez).</>,
      <>
        Abra um laboratório LEGO, escolha <b>Bluetooth</b> ou <b>Cabo USB</b> e clique em{" "}
        <Highlight variant="marker">Iniciar</Highlight>.
      </>,
    ],
    code: SNIPPET_PYBRICKS,
    file: "main.py",
    link: { href: "/fll/anatix", label: "Biblioteca e exemplos" },
  },
};

/** Guia de conexão do Anatix: abas por placa, passos e código pronto para copiar. */
export function AnatixConnectGuide() {
  const [board, setBoard] = useState<Board>("serial");
  const [copied, setCopied] = useState(false);
  const guide = GUIDES[board];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(guide.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* sem permissão de área de transferência: o código continua selecionável */
    }
  };

  const linkClass = `${kit.btn} ${kit.sm} self-start`;

  return (
    <Panel title="Conectar o robô" icon={<Cpu />} className="motion-safe:animate-rise">
      <ToolTabs<Board>
        value={board}
        onChange={(b) => {
          setBoard(b);
          setCopied(false);
        }}
        tabs={[
          {
            value: "serial",
            label: (
              <span className="inline-flex items-center gap-1.5">
                <Cpu size={14} /> Arduino, ESP32 e outras placas
              </span>
            ),
          },
          {
            value: "pybricks",
            label: (
              <span className="inline-flex items-center gap-1.5">
                <ToyBrick size={14} /> LEGO com Pybricks (FLL)
              </span>
            ),
          },
        ]}
      />

      <div key={board} className="mt-4 grid gap-5 motion-safe:animate-rise lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-3">
          <ol className="flex flex-col gap-2.5">
            {[...guide.steps, <>O RoboStage verifica a conexão, recebe os dados e grava a sessão no banco.</>].map((step, i) => (
              <li key={i} className="grid grid-cols-[1.5rem_1fr] gap-2 text-[13px] leading-relaxed text-base-content/75">
                <span className="grid size-6 place-items-center rounded-tl-md rounded-br-md bg-secondary/10 font-mono text-[11px] font-bold text-secondary">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <p className="text-[11px] text-base-content/50">
            No laboratório, <Kbd>Espaço</Kbd> pausa e retoma a tela ao vivo (a gravação continua).
          </p>
          {guide.link.external ? (
            <a href={guide.link.href} target="_blank" rel="noreferrer" className={linkClass}>
              {guide.link.label} <ExternalLink />
            </a>
          ) : (
            <Link href={guide.link.href} className={linkClass}>
              {guide.link.label}
            </Link>
          )}
        </div>

        <figure className="min-w-0 overflow-hidden rounded-md border border-base-content/10 bg-base-content text-base-100">
          <figcaption className="flex items-center justify-between border-b border-white/10 px-3 py-1.5">
            <span className="font-mono text-[11px] opacity-70">{guide.file}</span>
            <IconButton
              label={copied ? "Copiado" : "Copiar código"}
              icon={copied ? <Check /> : <Copy />}
              size="xs"
              className="text-current hover:bg-white/10"
              onClick={copy}
            />
          </figcaption>
          <pre tabIndex={0} className="overflow-x-auto p-3 text-xs leading-relaxed">
            <code>{guide.code}</code>
          </pre>
        </figure>
      </div>
    </Panel>
  );
}
