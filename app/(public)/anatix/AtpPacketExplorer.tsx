"use client";

import { useState } from "react";
import { Tabs, cn } from "@robostage/stageui";

/*
 * Explorador das mensagens do ATP 1.0: escolha o tipo e veja o pacote, quando
 * o robô envia e o que o Anatix faz com ele no dashboard.
 */

type Packet = {
  type: string;
  when: string;
  dashboard: string;
  json: string;
};

const ENVELOPE = `"protocol":"atp/1.0","deviceId":"robot-01"`;

const packets: Packet[] = [
  {
    type: "hello",
    when: "Ao conectar e quando o computador pede ATP HELLO.",
    dashboard: "Identifica a biblioteca, a placa, a frequência de telemetria e o tamanho do buffer. Se não chegar em ~3,5 s, o Anatix cai para o protocolo v1 sozinho.",
    json: `{${ENVELOPE},"type":"hello","sequence":0,"timestamp":10,
 "sdk":"anatix-arduino/0.2.0","board":"atmega2560",
 "heartbeatMs":250,"telemetryHz":20,"buffer":512,"session":null}`,
  },
  {
    type: "schema",
    when: "Ao conectar e sempre que uma variável é declarada.",
    dashboard: "Dá nome amigável, unidade, tipo e grupo a cada variável. O dashboard monta gráficos e agrupa os cartões antes do primeiro valor chegar.",
    json: `{${ENVELOPE},"type":"schema","sequence":1,"timestamp":11,
 "variables":[
  {"key":"gyro.heading","label":"Orientação","type":"number","unit":"deg","group":"Navigation"},
  {"key":"auto.state","label":"Estado autônomo","type":"string","group":"Autonomous"}]}`,
  },
  {
    type: "metadata",
    when: "Ao conectar e quando um metadado muda.",
    dashboard: "Preenche a sessão com versão do código, versão do robô, competição e perfil. É o que permite comparar a pid-v3 com a pid-v4 depois.",
    json: `{${ENVELOPE},"type":"metadata","sequence":2,"timestamp":11,
 "data":{"codeVersion":"pid-v3","robotVersion":"chassi-b",
         "competition":"obr","profile":"line-follower"}}`,
  },
  {
    type: "telemetry",
    when: "Na frequência de telemetria (20 Hz; 10 Hz no Uno e no Pybricks).",
    dashboard: "Alimenta gráficos, medidores e tabelas. Só vêm as variáveis que mudaram: o que não aparece fica como desconhecido, nunca interpolado.",
    json: `{${ENVELOPE},"type":"telemetry","sessionId":"3fa2-1",
 "sequence":142,"timestamp":2840,
 "data":{"sensor.left":42,"sensor.right":61,"pid.error":-19,
         "pid.output":-12.4,"line.found":true,"auto.state":"seguir_linha"}}`,
  },
  {
    type: "event",
    when: "Quando o programa registra um acontecimento.",
    dashboard: "Vira um marcador na linha do tempo e entra na aba Eventos, filtrável por nível: info, state, warning, error, decision, action, success e marker.",
    json: `{${ENVELOPE},"type":"event","sequence":143,"timestamp":2851,
 "level":"warning","name":"refletancia",
 "message":"abaixo do limite","value":12}`,
  },
  {
    type: "session_end",
    when: "Quando o programa encerra a sessão que ele mesmo abriu.",
    dashboard: "Fecha a gravação Automática com resultado, duração, amostras e eventos. A sessão aparece pronta na biblioteca, com o resultado já preenchido.",
    json: `{${ENVELOPE},"type":"session_end","sessionId":"3fa2-1",
 "sequence":980,"timestamp":31200,"result":"success",
 "duration":30000,"samples":600,"events":14}`,
  },
  {
    type: "heartbeat",
    when: "A cada heartbeatMs (250 ms por padrão).",
    dashboard: "Mostra loops por segundo, pior tempo de loop, RAM livre, descartes, ocupação do buffer e o tempo de cada trecho cronometrado.",
    json: `{${ENVELOPE},"type":"heartbeat","sequence":200,"timestamp":5000,
 "loop":{"hz":529,"avgUs":1890,"maxUs":1930},"ram":812,"drops":0,
 "buffer":{"used":40,"peak":176,"size":512},
 "sections":{"pid":{"count":133,"avgUs":389,"maxUs":430}}}`,
  },
  {
    type: "pong",
    when: "Em resposta a cada ATP PING <id> (~2 por segundo).",
    dashboard: "Mede a latência real da conexão. Sem PING por 2 s, o robô para de transmitir sozinho: cabo solto ou aba fechada não travam nada.",
    json: `{${ENVELOPE},"type":"pong","sequence":201,"timestamp":5003,"id":17}`,
  },
];

function highlight(json: string) {
  // Destaque simples: chaves em cinza, textos em verde-água, números em âmbar.
  return json.split(/("(?:[^"\\]|\\.)*"\s*:?|-?\d+(?:\.\d+)?|true|false|null)/g).map((part, i) => {
    if (!part) return null;
    if (/^".*":$/.test(part.trim())) return <span key={i} className="text-neutral-content/85">{part}</span>;
    if (part.startsWith('"')) return <span key={i} className="text-[color-mix(in_oklab,var(--color-secondary)_15%,var(--color-base-content))]">{part}</span>;
    if (/^-?\d/.test(part) || /^(true|false|null)$/.test(part)) return <span key={i} className="text-[color-mix(in_oklab,var(--color-warning)_30%,var(--color-base-content))]">{part}</span>;
    return <span key={i}>{part}</span>;
  });
}

export function AtpPacketExplorer() {
  const [active, setActive] = useState(packets[3].type);
  const current = packets.find((p) => p.type === active) ?? packets[0];

  return (
    <div className="min-w-0">
      <Tabs
        tone="secondary"
        value={active}
        onChange={setActive}
        tabs={packets.map((p) => ({ value: p.type, label: <span className="font-mono text-xs">{p.type}</span> }))}
        className="w-full"
      />

      <div role="tabpanel" aria-label={`Pacote ${current.type}`} className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr] [&>*]:min-w-0">
        <pre tabIndex={0} className="stage-night overflow-x-auto rounded-tl-2xl rounded-br-2xl bg-neutral p-5 font-mono text-xs leading-6 text-neutral-content">
          <code>{highlight(current.json)}</code>
        </pre>

        <div className="flex flex-col gap-3">
          <div className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-4">
            <p className="stage-kicker text-[10px] text-base-content/45">QUANDO CHEGA</p>
            <p className="mt-1.5 text-sm leading-6">{current.when}</p>
          </div>
          <div className={cn("flex-1 rounded-tl-xl rounded-br-xl border border-secondary/40 bg-secondary/10 p-4")}>
            <p className="stage-kicker text-[10px] text-secondary">NO DASHBOARD</p>
            <p className="mt-1.5 text-sm leading-6 text-base-content/80">{current.dashboard}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
