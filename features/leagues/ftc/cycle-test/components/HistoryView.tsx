"use client";

import { useId, useMemo, useRef, useState } from "react";
import { BarChart3, FileJson, FileSpreadsheet, GitCompareArrows, History, MoreHorizontal, Pencil, Repeat, Search, Trash2, Upload, X } from "lucide-react";

import { IconButton, ToolBadge, ToolButton, ToolDialog, ToolEmpty, ToolInput, ToolMenu, ToolSelect, cn, useToolConfirm } from "@/components/stage";
import { kit } from "@/components/stage/tool/kit-classes";

import type { CycleSession, TestType } from "../types";
import { LIMITS, TEST_TYPES, formatDuration, formatPercent, modeSummary, testTypeLabel } from "../lib/presets";
import { sessionStats } from "../lib/stats";
import { CompareView } from "./CompareView";

export type HistoryActions = {
  open: (id: string) => void;
  repeat: (s: CycleSession) => void;
  remove: (id: string) => void;
  update: (id: string, patch: { name?: string; notes?: string }) => void;
  exportCsv: (sessions: CycleSession[]) => void;
  exportJson: (sessions: CycleSession[]) => void;
  importFile: (file: File) => void;
};

/** Sessões salvas neste aparelho: busca, filtro por tipo, edição, repetição e comparação de duas. */
export function HistoryView({ history, actions, canRepeat }: { history: CycleSession[]; actions: HistoryActions; canRepeat: boolean }) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<TestType | "all">("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<CycleSession | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const searchId = useId();
  const typeId = useId();
  const { confirm, dialog } = useToolConfirm();

  const rows = useMemo(() => {
    const q = query
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "");
    return history
      .filter((s) => type === "all" || s.config.type === type)
      .filter((s) => {
        if (!q) return true;
        const hay = [s.name, s.config.pilot, s.config.robotVersion, s.config.notes, testTypeLabel(s.config.type)]
          .join(" ")
          .toLowerCase()
          .normalize("NFD")
          .replace(/[̀-ͯ]/g, "");
        return hay.includes(q);
      })
      .map((s) => ({ s, st: sessionStats(s) }));
  }, [history, query, type]);

  const validSelected = selected.filter((id) => history.some((s) => s.id === id));
  const pair = validSelected.length === 2 ? (validSelected.map((id) => history.find((s) => s.id === id)!) as [CycleSession, CycleSession]) : null;
  // A mais antiga vira A (referência), a mais recente vira B.
  const ordered = pair ? ([...pair].sort((a, b) => a.startedAt.localeCompare(b.startedAt)) as [CycleSession, CycleSession]) : null;

  const toggleSelect = (id: string) =>
    setSelected((cur) => {
      const valid = cur.filter((x) => history.some((s) => s.id === x));
      if (valid.includes(id)) return valid.filter((x) => x !== id);
      return valid.length >= 2 ? [valid[1], id] : [...valid, id];
    });

  async function handleDelete(s: CycleSession) {
    const ok = await confirm({
      title: "Excluir sessão?",
      message: (
        <>
          <b>{s.name}</b> e suas {s.attempts.length} tentativas serão apagadas deste aparelho. Exporte em JSON antes se quiser guardar uma cópia.
        </>
      ),
      confirmLabel: "Excluir",
    });
    if (ok) {
      setSelected((cur) => cur.filter((x) => x !== s.id));
      actions.remove(s.id);
    }
  }

  return (
    <div className="space-y-4">
      {dialog}

      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={searchId} className="sr-only">
          Pesquisar testes
        </label>
        <ToolInput
          id={searchId}
          type="text"
          inputMode="search"
          role="searchbox"
          icon={<Search />}
          placeholder="Pesquisar por nome, piloto, versão…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-9 w-full sm:w-auto sm:min-w-64 sm:flex-1"
          suffix={query ? <IconButton label="Limpar pesquisa" icon={<X />} size="xs" onClick={() => setQuery("")} className="-mr-1.5" /> : undefined}
        />
        <label htmlFor={typeId} className="sr-only">
          Filtrar por tipo
        </label>
        <ToolSelect id={typeId} value={type} onChange={(e) => setType(e.target.value as TestType | "all")} className="h-9 w-44">
          <option value="all">Todos os tipos</option>
          {TEST_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </ToolSelect>
        <ToolMenu
          label="Arquivo"
          align="end"
          items={[
            { label: "Exportar tentativas (CSV)", icon: <FileSpreadsheet />, disabled: !history.length, onSelect: () => actions.exportCsv(rows.map((r) => r.s)) },
            { label: "Exportar sessões (JSON)", icon: <FileJson />, disabled: !history.length, onSelect: () => actions.exportJson(rows.map((r) => r.s)) },
            "divider",
            { label: "Importar sessões (JSON)…", icon: <Upload />, onSelect: () => fileRef.current?.click() },
          ]}
        />
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) actions.importFile(f);
            e.target.value = "";
          }}
        />
      </div>

      {history.length > 1 && (
        <p className="flex items-center gap-1.5 text-xs text-base-content/55">
          <GitCompareArrows className="size-3.5" /> Marque duas sessões para comparar lado a lado.
          {validSelected.length > 0 && (
            <button type="button" className="ml-1 font-semibold text-primary hover:underline" onClick={() => setSelected([])}>
              Limpar seleção ({validSelected.length})
            </button>
          )}
        </p>
      )}

      {ordered && <CompareView a={ordered[0]} b={ordered[1]} onClose={() => setSelected([])} />}

      {!history.length ? (
        <ToolEmpty
          icon={<History />}
          title="Nenhum teste salvo"
          description="As sessões finalizadas ficam guardadas aqui, só neste aparelho. Você também pode importar um arquivo JSON exportado antes."
          className="bg-base-100 py-14"
        />
      ) : !rows.length ? (
        <ToolEmpty icon={<Search />} title="Nada encontrado" description="Tente outra palavra ou outro tipo de teste." className="bg-base-100" />
      ) : (
        <ul className="space-y-2">
          {rows.map(({ s, st }) => {
            const isSel = validSelected.includes(s.id);
            const date = new Date(s.startedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
            return (
              <li
                key={s.id}
                className={cn(
                  "grid grid-cols-[auto_1fr_auto] items-start gap-3 rounded-lg border bg-base-100 p-3 transition-colors sm:items-center",
                  isSel ? "border-primary ring-2 ring-primary/15" : "border-base-300 hover:border-base-content/25",
                )}
              >
                <input
                  type="checkbox"
                  className="checkbox checkbox-primary checkbox-sm mt-1 sm:mt-0"
                  checked={isSel}
                  onChange={() => toggleSelect(s.id)}
                  aria-label={`Selecionar ${s.name} para comparar`}
                />
                <div className="min-w-0">
                  <button type="button" onClick={() => actions.open(s.id)} className="block max-w-full truncate text-left text-[15px] font-bold hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
                    {s.name}
                  </button>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-base-content/55">
                    <span className="font-mono">{date}</span>
                    <ToolBadge tone="primary">{testTypeLabel(s.config.type)}</ToolBadge>
                    <span>{modeSummary(s.config)}</span>
                    {s.config.robotVersion && <span>· {s.config.robotVersion}</span>}
                    {s.config.pilot && <span>· {s.config.pilot}</span>}
                  </div>
                  <dl className="mt-2 grid grid-cols-4 gap-2 sm:max-w-lg">
                    {[
                      ["Tentativas", String(st.total)],
                      ["Média", formatDuration(st.mean)],
                      ["Melhor", formatDuration(st.best)],
                      ["Sucesso", formatPercent(st.successRate)],
                    ].map(([l, v]) => (
                      <div key={l} className="min-w-0">
                        <dt className="truncate text-[10px] font-semibold uppercase tracking-wider text-base-content/45">{l}</dt>
                        <dd className="truncate font-mono text-[13px] font-bold tabular-nums">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {s.config.notes && <p className="mt-1.5 line-clamp-2 text-xs text-base-content/55">{s.config.notes}</p>}
                </div>
                <div className="flex items-center gap-1">
                  <IconButton label="Consultar resultados" icon={<BarChart3 />} onClick={() => actions.open(s.id)} className="hidden sm:inline-flex" />
                  <ToolMenu
                    label={<MoreHorizontal className="size-4" aria-label="Ações" />}
                    align="end"
                    items={[
                      { label: "Consultar resultados", icon: <BarChart3 />, onSelect: () => actions.open(s.id) },
                      { label: "Repetir teste", icon: <Repeat />, disabled: !canRepeat, onSelect: () => actions.repeat(s) },
                      { label: "Renomear e observações…", icon: <Pencil />, onSelect: () => setEditing(s) },
                      { label: "Exportar CSV", icon: <FileSpreadsheet />, onSelect: () => actions.exportCsv([s]) },
                      { label: "Exportar JSON", icon: <FileJson />, onSelect: () => actions.exportJson([s]) },
                      "divider",
                      { label: "Excluir…", icon: <Trash2 />, danger: true, onSelect: () => void handleDelete(s) },
                    ]}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <EditSessionDialog session={editing} onClose={() => setEditing(null)} onSave={(patch) => editing && actions.update(editing.id, patch)} />
    </div>
  );
}

function EditSessionDialog({ session, onClose, onSave }: { session: CycleSession | null; onClose: () => void; onSave: (patch: { name: string; notes: string }) => void }) {
  return (
    <ToolDialog open={!!session} onClose={onClose} title="Renomear e anotar" description="As tentativas e os resultados não mudam." size="md">
      {session && <EditSessionForm key={session.id} session={session} onClose={onClose} onSave={onSave} />}
    </ToolDialog>
  );
}

function EditSessionForm({ session, onClose, onSave }: { session: CycleSession; onClose: () => void; onSave: (patch: { name: string; notes: string }) => void }) {
  const [name, setName] = useState(session.name);
  const [notes, setNotes] = useState(session.config.notes);
  const nameId = useId();
  const notesId = useId();
  return (
    <form
      className="space-y-3 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ name, notes });
        onClose();
      }}
    >
      <div className="grid gap-1">
        <label htmlFor={nameId} className={kit.label}>
          Nome
        </label>
        <ToolInput id={nameId} data-autofocus value={name} maxLength={LIMITS.textMax} onChange={(e) => setName(e.target.value)} className="h-9" required />
      </div>
      <div className="grid gap-1">
        <label htmlFor={notesId} className={kit.label}>
          Observações
        </label>
        <textarea id={notesId} value={notes} maxLength={LIMITS.notesMax} rows={4} onChange={(e) => setNotes(e.target.value)} className={cn(kit.field, "w-full resize-y py-1.5")} />
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <ToolButton onClick={onClose}>Cancelar</ToolButton>
        <ToolButton type="submit" variant="primary" disabled={!name.trim()}>
          Salvar
        </ToolButton>
      </div>
    </form>
  );
}
