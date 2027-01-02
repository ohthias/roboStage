import type { Metadata } from "next";
import { TorqueDaily } from "@/features/torque/components/TorqueDaily";
import { TorquePage } from "@/features/torque/components/TorquePage";

const title = "Torque: palavras de robótica todo dia";
const description = "Descubra as palavras de robótica do dia: fácil, médio, difícil ou duas de uma vez no binário. São as mesmas para todo mundo, sem precisar de conta.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/torque" },
  openGraph: { title: `${title} | RoboStage`, description, url: "/torque", type: "website" },
};

export default function Page() {
  return (
    <TorquePage path="/torque">
      <TorqueDaily />
    </TorquePage>
  );
}
