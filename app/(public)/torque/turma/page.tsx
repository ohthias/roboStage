import type { Metadata } from "next";
import { ClassWordForm } from "@/features/torque/components/ClassWordForm";
import { TorquePage } from "@/features/torque/components/TorquePage";

const title = "Torque para a turma";
const description = "Escolha uma palavra, envie o link e a turma joga o Torque com ela. Sem conta e sem instalar nada.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/torque/turma" },
  openGraph: { title: `${title} | RoboStage`, description, url: "/torque/turma", type: "website" },
};

export default function Page() {
  return (
    <TorquePage path="/torque/turma" title="Uma palavra para a sua turma" intro="Escreva a palavra e envie o link. Quem abrir joga com ela, em seis linhas, sem precisar de conta. A palavra vai escondida no link, então guarde-o: não há como recuperar depois.">
      <ClassWordForm />
    </TorquePage>
  );
}
