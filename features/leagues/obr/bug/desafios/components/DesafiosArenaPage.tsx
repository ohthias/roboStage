import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, Map as MapIcon, Sparkles } from "lucide-react";

import { ButtonLink, Reveal, ScrollProgress } from "@robostage/stageui";
import { Section } from "@/components/kit/Section";
import {
  Chapter,
  DataTable,
  H3,
  P,
} from "@/features/leagues/obr/bug/shared/components/Article";
import { BugCallout } from "@/features/leagues/obr/bug/shared/components/BugCallout";
import { BugChapterNav } from "@/features/leagues/obr/bug/shared/components/BugChapterNav";
import { CodeBlock } from "@/features/leagues/obr/bug/shared/components/CodeBlock";
import { LearningProgress } from "@/features/leagues/obr/bug/shared/components/LearningProgress";
import { PROGRESS_KEYS } from "@/features/leagues/obr/bug/shared/lib/progress";
import "@/features/leagues/obr/bug/shared/components/bug.css";

import {
  CHAPTERS,
  CHECKPOINT_TABLE,
  DESAFIOS_ROUTE,
  GAP_TABLE,
  INTERSECTION_TABLE,
  MISSIONS,
  RESCUE_LEVEL_TABLE,
  SCORE_TABLE,
  TEST_METRICS,
  TOOLS,
} from "../lib/content";
import { MANUAL_URL, RULES_VERSION } from "../lib/rules-2026";
import { ArenaMissionMap } from "./ArenaMissionMap";
import { ArenaQuiz } from "./ArenaQuiz";
import { AutonomyLab } from "./AutonomyLab";
import { GapLab } from "./GapLab";
import { HazardCard, RevealAnswer } from "./HazardCard";
import { IntersectionLab } from "./IntersectionLab";
import { RescueLabLazy, RoundScoreLabLazy } from "./LazyLabs";
import { BumpLab, ClearanceLab, RampLab, SeesawLab } from "./MechanicsLabs";
import { ObstacleLab } from "./ObstacleLab";
import { CheckpointTimeline, FinishLab } from "./RoundLabs";
import { NewTabNote } from "@/components/kit/TextLink";

const TITLE = ".BUG: Desafios da Arena";
const DESCRIPTION =
  "Como preparar seu robô para a OBR Resgate: gap, interseções, obstáculos, lombadas, rampas, gangorra, passagens, sala de resgate, checkpoints, chegada e pontuação, com laboratórios interativos.";

export const desafiosArenaMetadata: Metadata = {
  title: { absolute: `${TITLE} | OBR | RoboStage` },
  description: DESCRIPTION,
  alternates: { canonical: DESAFIOS_ROUTE },
  openGraph: {
    title: `${TITLE} | RoboStage`,
    description: DESCRIPTION,
    url: DESAFIOS_ROUTE,
    type: "article",
    locale: "pt_BR",
  },
};

function Ref({ children }: { children: string }) {
  return (
    <p className="mt-6 max-w-[68ch] font-mono text-[11px] uppercase tracking-[0.14em] text-base-content/50">
      Referência: {children}
    </p>
  );
}

function Points({ children }: { children: ReactNode }) {
  return (
    <p className="mt-4 max-w-[68ch] rounded-tl-xl rounded-br-xl border-l-4 border-primary bg-primary/5 px-4 py-3 text-[15px] leading-7">
      {children}
    </p>
  );
}

const STATE_DIAGRAM = `Observar → Interpretar → Selecionar comportamento
                         ↓
                  Executar uma ação
                         ↓
                  Verificar resultado
                         ↓
             Continuar ou tentar recuperar`;

const STATES = [
  "Seguir linha",
  "Reconhecer situação",
  "Recuperar linha",
  "Desviar",
  "Explorar sala",
  "Classificar vítima",
  "Entregar",
  "Localizar saída",
  "Finalizar",
];

