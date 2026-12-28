import type { Metadata } from "next";
import { InlineAlert } from "@robostage/stageui";
import { ClassGame } from "@/features/torque/components/ClassGame";
import { TorquePage } from "@/features/torque/components/TorquePage";
import { openWord } from "@/features/torque/lib/class-word.server";
import { plain } from "@/features/torque/lib/game";

export const metadata: Metadata = { title: "Torque da turma", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const answer = openWord(codigo);
  return (
    <TorquePage title="Palavra da turma">
      <div className="mt-4">
        {answer ? (
          <ClassGame code={codigo} length={plain(answer.word).length} />
        ) : (
          <InlineAlert type="error" title="Este link não abre nenhuma palavra">
            Ele pode ter sido cortado ao copiar. Peça o link completo a quem enviou.
          </InlineAlert>
        )}
      </div>
    </TorquePage>
  );
}
