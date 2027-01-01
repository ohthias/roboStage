import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { RunsDemo } from "@/features/guide/components/Demos";
import { CalibraTabs } from "@/features/labtest/components/landing/labtest-interactive";
import { Bloco, Duvidas, Fecho, Linhas, Titulo } from "@/features/institutional/components/site/Blocos";
import { Competicoes, type UsoNaLiga } from "@/features/institutional/components/site/Competicoes";
import { ContaCta } from "@/features/institutional/components/site/ContaCta";
import { Foto } from "@/features/institutional/components/site/Foto";
import { Palco } from "@/features/institutional/components/site/Palco";
import { Passos, type Passo } from "@/features/institutional/components/site/Passos";
import { TelaAnotada, type Ponto } from "@/features/institutional/components/site/TelaAnotada";

export const metadata: Metadata = {
  title: "LabTest",
  description: "Registre os testes do robô, compare versões e descubra o que realmente melhorou. Protocolos prontos para FLL, Future Edition, OBR Resgate, OBR Artística e FTC.",
};

const PARTS: Ponto[] = [
  { x: 14, y: 7, title: "Indicadores", text: "Tempo médio, missões concluídas, pontos perdidos e consistência. Mudam conforme o tipo de teste." },
  { x: 33, y: 60, title: "Evolução", text: "Cada ponto é uma tentativa. Troque o indicador e veja se a linha sobe ou se foi só um dia bom." },
  { x: 82, y: 27, title: "Registrar de novo", text: "A próxima tentativa fica a um toque, no celular, ao lado da mesa." },
  { x: 75, y: 50, title: "Última e anterior", text: "As duas tentativas mais recentes lado a lado, para decidir antes da próxima saída." },
];

const STEPS: Passo[] = [
  { title: "Escolha o que testar", text: "Dê um nome ao teste e escolha o modo: Competitivo, CalibraBot ou Personalizado. No Competitivo, as missões e os pontos da sua competição já vêm prontos.", tela: "labNovo" },
  { title: "Rode e registre", text: "O cronômetro é o da sua partida. Marque o que deu certo, salve e rode outra vez. Uma pessoa pilota e outra registra.", tela: "labExecutar" },
  { title: "Mude uma coisa só", text: "Crie uma versão quando trocar a garra, a roda ou o código. O LabTest separa as tentativas de antes e de depois.", tela: "labVersoes" },
  { title: "Decida com a equipe", text: "A leitura do teste diz o que melhorou e o que piorou. Anote a conclusão e mande a próxima tarefa para o Kanban.", tela: "labLeitura" },
];

const LEAGUES: UsoNaLiga[] = [
  {
    liga: "fll",
    nome: "FLL",
    title: "Da missão que falha ao round de 2:30",
    usos: [
      { title: "Missão individual", text: "Repita uma missão da temporada até saber quantas vezes ela acerta." },
      { title: "Saída", text: "Monte a saída com as missões em ordem e veja pontos, tempo e pontos por segundo." },
      { title: "Round 2:30", text: "Pontue ao vivo, como no torneio, e veja em que momento cada missão pontuou." },
      { title: "Transições", text: "Descubra quanto tempo a troca de anexo gasta na base." },
    ],
    tela: "labFll",
    base: "sol",
    livre: { label: "Pontuar sem conta", href: "/fll/score/bioglow" },
  },
  {
    liga: "fll-future",
    nome: "Future Edition",
    title: "Teste o que cada parceiro faz na aliança",
    usos: [
      { title: "Sequência de missões", text: "Agrupe as missões na ordem do robô e ache o ponto em que a sequência quebra." },
      { title: "Cooperação", text: "Divida as tarefas e veja o que cada um cumpriu e quanto esperou pelo outro." },
      { title: "Simulação de partida", text: "Missões e penalidades pontuadas durante a partida cronometrada." },
    ],
    tela: "labNovo",
    base: "brasa",
    livre: { label: "Ver a Future Edition", href: "/fll/future-edition" },
  },
  {
    liga: "obr-resgate",
    nome: "OBR Resgate",
    title: "Veja em qual ladrilho o robô para",
    usos: [
      { title: "Percurso completo", text: "A rodada inteira com o Pontuador da OBR: perigos, checkpoints e sala de resgate." },
      { title: "Mapa de falhas", text: "As falhas aparecem sobre a arena que você montou no Criador de Arenas." },
      { title: "CalibraBot da OBR", text: "Testes prontos para gap, verde, obstáculo, rampa e detecção de vítimas." },
    ],
    tela: "labFalhas",
    base: "noite",
    livre: { label: "Montar uma arena sem conta", href: "/obr/quickbrick/criador-de-arenas" },
  },
  {
    liga: "obr-artistica",
    nome: "OBR Artística",
    title: "Ensaie até a cena sair igual",
    usos: [
      { title: "Ensaio de cena", text: "Compare a duração planejada com a real e anote cada falha." },
      { title: "Sincronização", text: "Marque o que saiu antes, depois ou não saiu, e veja na linha do tempo." },
      { title: "Validação de palco", text: "Confira posições, colisões e visibilidade no espaço da apresentação." },
      { title: "Simulação", text: "A apresentação inteira cronometrada, cena a cena." },
    ],
    tela: "labNovo",
    base: "areia",
    livre: { label: "Abrir a Central da Artística", href: "/obr/artistica" },
  },
  {
    liga: "ftc",
    nome: "FTC",
    title: "Autônomo estável, ciclo mais curto",
    usos: [
      { title: "Autônomo", text: "Rode a mesma rotina com o tempo do AUTO e compare versões do programa." },
      { title: "TeleOp", text: "Contadores grandes para quem observa, sem parar os pilotos." },
      { title: "Ciclos", text: "Marque cada etapa do ciclo e veja qual delas atrasa as outras." },
      { title: "Partida e aliança", text: "Separe o que foi do seu robô do total da aliança." },
    ],
    tela: "labFtc",
    base: "brasa",
    livre: { label: "Abrir o cronômetro da FTC", href: "/ftc/timers/match" },
  },
];

