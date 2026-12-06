/**
 * Blocos de texto das jornadas .BUG (Server Components): capítulo (H2),
 * conceito (H3), parágrafo com medida de leitura, termo e tabela.
 */
import type { ReactNode } from "react";


export function Chapter({ id, n, title, children }: { id: string; n: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="border-t border-base-300 pt-14 pb-6 first:border-t-0 first:pt-0">
      <p className="font-mono text-xs tracking-[0.2em] text-base-content/45">/ {n}</p>
      <h2 id={`${id}-titulo`} className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
        {title}
      </h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function H3({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h3 id={id} className="mt-10 max-w-[68ch] text-xl font-black tracking-tight sm:text-2xl">
      {children}
    </h3>
  );
}

export function P({ children }: { children: ReactNode }) {
  return <p className="mt-4 max-w-[68ch] text-[17px] leading-8 text-base-content/80">{children}</p>;
}

export function Term({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="rounded-tl-xl rounded-br-xl border border-base-300 bg-base-100 p-4">
      <dt className="font-black">{name}</dt>
      <dd className="mt-1 text-sm leading-6 text-base-content/75">{children}</dd>
    </div>
  );
}

export function DataTable({ caption, head, rows, numeric = [] }: { caption: string; head: string[]; rows: ReactNode[][]; numeric?: number[] }) {
  return (
    <div className="mt-6 max-w-[68ch] overflow-x-auto rounded-tl-xl rounded-br-xl border border-base-300">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-base-200/60">
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={`px-4 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-base-content/60 ${numeric.includes(i) ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-base-300">
              {r.map((c, j) => (
                <td key={j} className={`px-4 py-2 ${j === 0 ? "font-semibold" : "text-base-content/80"} ${numeric.includes(j) ? "text-right tabular-nums" : ""}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

