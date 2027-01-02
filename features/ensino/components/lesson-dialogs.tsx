"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { InlineAlert, ToolButton, ToolDialog, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox, ToolSelectBox, ToolSpinner } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { markTeachingDoc } from "../actions/lessons";
import { organizeLessons, pairLessons, searchPages, type OrganizeInput } from "../actions/organize";
import type { TeachingDoc, Trail } from "../lib/lessons.server";
import { Labeled } from "./ui";

const MIXED = "\u0000";
/** O valor comum a todos, ou `MIXED`: em grupo, campo diferente fica como está até alguém mexer. */
const common = <T,>(docs: TeachingDoc[], get: (d: TeachingDoc) => T): T | typeof MIXED => (docs.every((d) => get(d) === get(docs[0])) ? get(docs[0]) : MIXED);

export function OrganizeDialog({ docs, trails, classes, subjects, onClose }: { docs: TeachingDoc[]; trails: Trail[]; classes: string[]; subjects: string[]; onClose: () => void }) {
  const router = useRouter();
  const id = useId();
  const [busy, run] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const start = { className: common(docs, (d) => d.className ?? ""), subject: common(docs, (d) => d.subject ?? ""), scheduledOn: common(docs, (d) => d.scheduledOn ?? ""), minutes: common(docs, (d) => String(d.minutes ?? "")), trailId: common(docs, (d) => d.trailId ?? "") };
  const [v, setV] = useState(start);
  const shown = (k: keyof typeof v) => (v[k] === MIXED ? "" : v[k]);
  const hint = (k: keyof typeof v) => (v[k] === MIXED ? "Diferente em cada um" : undefined);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value });

  const save = () =>
    run(async () => {
      const input: OrganizeInput = {};
      for (const k of ["className", "subject", "scheduledOn", "trailId"] as const) if (v[k] !== start[k]) input[k] = v[k] || null;
      if (v.minutes !== start.minutes) input.minutes = v.minutes ? Math.round(Number(v.minutes)) : null;
      const r = await organizeLessons(docs.map((d) => d.id), input).catch(() => null);
      if (!r?.ok) return setError(r?.error ?? "Sem conexão.");
      router.refresh();
      onClose();
    });
  return (
    <ToolDialog
      open
      onClose={() => !busy && onClose()}
      title={docs.length === 1 ? docs[0].title || "Sem título" : `${docs.length} itens`}
      description="Turma, tema, data e trilha. Só você vê."
      footer={
        <>
          <ToolButton variant="ghost" onClick={onClose} disabled={busy}>Cancelar</ToolButton>
          <ToolButton variant="primary" onClick={save} disabled={busy} icon={busy ? <ToolSpinner size="xs" /> : undefined}>Salvar</ToolButton>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Labeled label="Turma" hint={hint("className") ?? "Só o nome da turma, sem nomes de alunos."}>
          <ToolInput list={`${id}-t`} maxLength={60} placeholder="7º B" value={shown("className")} onChange={set("className")} />
        </Labeled>
        <Labeled label="Tema" hint={hint("subject")}>
          <ToolInput list={`${id}-s`} maxLength={60} placeholder="Sensores" value={shown("subject")} onChange={set("subject")} />
        </Labeled>
        <Labeled label="Data" hint={hint("scheduledOn")}>
          <ToolInput type="date" value={shown("scheduledOn")} onChange={set("scheduledOn")} />
        </Labeled>
        <Labeled label="Duração em minutos" hint={hint("minutes")}>
          <ToolInput type="number" inputMode="numeric" min={1} max={600} value={shown("minutes")} onChange={set("minutes")} />
        </Labeled>
        <Labeled label="Trilha" hint={hint("trailId") ?? (trails.length ? undefined : "Crie uma na aba Trilhas.")} className="sm:col-span-2">
          <ToolSelectBox className="w-full" value={v.trailId === MIXED ? MIXED : v.trailId} onChange={set("trailId")} disabled={!trails.length}>
            {v.trailId === MIXED && <option value={MIXED}>Deixar como está</option>}
            <option value="">Nenhuma</option>
            {trails.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
          </ToolSelectBox>
        </Labeled>
        <datalist id={`${id}-t`}>{classes.map((c) => <option key={c} value={c} />)}</datalist>
        <datalist id={`${id}-s`}>{subjects.map((c) => <option key={c} value={c} />)}</datalist>
      </div>
      {error && <InlineAlert className="mt-4" type="error" title="Não salvou">{error}</InlineAlert>}
    </ToolDialog>
  );
}

/** Página que já existe nos Documentos vira aula ou plano. */
export function AdoptDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { addToast } = useToast();
  const [busy, run] = useTransition();
  const [query, setQuery] = useState("");
  const [pages, setPages] = useState<{ id: string; title: string }[] | null>(null);
  useEffect(() => {
    let off = false;
    const t = setTimeout(() => {
      void searchPages(query)
        .catch(() => null)
        .then((r) => {
          if (!off) setPages(r?.ok ? r.data : []);
        });
    }, 250);
    return () => {
      off = true;
      clearTimeout(t);
    };
  }, [query]);
  const adopt = (id: string, kind: "aula" | "plano") =>
    run(async () => {
      const r = await markTeachingDoc(id, kind).catch(() => null);
      if (!r?.ok) return addToast(r?.error ?? "Sem conexão.", "error");
      setPages((l) => l?.filter((p) => p.id !== id) ?? null);
      addToast(kind === "aula" ? "Agora é uma aula." : "Agora é um plano.", "success");
      router.refresh();
    });
  return (
    <ToolDialog open onClose={onClose} title="Trazer dos Documentos" description="A página continua no mesmo lugar e passa a aparecer aqui também.">
      <ToolInput type="search" icon={<Search />} aria-label="Procurar página" placeholder="Procurar pelo título" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul className="mt-3 max-h-80 overflow-y-auto" aria-busy={pages === null}>
        {pages?.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-2 border-b border-base-300 py-2.5">
            <span className="min-w-0 flex-1 basis-40 text-sm font-semibold [overflow-wrap:anywhere]">{p.title || "Sem título"}</span>
            <ToolButton disabled={busy} onClick={() => adopt(p.id, "aula")}>É uma aula</ToolButton>
            <ToolButton disabled={busy} onClick={() => adopt(p.id, "plano")}>É um plano</ToolButton>
          </li>
        ))}
        {pages?.length === 0 && <li className="py-4 text-sm">Nenhuma página com esse nome.</li>}
      </ul>
    </ToolDialog>
  );
}