const AFTER = [
  { title: "PDF e CSV", text: "Leve os números para a sala de avaliação, para o portfólio ou para a sua planilha." },
  { title: "Engrena", text: "O teste aparece na página do projeto e continua ligado aos dados.", href: "/engrena" },
  { title: "Equipe", text: "No treino aberto, cada tentativa já entra com o operador e a rodada.", href: "/equipe" },
  { title: "Anatix", text: "Os sensores do robô ao lado da tentativa, para saber por que ela falhou.", href: "/anatix" },
];

const FAQ = [
  { q: "Participo da WRO ou da FRC. Serve para mim?", a: "Serve com o CalibraBot e com testes Personalizados, em que você cria os campos. Os protocolos prontos dessas duas ligas ainda não existem." },
  { q: "Preciso entender de análise de dados?", a: "Não. O LabTest monta os gráficos, as tabelas e a comparação a partir do que vocês registram." },
  { q: "Quantas tentativas são suficientes?", a: "Com menos de cinco, uma tentativa muda tudo, e a própria tela avisa. Dez já mostram se o robô é constante." },
  { q: "Preciso de conta?", a: "Sim, porque os testes ficam guardados. A conta é grátis." },
];

export default function LabTestPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Palco
          title="A garra nova é melhor mesmo?"
          lead="O LabTest responde. Registre as tentativas do robô, compare a versão antiga com a nova e fique com a que acerta mais."
          actions={
            <>
              <ContaCta tone="primary" label="Testar meu robô" href="/dashboard/labtest" openLabel="Abrir meu LabTest" />
              <TextLink href="#experimentar" variant="action" className="min-h-11">
                Experimentar sem conta
              </TextLink>
            </>
          }
          note="Conta grátis. As telas usam uma equipe de exemplo."
          tela="labLeitura"
          segunda="labFll"
          base="azura"
          caminhos={[
            { label: "O que tem dentro", href: "#dentro" },
            { label: "Como usar", href: "#como-usar" },
            { label: "Na sua competição", href: "#competicao" },
            { label: "CalibraBot", href: "#calibrabot" },
          ]}
        />

        <Bloco id="experimentar">
          <div className="grid items-center gap-x-20 gap-y-10 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <Titulo>Quatro tentativas. Você confia nesta saída?</Titulo>
              <p className="mt-5 max-w-lg text-lg leading-8 text-base-content/85">Três acertos em quatro parecem bons. Marque as próximas como se fossem do seu robô e veja quanto a resposta muda até a décima.</p>
            </div>
            <RunsDemo />
          </div>
        </Bloco>

        <Bloco tom="muted" id="dentro">
          <Titulo lead="Esta é a análise de uma saída da FLL com 15 tentativas. Nas outras competições, os indicadores mudam e a leitura é a mesma.">O que tem na tela de um teste</Titulo>
          <div className="mt-14">
            <TelaAnotada id="labFll" points={PARTS} />
          </div>
        </Bloco>

        <Bloco id="como-usar">
          <Titulo size="xl" className="mb-14 max-w-4xl lg:mb-0">
            Da dúvida à decisão
          </Titulo>
          <Passos items={STEPS} base="brasa" />
        </Bloco>

        <Bloco tom="secondary" id="competicao" bordaTopo="gear">
          <Titulo lead="Escolha a sua. As missões, os tempos e os pontos já vêm com ela.">Como usar na sua competição</Titulo>
          <div className="mt-12">
            <Competicoes items={LEAGUES} cta="Criar conta e testar" href="/dashboard/labtest/new" openLabel="Criar um teste" />
          </div>
        </Bloco>

        <Bloco id="calibrabot">
          <div className="grid items-center gap-x-20 gap-y-10 lg:grid-cols-[1fr_1.2fr] [&>*]:min-w-0">
            <div>
              <Titulo>Calibre antes de culpar o código</Titulo>
              <p className="mt-5 max-w-md text-lg leading-8 text-base-content/85">Dois motores iguais raramente giram igual. O CalibraBot mede cada um, testa as combinações e mostra qual par anda reto. Depois faz o mesmo com o giroscópio e o PID.</p>
            </div>
            <CalibraTabs />
          </div>
        </Bloco>

        <Bloco tom="areia" bordaTopo="torn">
          <div className="grid items-center gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.3fr] [&>*]:min-w-0">
            <div data-aproxima>
              <Foto id="noite" className="aspect-[5/6] rounded-tl-[3rem] rounded-br-[3rem]" />
            </div>
            <div>
              <Titulo>O resultado não fica parado</Titulo>
              <p className="mb-9 mt-5 max-w-lg text-lg leading-8">Juízes perguntam como vocês chegaram até ali. O teste é a resposta.</p>
              <Linhas compact items={AFTER} />
            </div>
          </div>
        </Bloco>

        <Duvidas items={FAQ} />
        <Fecho
          title="Troque o “acho que funciona” por dados."
          primary={<ContaCta label="Testar meu robô" href="/dashboard/labtest" openLabel="Abrir meu LabTest" />}
          links={[
            { label: "Ver os sensores com o Anatix", href: "/anatix" },
            { label: "Treinar com a equipe", href: "/equipe" },
            { label: "Ver todos os recursos", href: "/recursos" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}
