import { PUBLIC_DIRS } from "@/lib/assets";
import type { Metadata } from "next";
import { Download } from "lucide-react";

import { buttonClasses } from "@robostage/stageui";
import { TextLink } from "@/components/kit/TextLink";
import { Bloco, Duvidas, Fecho, Linhas, Titulo } from "@/features/institutional/components/site/Blocos";
import { Competicoes, type UsoNaLiga } from "@/features/institutional/components/site/Competicoes";
import { Palco } from "@/features/institutional/components/site/Palco";
import { TelaAnotada, type Ponto } from "@/features/institutional/components/site/TelaAnotada";
import { ContaCta } from "@/features/institutional/components/site/ContaCta";
import { CopyButton } from "@/features/labtest/anatix/components/anatix-interactive";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { AnatixExamples } from "./AnatixExamples";
import { AtpStream } from "./AtpStream";
import { AtpPacketExplorer } from "./AtpPacketExplorer";
import { DashboardTour } from "./DashboardTour";
import { ToolTable } from "@/components/kit";

export const metadata: Metadata = {
  title: "Anatix · Telemetria para robôs",
  description:
    "Anatix v1.1: telemetria em tempo real com o Anatix Telemetry Protocol (ATP 1.0). Sessões gravadas pelo próprio robô, variáveis com nome e unidade, eventos com nível e saúde da conexão, analisados no LabTest do RoboStage. SDK em C para Arduino e em Python para Pybricks.",
};

// ---------------------------------------------------------------- links
const REPO_URL = "https://github.com/RoboStage/Anatix_C";
const REPO_GIT = `${REPO_URL}.git`;
const REPO_ZIP = `${REPO_URL}/archive/refs/heads/master.zip`;
const ATP_SPEC = `${REPO_URL}/blob/master/docs/ATP.md`;
const PYBRICKS_REPO = "https://github.com/RoboStage/Anatix_pybricks";
const PYBRICKS_BASE = PUBLIC_DIRS.anatixPybricks;
const DASHBOARD = "/dashboard/labtest/anatix";

// ------------------------------------------------------------ novidades
const news = [
  {
    title: "O robô decide o que gravar",
    description: "Abra e feche uma sessão no código, com resultado. Cada corrida vira uma gravação separada, sem ninguém apertar botão.",
    api: "ANX_SESSION_START / END",
  },
  {
    title: "Variáveis que se explicam",
    description: "Declare nome, unidade, tipo e grupo. O dashboard monta os gráficos certos antes do primeiro valor chegar.",
    api: "ANX_DECLARE",
  },
  {
    title: "Eventos com nível",
    description: "info, warning, error, decision, action, success e marker. A linha do tempo conta a história da execução.",
    api: "ANX_WARNING · ANX_DECISION",
  },
  {
    title: "Telemetria em lote",
    description: "Guarde o último valor com put e o Anatix envia só o que mudou, na frequência certa, sem esquecer nenhuma variável.",
    api: "ANX_PUT + ANX_UPDATE",
  },
  {
    title: "Conexão sob observação",
    description: "Latência, perdas, duplicados, descartes e buffer. Você sabe se o problema é o robô ou o cabo.",
    api: "heartbeat · pong",
  },
  {
    title: "Cada sessão sabe de onde veio",
    description: "Versão do código, versão do robô, competição e perfil vão junto da gravação. Comparar a pid-v3 com a pid-v4 fica fácil.",
    api: "ANX_META",
  },
] as const;

// ------------------------------------------------------------- perfis
/** Perfis de telemetria: chaves convencionais que o dashboard já reconhece. */
const profiles = [
  {
    key: "line-follower",
    title: "Seguidor de linha",
    question: "Por que o robô perde a linha nas curvas?",
    keys: ["sensor.left", "sensor.right", "line.error", "pid.output", "line.found"],
  },
  {
    key: "navigation",
    title: "Navegação",
    question: "O giro de 90° está mesmo dando 90°?",
    keys: ["gyro.heading", "odometry.x", "odometry.y", "motor.left.speed"],
  },
  {
    key: "mechanics",
    title: "Mecânica",
    question: "A garra trava sempre na mesma posição?",
    keys: ["arm.angle", "claw.current", "lift.position"],
  },
  {
    key: "autonomous",
    title: "Rotina autônoma",
    question: "Qual etapa da missão consome mais tempo?",
    keys: ["auto.state", "auto.step", "decision", "action"],
  },
  {
    key: "teleop",
    title: "Teleoperado",
    question: "O piloto está saturando os motores?",
    keys: ["drive.x", "drive.y", "drive.turn", "motor.*.power"],
  },
  {
    key: "custom",
    title: "Do seu jeito",
    question: "Qualquer pergunta que caiba num número.",
    keys: ["sua.chave", "outra.chave"],
  },
] as const;

