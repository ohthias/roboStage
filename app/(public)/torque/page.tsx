import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import TorqueGame from "@/features/torque/components/TorqueGame";
import { TorqueMark } from "@/features/torque/components/TorqueMark";

const description = "Descubra o termo de robótica do dia em seis tentativas. Uma palavra por dia, a mesma para todo mundo, sem precisar de conta.";

export const metadata: Metadata = {
  title: "Torque: o termo de robótica do dia",
  description,
  alternates: { canonical: "/torque" },
  openGraph: { title: "Torque: o termo de robótica do dia | RoboStage", description, url: "/torque", type: "website" },
};

export default function TorquePage() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="min-h-[calc(100dvh-4rem)] bg-base-200/40 px-3 pb-16 pt-6 sm:px-6">
        <header className="mx-auto mb-4 flex max-w-lg flex-col gap-1.5">
          <h1>
            <TorqueMark />
          </h1>
          <p className="text-sm text-base-content/70">O termo de robótica do dia.</p>
        </header>
        <TorqueGame />
      </main>
      <Footer />
    </>
  );
}
