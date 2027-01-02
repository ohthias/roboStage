import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, BookOpen, Cuboid, FlaskConical, Map, MessageSquare, Sparkles } from "lucide-react";

import { ButtonLink, Reveal, ScrollProgress } from "@robostage/stageui";
import { Section } from "@/components/kit/Section";
import { AssemblyExplorer } from "@/features/leagues/obr/bug/seguidor-de-linha/components/AssemblyExplorer";
import { BugCallout } from "@/features/leagues/obr/bug/shared/components/BugCallout";
import { BugChapterNav } from "@/features/leagues/obr/bug/shared/components/BugChapterNav";
import { CalibrationLab } from "@/features/leagues/obr/bug/seguidor-de-linha/components/CalibrationLab";
import { CodeBlock } from "@/features/leagues/obr/bug/shared/components/CodeBlock";
import { ControlCycle } from "@/features/leagues/obr/bug/seguidor-de-linha/components/ControlCycle";
import { DebugLab } from "@/features/leagues/obr/bug/seguidor-de-linha/components/DebugLab";
import { DifferentialDriveLab } from "@/features/leagues/obr/bug/seguidor-de-linha/components/DifferentialDriveLab";
import { HeroRobot } from "@/features/leagues/obr/bug/seguidor-de-linha/components/HeroRobot";
import { LearningProgress } from "@/features/leagues/obr/bug/shared/components/LearningProgress";
import { LineControlLabLazy } from "@/features/leagues/obr/bug/seguidor-de-linha/components/LazyLabs";
import { ObrScenarioLab } from "@/features/leagues/obr/bug/seguidor-de-linha/components/ObrScenarioLab";
import { PwmLab } from "@/features/leagues/obr/bug/seguidor-de-linha/components/PwmLab";
import { ReflectanceLab } from "@/features/leagues/obr/bug/seguidor-de-linha/components/ReflectanceLab";
import { SensorArrayLab } from "@/features/leagues/obr/bug/seguidor-de-linha/components/SensorArrayLab";
import { BUG_ROUTE, CALIBRATION_TABLE, CHALLENGES, CHAPTERS, TEST_LOG, TWO_SENSOR_TABLE } from "@/features/leagues/obr/bug/seguidor-de-linha/lib/content";
import { PROGRESS_KEYS } from "@/features/leagues/obr/bug/shared/lib/progress";
import { Chapter, DataTable, H3, P, Term } from "@/features/leagues/obr/bug/shared/components/Article";
import "@/features/leagues/obr/bug/shared/components/bug.css";

const TITLE = ".BUG: Seguidor de Linha";
const DESCRIPTION =
  "Como criar um seguidor de linha para seu robô: sensores de refletância, motores, PWM, calibração, controle P/PD/PID e os desafios da OBR Resgate, com laboratórios interativos.";

export const seguidorDeLinhaMetadata: Metadata = {
  title: { absolute: `${TITLE} | OBR | RoboStage` },
  description: DESCRIPTION,
  alternates: { canonical: BUG_ROUTE },
  openGraph: { title: `${TITLE} | RoboStage`, description: DESCRIPTION, url: BUG_ROUTE, type: "article", locale: "pt_BR" },
};

const READ_SENSOR = `const int sensor = A0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  Serial.println(analogRead(sensor));
  delay(100);
}`;

const DECISION = `if (!esquerdo && !direito) {
  frente();
} else if (esquerdo && !direito) {
  virarEsquerda();
} else if (!esquerdo && direito) {
  virarDireita();
} else {
  analisarSituacao();
}`;

const SERIAL_DEBUG = `Serial.print("Erro: ");
Serial.print(erro);
Serial.print(" | Motor E: ");
Serial.print(motorEsquerdo);
Serial.print(" | Motor D: ");
Serial.println(motorDireito);`;

/** Ferramentas reais do RoboStage (rotas verificadas em features/leagues/shared/lib/routes.ts). */
const TOOLS = [
  { name: "QuickBrick Studio", text: "explore ferramentas para visualizar, experimentar e compreender conceitos de robótica.", cta: "Explorar QuickBrick Studio", href: "/obr/quickbrick", icon: Cuboid },
  { name: "Arena Builder", text: "crie cenários de treinamento e combine desafios em novos percursos.", cta: "Criar um percurso", href: "/obr/quickbrick/criador-de-arenas", icon: Map },
  { name: "LabTest", text: "registre experimentos e compare o desempenho do seu robô ao longo do tempo.", cta: "Registrar meus testes", href: "/labtest", icon: FlaskConical },
  { name: "Recall", text: "revise os conceitos e teste seu conhecimento sobre eletrônica, programação e robótica.", cta: "Revisar conceitos", href: "/obr/recall", icon: MessageSquare },
];

