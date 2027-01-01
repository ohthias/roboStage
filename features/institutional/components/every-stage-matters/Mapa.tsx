import { TextLink } from "@/components/kit/TextLink";
import { ECOSYSTEM, STAGES } from "@/features/institutional/lib/every-stage-matters";

/** Que ferramenta ajuda em que etapa. Tabela no desktop, linhas no celular. */
export function Mapa() {
  return (
    <>
      <table className="hidden w-full table-fixed border-collapse text-left lg:table">
        <caption className="sr-only">Ferramentas do RoboStage e as etapas em que ajudam</caption>
        <thead>
          <tr className="border-b-2 border-current">
            <th scope="col" className="w-[30%] pb-4 text-lg font-black">Ferramenta</th>
            {STAGES.map((s) => (
              <th key={s.id} scope="col" className="pb-4 text-center text-[0.95rem] font-bold">
                <a href={`#${s.id}`} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{s.name}</a>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ECOSYSTEM.map((b) => (
            <tr key={b.id} className="border-b border-current/30">
              <th scope="row" className="py-4 pr-6 font-normal">
                <TextLink href={b.href} variant="action" className="min-h-11 text-xl font-black text-current">{b.name}</TextLink>
                <span className="block leading-6">{b.tagline}</span>
              </th>
              {STAGES.map((s) => {
                const yes = b.stages.includes(s.id);
                return (
                  <td key={s.id} className="text-center">
                    <span aria-hidden className={yes ? "mx-auto block size-9 rounded-tl-xl rounded-br-xl bg-accent" : "mx-auto block size-2 bg-current opacity-35"} />
                    <span className="sr-only">{yes ? "Ajuda" : "Não se aplica"}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="border-b border-current/30 lg:hidden">
        {ECOSYSTEM.map((b) => (
          <li key={b.id} className="border-t border-current/30 py-5">
            <TextLink href={b.href} variant="action" className="min-h-11 text-xl font-black text-current">{b.name}</TextLink>
            <p className="leading-7">{b.purpose}</p>
            <p className="mt-2 font-bold">{b.stages.map((id) => STAGES.find((s) => s.id === id)!.name).join(", ")}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
