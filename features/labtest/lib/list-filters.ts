// Filtros da lista de testes do LabTest. Tudo vive na URL (?q=&modo=&status=
// &temporada=&ordem=&visualizacao=&pagina=) para dar para compartilhar e
// voltar com o navegador. Arquivo puro: usado na página (servidor) e na barra.

import { MODE_META, STATUS_META, normalizeStatus, type ModeKey } from "./catalog";
import { modeFromParam } from "@/features/labtest/modes";
import { getModality } from "@/features/labtest/competitions/registry";
import { resolveTestProtocol } from "@/features/labtest/protocols/runtime";

export type ListSort = "recente" | "criacao" | "nome" | "execucoes";
export type ListStatus = keyof typeof STATUS_META;
export type ListDateField = "criacao" | "conclusao";

export const LIST_SORT_LABEL: Record<ListSort, string> = {
  recente: "Execução mais recente",
  criacao: "Criação mais recente",
  nome: "Nome (A–Z)",
  execucoes: "Mais executados",
};

export type ListFilters = {
  q: string;
  mode: ModeKey | null;
  status: ListStatus | null;
  season: string | null;
  dateField: ListDateField;
  from: string | null;
  to: string | null;
  sort: ListSort;
  /** Só testes que ainda não foram executados. */
  neverRun: boolean;
  /** Competição do Competitivo, "competição/modalidade" (ex.: "obr/artistic"). */
  competition: string | null;
};

export type ListParams = Partial<Record<
  "q" | "modo" | "status" | "temporada" | "ordem" | "novos" |
  "data" | "de" | "ate" | "visualizacao" | "pagina" | "competicao",
  string
>>;

function validDateParam(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value
    ? null
    : value;
}

export function parseListFilters(p: ListParams | undefined): ListFilters {
  // `?modo=competitivo` é o nome novo; `?modo=runs` continua valendo (links antigos).
  const mode =
    (modeFromParam(p?.modo) as ModeKey | null) ??
    (p?.modo && Object.prototype.hasOwnProperty.call(MODE_META, p.modo) ? (p.modo as ModeKey) : null);
  const status = p?.status && p.status in STATUS_META ? (p.status as ListStatus) : null;
  const sort = p?.ordem && p.ordem in LIST_SORT_LABEL ? (p.ordem as ListSort) : "recente";
  return {
    q: (p?.q ?? "").slice(0, 80),
    mode,
    status,
    season: p?.temporada?.slice(0, 40) || null,
    dateField: p?.data === "conclusao" ? "conclusao" : "criacao",
    from: validDateParam(p?.de),
    to: validDateParam(p?.ate),
    sort,
    neverRun: p?.novos === "1",
    competition: validCompetition(p?.competicao),
  };
}

function validCompetition(value: string | undefined) {
  if (!value) return null;
  const [competition, modality] = value.split("/");
  return getModality(competition, modality) ? `${competition}/${modality}` : null;
}

/**
 * O filtro "CalibraBot" cobre também "individual" (CalibraBot · Motores,
 * gravado com outro valor no banco). Os demais modos comparam direto.
 */
export function modeMatches(testMode: string, filter: ModeKey) {
  if (filter === "calibrabot") return testMode === "calibrabot" || testMode === "individual";
  return testMode === filter;
}

/** "competição/modalidade" de um teste competitivo (inclusive os antigos). */
export function testCompetitionKey(test: { mode: string; config?: unknown }) {
  const protocol = resolveTestProtocol({ mode: test.mode, config: test.config });
  return protocol ? `${protocol.competition}/${protocol.modality}` : null;
}

export function activeListFilterCount(f: ListFilters) {
  return (f.q.trim() ? 1 : 0) + (f.mode ? 1 : 0) + (f.status ? 1 : 0) +
    (f.season ? 1 : 0) + (f.neverRun ? 1 : 0) + (f.from || f.to ? 1 : 0) +
    (f.competition ? 1 : 0);
}

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type Filterable = {
  name: string;
  description: string | null;
  mode: string;
  status: string;
  season: string | null;
  createdAt: Date;
  completedAt: Date | null;
  executionCount: number;
  config?: unknown;
};

function dateKey(value: Date) {
  return value.toISOString().slice(0, 10);
}

export function applyListFilters<T extends Filterable>(tests: T[], f: ListFilters): T[] {
  const q = norm(f.q.trim());
  const list = tests.filter(
    (t) => {
      const selectedDate = f.dateField === "conclusao" ? t.completedAt : t.createdAt;
      const selectedDateKey = selectedDate ? dateKey(selectedDate) : null;
      return (
        (!f.mode || modeMatches(t.mode, f.mode)) &&
        (!f.status || normalizeStatus(t.status) === f.status) &&
        (!f.season || t.season === f.season) &&
        (!f.neverRun || t.executionCount === 0) &&
        (!f.competition || testCompetitionKey(t) === f.competition) &&
        (!f.from || Boolean(selectedDateKey && selectedDateKey >= f.from)) &&
        (!f.to || Boolean(selectedDateKey && selectedDateKey <= f.to)) &&
        (!f.from && !f.to || Boolean(selectedDateKey)) &&
        (!q || norm(`${t.name} ${t.description ?? ""} ${t.season ?? ""}`).includes(q))
      );
    },
  );
  // "recente" já vem ordenado do banco (última execução, depois criação).
  if (f.sort === "criacao") list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  else if (f.sort === "nome") list.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  else if (f.sort === "execucoes") list.sort((a, b) => b.executionCount - a.executionCount);
  return list;
}

/** Monta a URL da lista a partir dos parâmetros atuais + alterações. */
export function listHref(current: ListParams, patch: ListParams) {
  const next = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...current, ...patch })) {
    if (v) next.set(k, v);
  }
  if (next.get("ordem") === "recente") next.delete("ordem");
  const qs = next.toString();
  return `/dashboard/labtest${qs ? `?${qs}` : ""}`;
}
