/**
 * Páginas que a bancada monta a partir de outra ferramenta, no formato do editor
 * (Lexical). O gráfico entra como bloco vivo: ele acompanha o teste depois que a
 * página foi criada.
 */
import { shortDate, timeLabel } from "./time";
import type { VersionStats } from "./focus.server";
import type { Notebook } from "./notebook.server";

type Node = Record<string, unknown>;
const block = { direction: null, format: "", indent: 0, version: 1 };
const text = (value: string, bold = false): Node => ({ type: "text", text: value, format: bold ? 1 : 0, detail: 0, mode: "normal", style: "", version: 1 });
const p = (...children: Node[]): Node => ({ ...block, type: "paragraph", textFormat: 0, textStyle: "", children });
const h2 = (value: string): Node => ({ ...block, type: "heading", tag: "h2", children: [text(value)] });
const list = (items: string[], check = false): Node => ({
  ...block,
  type: "list",
  listType: check ? "check" : "bullet",
  tag: "ul",
  start: 1,
  children: items.map((item, i) => ({ ...block, type: "listitem", value: i + 1, ...(check ? { checked: false } : {}), children: item ? [text(item)] : [] })),
});
const doc = (children: Node[]) => ({ root: { ...block, type: "root", children } });

const pts = (n: number) => `${Math.round(n)} pts`;

export function testPage(input: { id: string; name: string; runs: number; conclusion: string | null; versions: VersionStats[] }) {
  const { versions } = input;
  return doc([
    h2("O que descobrimos"),
    p(text(input.conclusion ?? "Escreva aqui a conclusão do teste.")),
    h2("Resultados"),
    p(text(`${input.runs} ${input.runs === 1 ? "execução registrada" : "execuções registradas"} no LabTest. O gráfico abaixo acompanha o teste.`)),
    { type: "stagebook-embed", version: 1, embedKind: "labtest-chart", refId: input.id, label: input.name, options: null },
    ...(versions.length
      ? [
          h2("Configurações testadas"),
          list(
            versions.map((v) => {
              const changes = v.changes.length ? `: ${v.changes.join("; ")}` : "";
              return `${v.label}${changes}. Média de ${pts(v.mean)} em ${v.runs.length} ${v.runs.length === 1 ? "execução" : "execuções"}.`;
            }),
          ),
        ]
      : []),
    h2("Como reproduzir"),
    list(["Montagem usada", "Posição de saída", "Carga da bateria"], true),
    h2("Próximos passos"),
    list([""], true),
  ]);
}

export function eventPage(event: { title: string; startAt: Date; endAt: Date | null; allDay: boolean; location: string | null }) {
  const time = event.allDay ? "" : `, ${timeLabel(event.startAt)}${event.endAt ? ` às ${timeLabel(event.endAt)}` : ""}`;
  return doc([
    p(text("Quando: ", true), text(`${shortDate(event.startAt, event.allDay)}${time}`)),
    p(text("Onde: ", true), text(event.location ?? "a definir")),
    h2("Programação"),
    list(["Chegada e credenciamento", "Abertura", "Rodadas da manhã", "Almoço", "Rodadas da tarde", "Premiação"], true),
    h2("Mesas e salas"),
    list(["Mesas de competição", "Salas de avaliação", "Área das equipes"], true),
    h2("Avaliadores e voluntários"),
    list(["Árbitros por mesa", "Avaliadores por sala", "Fila das equipes", "Placar e telão"], true),
    h2("Regulamento"),
    p(text("Link do manual da temporada e o que muda neste evento.")),
    h2("Depois do evento"),
    list(["O que atrasou", "O que repetir na próxima edição"], true),
  ]);
}

export function notebookPage(n: Notebook) {
  return doc([
    ...(n.description ? [p(text(n.description))] : []),
    h2("Versões do robô"),
    n.versions.length ? list(n.versions.map((v) => `${v.title}, ${shortDate(v.at)}${v.notes ? `: ${v.notes}` : ""}`)) : p(text("Nenhuma versão registrada ainda.")),
    ...(n.diagrams.length ? [h2("Estratégia e diagramas"), ...n.diagrams.slice(0, 6).map((d) => ({ type: "stagebook-embed", version: 1, embedKind: "quickbrick-diagram", refId: d.id, label: d.title, options: null }))] : []),
    ...(n.test ? [h2("Resultado nos testes"), { type: "stagebook-embed", version: 1, embedKind: "labtest-chart", refId: n.test.id, label: n.test.title, options: null }] : []),
    h2("O que vem na próxima versão"),
    list([""], true),
  ]);
}