/** Ideias concretas do que investigar com o ATP + dashboard. */
const ideas = [
  {
    title: "Teste A/B de código",
    text: "Grave 5 corridas com codeVersion = pid-v3 e 5 com pid-v4. No Compare, veja qual tem menos eventos de linha perdida e menor erro médio.",
  },
  {
    title: "Mudança mecânica sem achismo",
    text: "Troque o chassi, mude o robotVersion e rode o mesmo programa. Se o resultado muda, foi a mecânica.",
  },
  {
    title: "Caçar o gargalo do loop",
    text: "Cronometre leitura de sensores, PID e motores. O heartbeat mostra o trecho com o pior tempo e quando o loop cai.",
  },
  {
    title: "Auditar decisões autônomas",
    text: "Registre cada decisão e ação com nível. Na aba Eventos, filtre por decision e confira se o robô escolheu o que você esperava.",
  },
  {
    title: "Telemetria em cada tentativa",
    text: "No LabTest, grave Por tentativa. Cada execução registrada leva sua sessão, e o Insights separa sucesso de falha.",
  },
  {
    title: "Robô ou comunicação?",
    text: "Uma lacuna na sequência é perda de dado, não sensor travado. O painel de saúde mostra a diferença antes de você mexer no código.",
  },
] as const;

// ---------------------------------------------------------------- SDK
const exemploAtp = [
  "#include <Anatix.h>",
  "",
  "void setup() {",
  "  Serial.begin(115200);",
  '  ANX_BEGIN(Serial, "Seguidor-OBR");',
  '  ANX_DECLARE("line.error", "Erro da linha", "", "Controle");',
  '  ANX_META("codeVersion", "pid-v4");',
  '  ANX_META("profile", "line-follower");',
  "}",
  "",
  "void loop() {",
  '  ANX_PUT("sensor.left", esq);',
  '  ANX_PUT("sensor.right", dir);',
  '  ANX_PUT("line.error", esq - dir);',
  "",
  '  if (perdeuLinha) ANX_WARNING("linha perdida");',
  '  { ANX_SCOPE("pid"); calculaPID(); }',
  "",
  "  ANX_UPDATE();  // 1x por loop",
  "}",
];

const exemploSessao = [
  "void corrida() {",
  '  ANX_SESSION_START("Corrida");      // gravação Automática',
  "",
  "  while (!chegou()) {",
  "    seguirLinha();",
  "    ANX_UPDATE();",
  "  }",
  "",
  "  if (resgatou) {",
  '    ANX_SUCCESS("vítima resgatada");',
  "    ANX_SESSION_END(ANX_RESULT_SUCCESS);",
  "  } else {",
  "    ANX_SESSION_END(ANX_RESULT_PARTIAL);",
  "  }",
  "}",
];

const exemploAutonomo = [
  "void loop() {",
  "  switch (etapa) {",
  "    case BUSCAR:",
  '      ANX_STATE("auto.state", "buscar");',
  "      if (obstaculoEsquerda()) {",
  '        ANX_DECISION("obstáculo à esquerda");',
  "        etapa = DESVIAR;",
  "      }",
  "      break;",
  "    case DESVIAR:",
  '      ANX_STATE("auto.state", "desviar");',
  '      ANX_ACTION("contornar pela direita");',
  "      // ...",
  "      break;",
  "  }",
  "  ANX_UPDATE();",
  "}",
];

