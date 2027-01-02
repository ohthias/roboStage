import type { Metadata } from "next";
import Simulador from "@/features/leagues/obr/simulador/components/Simulador";

const description =
  "Programe em blocos ou C++ e veja seu robô percorrer a arena da OBR Resgate, com gaps, interseções, rampas, pontes e sala de resgate. Grátis e sem conta.";

export const metadata: Metadata = {
  title: { absolute: "Simulador da OBR Resgate | RoboStage" },
  description,
  alternates: { canonical: "/obr/simulador" },
  openGraph: { title: "Simulador da OBR Resgate | RoboStage", description, url: "/obr/simulador", type: "website" },
};

/** Ocupa a tela toda, sem o cabeçalho e o rodapé do site: por isso fica fora de `[competicao]`. */
export default function SimuladorPage() {
  return (
    <main id="conteudo" className="fixed inset-0 overflow-hidden bg-base-200">
      <Simulador />
    </main>
  );
}