/** Jornada completa (Server Component); a rota em app/ só valida a liga e renderiza. */
export function SeguidorDeLinhaPage() {
  return (
    <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
      <ScrollProgress tone="bg-accent" />

      {/* ================================================================ HERO */}
      <Section tone="glow" id="inicio" className="!scroll-mt-16" innerClassName="pt-12 pb-20 sm:pt-16">
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.05fr_1fr] [&>*]:min-w-0">
          <div>
            <nav aria-label="Trilha" className="font-mono text-xs tracking-[0.15em] text-base-content/45">
              <Link href="/obr" className="hover:text-primary">/OBR</Link>
              <span> / .BUG</span>
            </nav>
            <p className="mt-5 inline-flex -rotate-1 items-center gap-2 bg-base-content px-2 py-1 font-mono text-xs font-bold tracking-[0.2em] text-base-100">
              .BUG
            </p>
            <h1 className="mt-4 text-5xl font-black tracking-tight sm:text-6xl">
              .BUG: Seguidor de Linha<span className="text-primary">.</span>
            </h1>
            <p className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
              <span className="inline-block -rotate-1 bg-accent px-2 text-accent-content">Como criar um seguidor de linha para seu robô</span>
            </p>
            <p className="mt-6 text-lg font-semibold">Nem todo caminho precisa ser conhecido.</p>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-base-content/70 sm:text-lg">
              E se seu robô pudesse descobrir sozinho para onde ir? Uma linha preta, alguns sensores, motores e um programa são o começo de uma aventura
              pela robótica autônoma. Nesta jornada, você vai aprender a transformar luz em informação, informação em decisões e decisões em movimento.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink href="#fundamentos" size="lg" iconRight={<ArrowDown size={18} />}>
                Começar jornada
              </ButtonLink>
              <ButtonLink href="#calibracao" size="lg" tone="outline" iconLeft={<FlaskConical size={18} />}>
                Ir para o laboratório
              </ButtonLink>
            </div>
            <ul className="mt-8 flex flex-wrap gap-2" aria-label="Nível e temas">
              {["Iniciante ao avançado", "Eletrônica", "Programação", "OBR Resgate"].map((t, i) => (
                <li key={t} className={`stage-label rounded-tl-md rounded-br-md px-2 py-1 ${i === 0 ? "bg-secondary text-secondary-content" : "border border-base-content/15 text-base-content/70"}`}>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative">
            <div aria-hidden className="absolute -right-3 -top-3 size-20 rotate-12 rounded-tl-2xl rounded-br-2xl bg-accent" />
            <div className="relative overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-3 shadow-[8px_8px_0_0_var(--color-secondary)]">
              <HeroRobot />
            </div>
          </div>
        </div>
        <div className="relative mx-auto mt-12 max-w-6xl">
          <p className="max-w-3xl rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100/90 p-5 text-[15px] leading-7">
            <strong>O que você vai aprender:</strong> interpretar sensores, controlar motores, calibrar leituras, criar estratégias de seguimento de linha e
            investigar problemas em percursos cada vez mais desafiadores.
          </p>
        </div>
      </Section>

      <noscript>
        <p className="mx-auto max-w-6xl px-6 pt-6 text-sm font-semibold text-warning">
          Os textos desta página funcionam sem JavaScript, mas os laboratórios e animações precisam dele ativado no navegador.
        </p>
      </noscript>

      {/* ============================================================== ARTIGO */}
      <div className="bug-article mx-auto max-w-6xl px-6 pb-24 pt-10 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12">
        <aside className="hidden lg:block">
          <div className="sticky top-[calc(var(--stage-nav-h)+1rem)]">
            <BugChapterNav chapters={CHAPTERS} variant="sidebar" />
          </div>
        </aside>
        <BugChapterNav chapters={CHAPTERS} variant="mobile" />

        <article className="min-w-0 pt-6 lg:pt-0">
          {/* ------------------------------------------------------------ 01 */}
          <Reveal>
            <Chapter id="fundamentos" n="01" title="Por onde começar?">
            <H3>O que é um seguidor de linha?</H3>
            <P>
              Um seguidor de linha é um robô autônomo capaz de identificar e acompanhar um caminho marcado em uma superfície. Diferentemente de um robô
              controlado remotamente ou que executa apenas uma sequência fixa de movimentos, ele observa o ambiente e modifica seu comportamento de acordo
              com as informações recebidas.
            </P>
            <H3>Como ele sabe para onde ir?</H3>
            <dl className="mt-6 grid max-w-[68ch] gap-3 sm:grid-cols-2">
              <Term name="Perceber.">Os sensores coletam informações sobre a superfície.</Term>
              <Term name="Interpretar.">O microcontrolador transforma leituras em informações úteis.</Term>
              <Term name="Decidir.">O algoritmo escolhe a correção necessária.</Term>
              <Term name="Agir.">Os motores modificam a trajetória. O robô volta a observar o ambiente e o ciclo recomeça.</Term>
            </dl>
            <P>
              Esse processo é conhecido como <strong>controle em malha fechada</strong>: o sistema recebe informações sobre o resultado de suas ações e utiliza
              essas informações para ajustar seu comportamento.
            </P>
            <ControlCycle />
            <BugCallout type="pensamentos">
              <p>Será que seu robô precisa conhecer todo o caminho antes de começar a percorrê-lo?</p>
            </BugCallout>
            <P>
              O seguimento de trajetórias aparece na robótica educacional, em veículos industriais guiados e em competições. Nem todos esses sistemas usam
              uma linha preta: o princípio comum é perceber referências do ambiente e corrigir o movimento.
            </P>
            </Chapter>
          </Reveal>

          {/* ------------------------------------------------------------ 02 */}
          <Reveal>
            <Chapter id="refletancia" n="02" title="Enxergando o invisível">
            <H3>Como um robô enxerga uma linha?</H3>
            <P>
              O robô não precisa de uma câmera para encontrar o caminho. Sensores de refletância detectam a quantidade de luz que retorna de uma superfície.
              Essa informação pode ser usada para distinguir regiões claras e escuras.
            </P>
            <H3>A luz que não conseguimos ver</H3>
            <P>
              A luz infravermelha faz parte do espectro eletromagnético, mas é invisível ao olho humano. Em um sensor reflexivo como o TCRT5000, um LED emite
              luz infravermelha e um fototransistor recebe parte da luz refletida, produzindo um sinal elétrico.
            </P>
            <P>
              Em condições típicas, uma superfície branca reflete mais luz infravermelha que uma superfície preta. Materiais, texturas, iluminação externa e
              distância podem alterar esse comportamento. A refletância não é uma medida direta da cor visível.
            </P>
            <ReflectanceLab />
            <H3>Conhecendo os sensores</H3>
            <dl className="mt-6 grid max-w-[68ch] gap-3">
              <Term name="TCRT5000">Sensor reflexivo que identifica variações da luz infravermelha retornada pela superfície.</Term>
              <Term name="Matriz de sensores">Conjunto de sensores distribuídos lado a lado, permitindo observar vários pontos do chão e estimar a posição da linha.</Term>
              <Term name="TCS3200">Sensor de cor que utiliza filtros RGB. Pode auxiliar na diferenciação de marcações coloridas, desde que calibrado e utilizado em condições adequadas.</Term>
            </dl>
            <BugCallout type="calma">
              <p>O sensor não sabe o que é uma linha. É o seu programa que interpreta os sinais e identifica o caminho.</p>
            </BugCallout>
            </Chapter>
          </Reveal>

          {/* ------------------------------------------------------------ 03 */}
          <Reveal>
            <Chapter id="montagem" n="03" title="Dando vida ao robô">
            <H3>Do desenho ao primeiro protótipo</H3>
            <P>
              Antes de construir um robô definitivo, desenhe como você imagina a estrutura. Onde ficarão as rodas? Os sensores conseguem observar o chão? A
              bateria está bem posicionada? Seu projeto permite ajustar a altura dos sensores?
            </P>
            <P>
              Seu primeiro protótipo pode ser feito com papelão, fita adesiva e abraçadeiras. O objetivo do protótipo sujo é validar ideias rapidamente, não
              criar uma estrutura perfeita logo na primeira tentativa.
            </P>
            <H3>Conheça as partes do robô</H3>
            <dl className="mt-6 grid max-w-[68ch] gap-3 sm:grid-cols-2">
              <Term name="Microcontrolador">Executa o programa e coordena os componentes. Uma placa Arduino Uno é uma possibilidade para experimentação.</Term>
              <Term name="Sensores">Observam a superfície e outras características do ambiente.</Term>
              <Term name="Motores DC e rodas">Produzem movimento e transferem força ao chão.</Term>
              <Term name="Driver de motores">Controla a potência e o sentido de rotação dos motores. Uma ponte H é uma solução comum para motores DC.</Term>
              <Term name="Alimentação">Fornece energia adequada aos componentes.</Term>
              <Term name="Chassi">Sustenta os componentes, determina sua posição e influencia estabilidade e tração.</Term>
            </dl>
            <AssemblyExplorer />
            <H3>Dois motores, muitas possibilidades</H3>
            <P>
              Na tração diferencial, as rodas esquerda e direita podem se movimentar independentemente. Se ambas tiverem a mesma velocidade e sentido para
              frente, o robô avança; se a direita estiver mais rápida, ele curva à esquerda; se a esquerda estiver mais rápida, curva à direita. Rodas com
              velocidades opostas podem produzir uma rotação sobre o eixo central.
            </P>
            <DifferentialDriveLab />
            <BugCallout type="importante">
              <p>
                Não conecte motores DC diretamente a pinos de entrada/saída do Arduino. Use um driver compatível com a tensão e corrente dos motores,
                alimentação dimensionada e referência de terra comum quando exigida pelo circuito. Desligue a alimentação antes de alterar as conexões.
                Consulte a documentação do hardware escolhido.
              </p>
            </BugCallout>
            </Chapter>
          </Reveal>

          {/* ------------------------------------------------------------ 04 */}
          <Reveal>
            <Chapter id="pwm" n="04" title="Nem tudo é preto no branco">
            <H3>Controlando potência com PWM</H3>
            <P>
              PWM significa modulação por largura de pulso (<em>Pulse Width Modulation</em>). O sinal alterna entre ligado e desligado; a proporção do tempo em
              nível alto, chamada ciclo de trabalho, determina a potência média entregue em muitas aplicações.
            </P>
            <P>
              Em uma saída PWM de 8 bits, os comandos vão de 0 a 255. Um ciclo de trabalho de 50% corresponde aproximadamente ao valor 128. Isso não garante
              metade da velocidade real do motor: o comportamento depende do sistema físico.
            </P>
            <PwmLab />
            <H3>Leitura digital ou analógica?</H3>
            <P>
              A leitura digital trabalha com dois estados, HIGH ou LOW. Alguns módulos possuem um comparador que classifica a reflexão a partir de um limite
              ajustável. A leitura analógica representa variações de intensidade. Em um Arduino Uno clássico, <code className="rounded bg-base-200 px-1.5 py-0.5 font-mono text-[0.85em]">analogRead()</code> retorna valores entre 0 e 1023.
            </P>
            <P>
              Um módulo TCRT5000 pode oferecer VCC, GND, saída digital (DO/OUT) e saída analógica (AO/A0). Verifique a pinagem e a tensão do seu módulo: nem
              todos disponibilizam as mesmas saídas.
            </P>
            <BugCallout type="julia" title="O que o sensor está lendo?">
              <p>
                Use uma placa compatível com Arduino, um módulo TCRT5000 com saída analógica, jumpers, alimentação adequada e amostras de superfícies. Com o
                circuito desligado, conecte VCC e GND conforme o módulo e sua saída analógica ao pino A0. Ligue a placa e abra o Monitor Serial a 9600 baud.
              </p>
              <CodeBlock code={READ_SENSOR} caption="Arduino · leitura analógica" />
              <p>
                Posicione o sensor sobre branco, preto e outras superfícies. Registre várias leituras em cada posição. Mude a altura aos poucos, dentro da
                faixa indicada para seu componente, e observe o efeito da luz ambiente.
              </p>
            </BugCallout>

            <H3 id="calibracao">Calibrando o olhar do robô</H3>
            <P>
              Calibrar é ajustar a interpretação das leituras ao ambiente real. Suponha que o branco produza uma leitura típica de 180 e o preto, de 840. O
              ponto intermediário é (180 + 840) / 2 = 510. Esse é um possível limiar de classificação.
            </P>
            <DataTable
              caption="Leituras ilustrativas por superfície"
              head={["Superfície", "Leitura ilustrativa"]}
              numeric={[1]}
              rows={CALIBRATION_TABLE.map((r) => [r.surface, r.value])}
            />
            <CalibrationLab />
            <BugCallout type="lembre">
              <p>
                A polaridade depende do circuito. O preto pode resultar em uma leitura maior ou menor que o branco. Os valores acima são fictícios; não copie
                o limiar para o seu robô sem medir. O limiar médio é uma estratégia inicial, não uma garantia de separação quando as distribuições se
                sobrepõem.
              </p>
            </BugCallout>
            </Chapter>
          </Reveal>

          {/* ------------------------------------------------------------ 05 */}
          <Reveal>
            <Chapter id="algoritmos" n="05" title="Decisões em movimento">
            <H3>Da informação ao algoritmo</H3>
            <P>
              Para transformar leituras em movimentos, podemos utilizar estruturas condicionais como <code className="font-mono text-[0.9em]">if</code>,{" "}
              <code className="font-mono text-[0.9em]">else if</code> e <code className="font-mono text-[0.9em]">else</code>. No Arduino, a função{" "}
              <code className="font-mono text-[0.9em]">loop()</code> executa repetidamente a lógica, permitindo novas leituras e correções.
            </P>
            <H3>Um sensor: seguindo a borda</H3>
            <P>
              Posicione um sensor próximo a uma borda da linha. Quando detectar preto, corrija para um lado; quando detectar branco, corrija para o outro. A
              direção depende da borda escolhida. Essa estratégia pode gerar oscilações e apresentar dificuldades quando o caminho desaparece ou muda
              bruscamente de direção.
            </P>
            <H3>Dois sensores: observando os dois lados</H3>
            <P>Imagine dois sensores posicionados nas laterais da linha, de forma que ambos detectem branco quando o robô estiver centralizado.</P>
            <DataTable caption="Ação inicial para dois sensores" head={["Esquerdo", "Direito", "Ação inicial"]} rows={TWO_SENSOR_TABLE.map((r) => [r.left, r.right, r.action])} />
            <BugCallout type="sam">
              <p>
                Se os dois sensores estão lendo branco, o robô está necessariamente centralizado? Não. Ele também pode ter perdido completamente a linha. É
                preciso observar o contexto, leituras anteriores ou incluir sensores adicionais.
              </p>
            </BugCallout>
            <BugCallout type="isa">
              <p>
                O trecho abaixo ilustra a tomada de decisão. Considere que as variáveis booleanas indicam detecção de preto e que as funções representam
                comportamentos definidos pela equipe.
              </p>
              <CodeBlock code={DECISION} caption="Arduino · decisão com dois sensores" />
              <p>
                Esse trecho não é um programa completo: é necessário implementar a leitura, calibração, movimentação e tratamento de perda de linha de acordo
                com o hardware. Use-o para compreender a lógica, não como firmware pronto.
              </p>
            </BugCallout>
            <H3>Três, cinco ou mais sensores</H3>
            <P>
              Com três sensores, podemos observar a região central e os lados. Com uma matriz maior, podemos estimar o deslocamento da linha de maneira mais
              detalhada. A quantidade de sensores deve ser escolhida de acordo com a largura da linha, geometria do robô e comportamento desejado.
            </P>
            <P>
              Uma estratégia é atribuir posições a cada sensor, normalizar a intensidade de preto de cada um e calcular a média ponderada dessas posições. Se
              nenhum sensor identificar uma linha confiável, não trate a ausência de informação como posição central.
            </P>
            <SensorArrayLab />
            </Chapter>
          </Reveal>

          {/* ------------------------------------------------------------ 06 */}
          <Reveal>
            <Chapter id="controle" n="06" title="Além do vai e volta">
            <H3>Por que meu robô fica balançando tanto?</H3>
            <P>
              Um controlador liga-desliga, também chamado de Bang-Bang, alterna entre ações discretas quando detecta uma mudança na superfície. É uma
              estratégia simples, mas pode provocar oscilações. Podemos ajustar a intensidade das correções em função do tamanho do desvio.
            </P>
            <H3>O que é o erro?</H3>
            <P>
              O erro é a diferença entre o estado desejado e o observado. Neste laboratório, a linha à direita do centro corresponde a erro positivo, e à
              esquerda, a erro negativo. Se a linha estiver centralizada, o erro é zero.
            </P>
            <H3>Controle proporcional (P)</H3>
            <P>
              A correção proporcional é calculada por <code className="font-mono text-[0.9em]">u = Kp × erro</code>. Quanto maior o desvio, maior a correção,
              dentro dos limites do sistema. Kp determina a intensidade da resposta.
            </P>
            <P>
              Com a convenção adotada, o comando do motor esquerdo é <code className="font-mono text-[0.9em]">base + u</code> e o direito é{" "}
              <code className="font-mono text-[0.9em]">base - u</code>. Os valores precisam respeitar os limites do driver. Quando a linha está à direita, a roda
              esquerda pode girar mais rapidamente e corrigir a trajetória para esse lado.
            </P>
            <H3>Controle PID: três formas de corrigir</H3>
            <dl className="mt-6 grid max-w-[68ch] gap-3">
              <Term name="P — O presente">Considera o tamanho do erro atual.</Term>
              <Term name="I — O passado">Considera a acumulação do erro no tempo, ajudando a compensar desvios persistentes. É preciso controlar a acumulação para evitar saturação.</Term>
              <Term name="D — A tendência">Considera a velocidade de variação do erro e pode ajudar a reduzir oscilações. Leituras ruidosas podem provocar respostas excessivas.</Term>
            </dl>
            <P>
              Em conjunto, o controlador calcula <code className="font-mono text-[0.9em]">u = Kp·e + Ki·integral(e) + Kd·derivada(e)</code>. Os valores dos
              ganhos dependem do robô, da unidade do erro e do intervalo de cálculo.
            </P>
            <LineControlLabLazy />
            <BugCallout type="calma">
              <p>
                PID não é uma solução mágica. Um controle simples e bem ajustado pode superar um controlador mais complexo mal configurado. Se o robô oscila,
                investigue a velocidade, os ganhos, a mecânica e os sensores antes de aumentar a complexidade.
              </p>
            </BugCallout>
            </Chapter>
          </Reveal>

          {/* ------------------------------------------------------------ 07 */}
          <Reveal>
            <Chapter id="obr" n="07" title="Quando o caminho complica">
            <H3>Da linha reta à OBR Resgate</H3>
            <P>
              Na Olimpíada Brasileira de Robótica, o robô precisa navegar por uma arena modular desconhecida previamente, perceber perigos e executar
              comportamentos autônomos. O Manual Nacional 2026, versão 1.0 (outubro de 2026), descreve uma linha preta de 1 a 2 cm de largura que pode formar
              retas, curvas, círculos, zigue-zagues e interseções.
            </P>
            <P>Os exemplos abaixo ajudam a compreender o percurso; não substituem o manual oficial nem suas regras de arbitragem.</P>

            <H3>Curvas suaves e de 90 graus</H3>
            <P>
              Curvas suaves exigem correções graduais. Curvas acentuadas podem exigir redução de velocidade, identificação do padrão da linha e uma estratégia
              para reencontrá-la. Não existe um único algoritmo válido para toda geometria de robô.
            </P>
            <H3>Interseção com marcação verde</H3>
            <P>
              Uma marcação verde de 2,5 × 2,5 cm antes da interseção indica o sentido que o robô deve seguir. A posição da marca em relação à direção de
              chegada importa. No manual 2026, superar uma interseção conforme os critérios vale 10 pontos.
            </P>
            <H3>Interseção sem marcação</H3>
            <P>
              Quando não há marcação verde anterior, o robô deve seguir reto, inclusive quando existe verde diretamente após a interseção. A interseção vale 10
              pontos quando superada conforme os critérios do manual.
            </P>
            <H3>Beco sem saída</H3>
            <P>Duas marcações verdes anteriores à interseção indicam retorno pelo caminho de origem. O perigo vale 10 pontos quando superado conforme o manual.</P>
            <H3>Gap — A linha desapareceu</H3>
            <P>
              Um gap é uma interrupção temporária da linha em um trecho reto. Na edição nacional de 2026, o comprimento pode chegar a 15 cm no Nível 1 e a 20
              cm no Nível 2. O manual atribui 10 pontos por ladrilho com gap(s) superado, não por cada lacuna individual.
            </P>
            <H3>Obstáculos</H3>
            <P>
              Obstáculos fixos interrompem o trajeto e podem estar em curvas. O robô precisa desviar e retornar à linha correta no ladrilho seguinte,
              respeitando as condições de sucesso. O desvio vale 20 pontos quando concluído segundo o manual; deslocar o obstáculo gera falha de progresso.
            </P>
            <H3>Rampas, lombadas e gangorras</H3>
            <P>
              A inclinação, desníveis e mudanças na superfície podem alterar a tração, o torque necessário, a estabilidade e a distância dos sensores em
              relação ao chão. Ajuste a estrutura e o controle a partir de testes reais.
            </P>
            <ObrScenarioLab />
            <H3>Uma máquina de estados para organizar o código</H3>
            <P>
              Quando o robô precisa realizar diferentes tarefas, podemos dividir o programa em estados: seguir linha, analisar evento, resolver evento,
              recuperar linha e retomar o seguimento. Cada estado possui condições de entrada, ações e critérios de saída. Uma máquina de estados ajuda a
              evitar que vários comportamentos disputem o controle dos motores ao mesmo tempo.
            </P>
            <ol className="mt-6 flex max-w-[68ch] flex-wrap items-center gap-2 text-sm font-semibold" aria-label="Estados do programa">
              {["Seguir linha", "Analisar evento", "Resolver evento", "Recuperar linha", "Retomar o seguimento"].map((s, i, a) => (
                <li key={s} className="flex items-center gap-2">
                  <span className="rounded-tl-lg rounded-br-lg border border-base-300 bg-base-100 px-3 py-1.5">{s}</span>
                  {i < a.length - 1 && <ArrowRight size={14} className="text-base-content/40" aria-hidden />}
                </li>
              ))}
            </ol>
            <BugCallout type="importante">
              <p>
                Em competições, os estudantes devem desenvolver e compreender suas próprias soluções. Durante a calibração da OBR Nacional 2026, o robô não pode
                executar movimentos autônomos. Consulte as regras de construção, componentes, autonomia e autoria antes de aplicar qualquer exemplo em uma
                equipe.
              </p>
            </BugCallout>
            </Chapter>
          </Reveal>

          {/* ------------------------------------------------------------ 08 */}
          <Reveal>
            <Chapter id="debug" n="08" title="Vish, deu BUG!">
            <H3>Nem todo problema está no código</H3>
            <P>
              Um robô pode perder a linha por causa do programa, da posição dos sensores, de uma roda desalinhada ou de uma alimentação instável. Antes de
              mudar tudo, formule uma hipótese e faça um teste que permita verificá-la.
            </P>
            <dl className="mt-6 grid max-w-[68ch] gap-3">
              <Term name="O robô oscila demais.">Possível causa: velocidade elevada ou correções excessivas. Experimente reduzir a velocidade ou Kp, uma variável por vez.</Term>
              <Term name="O robô perde a linha nas curvas.">Investigue o posicionamento dos sensores, o campo de leitura e a estratégia de recuperação.</Term>
              <Term name="O sensor não diferencia branco e preto.">Compare as leituras reais, verifique a pinagem, a altura e a interferência luminosa.</Term>
              <Term name="O robô desvia na reta.">Verifique rodas, atrito, alinhamento, diferença de velocidade dos motores e distribuição de peso.</Term>
              <Term name="O Arduino reinicia quando os motores ligam.">
                Investigue a queda de tensão, o ruído elétrico, o driver e o dimensionamento da alimentação. Desligue o circuito antes de alterar conexões.
              </Term>
            </dl>
            <DebugLab />
            <H3>Debugando com o Monitor Serial</H3>
            <P>O Monitor Serial ajuda a acompanhar leituras, erros, comandos enviados aos motores e estados do programa.</P>
            <div className="max-w-[68ch]">
              <CodeBlock code={SERIAL_DEBUG} caption="Arduino · registro no Monitor Serial" />
            </div>
            <P>
              As variáveis devem existir no seu programa. Em controles rápidos, limite a frequência dos registros para que a comunicação serial não prejudique
              o ciclo de controle.
            </P>
            <H3>Testar, registrar e aprimorar</H3>
            <P>
              Faça várias tentativas em condições semelhantes, alterando uma variável por vez. Registre o percurso, velocidade, ganhos, taxa de sucesso e
              observações. Não avalie apenas o melhor tempo: a repetibilidade também importa.
            </P>
            <DataTable
              caption="Registro de testes (dados fictícios)"
              head={["Teste", "PWM base", "Kp", "Sucessos em 10 tentativas"]}
              numeric={[1, 2, 3]}
              rows={TEST_LOG.map((r) => [
                r.test,
                r.base,
                r.kp,
                <span key={r.test} className="inline-flex items-center justify-end gap-2">
                  <span aria-hidden className="inline-block h-2 rounded-sm bg-secondary" style={{ width: `${r.success * 8}px` }} />
                  {r.success}
                </span>,
              ])}
            />
            <p className="mt-2 max-w-[68ch] text-xs text-base-content/60">
              Legenda: dados fictícios para demonstrar como comparar resultados. Não representam ensaios reais nem ganhos recomendados.
            </p>
            </Chapter>
          </Reveal>

          {/* ------------------------------------------------------------ 09 */}
          <Reveal>
            <Chapter id="desafios" n="09" title="Desbloqueando níveis">
            <BugCallout type="alex" title="Até onde seu robô consegue chegar?">
              <p>
                Marque os desafios quando conseguir demonstrar os resultados no seu próprio protótipo. A proposta é desenvolver autonomia e compreender as
                decisões do robô, não simplesmente copiar soluções.
              </p>
            </BugCallout>
            <LearningProgress items={CHALLENGES} storageKey={PROGRESS_KEYS.seguidorDeLinha} doneMessage="Jornada concluída! Agora experimente combinar os desafios em novas pistas." />
            <BugCallout type="pensamentos">
              <p>
                Mais sensores significam melhores resultados? Qual é a relação entre velocidade e estabilidade? Seu robô consegue repetir o mesmo desempenho
                quando a iluminação muda? Que evidências sustentam suas decisões?
              </p>
            </BugCallout>
            </Chapter>
          </Reveal>

          {/* ------------------------------------------------------------ 10 */}
          <Reveal>
            <Chapter id="continuar" n="10" title="Continue explorando">
            <H3>Da teoria para a prática</H3>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {TOOLS.map(({ name, text, cta, href, icon: Icon }) => (
                <li key={name} className="flex flex-col rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-5">
                  <span className="grid size-10 place-items-center rounded-tl-lg rounded-br-lg bg-base-content text-base-100">
                    <Icon size={18} aria-hidden />
                  </span>
                  <p className="mt-4 flex-1 text-sm leading-6 text-base-content/75">
                    <strong className="text-base-content">{name}:</strong> {text}
                  </p>
                  <Link href={href} className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline">
                    {cta} <ArrowRight size={14} aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>

            <H3>Saiba mais — Materiais utilizados</H3>
            <ul className="mt-4 max-w-[68ch] list-disc space-y-3 pl-5 text-[15px] leading-7 text-base-content/80 marker:text-primary">
              <li>
                Matheus Gabriel. <em>Saí do LEGO, e não sei para onde vou — Base Arduino</em>. Páginas 25, 27–28 e 80–84: drivers, sensores e prototipagem,
                incluindo o robô segue-linha de papelão.
              </li>
              <li>
                Matheus Gabriel. <em>Saí do LEGO, e não sei para onde vou — Base Programação</em>. Páginas 77–80: refletância infravermelha, TCRT5000, leituras
                digitais e analógicas e experimentação.
              </li>
              <li>
                Olimpíada Brasileira de Robótica. <em>Manual de Regras e Instruções — Presencial / Nacional, Robótica de Resgate</em>. Versão 1.0, outubro de
                2026. Caderno Verde, páginas 18, 24, 27–28, 30, 32–34; Caderno Cinza, página 73. Consulte o manual aplicável à sua competição.
              </li>
            </ul>
            <p className="mt-6 max-w-[68ch] text-sm leading-6 text-base-content/65">
              Os laboratórios, algoritmos de seguimento, controle P/PD/PID, máquinas de estados, exemplos de dados e critérios de progressão são complementos
              pedagógicos propostos para esta página. Não constituem reprodução integral dos materiais nem instruções oficiais de arbitragem. Os modelos de
              simulação são simplificados e devem ser validados com experimentos físicos.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink href="/obr/resgate/desafios" tone="outline" size="sm" iconLeft={<BookOpen size={14} />}>
                .BUG: Desafios da Arena
              </ButtonLink>
              <ButtonLink href="/obr/docs" tone="outline" size="sm" iconLeft={<BookOpen size={14} />}>
                Documentações da OBR
              </ButtonLink>
            </div>
            </Chapter>
          </Reveal>
        </article>
      </div>

      {/* ============================================================== FECHO */}
      <Section tone="secondary" edgeTop="circuit">
        <Reveal className="mx-auto max-w-3xl text-center">
          <p className="font-mono text-xs font-bold tracking-[0.2em] opacity-80">.BUG — Aprenda. Experimente. Transforme.</p>
          <p className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">
            Toda grande solução começa com um <span className="inline-block -rotate-1 bg-accent px-2 italic text-accent-content">pequeno BUG.</span>
          </p>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-7 opacity-85 sm:text-lg">
            Construir um seguidor de linha é aprender a transformar informações em decisões, decisões em movimento e erros em novas descobertas. Continue
            testando, questionando e criando. O próximo caminho é você quem vai construir.
          </p>
          <div className="mt-8 flex justify-center">
            <ButtonLink href="#inicio" tone="accent" iconLeft={<Sparkles size={16} />}>
              Voltar ao início
            </ButtonLink>
          </div>
        </Reveal>
      </Section>
    </main>
  );
}
