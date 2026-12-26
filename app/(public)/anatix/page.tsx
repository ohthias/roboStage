import { PUBLIC_DIRS } from "@/lib/assets";
import type { Metadata } from "next";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Braces,
  Cable,
  CircleDot,
  Cpu,
  Download,
  FileJson,
  FolderGit2,
  Gamepad2,
  GitBranch,
  Gauge,
  HeartPulse,
  Layers,
  LayoutDashboard,
  ListTree,
  Navigation,
  Package,
  Route,
  ShieldCheck,
  Tags,
  Terminal,
  Timer,
  ToyBrick,
  Trophy,
  Wrench,
} from "lucide-react";

import PageHero from "@/components/layout/PageHero";
import {
  Accordion,
  ButtonLink,
  Card,
  Chip,
  Code,
  Reveal,
  Section,
  SectionTitle,
  StickerTag,
  buttonClasses,
  cn,
  toneFill,
  toneText,
} from "@robostage/stageui";
import { IconTile, PublicCta, ToneLabel, extProps } from "@/features/institutional/components/public/PublicKit";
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
    icon: CircleDot,
    tag: "SESSÕES",
    title: "O robô decide o que gravar",
    description: "Abra e feche uma sessão no código, com resultado. Cada corrida vira uma gravação separada, sem ninguém apertar botão.",
    api: "ANX_SESSION_START / END",
    tone: "primary",
  },
  {
    icon: FileJson,
    tag: "SCHEMA",
    title: "Variáveis que se explicam",
    description: "Declare nome, unidade, tipo e grupo. O dashboard monta os gráficos certos antes do primeiro valor chegar.",
    api: "ANX_DECLARE",
    tone: "secondary",
  },
  {
    icon: ListTree,
    tag: "EVENTOS",
    title: "Eventos com nível",
    description: "info, warning, error, decision, action, success e marker. A linha do tempo conta a história da execução.",
    api: "ANX_WARNING · ANX_DECISION",
    tone: "accent",
  },
  {
    icon: Layers,
    tag: "LOTES",
    title: "Telemetria em lote",
    description: "Guarde o último valor com put e o Anatix envia só o que mudou, na frequência certa, sem esquecer nenhuma variável.",
    api: "ANX_PUT + ANX_UPDATE",
    tone: "secondary",
  },
  {
    icon: HeartPulse,
    tag: "SAÚDE",
    title: "Conexão sob observação",
    description: "Latência, perdas, duplicados, descartes e buffer. Você sabe se o problema é o robô ou o cabo.",
    api: "heartbeat · pong",
    tone: "accent",
  },
  {
    icon: GitBranch,
    tag: "VERSÕES",
    title: "Cada sessão sabe de onde veio",
    description: "Versão do código, versão do robô, competição e perfil vão junto da gravação. Comparar a pid-v3 com a pid-v4 fica fácil.",
    api: "ANX_META",
    tone: "primary",
  },
] as const;

// ------------------------------------------------------------- perfis
/** Perfis de telemetria: chaves convencionais que o dashboard já reconhece. */
const profiles = [
  {
    icon: Route,
    key: "line-follower",
    title: "Seguidor de linha",
    question: "Por que o robô perde a linha nas curvas?",
    keys: ["sensor.left", "sensor.right", "line.error", "pid.output", "line.found"],
    tone: "primary",
  },
  {
    icon: Navigation,
    key: "navigation",
    title: "Navegação",
    question: "O giro de 90° está mesmo dando 90°?",
    keys: ["gyro.heading", "odometry.x", "odometry.y", "motor.left.speed"],
    tone: "secondary",
  },
  {
    icon: Wrench,
    key: "mechanics",
    title: "Mecânica",
    question: "A garra trava sempre na mesma posição?",
    keys: ["arm.angle", "claw.current", "lift.position"],
    tone: "accent",
  },
  {
    icon: Bot,
    key: "autonomous",
    title: "Rotina autônoma",
    question: "Qual etapa da missão consome mais tempo?",
    keys: ["auto.state", "auto.step", "decision", "action"],
    tone: "secondary",
  },
  {
    icon: Gamepad2,
    key: "teleop",
    title: "Teleoperado",
    question: "O piloto está saturando os motores?",
    keys: ["drive.x", "drive.y", "drive.turn", "motor.*.power"],
    tone: "primary",
  },
  {
    icon: Tags,
    key: "custom",
    title: "Do seu jeito",
    question: "Qualquer pergunta que caiba num número.",
    keys: ["sua.chave", "outra.chave"],
    tone: "accent",
  },
] as const;

