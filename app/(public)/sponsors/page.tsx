import type { Metadata } from "next";
import { Check, X } from "lucide-react";
import { ButtonLink, buttonClasses } from "@robostage/stageui";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import ShareButton, { CopyLinkButton } from "@/features/institutional/components/ShareButton";
import { Bloco, Fecho, Linhas, Titulo, Topo } from "@/features/institutional/components/site/Blocos";
import { Foto } from "@/features/institutional/components/site/Foto";
import { Parada, Pista, Trecho, Trechos } from "@/features/institutional/components/site/Pista";
import { communities } from "@/features/institutional/lib/community";
import { EXTERNAL_LINKS as OUT } from "@/features/institutional/lib/site-links";

export const metadata: Metadata = {
  title: "Apoie o RoboStage",
  description: "Ajude o RoboStage contando o que não funcionou, sugerindo ideias, melhorando textos, mostrando para outra equipe ou programando.",
};

const CONTRIBUTING = `${OUT.github}/blob/main/.github/CONTRIBUTING.md`;
const issue = (t: string) => `${OUT.github}/issues/new?template=${t}.md`;

const WAYS = [
  { title: "Conte um erro", text: "Diga o que você tentou fazer, o que aconteceu e em qual aparelho. Uma captura de tela ajuda bastante.", href: issue("bug_report") },
  { title: "Sugira uma ideia", text: "O que faz falta no treino ou no evento? Conte o problema; a solução a gente desenha junto.", href: issue("feature_request") },
  { title: "Melhore um texto", text: "Guias, exemplos e mensagens de erro. Se você precisou ler duas vezes, dá para escrever melhor.", href: OUT.docs },
  { title: "Faça uma pergunta", text: "Cada dúvida mostra onde a plataforma não está clara.", href: issue("question") },
  { title: "Divulgue um projeto da sua equipe", text: "Sites, guias e programas sociais de equipes entram na rede do Roboticar.", href: "/roboticar" },
];

const STEPS = [
  { title: "Procure antes", text: "Veja se já existe uma issue sobre o mesmo assunto." },
  { title: "Combine o caminho", text: "Abra uma issue com o problema ou a ideia antes de escrever código." },
  { title: "Envie o Pull Request", text: "Crie uma branch, faça a mudança, explique o que alterou e como testou." },
  { title: "Passe pela revisão", text: "Depois de aprovada, a mudança entra na próxima versão." },
];

const DO = ["Use informações atualizadas.", "Use os logos e as cores oficiais.", "Deixe claro quando fala em nome próprio."];
const DONT = ["Prometer o que ainda não existe.", "Apresentar o RoboStage como ferramenta oficial da FIRST ou da OBR."];

export default function SupportPage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Topo
          title="Ajude a robótica a andar"
          lead="O RoboStage é independente e grátis. Ele melhora quando alguém conta o que travou, mostra para outra equipe ou escreve um pedaço do código."
          actions={
            <>
              <ButtonLink href={issue("bug_report")} target="_blank" rel="noopener noreferrer" size="lg">
                Contar um erro
              </ButtonLink>
              <TextLink href="#compartilhe" variant="action" className="min-h-11">
                Mostrar para alguém
              </TextLink>
            </>
          }
          photo="engrenagens"
          caminhos={[
            { label: "Sem programar", href: "#sem-programar" },
            { label: "Compartilhar", href: "#compartilhe" },
            { label: "Com código", href: "#codigo" },
            { label: "Quem já ajuda", href: "#quem-ajuda" },
          ]}
        />

        <Bloco id="sem-programar">
          <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.6fr] [&>*]:min-w-0">
            <div className="lg:sticky lg:top-28">
              <Titulo>Você não precisa programar</Titulo>
              <p className="mt-5 max-w-md text-lg leading-8 text-base-content/85">Usar e contar o que encontrou já ajuda. Os relatos ficam no GitHub, que pede uma conta grátis. Se preferir, mande um e-mail.</p>
              <TextLink href={OUT.email} variant="action" className="mt-3 min-h-11">
                robostage.dev@gmail.com
              </TextLink>
            </div>
            <Linhas items={WAYS} />
          </div>
        </Bloco>

        <Bloco tom="areia" id="compartilhe" bordaTopo="torn" bordaFim="torn">
          <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[1.3fr_1fr] [&>*]:min-w-0">
            <div>
              <Titulo>Conhece uma equipe que ainda soma pontos no papel?</Titulo>
              <p className="mt-6 max-w-lg text-lg leading-8">Mande o link. No celular abre o compartilhamento do aparelho; no computador, o endereço é copiado.</p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <ShareButton className={buttonClasses({ tone: "ink", size: "lg" })} />
                <CopyLinkButton className={buttonClasses({ tone: "ghost", size: "lg", shape: "rounded" })} />
              </div>
              <TextLink href="/assets" variant="action" className="mt-5 min-h-11">
                Baixar logos e cores
              </TextLink>
            </div>
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-1">
              {[
                { title: "Ao divulgar", items: DO, Icon: Check },
                { title: "Evite", items: DONT, Icon: X },
              ].map(({ title, items, Icon }) => (
                <div key={title}>
                  <h3 className="border-b-2 border-current pb-2 text-xl font-black">{title}</h3>
                  <ul>
                    {items.map((t) => (
                      <li key={t} className="flex gap-3 border-b border-current/25 py-3 leading-6">
                        <Icon size={20} aria-hidden className="mt-0.5 shrink-0" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </Bloco>

        <Bloco id="codigo">
          <div className="grid items-start gap-x-20 gap-y-14 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <Titulo>Do primeiro passo ao Pull Request</Titulo>
              <p className="mt-5 max-w-lg text-lg leading-8 text-base-content/85">Next.js, React e TypeScript, com a Stage UI nos componentes. O guia explica o ambiente, as branches, os commits e os testes.</p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
                <ButtonLink href={CONTRIBUTING} target="_blank" rel="noopener noreferrer" tone="secondary">
                  Ler o guia
                </ButtonLink>
                <TextLink href={`${OUT.github}/issues`} variant="action" className="min-h-11">
                  Ver o que está aberto
                </TextLink>
              </div>
              <div className="mt-12">
                <Foto id="rover" tom="azura" revela className="aspect-[16/10] rounded-tl-[3rem] rounded-br-[3rem]" />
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

        <Bloco tom="muted" id="quem-ajuda">
          <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.6fr] [&>*]:min-w-0">
            <div>
              <Titulo>Quem já ajuda</Titulo>
              <p className="mt-5 max-w-md text-lg leading-8 text-base-content/85">Equipes que testam a plataforma e ajudam a escolher o que vem depois.</p>
            </div>
            <Linhas
              items={[
                ...communities.map((c) => ({ title: c.name, text: "Equipe parceira, no Instagram.", href: c.urlSocial })),
                { title: "Sua equipe", text: "Conte que vocês usam o RoboStage e o que mudariam.", href: issue("feature_request") },
              ]}
            />
          </div>
        </Bloco>

        <Fecho
          borda="gear"
          title="Obrigado por usar. Agora conte como foi."
          primary={
            <ButtonLink href={OUT.issues} target="_blank" rel="noopener noreferrer" tone="accent" size="lg">
              Escrever no GitHub
            </ButtonLink>
          }
          links={[
            { label: "Ver o plano de 2027", href: "/roadmap" },
            { label: "Sobre o projeto", href: "/about" },
          ]}
        />
      </main>
      <Footer />
    </>
  );
}