const exemploPybricks = [
  "from pybricks.hubs import PrimeHub",
  "from anatix import anx",
  "",
  "hub = PrimeHub()",
  'anx.begin("Robo-FLL", hub)  # hub.battery vai sozinha',
  'anx.metadata("codeVersion", "missoes-v2")',
  "",
  'anx.start_session("Round 1")',
  "while not terminou():",
  '    anx.put("gyro.heading", hub.imu.heading())',
  '    anx.put("auto.step", etapa_atual())',
  "    anx.update()",
  'anx.end_session("success")',
];

const exemploCompeticao = [
  "// Na versão de competição, uma linha desliga tudo:",
  "#define ANATIX_DISABLE",
  "#include <Anatix.h>",
  "",
  "// Sem memória sobrando no Uno? Fique só com o v1:",
  "// #define ANATIX_NO_ATP",
];

/** [Arduino, Pybricks, o que faz] */
const api = [
  ["ANX_BEGIN(porta, nome)", "anx.begin(nome, hub)", "Inicia o Anatix"],
  ["ANX_PUT(chave, valor)", "anx.put(chave, valor)", "Guarda o último valor (número, bool ou texto)"],
  ["ANX_UPDATE()", "anx.update()", "Envia o lote; obrigatório, 1x por loop"],
  ["ANX_DECLARE(chave, nome, un., grupo)", "anx.declare(…)", "Declara a variável no schema"],
  ["ANX_META(chave, texto)", "anx.metadata(chave, texto)", "codeVersion, robotVersion, competition, profile"],
  ["ANX_SESSION_START(nome)", "anx.start_session(nome)", "Abre uma sessão (gravação Automática)"],
  ["ANX_SESSION_END(resultado)", "anx.end_session(resultado)", "success, failure, partial, not_evaluated"],
  ["ANX_INFO / WARNING / ERROR", "anx.info / warning / error", "Evento com nível"],
  ["ANX_DECISION / ACTION / SUCCESS", "anx.decision / action / success", "Decisões e ações na linha do tempo"],
  ["ANX_STATE(máquina, estado)", "anx.state(máquina, estado)", "Estado atual; só envia quando muda"],
  ["ANX_SCOPE(nome)", "with anx.scope(nome):", "Cronometra um bloco"],
  ["#define ANATIX_DISABLE", "anx.begin(…, enabled=False)", "Remove tudo para a competição"],
] as const;

// ----------------------------------------------------------- negociação
const handshake = [
  ["PC", "ATP PING 1", "a cada ~500 ms"],
  ["ROBÔ", '{"type":"hello",…}', "fala ATP 1.0"],
  ["ROBÔ", '{"type":"schema",…} {"type":"metadata",…}', "dashboard montado"],
  ["PC", "sem hello em 3,5 s → ANX PING", "robô antigo? usa o v1"],
] as const;

/** [limite, Uno/Nano, Mega, ESP32 e outras, Pybricks] */
const limits = [
  ["Buffer de envio", "192 B", "512 B", "1024 B", "1024 B"],
  ["Variáveis em put", "10", "24", "32", "32"],
  ["Variáveis declaradas", "6", "16", "24", "32"],
  ["Metadados", "4", "8", "8", "8"],
  ["Telemetria", "10 Hz", "20 Hz", "20 Hz", "10 Hz"],
] as const;

// --------------------------------------------------------- instalação
const install = [
  {
    title: "Arduino IDE",
    steps: ["Baixe o .zip do repositório", "Sketch → Incluir Biblioteca → Adicionar biblioteca .ZIP", "Arquivo → Exemplos → Anatix → PerfilSeguidorDeLinha"],
    command: null as string | null,
    href: REPO_ZIP,
    action: "Baixar .zip",
  },
  {
    title: "PlatformIO",
    steps: ["Adicione o repositório em lib_deps no platformio.ini"],
    command: `lib_deps = ${REPO_GIT}`,
    href: REPO_URL,
    action: "Abrir repositório",
  },
  {
    title: "LEGO · Pybricks",
    steps: ["Baixe o anatix.py", "No Pybricks Code, crie o arquivo anatix com o conteúdo dele", "Conecte por Bluetooth ou cabo USB no LabTest"],
    command: "from anatix import anx",
    href: "/fll/anatix",
    action: "Anatix na FLL",
  },
  {
    title: "Sem o RoboStage",
    steps: ["Abra o Monitor Serial a 115200 baud", "Envie o comando abaixo e veja os pacotes JSON", "Os pacotes param 2 s depois do último PING"],
    command: "ATP PING 1",
    href: ATP_SPEC,
    action: "Ler a especificação",
  },
] as const;

