import type { Metadata } from "next";
import Image from "next/image";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { RunsDemo } from "@/features/guide/components/Demos";
import { CalibraTabs } from "@/features/labtest/components/landing/labtest-interactive";
import { Bloco, Duvidas, Fecho, Linhas, Titulo, Topo } from "@/features/institutional/components/site/Blocos";
import { ContaCta } from "@/features/institutional/components/site/ContaCta";
import { Foto } from "@/features/institutional/components/site/Foto";
import { Parada, Pista, Trecho, Trechos } from "@/features/institutional/components/site/Pista";
import { asset } from "@/lib/assets";

export const metadata: Metadata = {
  title: "LabTest",
  description: "Registre os testes do robô, compare versões e descubra o que realmente melhorou. Para FLL, OBR, FTC e testes que a sua equipe inventar.",
};

const STEPS = [
  { title: "Faça uma pergunta", text: "“O motor novo gira mais reto?” Uma pergunta por experimento, mudando uma coisa de cada vez." },
  { title: "Repita", text: "Rode a mesma saída várias vezes. Uma tentativa boa pode ser sorte; dez mostram o comportamento." },
  { title: "Registre", text: "Anote pontos, tempo e falhas pelo celular, ao lado da mesa. Com o Anatix, os sensores entram junto." },
  { title: "Compare e decida", text: "Coloque as versões lado a lado e fique com a que acerta mais vezes, não com a que acertou uma." },
];

const MODES = [
  { title: "Competitivo", text: "Rodadas inteiras ou partes delas, com protocolo e indicadores da FLL, da Future Edition, da OBR Resgate, da OBR Artística e da FTC.", meta: "Para saber se a estratégia aguenta o torneio." },
  { title: "CalibraBot", text: "Motores sozinhos e em dupla, giroscópio, PID e sensores. Mostra quanto o robô erra e para que lado.", meta: "Para acertar a máquina antes de culpar o código." },
  { title: "Personalizado", text: "Você cria os campos e as medidas.", meta: "Para a pergunta que só a sua equipe tem." },
];

const AFTER = [
  { title: "Relatório em PDF e CSV", text: "Leve os números para a reunião, para a sala de avaliação ou para a sua planilha." },
  { title: "Caderno no Engrena", text: "O teste entra na página do projeto e continua ligado aos dados.", href: "/engrena" },
  { title: "Espaço da equipe", text: "Todos registram no mesmo teste, e o histórico fica quando alguém sai.", href: "/equipe" },
  { title: "Sensores com o Anatix", text: "Cada tentativa leva a telemetria do robô.", href: "/anatix" },
];

const FAQ = [
  { q: "O que dá para testar?", a: "De um motor ou sensor isolado até a rodada completa. Escolha o modo pela pergunta que a equipe quer responder." },
  { q: "Serve para qual competição?", a: "O modo Competitivo reúne FLL Challenge, FLL Future Edition, OBR Resgate, OBR Artística e FTC, cada uma com protocolos próprios. Os outros dois modos servem para qualquer robô." },
  { q: "Preciso entender de análise de dados?", a: "Não. O LabTest monta os gráficos, as tabelas e a comparação a partir do que vocês registram." },
  { q: "O LabTest substitui o teste na mesa?", a: "Não. O robô continua rodando de verdade. O LabTest guarda e compara o que aconteceu." },
  { q: "Preciso de conta?", a: "Sim, porque os testes ficam guardados. A conta é grátis." },
];

export default function LabTestPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Topo
          title="LabTest: descubra o que melhorou"
          lead="O robô acertou porque o ajuste funcionou ou porque deu sorte? Registre as tentativas, compare as versões e responda com números."
          actions={
            <>
              <ContaCta tone="primary" href="/dashboard/labtest" openLabel="Abrir meu LabTest" />
              <TextLink href="#testar" variant="action" className="min-h-11">
                Experimentar aqui
              </TextLink>
            </>
          }
          photo="traco"
          caminhos={[
            { label: "Experimentar", href: "#testar" },
            { label: "Como funciona", href: "#como-funciona" },
            { label: "Três modos", href: "#modos" },
            { label: "CalibraBot", href: "#calibrabot" },
          ]}
        />

        <Bloco id="testar">
          <div className="grid items-center gap-x-20 gap-y-10 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <Titulo>Quatro tentativas. Você confia nesta saída?</Titulo>
              <p className="mt-5 max-w-lg text-lg leading-8 text-base-content/85">Três acertos em quatro parecem bons. Marque as próximas como se fossem do seu robô e veja quanto a resposta muda até a décima.</p>
            </div>
            <RunsDemo />
          </div>
        </Bloco>

        <Bloco tom="muted" id="como-funciona">
          <div className="grid items-start gap-x-20 gap-y-14 lg:grid-cols-2 [&>*]:min-w-0">
            <div className="lg:sticky lg:top-28">
              <Titulo>Da dúvida à decisão</Titulo>
              <div className="mt-10">
                <Foto id="sensores" tom="sol" revela className="aspect-[4/3] rounded-tl-[3rem] rounded-br-[3rem]" />
              </div>
            </div>
            <Pista>
              <Trechos className="gap-y-14">
                {STEPS.map(({ title, text }) => (
                  <Trecho key={title} className="flex gap-6 sm:gap-9">
                    <Parada className="mt-1" />
                    <div>
                      <h3 className="text-2xl font-black tracking-tight sm:text-3xl">{title}</h3>
                      <p className="mt-2 max-w-md text-lg leading-8 text-base-content/85">{text}</p>
                    </div>
                  </Trecho>
                ))}
              </Trechos>
            </Pista>
          </div>
        </Bloco>

        <Bloco tom="primary" id="modos" bordaTopo="gear">
          <div className="grid items-center gap-x-16 gap-y-10 lg:grid-cols-[1.5fr_1fr] [&>*]:min-w-0">
            <div>
              <Titulo>Três modos, três tipos de pergunta</Titulo>
              <Linhas className="mt-10" items={MODES} />
            </div>
            <Image src={asset("/images/products/labtest/run_completa.png")} alt="" width={500} height={500} className="mx-auto h-auto w-full max-w-md" />
          </div>
        </Bloco>

        <Bloco id="calibrabot">
          <div className="grid items-center gap-x-20 gap-y-10 lg:grid-cols-[1fr_1.2fr] [&>*]:min-w-0">
            <div>
              <Titulo>Calibre antes de programar</Titulo>
              <p className="mt-5 max-w-md text-lg leading-8 text-base-content/85">Dois motores iguais raramente giram igual. O CalibraBot mede cada um, testa as combinações e mostra qual par anda reto. Depois faz o mesmo com o giroscópio e o PID.</p>
            </div>
            <CalibraTabs />
          </div>
        </Bloco>

        <Bloco tom="areia" bordaTopo="torn">
          <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.6fr] [&>*]:min-w-0">
            <div>
              <Titulo>O resultado não fica parado</Titulo>
              <p className="mt-5 max-w-sm text-lg leading-8">Juízes perguntam como vocês chegaram até ali. O teste é a resposta.</p>
            </div>
            <Linhas items={AFTER} />
          </div>
        </Bloco>

        <Duvidas items={FAQ} />
        <Fecho
          title="Troque o “acho que funciona” por dados."
          primary={<ContaCta href="/dashboard/labtest" openLabel="Abrir meu LabTest" />}
          links={[
            { label: "Ver a telemetria com o Anatix", href: "/anatix" },
            { label: "Treinar com a equipe", href: "/equipe" },
            { label: "Ver todos os recursos", href: "/recursos" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}
