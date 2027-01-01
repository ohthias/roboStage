import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import ClassEntry from "@/features/ensino/components/ClassEntry";
import { textLink } from "@/components/kit/TextLink";

/** Link errado, aula tirada do ar ou na lixeira: a turma vê o mesmo aviso, na trilha. */
export default function LessonNotFound() {
  return (
    <>
      <Navbar />
      <main id="conteudo" className="min-h-[80vh] bg-base-200/40 px-4 pb-20 pt-10 sm:pt-16">
        <div className="mx-auto max-w-xl space-y-8">
          <header className="space-y-3">
            <h1 className="stage-display text-4xl sm:text-5xl">Esta trilha não está no ar</h1>
            <p className="text-lg text-base-content/75">
              O link pode estar incompleto, ou o professor tirou a trilha do ar. Peça o link atual e cole aqui.
            </p>
          </header>
          <ClassEntry />
          <p>
            <Link href="/aula/exemplo" className={textLink()}>
              Abrir a aula de exemplo
            </Link>
          </p>
        </div>
      </main>
    </>
  );
}