const faq = [
  {
    q: "Meu robô usa o Anatix antigo. Preciso mudar alguma coisa?",
    a: "Não. A biblioteca 0.2.0 fala os dois protocolos e quem escolhe é o computador. O Anatix tenta o ATP primeiro e, se o robô não responder em cerca de 3,5 s, usa o protocolo v1. Programas antigos continuam funcionando; para ganhar sessões, schema e eventos com nível, atualize a biblioteca e troque ANX_VALUE por ANX_PUT quando quiser.",
  },
  {
    q: "Qual a diferença entre ANX_PUT e ANX_VALUE?",
    a: "ANX_PUT guarda o valor mais recente e o ANX_UPDATE envia as variáveis alteradas em lotes, na frequência de telemetria (20 Hz, ou 10 Hz no Uno e no Pybricks). No ATP, ANX_VALUE se comporta igual ao ANX_PUT, então os dois funcionam.",
  },
  {
    q: "O ATP cabe no Arduino Uno?",
    a: "Cabe, mas ocupa mais: no exemplo Basico são 20,9 KB de Flash e 1251 B de RAM com o ATP, contra 9,3 KB e 580 B só com o v1. Se o seu programa não couber, use #define ANATIX_NO_ATP: o robô continua com o Anatix pelo v1. No Mega, ESP32 e demais, deixe o ATP ligado.",
  },
  {
    q: "O robô fica mais lento?",
    a: "Sem o computador conectado, nada é transmitido. Conectado, os pacotes vão para um buffer de tamanho fixo e a telemetria que não cabe é descartada e contada, em vez de travar o loop. No Uno, ANX_PUT leva cerca de 20 µs por variável e ANX_UPDATE cerca de 0,4 ms em média. Eventos, estados e sessões nunca são descartados.",
  },
  {
    q: "O Anatix consegue controlar o robô?",
    a: "Não. O ATP só aceita comandos de conexão (PING, HELLO, STOP, RATE, HZ, RESET e BW no Pybricks). Nada recebido é executado como código e não existe comando de movimento: o Anatix observa, não controla.",
  },
  {
    q: "Meu código usa Serial.print. Vai dar conflito?",
    a: "As linhas que não são JSON aparecem como console. Só tome cuidado com um detalhe: no ATP, um Serial.print no meio do envio pode cortar um pacote. Prefira ANX_LOG ou ANX_INFO, ou chame Anatix.flush() antes do print.",
  },
  {
    q: "E a versão Python para Pybricks?",
    a: "A API em Python segue a mesma ideia (put, update, start_session, end_session, eventos com nível, declare e metadata), com limite por banda em vez de buffer e a bateria do hub enviada sozinha. O anatix.py publicado hoje fala o protocolo v1 e funciona normalmente no LabTest.",
  },
];

// =====================================================================
const PARTS: Ponto[] = [
  { x: 40, y: 32, title: "Erro e correção no tempo", text: "As duas linhas mostram se o PID responde na hora ou se chega atrasado na curva." },
  { x: 86, y: 30, title: "O valor de agora", text: "O número grande, com mínimo, média e máximo da janela." },
  { x: 24, y: 88, title: "Distribuição", text: "Se o erro se espalha para um lado só, o robô está puxando." },
  { x: 78, y: 80, title: "Um sinal contra o outro", text: "Pontos em linha reta: a correção acompanha o erro. Espalhados: há ruído no sensor." },
];

