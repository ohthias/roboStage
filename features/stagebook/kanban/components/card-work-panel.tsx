"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { GitBranch, History, Link2, ListChecks, Loader2, Plus, Repeat, Settings2, Timer, Trash2, X } from "lucide-react";
import {
  addDependency,
  addSubtask,
  deleteSubtask,
  getCardExtras,
  removeDependency,
  toggleSubtask,
  updateCardPlanning,
  type CardExtras,
} from "../actions/card-extras";
import { describeRecurrence, type CardRecurrence } from "../lib/recurrence";
import { BoardFieldsDialog } from "./board-fields-dialog";
import { ConnectionsPanel } from "@/features/engrena/connections/components/connections-panel";
import { CollaborationPanel } from "@/features/engrena/collaboration/components/collaboration-panel";
import { IconButton, ToolBadge, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox, ToolProgress, ToolSelectBox } from "@/components/kit";

const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

function Section({ title, icon, children, action }: { title: string; icon: React.ReactNode; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center gap-2 text-sm font-semibold text-base-content/80">
        <span className="text-base-content/50 [&_svg]:size-4">{icon}</span>
        <span className="flex-1">{title}</span>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * Parte "Engrena" do card: planejamento (início, estimativa, repetição),
 * campos personalizados, subtarefas, dependências, histórico, conexões e
 * comentários. Salva a cada alteração, como o resto do card.
 */
export function CardWorkPanel({ boardId, cardId, onChanged }: { boardId: string; cardId: string; onChanged: () => void }) {
  const [data, setData] = useState<CardExtras | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newSub, setNewSub] = useState("");
  const [dep, setDep] = useState("");
  const [fieldsOpen, setFieldsOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [pending, start] = useTransition();

  const load = useCallback(() => {
    getCardExtras(boardId, cardId).then((r) => (r.ok ? setData(r.data) : setError(r.error)));
  }, [boardId, cardId]);
  useEffect(load, [load]);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) {
        setError(r.error ?? "Não foi possível salvar.");
        return;
      }
      setError(null);
      after?.();
      load();
      onChanged();
    });

  if (!data) return error ? <p className="text-xs text-error">{error}</p> : <Loader2 className="mx-auto size-4 animate-spin opacity-40" />;

  const done = data.subtasks.filter((s) => s.done).length;
  const rec = data.recurrence;
  const setRec = (next: CardRecurrence | null) => run(() => updateCardPlanning(boardId, cardId, { recurrence: next }));
  const depIds = new Set(data.dependsOn.map((d) => d.id));

  return (
    <div className="space-y-5 border-t border-base-300 pt-4">
      {error && <p className="rounded-md bg-error/10 px-3 py-2 text-xs text-error">{error}</p>}

      <Section title="Planejamento" icon={<Timer />}>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="form-control">
            <span className="mb-1 text-xs text-base-content/60">Início</span>
            <ToolInput
              type="date"
              className="w-full"
              defaultValue={data.startAt?.slice(0, 10) ?? ""}
              onBlur={(e) => e.target.value !== (data.startAt?.slice(0, 10) ?? "") && run(() => updateCardPlanning(boardId, cardId, { startAt: e.target.value || null }))}
            />
          </label>
          <label className="form-control">
            <span className="mb-1 text-xs text-base-content/60">Estimativa (horas)</span>
            <ToolInput
              type="number"
              min={0}
              step={0.5}
              className="w-full"
              defaultValue={data.estimate ?? ""}
              placeholder="opcional"
              onBlur={(e) => {
                const v = e.target.value === "" ? null : Number(e.target.value);
                if (v !== data.estimate) run(() => updateCardPlanning(boardId, cardId, { estimate: v }));
              }}
            />
          </label>
          <label className="form-control">
            <span className="mb-1 flex items-center gap-1 text-xs text-base-content/60">
              <Repeat size={11} /> Repetição
            </span>
            <ToolSelectBox
              className="w-full"
              value={rec ? `${rec.every}:${rec.interval}` : ""}
              onChange={(e) => {
                if (!e.target.value) return setRec(null);
                const [every, interval] = e.target.value.split(":");
                setRec({ every: every as CardRecurrence["every"], interval: Number(interval), until: rec?.until ?? null });
              }}
            >
              <option value="">Não repete</option>
              <option value="day:1">Todo dia</option>
              <option value="week:1">Toda semana</option>
              <option value="week:2">A cada 2 semanas</option>
              <option value="month:1">Todo mês</option>
              {rec && !["day:1", "week:1", "week:2", "month:1"].includes(`${rec.every}:${rec.interval}`) && <option value={`${rec.every}:${rec.interval}`}>{describeRecurrence(rec)}</option>}
            </ToolSelectBox>
          </label>
        </div>
        {rec && (
          <p className="flex flex-wrap items-center gap-2 text-xs text-base-content/55">
            {describeRecurrence(rec)} · ao concluir, nasce o próximo card com o prazo avançado.
            <label className="flex items-center gap-1">
              até
              <ToolInput type="date" className="h-7 text-xs max-w-xs" defaultValue={rec.until ?? ""} onBlur={(e) => setRec({ ...rec, until: e.target.value || null })} aria-label="Repetir até" />
            </label>
          </p>
        )}
      </Section>

      <Section
        title="Campos personalizados"
        icon={<Settings2 />}
        action={
          <ToolButton type="button" variant="ghost" size="xs" onClick={() => setFieldsOpen(true)}>
            {data.fieldDefs.length ? "Gerenciar" : "Criar campos"}
          </ToolButton>
        }
      >
        {data.fieldDefs.length === 0 ? (
          <p className="text-xs text-base-content/50">Este quadro não tem campos próprios. Ex.: subsistema, peças, missão.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {data.fieldDefs.map((f) => {
              const value = data.customFields[f.id];
              const save = (v: unknown) => run(() => updateCardPlanning(boardId, cardId, { customFields: { ...data.customFields, [f.id]: v } }));
              return (
                <label key={f.id} className="form-control">
                  <span className="mb-1 text-xs text-base-content/60">{f.name}</span>
                  {f.type === "select" ? (
                    <ToolSelectBox className="w-full" value={typeof value === "string" ? value : ""} onChange={(e) => save(e.target.value || null)}>
                      <option value="">—</option>
                      {f.options?.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </ToolSelectBox>
                  ) : (
                    <ToolInput
                      type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                      className="w-full"
                      defaultValue={value === undefined || value === null ? "" : String(value)}
                      onBlur={(e) => e.target.value !== (value === undefined || value === null ? "" : String(value)) && save(e.target.value || null)}
                    />
                  )}
                </label>
              );
            })}
          </div>
        )}
      </Section>

      <Section title={`Subtarefas${data.subtasks.length ? ` · ${done}/${data.subtasks.length}` : ""}`} icon={<ListChecks />}>
        {data.subtasks.length > 0 && <ToolProgress tone="success" className="h-1" value={done} max={data.subtasks.length} aria-label="Subtarefas concluídas" />}
        <ul className="space-y-0.5">
          {data.subtasks.map((s) => (
            <li key={s.id} className="group flex items-center gap-2 rounded-md px-1 py-0.5 hover:bg-base-200/60">
              <ToolCheckbox size="xs" tone="success" checked={s.done} disabled={pending} onChange={() => run(() => toggleSubtask(boardId, cardId, s.id, !s.done))} aria-label={s.title} />
              <span className={`flex-1 text-sm ${s.done ? "text-base-content/45 line-through" : ""}`}>{s.title}</span>
              <IconButton label={`Remover ${s.title}`} icon={<X size={12} />} size="xs" className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100" type="button" onClick={() => run(() => deleteSubtask(boardId, cardId, s.id))} />
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (newSub.trim()) run(() => addSubtask(boardId, cardId, newSub), () => setNewSub(""));
          }}
        >
          <ToolInput className="flex-1" value={newSub} maxLength={200} onChange={(e) => setNewSub(e.target.value)} placeholder="Nova subtarefa" aria-label="Nova subtarefa" />
          <ToolButton type="submit" disabled={!newSub.trim() || pending} aria-label="Adicionar subtarefa">
            <Plus size={14} />
          </ToolButton>
        </form>
      </Section>

      <Section title="Dependências" icon={<GitBranch />}>
        {data.dependsOn.length === 0 && data.blocks.length === 0 && <p className="text-xs text-base-content/50">Sem dependências. Um card com pré-requisitos abertos não pode ser concluído.</p>}
        {data.dependsOn.length > 0 && (
          <ul className="space-y-1">
            {data.dependsOn.map((d) => (
              <li key={d.linkId} className="flex items-center gap-2 text-sm">
                <ToolBadge tone={d.done ? "success" : "warning"} className="h-4 px-1 text-[10px]">{d.done ? "pronto" : "bloqueia"}</ToolBadge>
                <span className="flex-1 truncate">Depende de “{d.title}”</span>
                <IconButton label={`Remover dependência de ${d.title}`} icon={<Trash2 size={12} />} size="xs" type="button" onClick={() => run(() => removeDependency(boardId, cardId, d.linkId))} />
              </li>
            ))}
          </ul>
        )}
        {data.blocks.length > 0 && <p className="text-xs text-base-content/55">É pré-requisito de: {data.blocks.map((b) => `“${b.title}”`).join(", ")}</p>}
        <div className="flex gap-2">
          <ToolSelectBox className="flex-1" value={dep} onChange={(e) => setDep(e.target.value)} aria-label="Depende de">
            <option value="">Depende de…</option>
            {data.candidates
              .filter((c) => !depIds.has(c.id))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
          </ToolSelectBox>
          <ToolButton type="button" disabled={!dep || pending} onClick={() => run(() => addDependency(boardId, cardId, dep), () => setDep(""))} aria-label="Adicionar dependência">
            <Link2 size={14} />
          </ToolButton>
        </div>
      </Section>

      <ConnectionsPanel kind="card" id={cardId} />
      <CollaborationPanel kind="card" id={cardId} />

      <Section
        title="Histórico"
        icon={<History />}
        action={
          <ToolButton type="button" variant="ghost" size="xs" onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory}>
            {showHistory ? "Ocultar" : `Ver (${data.history.length})`}
          </ToolButton>
        }
      >
        {showHistory && (
          <ol className="space-y-1 border-l border-base-300 pl-3 text-xs">
            {data.history.map((h) => (
              <li key={h.id}>
                <b>{h.actor ?? "Alguém"}</b> {h.text} <span className="text-base-content/40">· {when(h.at)}</span>
              </li>
            ))}
            {data.history.length === 0 && <li className="text-base-content/50">Sem registros ainda.</li>}
          </ol>
        )}
      </Section>

      <BoardFieldsDialog
        open={fieldsOpen}
        boardId={boardId}
        initial={data.fieldDefs}
        onClose={() => setFieldsOpen(false)}
        onSaved={() => {
          setFieldsOpen(false);
          load();
          onChanged();
        }}
      />
    </div>
  );
}