/** Ideias concretas do que investigar com o ATP + dashboard. */
const ideas = [
  {
    title: "Teste A/B de código",
    text: "Grave 5 corridas com codeVersion = pid-v3 e 5 com pid-v4. No Compare, veja qual tem menos eventos de linha perdida e menor erro médio.",
    tags: ["ANX_META", "Compare"],
  },
  {
    title: "Mudança mecânica sem achismo",
    text: "Troque o chassi, mude o robotVersion e rode o mesmo programa. Se o resultado muda, foi a mecânica.",
    tags: ["robotVersion", "Biblioteca"],
  },
  {
    title: "Caçar o gargalo do loop",
    text: "Cronometre leitura de sensores, PID e motores. O heartbeat mostra o trecho com o pior tempo e quando o loop cai.",
    tags: ["ANX_SCOPE", "heartbeat"],
  },
  {
    title: "Auditar decisões autônomas",
    text: "Registre cada decisão e ação com nível. Na aba Eventos, filtre por decision e confira se o robô escolheu o que você esperava.",
    tags: ["ANX_DECISION", "Eventos"],
  },
  {
    title: "Telemetria em cada tentativa",
    text: "No LabTest, grave Por tentativa. Cada execução registrada leva sua sessão, e o Insights separa sucesso de falha.",
    tags: ["Por tentativa", "Insights"],
  },
  {
    title: "Robô ou comunicação?",
    text: "Uma lacuna na sequência é perda de dado, não sensor travado. O painel de saúde mostra a diferença antes de você mexer no código.",
    tags: ["sequence", "Saúde"],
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
    icon: Package,
    title: "Arduino IDE",
    tone: "primary",
    steps: ["Baixe o .zip do repositório", "Sketch → Incluir Biblioteca → Adicionar biblioteca .ZIP", "Arquivo → Exemplos → Anatix → PerfilSeguidorDeLinha"],
    command: null as string | null,
    href: REPO_ZIP,
    action: "Baixar .zip",
  },
  {
    icon: Cpu,
    title: "PlatformIO",
    tone: "secondary",
    steps: ["Adicione o repositório em lib_deps no platformio.ini"],
    command: `lib_deps = ${REPO_GIT}`,
    href: REPO_URL,
    action: "Abrir repositório",
  },
  {
    icon: ToyBrick,
    title: "LEGO · Pybricks",
    tone: "accent",
    steps: ["Baixe o anatix.py", "No Pybricks Code, crie o arquivo anatix com o conteúdo dele", "Conecte por Bluetooth ou cabo USB no LabTest"],
    command: "from anatix import anx",
    href: "/fll/anatix",
    action: "Anatix na FLL",
  },
  {
    icon: Terminal,
    title: "Sem o RoboStage",
    tone: "primary",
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
export default function AnatixPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip">
        {/* ================================================================ HERO */}
        <PageHero
          kicker="ANATIX v1.1 · ATP 1.0 · SDK 0.2.0"
          title="Anatix"
          lead="Telemetria que"
          highlight="vira evidência."
          burst="v1.1"
          description="O novo Anatix Telemetry Protocol leva sessões, variáveis com nome e unidade, eventos com nível e a saúde da conexão do robô direto para o dashboard. Você grava, compara e decide o próximo ajuste com dados."
          actions={
            <>
              <ButtonLink href={DASHBOARD} size="lg" iconLeft={<LayoutDashboard size={20} aria-hidden />} iconRight={<ArrowRight size={18} aria-hidden />}>
                Abrir no dashboard
              </ButtonLink>
              <ButtonLink href="#possibilidades" tone="ghost" size="lg" shape="rounded" iconRight={<ArrowRight size={18} aria-hidden />}>
                Ver o que dá para fazer
              </ButtonLink>
            </>
          }
          footer={
            <>
              {["Uno", "Mega", "ESP32", "RP2040", "SPIKE Prime", "Robot Inventor"].map((b) => (
                <Chip key={b}>{b}</Chip>
              ))}
              <Chip soon>compatível com o protocolo v1</Chip>
            </>
          }
          aside={<AtpStream />}
          asideFrame={false}
        />

        {/* ========================================================== NOVIDADES */}
        <Section id="novidades" tone="muted" edgeTop="circuit" className="scroll-mt-24">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ O QUE MUDA NA v1.1"
                title="Mais do que números"
                highlight="na tela."
                description="O protocolo antigo mandava valores soltos. O ATP manda contexto: quem é o robô, o que cada variável significa, quando a execução começou e terminou e se a conexão está confiável."
              />
            </Reveal>

            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {news.map(({ icon, tag, title, description, api: call, tone }, i) => (
                <Reveal key={tag} delay={(i % 3) * 80} className="h-full">
                  <Card corner interactive className="flex h-full flex-col overflow-hidden border border-base-300">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full border border-base-300 transition-transform duration-500 group-hover:scale-125"
                    />
                    <div className="relative flex items-center justify-between">
                      <IconTile icon={icon} tone={tone} />
                      <span className="font-mono text-xs text-base-content/35">/{String(i + 1).padStart(2, "0")}</span>
                    </div>
                    <ToneLabel tone={tone} className="relative mt-7">{tag}</ToneLabel>
                    <h3 className="relative mt-2 text-xl font-black tracking-tight">{title}</h3>
                    <p className="relative mt-3 flex-1 text-sm leading-6 text-base-content/60">{description}</p>
                    <div className="relative mt-6 text-xs">
                      <Code>{call}</Code>
                    </div>
                  </Card>
                </Reveal>
              ))}
            </div>
          </div>
        </Section>

        {/* ====================================================== POSSIBILIDADES */}
        <Section id="possibilidades" className="scroll-mt-24">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ POSSIBILIDADES"
                title="Uma pergunta por"
                highlight="perfil de robô."
                description="Os perfis de telemetria são nomes combinados para as variáveis. Use as chaves do perfil e o dashboard já sabe onde colocar cada uma. Ou invente as suas."
              />
            </Reveal>

            <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {profiles.map(({ icon, key, title, question, keys, tone }, i) => (
                <Reveal key={key} delay={(i % 3) * 70} className="h-full">
                  <Card className="flex h-full flex-col border border-base-300" texture="none">
                    <div className="flex items-center gap-3">
                      <IconTile icon={icon} tone={tone} size="sm" />
                      <div className="min-w-0">
                        <h3 className="font-black tracking-tight">{title}</h3>
                        <p className={cn("font-mono text-[11px]", toneText[tone])}>profile: {key}</p>
                      </div>
                    </div>
                    <p className="mt-4 flex-1 text-[15px] font-semibold leading-6">“{question}”</p>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {keys.map((k) => (
                        <span key={k} className="rounded-md bg-base-200 px-2 py-0.5 font-mono text-[11px] text-base-content/70">
                          {k}
                        </span>
                      ))}
                    </div>
                  </Card>
                </Reveal>
              ))}
            </div>

            <Reveal>
              <h3 className="stage-display mt-20 text-2xl sm:text-3xl">
                Seis investigações para{" "}
                <span className="stage-noise inline-block -rotate-1 bg-accent px-2.5 py-0.5 italic text-accent-content">fazer esta semana.</span>
              </h3>
            </Reveal>

            <div className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
              {ideas.map(({ title, text, tags }, i) => (
                <Reveal key={title} delay={(i % 3) * 70}>
                  <article className="border-t-2 border-dashed border-base-300 pt-5">
                    <p className="font-mono text-xs text-base-content/40">{String(i + 1).padStart(2, "0")}</p>
                    <h4 className="mt-2 text-lg font-black tracking-tight">{title}</h4>
                    <p className="mt-2 text-sm leading-6 text-base-content/65">{text}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                      {tags.map((t) => (
                        <Code key={t}>{t}</Code>
                      ))}
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </Section>

        {/* ========================================================== DASHBOARD */}
        <Section id="dashboard" tone="muted" edgeTop="torn" className="scroll-mt-24">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-6">
                <SectionTitle
                  kicker="/ NO DASHBOARD"
                  title="Do cabo USB à"
                  highlight="decisão da equipe."
                  description="Tudo acontece no LabTest, dentro da sua área. Siga as etapas na ordem da primeira vez; depois, use só as que precisar."
                />
                <ButtonLink href={DASHBOARD} tone="outline" iconLeft={<LayoutDashboard size={16} aria-hidden />} iconRight={<ArrowRight size={15} aria-hidden />}>
                  LabTest · Anatix
                </ButtonLink>
              </div>
            </Reveal>

            <Reveal>
              <Card featured className="mt-12 border border-base-300 sm:p-8">
                <DashboardTour />
              </Card>
            </Reveal>
          </div>
        </Section>

        {/* ================================================================ SDK */}
        <Section id="sdk" className="scroll-mt-24">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionTitle
                kicker="/ SDK 0.2.0"
                title="Poucas linhas,"
                highlight="contexto completo."
                description="As linhas destacadas são as do Anatix. O resto é o código que o seu robô já tem."
              />
            </Reveal>

            <div className="mt-12 grid gap-8 xl:grid-cols-[1fr_1.1fr] [&>*]:min-w-0">
              <Reveal>
                <AnatixExamples
                  examples={[
                    { label: "Arduino · ATP", lines: exemploAtp },
                    { label: "Sessão", lines: exemploSessao },
                    { label: "Autônomo", lines: exemploAutonomo },
                    { label: "Pybricks", lines: exemploPybricks },
                    { label: "Competição", lines: exemploCompeticao },
                  ]}
                />
              </Reveal>

              <Reveal delay={100} className="h-full">
                <Card featured padded={false} className="h-full overflow-hidden border border-base-300">
                  <div className="flex items-center gap-3 border-b border-base-300 px-5 py-4">
                    <span className={cn("stage-noise grid size-9 place-items-center rounded-tl-lg rounded-br-lg", toneFill.accent)}>
                      <Braces size={18} aria-hidden />
                    </span>
                    <h3 className="font-black tracking-tight">Referência rápida</h3>
                  </div>
                  <div className="overflow-x-auto" role="region" aria-label="Tabela de referência rápida" tabIndex={0}>
                    <ToolTable>
                      <thead>
                        <tr>
                          <th className="stage-kicker text-[10px]">ARDUINO</th>
                          <th className="stage-kicker text-[10px]">PYBRICKS</th>
                          <th><span className="sr-only">Mostra</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        {api.map(([c, py, desc]) => (
                          <tr key={c} className="hover:bg-base-200/60">
                            <td className={cn("whitespace-nowrap font-mono text-[11px]", toneText.primary)}>{c}</td>
                            <td className={cn("whitespace-nowrap font-mono text-[11px]", toneText.secondary)}>{py}</td>
                            <td className="min-w-40 text-xs text-base-content/65">{desc}</td>
                          </tr>
                        ))}
                      </tbody>
                    </ToolTable>
                  </div>
                  <p className="border-t border-base-300 px-5 py-4 text-xs leading-5 text-base-content/55">
                    Chaves com até 48 caracteres, sem aspas. Use pontos para agrupar (<code>motor.left.speed</code>). Textos passados a <code>ANX_PUT</code> precisam continuar existindo até o envio.
                  </p>
                </Card>
              </Reveal>
            </div>
          </div>
        </Section>

        {/* ========================================================== PROTOCOLO */}
        <Section id="protocolo" tone="night" edgeTop="studs" edgeBottom="studs" className="scroll-mt-24">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <p className="stage-kicker opacity-85">/ ANATIX TELEMETRY PROTOCOL</p>
              <h2 className="stage-display mt-3 text-3xl sm:text-5xl">
                Um JSON por linha.{" "}
                <span className="stage-noise mt-2 inline-block -rotate-1 bg-secondary px-3 py-1 italic text-secondary-content">Nada escondido.</span>
              </h2>
              <p className="mt-5 max-w-2xl text-sm leading-6 opacity-70">
                Todo pacote tem o mesmo envelope: <code>protocol</code>, <code>type</code>, <code>deviceId</code>, <code>sequence</code>, <code>timestamp</code> e, durante uma sessão, <code>sessionId</code>. O mesmo protocolo vale para Arduino, Pybricks e as bibliotecas que vierem, por cabo, Bluetooth ou arquivo.
              </p>
            </Reveal>

            <Reveal>
              <div className="mt-10 rounded-tl-[2rem] rounded-br-[2rem] bg-base-100 p-5 text-base-content sm:p-8">
                <AtpPacketExplorer />
              </div>
            </Reveal>

            <div className="mt-12 grid gap-8 lg:grid-cols-2 [&>*]:min-w-0">
              <Reveal>
                <p className="stage-kicker opacity-85">/ NEGOCIAÇÃO</p>
                <h3 className="stage-display mt-2 text-xl">Quem escolhe o protocolo é o computador.</h3>
                <ol className="mt-5 space-y-2 font-mono text-xs">
                  {handshake.map(([who, msg, note], i) => (
                    <li key={i} className={cn("flex items-center gap-3", who === "ROBÔ" && "pl-6")}>
                      <span className={cn("w-12 shrink-0 rounded px-1.5 py-0.5 text-center text-[10px] font-bold", who === "PC" ? toneFill.primary : toneFill.secondary)}>
                        {who}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{msg}</span>
                      <span className="hidden shrink-0 opacity-85 sm:inline">{note}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-5 text-sm leading-6 opacity-70">
                  O robô só aceita comandos de conexão:{" "}
                  {["PING", "HELLO", "STOP", "RATE", "HZ", "RESET"].map((c) => (
                    <code key={c} className="mx-0.5 rounded bg-white/10 px-1.5 py-0.5 text-xs">{c}</code>
                  ))}
                  . Não existe comando de movimento: o Anatix observa, não controla.
                </p>
              </Reveal>

              <Reveal delay={100}>
                <p className="stage-kicker opacity-85">/ LIMITES POR PLACA</p>
                <h3 className="stage-display mt-2 text-xl">Pensado para caber no Uno.</h3>
                <div className="mt-5 overflow-x-auto rounded-tl-xl rounded-br-xl bg-base-100 text-base-content">
                  <ToolTable>
                    <thead>
                      <tr>
                        <th><span className="sr-only">Limite</span></th>
                        <th className="text-[10px]">UNO/NANO</th>
                        <th className="text-[10px]">MEGA</th>
                        <th className="text-[10px]">ESP32+</th>
                        <th className="text-[10px]">PYBRICKS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {limits.map(([k, ...v]) => (
                        <tr key={k}>
                          <th className="text-xs font-semibold text-base-content/60">{k}</th>
                          {v.map((x, j) => (
                            <td key={j} className="font-mono text-xs">{x}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </ToolTable>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <StickerTag tone="accent" size="sm" shadow={false}>Sem cabo, nada é enviado</StickerTag>
                  <StickerTag tone="secondary" size="sm" shadow={false}>Sem PING por 2 s, para sozinho</StickerTag>
                </div>
              </Reveal>
            </div>

            <Reveal>
              <div className="mt-12">
                <a
                  href={ATP_SPEC}
                  {...extProps(ATP_SPEC)}
                  className="inline-flex items-center gap-2 rounded-tl-xl rounded-br-xl border border-current/30 px-4 py-2.5 text-sm font-bold transition-colors hover:bg-white/10"
                >
                  <FileJson size={16} aria-hidden />
                  Especificação completa do ATP 1.0
                  <ArrowUpRight size={15} aria-hidden />
                </a>
              </div>
            </Reveal>
          </div>
        </Section>

        {/* ========================================================= INSTALAÇÃO */}
        <Section id="instalar" className="scroll-mt-24">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <div className="flex flex-wrap items-end justify-between gap-6">
                <SectionTitle kicker="/ ONDE PEGAR" title="Código aberto," highlight="pronto para baixar." highlightTone="accent" />
                <div className="flex flex-wrap gap-2">
                  <ButtonLink
                    href={REPO_URL}
                    {...extProps(REPO_URL)}
                    tone="outline"
                    iconLeft={<FolderGit2 size={16} aria-hidden />}
                    iconRight={<ArrowUpRight size={15} aria-hidden />}
                    className="font-mono font-medium"
                  >
                    Anatix_C
                  </ButtonLink>
                  <ButtonLink
                    href={PYBRICKS_REPO}
                    {...extProps(PYBRICKS_REPO)}
                    tone="ghost"
                    shape="rounded"
                    iconLeft={<FolderGit2 size={16} aria-hidden />}
                    iconRight={<ArrowUpRight size={15} aria-hidden />}
                    className="font-mono font-medium"
                  >
                    Anatix_pybricks
                  </ButtonLink>
                </div>
              </div>
            </Reveal>

            <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0">
              {install.map(({ icon, title, tone, steps: passos, command, href, action }, i) => (
                <Reveal key={title} delay={i * 80} className="h-full">
                  <Card corner interactive className="flex h-full flex-col border border-base-300" texture="none">
                    <div className="flex items-center gap-3">
                      <IconTile icon={icon} tone={tone} size="sm" />
                      <h3 className="text-lg font-black tracking-tight">{title}</h3>
                    </div>

                    <ol className="mt-5 flex-1 space-y-2 text-sm text-base-content/65">
                      {passos.map((p, n) => (
                        <li key={p} className="flex gap-2">
                          <span className={cn("font-mono text-xs font-bold", toneText[tone])}>{n + 1}.</span>
                          {p}
                        </li>
                      ))}
                    </ol>

                    {command && (
                      <div className="stage-night mt-5 flex items-start gap-1 rounded-tl-lg rounded-br-lg py-1.5 pl-3 pr-1.5">
                        <code className="min-w-0 flex-1 whitespace-pre-wrap break-all font-mono text-xs leading-5">{command}</code>
                        <CopyButton text={command} />
                      </div>
                    )}

                    <a
                      href={href}
                      {...extProps(href)}
                      className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-base-content transition-colors hover:text-primary"
                    >
                      {action}
                      <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" aria-hidden />
                    </a>
                  </Card>
                </Reveal>
              ))}
            </div>

            <Reveal>
              <div className="mt-8 flex flex-wrap items-center gap-3 text-sm text-base-content/60">
                <a href={`${PYBRICKS_BASE}/anatix.py`} download className={buttonClasses({ tone: "outline", size: "sm" })}>
                  <Download size={15} aria-hidden />
                  anatix.py
                </a>
                <span>Exemplos prontos: Basico, PerfilSeguidorDeLinha, RotinaAutonoma e SeguidorDeLinha.</span>
              </div>
            </Reveal>
          </div>
        </Section>

        {/* ================================================================ FAQ */}
        <Section tone="muted" edgeTop="torn">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.4fr] [&>*]:min-w-0">
            <Reveal>
              <div className="lg:sticky lg:top-28">
                <SectionTitle kicker="/ DÚVIDAS" title="Antes de" highlight="atualizar." />
                <ul className="mt-8 space-y-3 text-sm text-base-content/60">
                  {[
                    [ShieldCheck, "Programas da versão 0.1.0 continuam funcionando."],
                    [Timer, "Telemetria descartada nunca trava o loop."],
                    [Gauge, "Uno, Mega, ESP32, RP2040, SAMD e hubs LEGO."],
                    [Cable, "Cabo USB, Bluetooth ou só o Monitor Serial."],
                  ].map(([Icon, text], i) => {
                    const I = Icon as typeof ShieldCheck;
                    return (
                      <li key={i} className="flex items-center gap-3">
                        <I size={18} className="shrink-0 text-success" aria-hidden />
                        {text as string}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Reveal>

            <Reveal delay={100}>
              <Accordion defaultOpen={0} items={faq.map(({ q, a }) => ({ title: q, content: <p>{a}</p> }))} />
            </Reveal>
          </div>
        </Section>

        {/* ========================================================= CTA FINAL */}
        <PublicCta
          kicker="PRONTO PARA A PRÓXIMA CORRIDA"
          icon={Trophy}
          title="Grave, compare, ajuste. Repita com dados."
          text="Atualize a biblioteca, declare as variáveis do seu perfil e abra um laboratório no LabTest. A primeira sessão leva menos de dez minutos."
          actions={[
            { label: "Abrir o LabTest · Anatix", href: DASHBOARD, variant: "accent" },
            { label: "Anatix_C no GitHub", href: REPO_URL, variant: "ghost" },
            { label: "Especificação do ATP", href: ATP_SPEC, variant: "ghost" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}