const LEAGUES: UsoNaLiga[] = [
  {
    liga: "fll",
    nome: "FLL",
    title: "SPIKE e Robot Inventor, com Pybricks",
    usos: [
      { title: "O giro de 90°", text: "Compare o ângulo pedido com o do giroscópio e veja quanto sobra." },
      { title: "A bateria", text: "Rode a mesma saída com carga cheia e com 60% e compare a velocidade." },
      { title: "Cada etapa da saída", text: "Os estados mostram em que trecho o tempo foi embora." },
    ],
    tela: "anatix",
    base: "azura",
    livre: { label: "Ver o Anatix na FLL", href: "/fll/anatix" },
  },
  {
    liga: "obr-resgate",
    nome: "OBR Resgate",
    title: "Por que ele perde a linha na curva?",
    usos: [
      { title: "Erro da linha", text: "Veja o momento em que os dois sensores saem da faixa preta." },
      { title: "PID antes e depois", text: "Grave uma corrida com cada constante e compare as duas." },
      { title: "Sala de resgate", text: "Acompanhe os estados e descubra em qual decisão o robô travou." },
    ],
    tela: "labFalhas",
    base: "brasa",
    livre: { label: "Ajustar um PID no simulador", href: "/obr/resgate/seguidor-de-linha" },
  },
  {
    liga: "obr-artistica",
    nome: "OBR Artística",
    title: "A cena começa no tempo certo?",
    usos: [
      { title: "Gatilhos", text: "Registre quando cada cena disparou e quanto atrasou." },
      { title: "Mais de um robô", text: "Cada robô grava a própria sessão. Compare os tempos depois do ensaio." },
      { title: "Apresentação inteira", text: "Veja se a bateria e a memória aguentam até o fim." },
    ],
    tela: "labLeitura",
    base: "noite",
    livre: { label: "Abrir a Central da Artística", href: "/obr/artistica" },
  },
];

