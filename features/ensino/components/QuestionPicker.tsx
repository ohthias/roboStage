"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Plus, Search, Shuffle } from "lucide-react";
import { Segmented, ToolButton, ToolDialog, ToolEmpty, ToolInput } from "@robostage/stageui";
import { ToolSelectBox, ToolSpinner, ToolTag } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import type { ExamItem } from "@/db/schema";
import { drawQuestions, searchQuestions, type BankQuery } from "../actions/exams";
import { LEVELS, THEMES } from "./QuestionForm";
import { CodeBox, LETTERS } from "./ui";

const key = (i: ExamItem) => i.bank ?? i.question ?? i.id;

/** Escolher questões do banco da OBR Teórica ou das próprias, uma a uma ou por sorteio. */
export default function QuestionPicker({ open, onClose, items, onAdd, room }: { open: boolean; onClose: () => void; items: ExamItem[]; onAdd: (items: ExamItem[]) => void; room: number }) {
  const [query, setQuery] = useState<BankQuery>({ source: "bank", level: null, theme: "", difficulty: "", q: "", page: 0 });
  const [page, setPage] = useState<{ total: number; items: ExamItem[]; pageSize: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState(5);
  const turn = useRef(0);
  const { addToast } = useToast();
  const used = new Set(items.map(key));
  const set = (p: Partial<BankQuery>) => setQuery((q) => ({ ...q, page: 0, ...p }));

  useEffect(() => {
    if (!open) return;
    const mine = ++turn.current;
    const id = setTimeout(async () => {
      const r = await searchQuestions(query).catch(() => null);
      if (mine !== turn.current) return;
      setError(r?.ok ? null : (r?.error ?? "Sem conexão."));
      setPage(r?.ok ? r.data : null);
    }, 200);
    return () => clearTimeout(id);
  }, [open, query]);

  const draw = async () => {
    const r = await drawQuestions({ level: query.level, theme: query.theme, difficulty: query.difficulty, count: Math.min(count, room), skip: [...used] }).catch(() => null);
    if (!r?.ok) return addToast(r?.error ?? "Sem conexão.", "error");
    if (!r.data.length) return addToast("Nenhuma questão nova com esses filtros.", "error");
    onAdd(r.data);
    addToast(`${r.data.length} ${r.data.length === 1 ? "questão adicionada" : "questões adicionadas"}.`, "success");
  };

  return (
    <ToolDialog open={open} onClose={onClose} title="Escolher questões" size="xl" bodyClassName="max-h-[70vh]" footer={<ToolButton variant="primary" onClick={onClose}>Pronto ({items.length} na prova)</ToolButton>}>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Origem"
            value={query.source}
            onChange={(source) => set({ source })}
            options={[
              { value: "bank", label: "Banco da RoboStage" },
              { value: "own", label: "Minhas questões" },
            ]}
          />
          <ToolInput icon={<Search />} className="min-w-40 flex-1" type="search" aria-label="Buscar no enunciado" placeholder="Buscar no enunciado" value={query.q} onChange={(e) => set({ q: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {query.source === "bank" && (
            <ToolSelectBox aria-label="Nível" value={query.level ?? ""} onChange={(e) => set({ level: e.target.value === "" ? null : Number(e.target.value) })}>
              <option value="">Todos os níveis</option>
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  Nível {n}
                </option>
              ))}
            </ToolSelectBox>
          )}
          <ToolSelectBox aria-label="Tema" value={query.theme} onChange={(e) => set({ theme: e.target.value })}>
            <option value="">Todos os temas</option>
            {THEMES.slice(0, query.source === "bank" ? 5 : undefined).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </ToolSelectBox>
          <ToolSelectBox aria-label="Dificuldade" value={query.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
            <option value="">Qualquer dificuldade</option>
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </ToolSelectBox>
        </div>
        {query.source === "bank" && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-base-200 p-3 text-sm">
            <span>Sortear</span>
            <ToolInput type="number" min={1} max={room} className="w-20" aria-label="Quantas questões sortear" value={count} onChange={(e) => setCount(Math.max(1, Math.round(Number(e.target.value)) || 1))} />
            <span>com estes filtros, equilibrando os temas.</span>
            <ToolButton icon={<Shuffle />} disabled={room < 1} onClick={() => void draw()}>
              Sortear
            </ToolButton>
            <p className="w-full text-xs text-base-content/70">Este banco também está aberto em Testes da OBR Teórica, com respostas. Para uma avaliação que vale nota, misture questões suas.</p>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        {!page && !error && <ToolSpinner size="md" aria-label="Buscando" />}
        {page && !page.items.length && <ToolEmpty title="Nada encontrado" description={query.source === "own" ? "Você ainda não tem questões com esses filtros." : "Mude os filtros ou a busca."} />}
        <ul className="space-y-2">
          {page?.items.map((it) => {
            const has = used.has(key(it));
            return (
              <li key={key(it)} className="rounded-xl border border-base-300 p-3">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap gap-1.5">
                      <ToolTag tone="paper">{it.theme}</ToolTag>
                      <ToolTag tone="outline">{LEVELS.find((l) => l.id === it.difficulty)?.label}</ToolTag>
                    </p>
                    <p className="mt-1.5 whitespace-pre-line text-sm">{it.statement}</p>
                    <details className="mt-1 text-sm">
                      <summary className="cursor-pointer text-xs text-base-content/65">Ver alternativas e gabarito</summary>
                      {it.code && <CodeBox>{it.code}</CodeBox>}
                      <ol className="mt-1 space-y-0.5">
                        {it.options.map((o, i) => (
                          <li key={i} className={i === it.correct ? "font-semibold" : ""}>
                            {LETTERS[i]}) {o} {i === it.correct && <Check size={13} className="inline" aria-label="certa" />}
                          </li>
                        ))}
                      </ol>
                      {it.explanation && <p className="mt-1 text-base-content/70">{it.explanation}</p>}
                    </details>
                  </div>
                  <ToolButton size="xs" icon={has ? <Check /> : <Plus />} disabled={has || room < 1} onClick={() => onAdd([it])}>
                    {has ? "Na prova" : "Adicionar"}
                  </ToolButton>
                </div>
              </li>
            );
          })}
        </ul>
        {page && page.total > page.pageSize && (
          <div className="flex items-center justify-between text-sm">
            <ToolButton size="xs" disabled={!query.page} onClick={() => setQuery((q) => ({ ...q, page: (q.page ?? 0) - 1 }))}>
              Anteriores
            </ToolButton>
            <span className="tabular-nums">
              {(query.page ?? 0) + 1} de {Math.ceil(page.total / page.pageSize)}
            </span>
            <ToolButton size="xs" disabled={((query.page ?? 0) + 1) * page.pageSize >= page.total} onClick={() => setQuery((q) => ({ ...q, page: (q.page ?? 0) + 1 }))}>
              Próximas
            </ToolButton>
          </div>
        )}
      </div>
    </ToolDialog>
  );
}