export function PairDialog({ doc, docs, onClose }: { doc: TeachingDoc; docs: TeachingDoc[]; onClose: () => void }) {
  const router = useRouter();
  const [busy, run] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const options = docs.filter((d) => d.kind !== doc.kind);
  const [target, setTarget] = useState(doc.pairId ?? options[0]?.id ?? "");
  const what = doc.kind === "aula" ? "plano" : "aula";
  return (
    <ToolDialog
      open
      onClose={() => !busy && onClose()}
      title={doc.kind === "aula" ? "Ligar a um plano" : "Ligar a uma aula"}
      description="Na hora de dar a aula, o plano ligado abre em outra janela como o seu roteiro."
      footer={
        <>
          <ToolButton variant="ghost" onClick={onClose} disabled={busy}>Cancelar</ToolButton>
          <ToolButton
            variant="primary"
            disabled={busy || !target}
            onClick={() =>
              run(async () => {
                const r = await (doc.kind === "plano" ? pairLessons(doc.id, target) : pairLessons(target, doc.id)).catch(() => null);
                if (!r?.ok) return setError(r?.error ?? "Sem conexão.");
                router.refresh();
                onClose();
              })
            }
          >
            Ligar
          </ToolButton>
        </>
      }
    >
      {options.length ? (
        <Labeled label={what === "plano" ? "Plano" : "Aula"}>
          <ToolSelectBox className="w-full" value={target} onChange={(e) => setTarget(e.target.value)}>
            {options.map((d) => <option key={d.id} value={d.id}>{[d.title || "Sem título", d.className].filter(Boolean).join(", ")}</option>)}
          </ToolSelectBox>
        </Labeled>
      ) : (
        <p className="text-sm">{what === "plano" ? "Você ainda não tem planos." : "Você ainda não tem aulas."}</p>
      )}
      {error && <InlineAlert className="mt-4" type="error" title="Não ligou">{error}</InlineAlert>}
    </ToolDialog>
  );
}

export type PublishCheck = { removed: string[]; exams: { title: string; code: string }[] };
export function PublishDialog({ check, busy, onClose, onPublish }: { check: PublishCheck; busy: boolean; onClose: () => void; onPublish: (withExams: boolean) => void }) {
  const [withExams, setWithExams] = useState(true);
  return (
    <ToolDialog
      open
      onClose={() => !busy && onClose()}
      title="Antes de publicar"
      footer={
        <>
          <ToolButton variant="ghost" onClick={onClose} disabled={busy}>Cancelar</ToolButton>
          <ToolButton variant="primary" disabled={busy} onClick={() => onPublish(withExams && check.exams.length > 0)}>Publicar</ToolButton>
        </>
      }
    >
      <div className="space-y-5 text-sm">
        {check.removed.length > 0 && (
          <div>
            <h3 className="font-bold">Não vai para a turma</h3>
            <p className="mt-1">Estes blocos mostram dados do seu espaço e saem da página dos alunos:</p>
            <ul className="mt-1 list-disc pl-5">{check.removed.map((r, i) => <li key={i}>{r}</li>)}</ul>
          </div>
        )}
        {check.exams.length > 0 && (
          <label className="flex items-start gap-2.5">
            <ToolCheckbox className="mt-0.5" checked={withExams} onChange={(e) => setWithExams(e.target.checked)} />
            <span>
              <strong className="block">Mostrar botão para a prova</strong>
              {check.exams.map((e) => `${e.title}, código ${e.code}`).join("; ")}. Quem abrir a aula entra na prova sem digitar o código.
            </span>
          </label>
        )}
      </div>
    </ToolDialog>
  );
}
