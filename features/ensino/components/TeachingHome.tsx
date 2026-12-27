import Link from "next/link";
import { showCode } from "../lib/exam-core";
import { teachingOverview } from "../lib/exams.server";
import { listTeachingDocs } from "../lib/lessons.server";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { Block, Panel } from "@/features/home/dashboard/components/shared";
import { PhaseTag, when } from "./ui";

/** Home do professor: provas abertas, quem respondeu, onde a turma errou e planos em andamento. */
export async function TeachingHome() {
  const scope = await resolveStagebookScope();
  const [{ open, recent, hardest }, docs] = await Promise.all([teachingOverview(scope), listTeachingDocs(scope)]);
  const none = (text: string) => <p className="text-sm text-base-content/70">{text}</p>;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Block title="Provas abertas" kicker="Ensino" href="/dashboard/ensino/provas" action="Todas">
        <Panel>
          {open.length ? (
            <ul className="space-y-3">
              {open.map((e) => (
                <li key={e.id}>
                  <Link href={`/dashboard/ensino/provas/${e.id}`} className="flex items-center justify-between gap-3 hover:text-primary">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{e.title}</span>
                      <span className="block text-sm text-base-content/65">
                        {e.answered} {e.answered === 1 ? "entrega" : "entregas"}
                        {e.code ? `, código ${showCode(e.code)}` : ""}
                      </span>
                    </span>
                    <PhaseTag phase={e.phase} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            none("Nenhuma prova aberta agora.")
          )}
        </Panel>
      </Block>
      <Block title="Respostas recentes" kicker="Turma">
        <Panel>
          {recent.length ? (
            <ul className="space-y-2.5 text-sm">
              {recent.map((r) => (
                <li key={r.id}>
                  <Link href={`/dashboard/ensino/provas/${r.examId}`} className="flex justify-between gap-3 hover:text-primary">
                    <span className="min-w-0 truncate">
                      <strong>{r.name}</strong> em {r.title}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {r.pct}%, {when(r.at)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            none("As entregas aparecem aqui.")
          )}
        </Panel>
      </Block>
      {hardest && hardest.items.length > 0 && (
        <Block title="Onde a turma mais errou" kicker={hardest.title} href={`/dashboard/ensino/provas/${hardest.examId}`} action="Resultados">
          <Panel>
            <ol className="space-y-2.5 text-sm">
              {hardest.items.map((q, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span className="line-clamp-2">{q.statement}</span>
                  <span className="shrink-0 tabular-nums">
                    {q.wrong} de {q.answered}
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
        </Block>
      )}
      <Block title="Planos e aulas" kicker="Em andamento" href="/dashboard/ensino/planos" action="Todos">
        <Panel>
          {docs.length ? (
            <ul className="space-y-2.5 text-sm">
              {docs.slice(0, 4).map((d) => (
                <li key={d.id}>
                  <Link href={`/dashboard/documents/${d.id}`} className="flex justify-between gap-3 hover:text-primary">
                    <span className="truncate font-semibold">{d.title || "Sem título"}</span>
                    <span className="shrink-0 text-base-content/65">{d.kind === "plano" ? "Plano" : d.slug ? "Aula publicada" : "Aula em rascunho"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            none("Comece pelo plano da próxima aula.")
          )}
        </Panel>
      </Block>
    </div>
  );
}