/** Jornada completa (Server Component). A rota em app/ só valida a liga e renderiza. */
export function DesafiosArenaPage() {
  return (
    <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
      <ScrollProgress tone="bg-accent" />

      {/* ================================================================ HERO */}
      <Section
        tone="glow"
        id="inicio"
        className="!scroll-mt-16"
        innerClassName="pt-12 pb-20 sm:pt-16"
      >
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1fr_1.05fr] [&>*]:min-w-0">
          <div>
            <nav
              aria-label="Trilha"
              className="font-mono text-xs tracking-[0.15em] text-base-content/45"
            >
              <Link href="/obr" className="hover:text-primary">
                /OBR
              </Link>
              <span> / RESGATE / .BUG</span>
            </nav>
            <p className="mt-5 inline-flex -rotate-1 items-center gap-2 bg-base-content px-2 py-1 font-mono text-xs font-bold tracking-[0.2em] text-base-100">
              .BUG
            </p>
            <h1 className="mt-4 text-5xl font-black tracking-tight sm:text-6xl">
              .BUG: Desafios da Arena<span className="text-primary">.</span>
            </h1>
            <p className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
              <span className="inline-block -rotate-1 bg-accent px-2 text-accent-content">
                Como preparar seu robô para a OBR Resgate
              </span>
            </p>
            <p className="mt-6 text-lg font-semibold">
              O caminho desapareceu. E agora?
            </p>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-base-content/70 sm:text-lg">
              Uma arena desconhecida, linhas que desaparecem, cruzamentos que
              exigem decisões, terrenos inclinados e uma missão de resgate. Na
              OBR, seguir uma linha é apenas o começo. Seu robô precisa
              interpretar o ambiente, adaptar seus movimentos e encontrar
              soluções para problemas que ainda não conhece.
            </p>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-base-content/70">
              Nesta jornada, você vai explorar os desafios da arena, descobrir o
              que cada um exige do robô e experimentar diferentes estratégias de
              engenharia.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink
                href="#arena"
                size="lg"
                iconRight={<ArrowDown size={18} />}
              >
                Começar missão
              </ButtonLink>
              <ButtonLink
                href="#mapa-missao"
                size="lg"
                tone="outline"
                iconLeft={<MapIcon size={18} />}
              >
                Explorar arena
              </ButtonLink>
            </div>
            <ul
              className="mt-8 flex flex-wrap gap-2"
              aria-label="Nível e temas"
            >
              {[
                "Iniciante ao avançado",
                "Robótica autônoma",
                "Engenharia",
                "OBR Resgate",
              ].map((t, i) => (
                <li
                  key={t}
                  className={`stage-label rounded-tl-md rounded-br-md px-2 py-1 ${i === 0 ? "bg-secondary text-secondary-content" : "border border-base-content/15 text-base-content/70"}`}
                >
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative">
            <div
              aria-hidden
              className="absolute -left-3 -top-3 size-20 -rotate-6 rounded-tl-2xl rounded-br-2xl bg-accent"
            />
            <div className="relative overflow-hidden rounded-tl-3xl rounded-br-3xl border border-base-300 bg-base-100 p-3 shadow-[8px_8px_0_0_var(--color-secondary)]">
              <ArenaMissionMap variant="hero" />
              <p className="px-2 pt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-base-content/55">
                Demonstração: trilha desenhada numa arena ilustrativa
              </p>
            </div>
          </div>
        </div>
        <div className="relative mx-auto mt-12 max-w-6xl">
          <p className="max-w-3xl rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100/90 p-5 text-sm leading-6">
            <strong>Referência das regras:</strong> Manual Nacional OBR Robótica
            de Resgate Presencial, versão 1.0, outubro de 2026. As simulações
            desta página são didáticas e não substituem a arbitragem nem o
            manual oficial. Confira atualizações antes de competir.
          </p>
        </div>
      </Section>

      <noscript>
        <p className="mx-auto max-w-6xl px-6 pt-6 text-sm font-semibold text-warning">
          Os textos desta página funcionam sem JavaScript, mas os laboratórios e
          animações precisam dele ativado no navegador.
        </p>
      </noscript>

      <div className="bug-article mx-auto max-w-6xl px-6 pb-24 pt-10 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12">
        <aside className="hidden lg:block">
          <div className="sticky top-[calc(var(--stage-nav-h)+1rem)]">
            <BugChapterNav
              chapters={CHAPTERS}
              variant="sidebar"
              title="Missão .BUG"
            />
          </div>
        </aside>
        <BugChapterNav chapters={CHAPTERS} variant="mobile" />

        <article className="min-w-0 pt-6 lg:pt-0">
          {/* ------------------------------------------------------------ 01 */}
          <Reveal effect="fade-up">
            <Chapter id="arena" n="01" title="Um mapa, muitas possibilidades">
              <H3>O que é a Robótica de Resgate?</H3>
              <P>
                Imagine uma região atingida por um desastre. Algumas passagens
                estão bloqueadas, outras são instáveis e há vítimas que precisam
                ser resgatadas. Como enviar um robô para um lugar cujo caminho
                ainda não conhecemos?
              </P>
              <P>
                A modalidade prática de Robótica de Resgate da OBR representa
                esse cenário por meio de uma arena modular. O robô precisa
                seguir um caminho, superar perigos, localizar e transportar
                vítimas e concluir a missão sem ser controlado à distância.
              </P>
              <H3>Conhecendo as três partes da arena</H3>
              <ol className="mt-6 grid max-w-[68ch] gap-3 sm:grid-cols-3">
                {[
                  [
                    "Área de percurso.",
                    "O robô começa no ladrilho de partida e segue a linha, superando os perigos até a sala de resgate.",
                  ],
                  [
                    "Sala de Resgate.",
                    "A linha termina. O robô precisa encontrar as vítimas e entregá-las às áreas seguras correspondentes.",
                  ],
                  [
                    "Trajeto de saída.",
                    "Após sair da sala, o robô reencontra a linha e segue superando perigos até o ladrilho de chegada.",
                  ],
                ].map(([t, d], i) => (
                  <li
                    key={t}
                    className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-4"
                  >
                    <span className="font-mono text-[10px] text-base-content/50">
                      {i + 1}
                    </span>
                    <p className="font-black">{t}</p>
                    <p className="mt-1 text-sm leading-6 text-base-content/75">
                      {d}
                    </p>
                  </li>
                ))}
              </ol>
              <div id="mapa-missao" className="scroll-mt-28">
                <ArenaMissionMap variant="explorer" />
              </div>
              <H3>Por que os ladrilhos são modulares?</H3>
              <P>
                O ladrilho padrão tem 30 × 30 cm, com tolerância de ±2 cm. A
                combinação de diferentes peças permite criar muitos percursos. A
                arena de competição tem pelo menos oito ladrilhos, sem contar
                partida e chegada. Também podem existir placas maiores compostas
                pelas proporções dos ladrilhos padrão.
              </P>
              <P>
                A linha preta tem de 1 a 2 cm de largura. O piso é claro e pode
                ser liso ou texturizado, produzido em diferentes materiais, com
                pequenos desníveis de até 3 mm entre ladrilhos. Até o mesmo
                algoritmo pode ter comportamentos diferentes em duas arenas.
              </P>
              <P>
                A configuração do percurso não é conhecida previamente e pode
                variar a cada rodada. Não basta decorar uma sequência de curvas.
              </P>
              <BugCallout type="calma">
                <p>
                  Um ladrilho é uma unidade da construção da arena. Um perigo é
                  uma tarefa encontrada no caminho. Nem todo ladrilho tem um
                  perigo e nem todo perigo atribui pontos.
                </p>
              </BugCallout>
              <BugCallout type="pensamentos">
                <p>
                  Se trocarmos a ordem dos ladrilhos, seu robô ainda consegue
                  navegar? O que mudaria no seu programa?
                </p>
              </BugCallout>
              <Ref>manual, pp. 18–25.</Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 02 */}
          <Reveal effect="fade-up">
            <Chapter
              id="autonomia"
              n="02"
              title="Missão: agir por conta própria"
            >
              <H3>Autonomia não é decorar o percurso</H3>
              <P>
                Um robô autônomo observa o ambiente, interpreta suas leituras e
                escolhe ações sem receber comandos humanos durante a rodada. Na
                competição, o pré-mapeamento, o controle remoto e o envio
                externo de informações ao robô são proibidos.
              </P>
              <P>
                Ao encontrar um problema, ele deve reconhecer sinais do
                ambiente, decidir como agir e verificar se a ação funcionou.
                Essa é a diferença entre executar uma coreografia fixa e navegar
                por uma arena desconhecida.
              </P>
              <H3>O que seu robô consegue perceber?</H3>
              <P>
                Sensores de refletância podem indicar a posição da linha;
                sensores de cor podem ajudar a reconhecer marcações; sensores de
                distância podem ajudar a identificar obstáculos; encoders e
                sensores inerciais podem auxiliar na estimativa do movimento.
                Essas possibilidades são hipóteses de projeto, não componentes
                obrigatórios ou automaticamente permitidos pela competição.
              </P>
              <BugCallout type="importante">
                <p>
                  O manual exige que a montagem, a programação, o
                  desenvolvimento e os ajustes sejam realizados pelos
                  estudantes. Restringe kits comerciais de seguidor de linha ou
                  resgate e componentes, câmeras e sensores especificamente
                  desenvolvidos ou comercializados para completar tarefas
                  principais da modalidade. Em caso de dúvida, consulte a
                  Coordenação da OBR antes da competição. O desenvolvimento da
                  lógica e do tratamento de imagem também deve ser autoral,
                  conforme o manual.
                </p>
              </BugCallout>
              <AutonomyLab />
              <BugCallout type="lembre">
                <p>
                  Nesta página você escolhe ações para aprender. Durante uma
                  rodada real, essas decisões precisam ser tomadas pelo robô.
                </p>
              </BugCallout>
              <Ref>manual, pp. 13–15, 18 e 51.</Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 03 */}
          <Reveal effect="fade-up">
            <Chapter id="gap" n="03" title="O caminho sumiu! (Gap)">
              <H3>O que é uma lacuna?</H3>
              <P>
                Um gap é uma interrupção na linha preta. Na arena, a lacuna
                aparece em trechos retos. A dificuldade é continuar o movimento
                sem a referência visual habitual e reencontrar a mesma linha no
                sentido correto.
              </P>
              <Points>
                <strong>10 pontos por ladrilho contendo gap(s).</strong> Um
                ladrilho com duas lacunas não vale vinte pontos apenas por
                conter duas lacunas.
              </Points>
              <DataTable
                caption="Gap por nível"
                head={["Característica", "Nível 1", "Nível 2"]}
                rows={GAP_TABLE}
              />
              <P>
                O trecho reto anterior à lacuna deve ter pelo menos 5 cm,
                conforme o manual. O perigo é superado quando mais de metade do
                robô está dentro do ladrilho seguinte e ele continua seguindo a
                linha corretamente.
              </P>
              <HazardCard
                name="Gap"
                points="10"
                pointsNote="Por ladrilho contendo gap(s), não por lacuna."
                dimensions={[
                  "Até 15 cm (N1) / 20 cm (N2)",
                  "Em linha reta",
                  "Trecho reto anterior ≥ 5 cm",
                ]}
                success="Mais de metade do robô no ladrilho seguinte, seguindo a linha corretamente."
                failure="Interpretar a ausência de linha como curva e girar; ou seguir indefinidamente e sair da arena."
                hypothesis="Manter a orientação anterior por distância limitada, procurar a continuação e validar a leitura."
                challenge="Reencontrar a mesma linha no sentido correto."
                pages="Manual, p. 30"
              />
              <H3>O que acontece quando a referência desaparece?</H3>
              <P>
                Sem a linha, o controlador pode não conseguir estimar o desvio
                lateral. Se interpretar essa ausência como uma curva, pode girar
                desnecessariamente. Se continuar indefinidamente, pode sair da
                arena. O desafio é combinar orientação, limite de busca e
                confirmação do reencontro.
              </P>
              <P>
                Uma hipótese é manter a orientação anterior durante uma
                distância limitada, procurar a continuação e validar a leitura
                antes de voltar ao controle normal. Encoders, giroscópios ou
                histórico de movimento podem auxiliar, mas cada equipe precisa
                desenvolver e testar sua própria abordagem.
              </P>
              <GapLab />
              <BugCallout type="sam">
                <p>
                  Sam programou o robô para avançar sempre durante um segundo
                  quando não encontra a linha. O que pode dar errado?
                </p>
                <RevealAnswer>
                  O deslocamento nesse intervalo depende da velocidade efetiva,
                  da carga e do piso. Além disso, nem toda perda de linha é um
                  gap. Uma estratégia deve considerar limites, contexto e
                  confirmação da recuperação.
                </RevealAnswer>
              </BugCallout>
              <BugCallout type="pratica">
                <p>
                  Monte lacunas de diferentes comprimentos permitidos pelo seu
                  nível. Teste velocidades e orientações de entrada, registre
                  reencontros corretos e identifique o limite de desempenho.
                </p>
              </BugCallout>
              <Ref>manual, p. 30.</Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 04 */}
          <Reveal effect="fade-up">
            <Chapter
              id="intersecoes"
              n="04"
              title="Esquerda, direita ou em frente? (Interseções)"
            >
              <H3>Nem toda curva é um cruzamento</H3>
              <P>
                Uma curva altera a direção de uma linha contínua. Uma interseção
                apresenta três ou quatro ramificações. Para reconhecer uma
                interseção, o robô precisa interpretar a disposição do caminho e
                a posição das marcações em relação ao sentido de chegada.
              </P>
              <H3>Interseção com marcação</H3>
              <P>
                Uma marcação verde quadrada de 2,5 × 2,5 cm, posicionada antes
                do cruzamento na região interna da curva, indica a direção a
                seguir. O lado da marcação deve ser interpretado em relação ao
                robô que chega, não ao observador da arena.
              </P>
              <Points>
                <strong>10 pontos</strong> quando o caminho indicado é seguido e
                mais da metade do robô chega ao ladrilho seguinte, seguindo a
                linha no sentido correto.
              </Points>
              <H3>Interseção sem marcação</H3>
              <P>
                Quando não existe marcação verde antes da interseção, o robô
                deve continuar em linha reta. Uma marcação verde apenas após o
                cruzamento não modifica essa decisão.
              </P>
              <Points>
                <strong>10 pontos</strong> pelo cruzamento corretamente
                superado, respeitando o critério do ladrilho seguinte.
              </Points>
              <H3>Beco sem saída</H3>
              <P>
                Duas marcações verdes antes da interseção indicam que o robô
                deve retornar pelo caminho por onde chegou. Não se trata de
                escolher entre esquerda e direita: o caminho válido é o sentido
                oposto.
              </P>
              <Points>
                <strong>10 pontos</strong> pelo retorno correto, com mais da
                metade do robô no ladrilho seguinte e seguimento da linha de
                origem.
              </Points>
              <DataTable
                caption="Decisão pela marcação anterior"
                head={["Marcação anterior à interseção", "Decisão"]}
                rows={INTERSECTION_TABLE}
              />
              <HazardCard
                name="Interseção (com marcação, sem marcação e beco sem saída)"
                points="10"
                pointsNote="Cada tipo, quando superado conforme o critério."
                dimensions={[
                  "Marcação verde 2,5 × 2,5 cm",
                  "Antes do cruzamento, na região interna",
                  "3 ou 4 ramificações",
                ]}
                success="Caminho indicado seguido; mais da metade do robô no ladrilho seguinte, no sentido correto."
                failure="Seguir a ramificação errada caracteriza Falha de Progresso."
                hypothesis="Separar detectar a marcação, identificar o cruzamento e executar o movimento."
                challenge="Interpretar o lado em relação à chegada, não à tela."
                pages="Manual, pp. 32–34"
              />
              <IntersectionLab />
              <BugCallout type="isa" title="O momento de decidir">
                <p>
                  Separe três eventos em seu raciocínio: detectar a marcação,
                  identificar o cruzamento e executar o movimento escolhido.
                  Pense em como guardar a informação da cor até que seja
                  necessário agir. Depois da curva, como confirmar que o robô
                  encontrou a linha correta?
                </p>
              </BugCallout>
              <BugCallout type="importante">
                <p>
                  Um sensor reflexivo infravermelho genérico não identifica
                  necessariamente verde. Diferencie o canal de cor da
                  intensidade de reflexão e teste materiais e iluminação.
                </p>
              </BugCallout>
              <Ref>manual, pp. 32–34.</Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 05 */}
          <Reveal effect="fade-up">
            <Chapter
              id="obstaculos"
              n="05"
              title="Tem algo no caminho! (Obstáculos)"
            >
              <H3>O obstáculo não é uma curva</H3>
              <P>
                Um obstáculo é uma barreira fixa sobre o percurso, que pode ter
                diferentes formas, cores e materiais, inclusive transparentes.
                Sua altura é de pelo menos 15 cm. Ele pode aparecer até mesmo em
                uma curva, conforme as condições definidas no manual.
              </P>
              <Points>
                <strong>20 pontos</strong> quando o robô desvia sem deslocar a
                barreira e retorna à linha correta no ladrilho seguinte, com
                mais de metade do corpo dentro desse ladrilho, seguindo no
                sentido desejado.
              </Points>
              <H3>Desviar é apenas metade da tarefa</H3>
              <P>
                O robô precisa detectar a barreira, decidir como contorná-la e
                recuperar o caminho. Encontrar uma linha qualquer depois do
                desvio não basta: ela pode pertencer a outra parte da arena.
              </P>
              <P>
                O deslocamento do obstáculo fixo caracteriza Falha de Progresso.
                Nesse caso, ele não é reposicionado até o fim da rodada.
              </P>
              <HazardCard
                name="Obstáculo"
                points="20"
                dimensions={[
                  "Altura ≥ 15 cm",
                  "Formas, cores e materiais variados, inclusive transparentes",
                  "Pode estar em curva",
                ]}
                success="Desviar sem deslocar e voltar à linha correta no ladrilho seguinte, com mais de metade do corpo dentro dele."
                failure="Deslocar a barreira (não é reposicionada) ou retomar outra linha."
                hypothesis="Combinar sensores de distância e checar a sequência do percurso ao retornar."
                challenge="Detecção, contorno e recuperação como etapas separadas."
                pages="Manual, pp. 27–28"
              />
              <ObstacleLab />
              <H3>Como identificar uma barreira?</H3>
              <P>
                Sensores de distância e estratégias de fusão de sensores podem
                ajudar. Cada princípio de medição tem limitações: materiais,
                ângulos e formas influenciam o sinal. Não presuma que uma única
                leitura sempre identifica o obstáculo.
              </P>
              <BugCallout type="pratica">
                <p>
                  Teste seu robô com objetos fixos de formas diferentes, em uma
                  área de treino segura. Registre detecção, contorno e
                  recuperação da linha como critérios separados. Compare o
                  sucesso em retas e curvas.
                </p>
              </BugCallout>
              <Ref>manual, pp. 27–28.</Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 06 */}
          <Reveal effect="fade-up">
            <Chapter
              id="lombadas"
              n="06"
              title="Nem todo chão é plano (Lombadas)"
            >
              <H3>Pequenos detritos, grandes consequências</H3>
              <P>
                As lombadas são elementos brancos e fixos que representam
                detritos. Possuem altura de até 1 cm, podem ter diferentes
                formatos e angulações, e não ultrapassam 30 × 30 cm. Podem
                aparecer no percurso, na rampa e no trajeto de saída.
              </P>
              <Points>
                <strong>10 pontos por ladrilho contendo lombada(s)</strong>,
                independentemente da quantidade de lombadas nele, quando o robô
                prossegue seguindo a linha corretamente e supera o ladrilho
                conforme o manual.
              </Points>
              <HazardCard
                name="Lombada"
                points="10"
                pointsNote="Por ladrilho, independentemente da quantidade."
                dimensions={[
                  "Altura ≤ 1 cm",
                  "Até 30 × 30 cm",
                  "Branca e fixa",
                ]}
                success="Prosseguir seguindo a linha corretamente e superar o ladrilho."
                failure="O chassi encosta, o sensor se afasta do piso e o robô perde a linha."
                hypothesis="Ajustar altura livre, diâmetro de roda e posição dos sensores."
                challenge="Passar sem prejudicar o seguimento em piso plano."
                pages="Manual, p. 29"
              />
              <H3>Por que uma lombada tão pequena pode ser difícil?</H3>
              <P>
                Ao subir um desnível, as rodas e o chassi mudam de posição. O
                sensor pode se afastar do piso ou tocar a superfície. A
                distribuição de peso, o diâmetro das rodas e a altura livre do
                chassi afetam o comportamento.
              </P>
              <BumpLab />
              <BugCallout type="julia">
                <p>
                  Mantenha a programação e altere somente o posicionamento dos
                  sensores ou a altura livre do robô. Qual ajuste reduz as
                  falhas sem prejudicar o seguimento em piso plano?
                </p>
              </BugCallout>
              <Ref>manual, p. 29.</Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 07 */}
          <Reveal effect="fade-up">
            <Chapter id="rampas" n="07" title="Contra a gravidade (Rampas)">
              <H3>Subir não é igual a andar em linha reta</H3>
              <P>
                As rampas interligam níveis ou áreas da arena. A largura é de
                aproximadamente 30 cm e a inclinação não excede 25° com
                tolerância de ±1°. Podem ocupar vários ladrilhos e conter outros
                perigos, como gaps, lombadas e interseções.
              </P>
              <Points>
                <strong>10 pontos por ladrilho de rampa superado</strong>, na
                subida ou descida, quando mais de metade do robô está no
                ladrilho seguinte e segue a linha corretamente.
              </Points>
              <HazardCard
                name="Rampa"
                points="10"
                pointsNote="Por ladrilho, na subida ou na descida."
                dimensions={[
                  "Largura ≈ 30 cm",
                  "Inclinação ≤ 25° (±1°)",
                  "Pode conter gaps, lombadas e interseções",
                ]}
                success="Mais de metade do robô no ladrilho seguinte, seguindo a linha corretamente."
                failure="Rodas patinam ou o robô desvia da linha ao acelerar."
                hypothesis="Rever aderência, distribuição de peso e distância dos sensores antes de aumentar a potência."
                challenge="Validar subida e descida separadamente."
                pages="Manual, p. 31"
              />
              <H3>A física por trás da subida</H3>
              <P>
                Em um modelo simplificado, parte da força peso atua
                paralelamente à rampa. Essa componente aumenta com a inclinação:
                F = m·g·sen(θ). A força normal do conjunto pode ser aproximada
                por m·g·cos(θ), em condições estáticas idealizadas.
              </P>
              <P>
                Os motores precisam produzir força suficiente para movimentar o
                robô, enquanto as rodas precisam de aderência. Mais potência não
                garante mais tração: as rodas podem patinar. A distribuição de
                peso, a posição do centro de massa e o torque também importam.
              </P>
              <RampLab />
              <BugCallout type="sam">
                <p>
                  O robô sobe bem em baixa velocidade, mas desvia da linha
                  quando acelera. A solução é simplesmente aumentar a potência?
                </p>
                <RevealAnswer>
                  Não necessariamente. Investigue aderência, distribuição de
                  peso, distância dos sensores e controle da trajetória antes de
                  aumentar a potência.
                </RevealAnswer>
              </BugCallout>
              <BugCallout type="pratica">
                <p>
                  Teste subida e descida separadamente, com rampas de treino
                  estáveis e proteção contra quedas. Combine rampa e gap somente
                  depois de validar cada tarefa isolada.
                </p>
              </BugCallout>
              <Ref>
                manual, p. 31. Equações: complemento didático de mecânica
                clássica.
              </Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 08 */}
          <Reveal effect="fade-up">
            <Chapter
              id="gangorra"
              n="08"
              title="Um chão que se movimenta (Gangorra)"
            >
              <H3>Conhecendo o pivô</H3>
              <P>
                Uma gangorra é um ladrilho de linha reta que gira ao redor de
                uma dobradiça central. O pivô é fixo ao piso e a inclinação
                aproximada para um lado é de 20°, com tolerância de ±2°. O
                próprio ladrilho não apresenta outros elementos pontuáveis.
              </P>
              <Points>
                <strong>20 pontos</strong> ao atravessar de uma ponta a outra
                seguindo a linha, com mais de metade do robô dentro do ladrilho
                seguinte e ainda seguindo o percurso.
              </Points>
              <HazardCard
                name="Gangorra"
                points="20"
                dimensions={[
                  "Ladrilho de linha reta",
                  "Pivô central fixo ao piso",
                  "≈ 20° (±2°) para cada lado",
                ]}
                success="Atravessar de uma ponta a outra seguindo a linha, com mais de metade do robô no ladrilho seguinte."
                failure="A mudança de inclinação desloca os sensores e o robô perde a linha."
                hypothesis="Observar onde está o centro de massa e reduzir a velocidade perto do pivô."
                challenge="Comparar duas distribuições de peso."
                pages="Manual, pp. 36 e 45"
              />
              <H3>Centro de massa e equilíbrio</H3>
              <P>
                A plataforma se movimenta à medida que o robô transfere peso
                para o outro lado. O centro de massa e a distância até o pivô
                influenciam a tendência de rotação. A mudança de inclinação pode
                afetar a tração e a leitura dos sensores.
              </P>
              <SeesawLab />
              <BugCallout type="lembre">
                <p>
                  O manual prevê retorno da gangorra movimentada à posição
                  inicial após Falha de Progresso e ajuste favorável das
                  gangorras à frente do robô. O reinício didático do laboratório
                  não representa todas as ações da arbitragem.
                </p>
              </BugCallout>
              <BugCallout type="pensamentos">
                <p>
                  Uma estrutura mais comprida ou uma bateria mais alta pode
                  modificar a travessia? Que teste permitiria comparar duas
                  distribuições de peso?
                </p>
              </BugCallout>
              <Ref>manual, pp. 36 e 45.</Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 09 */}
          <Reveal effect="fade-up">
            <Chapter id="passagens" n="09" title="Será que passa? (Passagens)">
              <H3>O tamanho também faz parte da estratégia</H3>
              <P>
                Uma passagem é formada por três pedaços sólidos de madeira
                laranja, fixos ao piso, com abertura de pelo menos 25 cm de
                largura e 25 cm de altura. Aparece em linhas retas e precisa ser
                superada.
              </P>
              <Points>
                <strong>0 pontos.</strong> Isso não quer dizer que seja
                opcional. Não conseguir atravessar ou derrubar a passagem
                caracteriza Falha de Progresso.
              </Points>
              <P>
                O manual não estabelece um tamanho máximo geral para o robô, mas
                ele precisa caber nas regiões pelas quais pretende navegar. A
                alça, os sensores, as garras e outros elementos salientes fazem
                parte das dimensões reais.
              </P>
              <HazardCard
                name="Passagem"
                points="0"
                pointsNote="Obrigatória: não atravessar ou derrubar é Falha de Progresso."
                dimensions={[
                  "Abertura ≥ 25 cm de largura",
                  "Abertura ≥ 25 cm de altura",
                  "Madeira laranja, em linha reta",
                ]}
                success="Atravessar sem derrubar a passagem."
                failure="Alça, sensor ou garra enrosca e derruba a estrutura."
                hypothesis="Medir a estrutura completa, com atuadores em todas as posições."
                challenge="Gabarito de treino com margem."
                pages="Manual, pp. 14, 23, 35 e 45"
              />
              <ClearanceLab />
              <BugCallout type="pratica">
                <p>
                  Faça um gabarito de treino e meça a estrutura completa.
                  Verifique o robô em diferentes posições dos seus atuadores e
                  considere margem para pequenas variações.
                </p>
              </BugCallout>
              <Ref>manual, pp. 14, 23, 35 e 45.</Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 10 */}
          <Reveal effect="fade-up">
            <Chapter
              id="resgate"
              n="10"
              title="Além da linha (Sala de Resgate)"
            >
              <H3>A missão muda quando a linha termina</H3>
              <P>
                A entrada da Sala de Resgate é identificada por uma faixa
                prateada ou prata reflexiva de aproximadamente 25 mm de largura.
                A saída tem uma faixa preta de largura semelhante. A entrada não
                recebe pontos próprios.
              </P>
              <P>
                A sala mede aproximadamente 90 × 90 cm ou 120 × 90 cm, com
                paredes claras de no mínimo 10 cm de altura (tolerância de ±1
                cm). A porta é opcional; se presente, tem 25 cm de largura e
                altura. A entrada e a saída podem aparecer em diferentes paredes
                e posições.
              </P>
              <P>
                Aqui, o robô não pode depender apenas do seguidor de linha.
                Precisa explorar o espaço, reconhecer objetos e executar ações
                de resgate. Obstáculos, lombadas e detritos podem aparecer, sem
                pontuação própria na sala.
              </P>
              <H3>Sala de Resgate não é Área de Resgate</H3>
              <P>
                A sala é o espaço completo de busca. As áreas de resgate são os
                dois pontos triangulares seguros: um verde e um vermelho. Cada
                triângulo retângulo possui catetos de 30 cm e ocupa um canto
                disponível, sem bloquear a entrada ou saída.
              </P>
              <DataTable
                caption="Áreas de resgate por nível"
                head={["Característica", "Nível 1", "Nível 2"]}
                rows={RESCUE_LEVEL_TABLE}
              />
              <H3>Quem precisa ser resgatado?</H3>
              <P>
                Na edição nacional de 2026, há exatamente duas vítimas vivas e
                uma morta. São esferas de 4 a 5 cm de diâmetro, com peso máximo
                de 80 g e centro de massa deslocado, podendo ser ocas ou
                maciças.
              </P>
              <dl className="mt-6 grid max-w-[68ch] gap-3 sm:grid-cols-2">
                <div className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-4">
                  <dt className="font-black">Vítima viva.</dt>
                  <dd className="mt-1 text-sm leading-6 text-base-content/75">
                    Prateada e condutora. Deve ser entregue na área verde.
                  </dd>
                </div>
                <div className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-4">
                  <dt className="font-black">Vítima morta.</dt>
                  <dd className="mt-1 text-sm leading-6 text-base-content/75">
                    Escura e isolante. Deve ser entregue na área vermelha, após
                    o resgate de todas as vivas para obter o multiplicador.
                  </dd>
                </div>
              </dl>
              <P>
                Podem existir imagens de vítimas falsas na sala. Uma imagem não
                é uma esfera que possa ser resgatada.
              </P>
              <H3>O que é um resgate bem-sucedido?</H3>
              <P>
                A vítima deve estar completamente dentro da área correta, sem
                contato com o robô, que sai da área sem carregá-la. Apenas tocar
                a área com a vítima não basta. As vítimas não precisam ser
                transportadas uma a uma.
              </P>
              <P>
                Cada viva resgatada corretamente gera fator ×1,3. A morta
                corretamente resgatada depois de todas as vivas também gera
                ×1,3. Uma entrega invertida ou fora de ordem não gera
                multiplicador. Os fatores válidos são multiplicados ao fim da
                rodada.
              </P>
              <RescueLabLazy />
              <H3>Pensando como engenheiro</H3>
              <P>
                Divida o problema em etapas: reconhecer a entrada, explorar o
                espaço, encontrar vítimas, distinguir tipos, transportar,
                encontrar a área correspondente, depositar, liberar e localizar
                a saída. Cada etapa pode ser testada separadamente.
              </P>
              <P>
                Uma garra que funciona em piso plano pode precisar de uma
                abordagem diferente para uma barreira de 6 cm. A forma da vítima
                e sua posição próxima às paredes também afetam a coleta. Não
                existe um mecanismo único obrigatório.
              </P>
              <BugCallout type="alex">
                <p>
                  Construa um cenário de treino com vítimas em posições variadas
                  e áreas em cantos diferentes. Registre localização correta,
                  captura, transporte e entrega como resultados independentes.
                  Teste casos com imagens falsas.
                </p>
              </BugCallout>
              <BugCallout type="importante">
                <p>
                  Após Falha de Progresso, as áreas podem ser reposicionadas.
                  Vítimas no chão permanecem em suas posições; as que estavam
                  sendo carregadas na sala são reposicionadas aproximadamente
                  onde o robô estava; se carregadas fora da sala, são
                  recolocadas aleatoriamente nela. Não memorize as posições.
                </p>
              </BugCallout>
              <Ref>manual, pp. 38–43 e 45.</Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 11 */}
          <Reveal effect="fade-up">
            <Chapter
              id="checkpoints"
              n="11"
              title="Vish, deu BUG! (Falhas de Progresso e checkpoints)"
            >
              <H3>Quando o robô precisa recomeçar?</H3>
              <P>
                Uma Falha de Progresso ocorre quando o robô não supera
                corretamente um desafio ou apresenta comportamentos previstos
                nas regras como falha: tomar o caminho errado em uma interseção,
                deslocar um obstáculo, não atravessar uma passagem, perder a
                linha nas condições previstas no manual ou permanecer parado por
                10 segundos no percurso. O capitão também pode declarar uma
                falha.
              </P>
              <H3>Checkpoint: um ponto para retomar o percurso</H3>
              <P>
                Checkpoints são ladrilhos identificados por marcadores laranja,
                sem elementos pontuáveis. O próprio ladrilho de partida é um
                checkpoint. O checkpoint é alcançado quando mais da metade do
                robô ultrapassa o limite do ladrilho e segue corretamente a
                linha.
              </P>
              <P>
                Após uma falha, a equipe reposiciona o robô no último checkpoint
                superado, voltado para o caminho correto, ou na partida se
                estiver no primeiro segmento, seguindo o procedimento informado
                ao árbitro. Não é permitido modificar o programa, fornecer
                informações sobre o percurso ou reparar o robô durante esse
                reinício.
              </P>
              <P>
                A partir da terceira tentativa, a equipe pode avançar para a
                primeira tentativa do checkpoint seguinte. Não há limite de
                tentativas por checkpoint, mas a rotina tem oito minutos.
              </P>
              <H3>A consistência vale pontos</H3>
              <P>
                Superar a partida vale 5 pontos. Quando um checkpoint é
                alcançado, os pontos por ladrilho percorrido desde o anterior
                dependem do número da tentativa.
              </P>
              <DataTable
                caption="Pontos por tentativa"
                head={[
                  "Tentativa",
                  "Pontos por ladrilho",
                  "Exemplo: segmento de 4 ladrilhos",
                ]}
                numeric={[1, 2]}
                rows={CHECKPOINT_TABLE}
              />
              <p className="mt-2 max-w-[68ch] text-xs text-base-content/60">
                O exemplo assume quatro ladrilhos contabilizáveis e não inclui
                perigos, partida ou chegada.
              </p>
              <CheckpointTimeline />
              <BugCallout type="sam">
                <p>
                  Seu robô atravessou dois gaps no mesmo ladrilho e depois
                  voltou a passar ali em uma nova tentativa, na mesma direção.
                  Quantas vezes pontua esse perigo?
                </p>
                <RevealAnswer>
                  Uma vez por ladrilho/direção. Não se somam pontos por cada gap
                  nem por repetição do mesmo perigo na mesma direção.
                </RevealAnswer>
              </BugCallout>
              <BugCallout type="pratica">
                <p>
                  No treino, registre o tipo de falha, a condição em que ocorreu
                  e a tentativa. Não corrija tudo ao mesmo tempo; identifique se
                  a causa é mecânica, elétrica, sensorial ou algorítmica.
                </p>
              </BugCallout>
              <Ref>manual, pp. 26 e 44–47.</Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 12 */}
          <Reveal effect="fade-up">
            <Chapter id="chegada" n="12" title="A linha vermelha (Chegada)">
              <H3>Encontrar a chegada não basta</H3>
              <P>
                O ladrilho final possui uma faixa vermelha transversal, de 25 mm
                de largura e 300 mm de comprimento no ladrilho padrão. O robô
                deve parar diretamente na faixa e permanecer completamente
                imóvel por pelo menos cinco segundos. Passar direto ou não parar
                caracteriza Falha de Progresso.
              </P>
              <P>
                O bônus de chegada é de até 60 pontos, reduzido em 5 por Falha
                de Progresso ou nova tentativa contabilizada. Ele não pode ser
                negativo.
              </P>
              <Points>
                <strong>
                  Bônus = máximo entre zero e (60 − 5 × quantidade de falhas)
                </strong>
                , desde que a chegada seja válida. Sem chegada válida, não há
                bônus de chegada.
              </Points>
              <FinishLab />
              <H3>Quanto tempo temos?</H3>
              <P>
                A rotina tem oito minutos (480 segundos) e encerra ao completar
                a chegada, ao atingir o limite de tempo ou quando o capitão
                comunica a decisão de encerrar. Os pontos e fatores válidos já
                obtidos são considerados conforme as regras. A página não
                calcula desempates por desistência: as pp. 44 e 52 do manual
                apresentam descrições distintas do tempo registrado nessa
                situação; consulte a arbitragem.
              </P>
              <Ref>manual, pp. 37, 44, 51–52.</Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 13 */}
          <Reveal effect="fade-up">
            <Chapter
              id="pontuacao"
              n="13"
              title="Cada decisão conta (Pontuação)"
            >
              <H3>Conheça os valores do percurso</H3>
              <DataTable
                caption="Valores do percurso"
                head={["Desafio", "Pontos"]}
                numeric={[1]}
                rows={SCORE_TABLE}
              />
              <H3>Multiplicar não é somar</H3>
              <P>
                Os fatores de resgate são multiplicativos. Se duas vítimas vivas
                e a morta forem resgatadas corretamente na ordem exigida, o
                fator acumulado será 1,3 × 1,3 × 1,3 = 2,197. A pontuação total
                do percurso e da chegada é multiplicada pelos fatores válidos e
                o resultado é arredondado para cima.
              </P>
              <H3>O Desafio Surpresa</H3>
              <P>
                É uma tarefa opcional de programação, sorteada 30 minutos antes
                da rodada, incluindo o tempo de deslocamento. Se a solução for
                demonstrada durante os oito minutos da rodada, há um
                multiplicador adicional de ×1,5. O estudante deve ser autor da
                solução.
              </P>
              <P>
                Não confunda com o Desafio Técnico, que ocorre após os três
                rounds oficiais, com tarefas e regras anunciadas no evento. O
                Desafio Técnico não integra a fórmula de pontuação de uma
                rodada.
              </P>
              <RoundScoreLabLazy />
              <BugCallout type="importante">
                <p>
                  A calculadora ensina a relação entre parcelas e
                  multiplicadores. Não valida todas as condições de arbitragem e
                  não substitui o sistema oficial. Uma vítima fora da ordem ou
                  um perigo mal superado não se torna válido apenas por
                  selecionar uma opção.
                </p>
              </BugCallout>
              <BugCallout type="pensamentos">
                <p>
                  Aumentar a velocidade sempre aumenta a pontuação? Se o robô
                  for mais rápido, mas falhar mais, como isso pode afetar os
                  checkpoints, a chegada e a chance de realizar o resgate?
                </p>
              </BugCallout>
              <Ref>manual, pp. 18, 26–37, 43, 47–50 e 52.</Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 14 */}
          <Reveal effect="fade-up">
            <Chapter
              id="estrategia"
              n="14"
              title="Organize seu robô para o desconhecido"
            >
              <H3>Um programa, vários comportamentos</H3>
              <P>
                Um robô que tenta resolver todos os problemas com uma única
                estrutura condicional pode se tornar difícil de testar e manter.
                Uma possibilidade de arquitetura é dividir a missão em estados:
                seguir linha, reconhecer situação, recuperar linha, desviar,
                explorar sala, classificar vítima, entregar, localizar saída e
                finalizar.
              </P>
              <ol
                className="mt-6 flex max-w-[68ch] flex-wrap items-center gap-2 text-sm font-semibold"
                aria-label="Estados da missão (proposta didática)"
              >
                {STATES.map((s, i) => (
                  <li key={s} className="flex items-center gap-2">
                    <span className="rounded-tl-lg rounded-br-lg border border-base-300 bg-base-100 px-3 py-1.5">
                      {s}
                    </span>
                    {i < STATES.length - 1 && (
                      <ArrowRight
                        size={14}
                        className="text-base-content/40"
                        aria-hidden
                      />
                    )}
                  </li>
                ))}
              </ol>
              <P>
                Cada estado representa um objetivo e possui condições para
                entrar, permanecer e sair. O robô deve voltar ao seguimento
                somente quando a situação anterior estiver resolvida, e deve
                considerar o que fazer quando não consegue concluir uma ação.
              </P>
              <BugCallout type="isa" title="Desenhe seus estados">
                <p>
                  Para cada estado, responda: qual informação o ativa? Que
                  movimento ele permite? Como sabemos que terminou? O que
                  acontece se falhar?
                </p>
                <p>Exemplo conceitual, não firmware pronto:</p>
                <CodeBlock
                  code={STATE_DIAGRAM}
                  language="text"
                  caption="Diagrama conceitual"
                />
              </BugCallout>
              <H3>Testar é investigar</H3>
              <P>
                Prepare um cenário de cada vez. Escolha uma variável, formule
                uma hipótese e mantenha as demais condições constantes. Repita
                os ensaios. Registre resultados, erros e decisões, em vez de
                considerar apenas a melhor tentativa.
              </P>
              <DataTable
                caption="Métricas sugeridas por ensaio"
                head={["Ensaio", "Métrica sugerida"]}
                rows={TEST_METRICS}
              />
              <BugCallout type="pratica" title="Registro de engenharia">
                <p>
                  Para cada teste, anote data, versão do robô, configuração,
                  condição de arena, número de tentativas, sucessos, falhas,
                  causa provável, melhoria e conclusão. Compare resultados em
                  mais de uma iluminação e material de piso. O manual alerta
                  para diferenças de iluminação e interferências magnéticas.
                </p>
              </BugCallout>
              <Ref>
                manual, p. 53. Metodologia e arquitetura de estados são
                propostas didáticas.
              </Ref>
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 15 */}
          <Reveal effect="fade-up">
            <Chapter id="missoes" n="15" title="Desbloqueando níveis">
              <BugCallout type="alex" title="Sua missão começa aqui">
                <p>
                  Complete os desafios progressivamente e marque cada um quando
                  conseguir explicar e demonstrar o comportamento. Os critérios
                  a seguir são metas de treino propostas pelo .BUG, não
                  exigências oficiais adicionais.
                </p>
              </BugCallout>
              <LearningProgress
                items={MISSIONS}
                storageKey={PROGRESS_KEYS.desafios}
                doneMessage="Missão concluída! Agora modifique o percurso e descubra se sua solução continua funcionando."
              />
              <H3>Quiz — Será que você está pronto?</H3>
              <ArenaQuiz />
            </Chapter>
          </Reveal>
          {/* ------------------------------------------------------------ 16 */}
          <Reveal effect="fade-up">
            <Chapter id="continuar" n="16" title="Continue explorando">
              <ul className="mt-2 grid gap-4 sm:grid-cols-2">
                {TOOLS.map((t) => (
                  <li
                    key={t.name}
                    className="flex flex-col rounded-tl-2xl rounded-br-2xl border border-base-300 bg-base-100 p-5"
                  >
                    <p className="font-black">{t.name}</p>
                    <p className="mt-1 flex-1 text-sm leading-6 text-base-content/75">
                      {t.text}
                    </p>
                    <Link
                      href={t.href}
                      className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"
                    >
                      Abrir <ArrowRight size={14} aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
              <H3>Saiba mais</H3>
              <ul className="mt-4 max-w-[68ch] list-disc space-y-3 pl-5 text-[15px] leading-7 text-base-content/80 marker:text-primary">
                <li>
                  Olimpíada Brasileira de Robótica.{" "}
                  <em>
                    Manual de Regras e Instruções — Modalidade Prática: Robótica
                    de Resgate Presencial/Nacional
                  </em>
                  . Versão 1.0, outubro de 2026. Caderno Azul, pp. 13–15;
                  Caderno Verde, pp. 18–53. Documento-base fornecido para esta
                  jornada. Consulte a versão aplicável em{" "}
                  <a
                    href={MANUAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    obr.robocup.org.br/documentos-e-manuais
                  <NewTabNote /></a>
                  .
                </li>
                <li>
                  <em>Saí do LEGO, e não sei para onde vou — Base Arduino</em> e{" "}
                  <em>Base Programação</em>, Matheus Gabriel. Referências de
                  linguagem didática e conceitos de sensores e prototipagem. A
                  mecânica idealizada, as hipóteses de solução e os laboratórios
                  propostos são complementos educacionais.
                </li>
              </ul>
              <p className="mt-4 max-w-[68ch] font-mono text-[11px] uppercase tracking-[0.12em] text-base-content/50">
                Regras: {RULES_VERSION}. Sem endosso da OBR.
              </p>
              <H3>O próximo caminho é você quem constrói</H3>
              <P>
                Não existe uma arena que conte todos os problemas que seu robô
                encontrará. A melhor preparação é aprender a observar, testar,
                explicar e adaptar suas decisões.
              </P>
              <P>
                A missão não termina quando o robô cruza a linha vermelha. Ela
                continua em cada pergunta que surgiu durante o caminho.
              </P>
            </Chapter>
          </Reveal>
        </article>
      </div>

      <Section tone="secondary" edgeTop="circuit">
        <Reveal className="mx-auto max-w-3xl text-center">
          <p className="font-mono text-xs font-bold tracking-[0.2em] opacity-80">
            .BUG — Aprenda. Experimente. Transforme.
          </p>
          <p className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">
            A missão continua em{" "}
            <span className="inline-block -rotate-1 bg-accent px-2 italic text-accent-content">
              cada pergunta.
            </span>
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink
              href="#inicio"
              tone="accent"
              iconLeft={<Sparkles size={16} />}
            >
              Voltar ao início
            </ButtonLink>
            <ButtonLink href="/obr/resgate/seguidor-de-linha" tone="ink">
              .BUG: Seguidor de Linha
            </ButtonLink>
          </div>
        </Reveal>
      </Section>
    </main>
  );
}