export default function AnatixPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Palco
          title="Anatix: veja o que o robô está pensando"
          lead="Sensores, estados e decisões do robô na tela enquanto ele roda. Grave a corrida, compare duas versões do código e escolha o próximo ajuste."
          actions={
            <>
              <ContaCta tone="primary" label="Conectar meu robô" href={DASHBOARD} openLabel="Abrir o Anatix" />
              <TextLink href="#instalar" variant="action" className="min-h-11">
                Instalar no robô
              </TextLink>
            </>
          }
          note="Funciona em Uno, Mega, ESP32, RP2040, SPIKE Prime e Robot Inventor."
          tela="anatix"
          base="azura"
          caminhos={[
            { label: "Como usar", href: "#como-usar" },
            { label: "Na sua competição", href: "#competicao" },
            { label: "Código", href: "#sdk" },
            { label: "Instalação", href: "#instalar" },
          ]}
        />

        <Bloco id="dentro">
          <Titulo lead="Esta é uma corrida gravada de um seguidor de linha, com o robô de exemplo. Você escolhe os blocos do painel ou começa por um modelo.">O que dá para ver em uma corrida</Titulo>
          <div className="mt-14">
            <TelaAnotada id="anatix" points={PARTS} />
          </div>
        </Bloco>

        <Bloco tom="muted" id="ao-vivo">
          <div className="grid items-center gap-x-16 gap-y-12 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <Titulo>Os números mudam enquanto ele anda</Titulo>
              <p className="mt-5 max-w-lg text-lg leading-8 text-base-content/85">O robô manda uma linha por vez, pelo cabo USB ou por Bluetooth. O navegador lê, desenha e guarda a sessão. Basta o Chrome ou o Edge: não há programa para instalar.</p>
            </div>
            <AtpStream />
          </div>
        </Bloco>

        <Bloco id="possibilidades">
          <Titulo lead="Cada perfil já traz nomes combinados para as variáveis. Use os do seu robô, e o painel sabe onde colocar cada gráfico.">Comece por uma pergunta</Titulo>
          <ul className="mt-14 border-b border-base-content/25">
            {profiles.map(({ key, title, question, keys }) => (
              <li key={key} className="grid items-baseline gap-x-10 gap-y-2 border-t border-base-content/25 py-7 lg:grid-cols-[1.5fr_1fr]">
                <h3 className="text-balance text-2xl font-black tracking-tight sm:text-3xl">{question}</h3>
                <div>
                  <p className="font-bold">{title}</p>
                  <p className="mt-1 break-words font-mono text-sm leading-6 text-base-content/85">{keys.join("  ")}</p>
                </div>
              </li>
            ))}
          </ul>
        </Bloco>

        <Bloco tom="secondary" bordaTopo="circuit">
          <Titulo>Seis investigações para esta semana</Titulo>
          <ul className="mt-12 grid border-t-2 border-current md:grid-cols-2 md:gap-x-16">
            {ideas.map(({ title, text }) => (
              <li key={title} className="border-b border-current/35 py-7">
                <h3 className="text-2xl font-black">{title}</h3>
                <p className="mt-2 max-w-lg leading-7">{text}</p>
              </li>
            ))}
          </ul>
        </Bloco>

        <Bloco id="como-usar">
          <Titulo lead="Siga a ordem na primeira vez. Depois, use só as etapas que precisar.">Do cabo USB à decisão da equipe</Titulo>
          <div className="mt-12 rounded-tl-[2.5rem] rounded-br-[2.5rem] border-2 border-base-content bg-base-100 p-5 sm:p-9">
            <DashboardTour />
          </div>
        </Bloco>

        <Bloco tom="areia" id="competicao" bordaTopo="torn">
          <Titulo lead="O que vale a pena medir muda com a prova. Estes são os pontos de partida de cada uma.">Como usar na sua competição</Titulo>
          <div className="mt-12">
            <Competicoes
              items={LEAGUES}
              cta="Criar conta e conectar"
              href={DASHBOARD}
              openLabel="Abrir o Anatix"
              note="Na FTC e na Future Edition, o Anatix ainda não tem biblioteca. Enquanto isso, registre autônomo, TeleOp e ciclos no LabTest."
            />
          </div>
        </Bloco>

        <Bloco id="sdk">
          <Titulo lead="As linhas destacadas são as do Anatix. O resto é o código que o seu robô já tem.">Poucas linhas no código</Titulo>
          <div className="mt-12 grid items-start gap-10 xl:grid-cols-[1fr_1.1fr] [&>*]:min-w-0">
            <AnatixExamples
              examples={[
                { label: "Arduino", lines: exemploAtp },
                { label: "Sessão", lines: exemploSessao },
                { label: "Autônomo", lines: exemploAutonomo },
                { label: "Pybricks", lines: exemploPybricks },
                { label: "Competição", lines: exemploCompeticao },
              ]}
            />
            <div>
              <div className="overflow-x-auto" role="region" aria-label="Referência rápida dos comandos" tabIndex={0}>
                <ToolTable>
                  <thead>
                    <tr>
                      <th>Arduino</th>
                      <th>Pybricks</th>
                      <th>O que faz</th>
                    </tr>
                  </thead>
                  <tbody>
                    {api.map(([c, py, desc]) => (
                      <tr key={c}>
                        <td className="whitespace-nowrap font-mono text-xs">{c}</td>
                        <td className="whitespace-nowrap font-mono text-xs">{py}</td>
                        <td className="min-w-44 text-sm">{desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </ToolTable>
              </div>
              <p className="mt-4 text-sm leading-6 text-base-content/85">
                Chaves com até 48 caracteres, sem aspas. Use pontos para agrupar (<code>motor.left.speed</code>). Textos passados a <code>ANX_PUT</code> precisam continuar existindo até o envio.
              </p>
            </div>
          </div>
        </Bloco>

        <Bloco tom="muted" id="instalar">
          <Titulo lead="Código aberto, com exemplos prontos: Basico, PerfilSeguidorDeLinha, RotinaAutonoma e SeguidorDeLinha.">Instale do jeito que você programa</Titulo>
          <ul className="mt-14 grid border-t-2 border-current md:grid-cols-2 md:gap-x-16">
            {install.map(({ title, steps, command, href, action }) => (
              <li key={title} className="flex flex-col border-b border-current/30 py-8">
                <h3 className="text-2xl font-black">{title}</h3>
                <ol className="mt-3 flex-1 list-decimal space-y-1.5 pl-5 leading-7">
                  {steps.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ol>
                {command && (
                  <div className="stage-night mt-5 flex items-center gap-1 rounded-tl-xl rounded-br-xl py-2 pl-4 pr-2">
                    <code className="min-w-0 flex-1 whitespace-pre-wrap break-all font-mono text-sm">{command}</code>
                    <CopyButton text={command} />
                  </div>
                )}
                <TextLink href={href} variant="action" className="mt-3 min-h-11 self-start">
                  {action}
                </TextLink>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
            <a href={`${PYBRICKS_BASE}/anatix.py`} download className={buttonClasses({ tone: "ink" })}>
              <Download size={16} aria-hidden />
              Baixar anatix.py
            </a>
            <TextLink href={REPO_URL} variant="action" className="min-h-11">
              Anatix_C no GitHub
            </TextLink>
            <TextLink href={PYBRICKS_REPO} variant="action" className="min-h-11">
              Anatix_pybricks no GitHub
            </TextLink>
          </div>
        </Bloco>

        <Bloco>
          <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.6fr] [&>*]:min-w-0">
            <div className="lg:sticky lg:top-28">
              <Titulo>O que a versão 1.1 trouxe</Titulo>
              <p className="mt-5 max-w-sm text-lg leading-8 text-base-content/85">Antes chegavam valores soltos. Agora chega o contexto: quem é o robô, o que cada número significa e se a conexão está boa.</p>
            </div>
            <Linhas items={news.map((n) => ({ title: n.title, text: n.description, meta: <code className="font-mono">{n.api}</code> }))} />
          </div>
        </Bloco>

        <Bloco tom="night" id="protocolo">
          <Titulo
            lead={
              <>
                O Anatix Telemetry Protocol usa o mesmo envelope em todo pacote: <code>protocol</code>, <code>type</code>, <code>deviceId</code>, <code>sequence</code> e <code>timestamp</code>.
              </>
            }
          >
            Um JSON por linha, nada escondido
          </Titulo>
          <div className="mt-12 rounded-tl-[2.5rem] rounded-br-[2.5rem] bg-base-100 p-5 text-base-content sm:p-9">
            <AtpPacketExplorer />
          </div>
          <div className="mt-16 grid gap-x-16 gap-y-12 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <h3 className="text-2xl font-black">O computador escolhe o protocolo</h3>
              <ol className="mt-5 border-b border-white/30">
                {handshake.map(([who, msg, note]) => (
                  <li key={msg} className="grid grid-cols-[3.5rem_1fr] gap-x-4 border-t border-white/30 py-3.5">
                    <span className="font-bold">{who === "ROBÔ" ? "Robô" : who}</span>
                    <span className="min-w-0">
                      <code className="block break-words font-mono text-sm">{msg}</code>
                      <span className="text-white/85">{note}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-5 max-w-lg leading-7 text-white/85">O robô só aceita comandos de conexão (PING, HELLO, STOP, RATE, HZ e RESET). Não existe comando de movimento: o Anatix observa, não controla.</p>
            </div>
            <div>
              <h3 className="text-2xl font-black">Os limites de cada placa</h3>
              <div className="mt-5 overflow-x-auto rounded-tl-2xl rounded-br-2xl bg-base-100 text-base-content" role="region" aria-label="Limites por placa" tabIndex={0}>
                <ToolTable>
                  <thead>
                    <tr>
                      <th>Limite</th>
                      <th>Uno, Nano</th>
                      <th>Mega</th>
                      <th>ESP32 e outras</th>
                      <th>Pybricks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {limits.map(([k, ...v]) => (
                      <tr key={k}>
                        <th scope="row">{k}</th>
                        {v.map((x, j) => (
                          <td key={j} className="tabular-nums">
                            {x}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </ToolTable>
              </div>
              <p className="mt-5 max-w-lg leading-7 text-white/85">Sem computador conectado, nada é enviado. Sem PING por 2 segundos, o robô para de transmitir sozinho.</p>
            </div>
          </div>
          <TextLink href={ATP_SPEC} variant="action" className="mt-8 min-h-11">
            Ler a especificação do ATP 1.0
          </TextLink>
        </Bloco>

        <Duvidas items={faq} />
        <Fecho
          title="Grave a próxima corrida."
          text="Atualize a biblioteca, declare as variáveis e abra um laboratório no LabTest."
          primary={<ContaCta href={DASHBOARD} openLabel="Abrir o Anatix" />}
          links={[
            { label: "Anatix na FLL, com Pybricks", href: "/fll/anatix" },
            { label: "Conhecer o LabTest", href: "/labtest" },
            { label: "Ajustar o PID no simulador", href: "/obr/resgate/seguidor-de-linha" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}
