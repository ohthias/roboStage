import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { HelpContacts } from "@/features/trust/components/HelpContacts";
import { ReportForm } from "@/features/trust/components/ReportForm";

export const metadata: Metadata = {
  title: "Denunciar",
  description: "Denuncie um conteúdo, uma pessoa ou uma falha de segurança no RoboStage. Não precisa de conta.",
};

type Query = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v.slice(0, 500) : "");

export default async function ReportPage({ searchParams }: { searchParams: Query }) {
  const q = await searchParams;
  const { userId } = await auth();
  return (
    <>
      <Navbar />
      <main id="conteudo" className="mx-auto grid max-w-6xl gap-10 px-6 py-14 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <h1 className="text-4xl font-black tracking-tight sm:text-5xl">Denunciar</h1>
          <p className="mb-8 mt-4 max-w-2xl text-lg leading-8 text-base-content/80">Viu algo errado no RoboStage? Conte aqui. Uma pessoa da equipe lê, e não dizemos a ninguém quem enviou.</p>
          <ReportForm signedIn={Boolean(userId)} about={{ url: one(q.url), story: one(q.story) || null, comment: one(q.comment) || null }} />
        </div>
        <HelpContacts className="self-start" />
      </main>
      <Footer />
    </>
  );
}
