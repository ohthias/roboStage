import type { Metadata } from "next";
import { ButtonLink } from "@robostage/stageui";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { QuickFind } from "@/features/home/components/QuickFind";
import { HelpBrowser, type HelpTool } from "@/features/institutional/components/help/HelpBrowser";
import { Bloco, Duvidas, Fecho, Titulo, Topo } from "@/features/institutional/components/site/Blocos";
import { EXTERNAL_LINKS as OUT } from "@/features/institutional/lib/site-links";
import { TOOLS_ABOUT } from "@/lib/data/static-data";

export const metadata: Metadata = {
  title: "Ajuda",
  description: "Respostas sobre códigos de evento, aulas, provas, contas e cada ferramenta do RoboStage.",
};

/** O que trava a pessoa na porta. As dúvidas de cada ferramenta vêm de data/tools-about.json. */
const DOOR = [
  {
    q: "O código do evento não funciona",
    a: (
      <>
        Os códigos só valem com o evento no ar: são criados na ativação e apagados quando ele termina. Confira se você está em{" "}
        <TextLink href={OUT.event}>Acessar evento</TextLink> e peça um código novo para a organização.
      </>
    ),
  },
  {
    q: "A aula diz que está fora do ar",
    a: (
      <>
        O professor tirou a aula do ar ou publicou com outro link. Peça o link novo e cole em <TextLink href="/aula">Entrar em uma aula</TextLink>. Você pode colar a mensagem inteira; o site acha o link.
      </>
    ),
  },
  {
    q: "Qual é o código da prova?",
    a: (
      <>
        São 6 caracteres, como ABC-234, e quem passa é o professor. Digite em <TextLink href="/prova">Responder prova</TextLink>. Não precisa de conta.
      </>
    ),
  },
  {
    q: "Não vejo uma ferramenta no meu painel",
    a: (
      <>
        O menu muda com o tipo de conta. A tabela <TextLink href="/recursos#contas">O que cada conta usa</TextLink> mostra a diferença, e dá para trocar de tipo nas configurações sem perder o que já fez.
      </>
    ),
  },
  { q: "Fiz sozinho e quero passar para a equipe", a: "Abra o teste, a página, o quadro ou a pasta e use Transferir para equipe. O item muda de dono com o histórico inteiro." },
  {
    q: "Quero saber que dados vocês guardam",
    a: (
      <>
        Está na <TextLink href="/legal/privacy">Política de Privacidade</TextLink>. Quem tem conta encontra os pedidos sobre os próprios dados na Central de Segurança, dentro das configurações.
      </>
    ),
  },
];

export default function HelpPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Topo
          title="Como podemos ajudar?"
          lead="Procure a ferramenta pelo nome ou pelo que você quer fazer. Se a dúvida é sobre um código que não entra, a resposta está logo abaixo."
          aside={<QuickFind label="Ir direto para uma ferramenta" placeholder="Ex.: cronômetro, rubrica, PID" />}
          caminhos={[
            { label: "Código não funciona", href: "#codigos" },
            { label: "Dúvidas por ferramenta", href: "#ferramentas" },
            { label: "Passo a passo", href: "/recursos" },
            { label: "Falar com a gente", href: "#contato" },
          ]}
        />
        <div id="codigos" className="scroll-mt-16">
          <Duvidas title="Códigos, contas e acesso" items={DOOR} more={false} />
        </div>
        <Bloco id="ferramentas">
          <Titulo className="mb-12">Dúvidas por ferramenta</Titulo>
          <HelpBrowser tools={TOOLS_ABOUT as HelpTool[]} />
        </Bloco>
        <div id="contato" className="scroll-mt-16">
          <Fecho
            title="Não achou? Pergunte."
            text="Conte o que você queria fazer, o que apareceu na tela e qual aparelho estava usando."
            primary={
              <ButtonLink href={OUT.email} tone="accent" size="lg">
                Escrever um e-mail
              </ButtonLink>
            }
            links={[
              { label: "Relatar um problema no GitHub", href: OUT.issues },
              { label: "Abrir a documentação", href: OUT.docs },
              { label: "Denunciar um conteúdo", href: "/denunciar" },
            ]}
          />
        </div>
      </main>
      <Footer />
    </>
  );
}
