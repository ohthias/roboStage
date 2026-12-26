import type { Metadata } from "next";
import { Gamepad2 } from "lucide-react";
import Simulador from "@/features/leagues/obr/simulador/components/Simulador";

const description =
  "Programe em blocos ou C++ e veja seu robô percorrer a arena da OBR Resgate, com gaps, interseções, rampas, pontes e sala de resgate. Grátis e sem conta.";

export const metadata: Metadata = {
  title: { absolute: "Simulador da OBR Resgate | RoboStage" },
  description,
  alternates: { canonical: "/obr/simulador" },
  openGraph: { title: "Simulador da OBR Resgate | RoboStage", description, url: "/obr/simulador", type: "website" },
};

export default function SimuladorPage() {
  return (
    <main id="conteudo" className="bg-base-200/40 px-4 pb-16 md:px-8">
      <header className="flex flex-col items-start gap-3 pb-6 pt-8">
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-tl-xl rounded-br-xl bg-primary text-primary-content shadow-[4px_4px_0_0_var(--stage-shadow)]">
            <Gamepad2 size={22} aria-hidden />
          </span>
          <h1 className="stage-display text-3xl sm:text-4xl">Simulador do Resgate</h1>
        </div>
        <p className="max-w-2xl text-base leading-relaxed text-base-content/70">
          Escolha a arena e o robô, programe em blocos ou C++ e veja o que acontece na pista. Tudo roda e fica salvo neste navegador.
        </p>
      </header>
      <Simulador />
    </main>
  );
}
