import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { TextLink } from "@/components/kit/TextLink";
import { Bloco, Linhas, Titulo, Topo } from "@/features/institutional/components/site/Blocos";
import { getAllLegalDocuments, getLegalDocument } from "@/features/institutional/lib/legal";
import { EXTERNAL_LINKS as OUT } from "@/features/institutional/lib/site-links";

export const metadata: Metadata = {
  title: "Documentos legais",
  description: "Termos de Uso, privacidade, cookies, segurança, conduta, acessibilidade e proteção de crianças e adolescentes no RoboStage.",
};

type Doc = { slug: string; title: string; text: string };

const GROUPS: { title: string; docs: Doc[] }[] = [
  {
    title: "Seus dados e sua conta",
    docs: [
      { slug: "privacy", title: "Privacidade", text: "Que dados guardamos, por quê, com quem ficam e como pedir uma cópia ou a exclusão." },
      { slug: "cookies", title: "Cookies", text: "O que fica salvo no seu navegador e como controlar." },
      { slug: "seguranca", title: "Segurança e transparência", text: "Como proteger a conta, ver o histórico dela e relatar uma falha." },
    ],
  },
  {
    title: "Regras de uso e convivência",
    docs: [
      { slug: "terms", title: "Termos de Uso", text: "As regras para usar o site, as ferramentas e os aplicativos ligados a ele." },
      { slug: "diretrizes", title: "Diretrizes da comunidade", text: "O que esperamos de quem publica, comenta e participa." },
      { slug: "protecao-infantojuvenil", title: "Crianças e adolescentes", text: "Como cuidamos de quem é menor de idade e o que cabe aos responsáveis." },
      { slug: "acessibilidade", title: "Acessibilidade", text: "O que já funciona, o que ainda falta e como avisar uma barreira." },
    ],
  },
];

/** "**Última atualização: 30 de dezembro de 2026**", na abertura de cada documento. */
async function updatedAt(slug: string) {
  const doc = await getLegalDocument(slug);
  return doc?.content.match(/Última atualização:\s*([^*\n]+)/i)?.[1].trim() ?? null;
}

export default async function LegalPage() {
  const slugs = (await getAllLegalDocuments()).map((d) => d.slug);
  const dates = Object.fromEntries(await Promise.all(slugs.map(async (s) => [s, await updatedAt(s)] as const)));
  const known = new Set(GROUPS.flatMap((g) => g.docs.map((d) => d.slug)));
  // Documento novo em content/legal aparece mesmo antes de ganhar um texto aqui.
  const extra: Doc[] = slugs.filter((s) => !known.has(s)).map((s) => ({ slug: s, title: s[0].toUpperCase() + s.slice(1).replace(/-/g, " "), text: "Documento do RoboStage." }));
  const groups = extra.length ? [...GROUPS, { title: "Outros documentos", docs: extra }] : GROUPS;

  return (
    <>
      <Navbar />
      <main id="conteudo" className="overflow-x-clip bg-base-100 text-base-content">
        <Topo
          title="Regras, dados e direitos"
          lead="Sete documentos, separados pelo que você quer saber. Cada um mostra quando mudou pela última vez."
          caminhos={[
            { label: "Pedir ou apagar meus dados", href: "/legal/privacy" },
            { label: "Denunciar", href: "/denunciar" },
            { label: "Sou responsável por um menor", href: "/legal/protecao-infantojuvenil" },
          ]}
        />
        <Bloco>
          <div className="space-y-20">
            {groups.map((g) => (
              <section key={g.title} className="grid items-start gap-x-16 gap-y-8 lg:grid-cols-[1fr_1.9fr] [&>*]:min-w-0">
                <Titulo size="md">{g.title}</Titulo>
                <Linhas items={g.docs.filter((d) => slugs.includes(d.slug)).map((d) => ({ title: d.title, text: d.text, href: `/legal/${d.slug}`, meta: dates[d.slug] && `Atualizado em ${dates[d.slug]}` }))} />
              </section>
            ))}
          </div>
          <p className="mt-16 max-w-2xl text-lg leading-8">
            Ficou com uma dúvida sobre algum deles? Escreva para <TextLink href={OUT.email}>robostage.dev@gmail.com</TextLink>. As licenças de código e as fotos do site estão em <TextLink href="/licences">Licenças</TextLink>.
          </p>
        </Bloco>
      </main>
      <Footer />
    </>
  );
}
