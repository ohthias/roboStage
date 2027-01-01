"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { CalendarPlus, Check, Copy, EyeOff, FileInput, FileUp, FolderInput, LayoutList, Link2, NotebookText, Play, Presentation, Repeat2, Route, Search, Send } from "lucide-react";
import { ToolButton, ToolEmpty, ToolMenu, ToolTabs, type ToolMenuItem } from "@robostage/stageui";
import { ToolInput, ToolSelect } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox, ToolTag, toolButton } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { createEvent } from "@/features/stagebook/calendar/actions";
import { useDataGuard } from "@/features/trust/components/DataGuard";
import { scanLesson } from "@/features/trust/actions/guard";
import { formatDay } from "@/lib/day";
import { checkLesson, publishLesson, unpublishLesson } from "../actions/lessons";
import { changeTeachingKind, organizeLessons, unmarkTeachingDoc } from "../actions/organize";
import { createTeachingPage } from "../lib/create-pages";
import type { TeachingDoc, Trail } from "../lib/lessons.server";
import { agenda, applyFilter, dayText, NO_FILTER, valuesOf, type ShelfFilter } from "../lib/organize";
import type { Activity } from "../import/parse-activities";
import ImportDialog from "./ImportDialog";
import { AdoptDialog, OrganizeDialog, PairDialog, PublishDialog, type PublishCheck } from "./lesson-dialogs";
import { TrailsPanel } from "./TrailsPanel";

type Result = { ok: boolean; error?: string } | null;

/** Aulas e planos são páginas do Engrena; aqui só se cria, organiza, publica e apresenta. */
export default function LessonsView({ docs, trails, today, canPublish, startOpen }: { docs: TeachingDoc[]; trails: Trail[]; today: string; canPublish: boolean; startOpen: boolean }) {
  const [busy, run] = useTransition();
  const [tab, setTab] = useState<"aulas" | "trilhas">("aulas");
  const [filter, setFilter] = useState<ShelfFilter>(NO_FILTER);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [importing, setImporting] = useState(false);
  const [adopting, setAdopting] = useState(false);
  const [organizing, setOrganizing] = useState<TeachingDoc[] | null>(null);
  const [pairing, setPairing] = useState<TeachingDoc | null>(null);
  const [publishing, setPublishing] = useState<{ doc: TeachingDoc; check: PublishCheck } | null>(null);
  const [hint, setHint] = useState(startOpen);
  const { guard, dialog: guardDialog } = useDataGuard();
  const { addToast } = useToast();
  const router = useRouter();

  const shown = useMemo(() => applyFilter(docs, filter), [docs, filter]);
  const groups = useMemo(() => agenda(shown, today), [shown, today]);
  const classes = useMemo(() => valuesOf(docs, "className"), [docs]);
  const subjects = useMemo(() => valuesOf(docs, "subject"), [docs]);
  const byId = useMemo(() => new Map(docs.map((d) => [d.id, d])), [docs]);
  const trailName = useMemo(() => new Map(trails.map((t) => [t.id, t.title])), [trails]);
  // Quem saiu da lista (filtro ou outra aba) não fica marcado às escondidas.
  const chosen = shown.filter((d) => picked.has(d.id));
  const filtering = filter !== NO_FILTER && JSON.stringify(filter) !== JSON.stringify(NO_FILTER);

  const act = (job: () => Promise<Result>, ok: string) =>
    run(async () => {
      const r = await job().catch(() => null);
      addToast(r?.ok ? ok : (r?.error ?? "Sem conexão."), r?.ok ? "success" : "error");
      router.refresh();
    });
  const create = (kind: "aula" | "plano") =>
    run(async () => {
      try {
        const [{ LESSON, LESSON_PLAN }, { templateToEditorState }] = await Promise.all([import("@/features/stagebook/editor/teaching-templates"), import("@/features/stagebook/editor/template-state")]);
        const tpl = kind === "aula" ? LESSON : LESSON_PLAN;
        router.push(`/dashboard/documents/${await createTeachingPage(kind, tpl.docTitle ?? tpl.title, templateToEditorState(tpl), tpl.emoji)}`);
      } catch (e) {
        addToast(e instanceof Error ? e.message : "Não foi possível criar.", "error");
      }
    });
  const importAll = (list: Activity[]) =>
    run(async () => {
      let done = 0;
      try {
        const { activityToEditorState } = await import("../import/lesson");
        for (const a of list) {
          await createTeachingPage("aula", a.title, activityToEditorState(a));
          done++;
        }
        addToast(done === 1 ? "1 aula criada, em rascunho." : `${done} aulas criadas, em rascunho.`, "success");
      } catch (e) {
        addToast(`${e instanceof Error && e.message ? e.message : "A importação parou."} ${done} de ${list.length} foram criadas.`, "error");
      }
      setImporting(false);
      router.refresh();
    });
  const link = (path: string) => `${window.location.origin}/aula/${path}`;
  const copy = (path: string) => navigator.clipboard.writeText(link(path)).then(() => addToast("Link copiado.", "success"), () => addToast(link(path), "info"));

  const publish = (doc: TeachingDoc, withExams: boolean) =>
    run(async () => {
      const scan = await scanLesson(doc.id).catch(() => null);
      if (!scan?.ok) return addToast(scan?.error ?? "Sem conexão.", "error");
      if (!(await guard({ found: scan.data, audience: "public", action: "Publicar" }))) return;
      const r = await publishLesson(doc.id, withExams).catch(() => null);
      if (!r?.ok) return addToast(r?.error ?? "Sem conexão.", "error");
      setPublishing(null);
      await copy(r.data.slug);
      router.refresh();
    });
  /** Só pergunta quando algo fica de fora ou há prova para mostrar. */
  const askPublish = (doc: TeachingDoc) =>
    run(async () => {
      const r = await checkLesson(doc.id).catch(() => null);
      if (!r?.ok) return addToast(r?.error ?? "Sem conexão.", "error");
      if (r.data.removed.length || r.data.exams.length) setPublishing({ doc, check: r.data });
      else publish(doc, false);
    });
  const toCalendar = (d: TeachingDoc) => act(() => createEvent({ title: [d.title || "Aula", d.className].filter(Boolean).join(", "), startAt: `${d.scheduledOn}T00:00`, allDay: true }), "No calendário, como dia inteiro.");

  const menu = (d: TeachingDoc): ToolMenuItem[] => [
    { label: "Turma, data e trilha", icon: <FolderInput size={14} />, onSelect: () => setOrganizing([d]) },
    { label: d.taughtAt ? "Marcar como não dada" : "Marcar como dada", icon: <Check size={14} />, onSelect: () => act(() => organizeLessons([d.id], { taught: !d.taughtAt }), d.taughtAt ? "Voltou para a agenda." : "Aula dada.") },
    { label: "Pôr no calendário", icon: <CalendarPlus size={14} />, disabled: !d.scheduledOn, hint: d.scheduledOn ? undefined : "sem data", onSelect: () => toCalendar(d) },
    { label: d.kind === "aula" ? "Ligar a um plano" : "Ligar a uma aula", icon: <Link2 size={14} />, onSelect: () => setPairing(d) },
    ...(d.slug
      ? ([
          "divider",
          { label: "Copiar link", icon: <Copy size={14} />, onSelect: () => void copy(d.slug!) },
          { label: "Abrir como aluno", onSelect: () => window.open(link(d.slug!), "_blank", "noopener") },
          { label: "Publicar mudanças", icon: <Send size={14} />, disabled: !d.changed, onSelect: () => askPublish(d) },
          { label: "Tirar do ar", icon: <EyeOff size={14} />, danger: true, onSelect: () => act(() => unpublishLesson(d.id), "Fora do ar. O link antigo parou de abrir.") },
        ] as ToolMenuItem[])
      : ([
          "divider",
          { label: d.kind === "aula" ? "Transformar em plano" : "Transformar em aula", icon: <Repeat2 size={14} />, onSelect: () => act(() => changeTeachingKind(d.id, d.kind === "aula" ? "plano" : "aula"), d.kind === "aula" ? "Agora é um plano." : "Agora é uma aula.") },
          { label: "Tirar de Ensino", onSelect: () => act(() => unmarkTeachingDoc(d.id), "Saiu daqui. A página continua nos Documentos.") },
        ] as ToolMenuItem[])),
  ];

  const row = (d: TeachingDoc) => {
    const pair = d.pairId ? byId.get(d.pairId) : undefined;
    const day = d.scheduledOn && (dayText(d.scheduledOn, today) ?? formatDay(d.scheduledOn, { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, ""));
    return (
      <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-base-300 py-3.5">
        {canPublish && (
          <ToolCheckbox
            aria-label={`Selecionar ${d.title || "Sem título"}`}
            checked={picked.has(d.id)}
            onChange={(e) => {
              const next = new Set(picked);
              if (e.target.checked) next.add(d.id);
              else next.delete(d.id);
              setPicked(next);
            }}
          />
        )}
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-base-content/10" title={d.kind === "aula" ? "Aula, para os alunos" : "Plano, só seu"}>
          {d.kind === "aula" ? <Presentation className="size-5" aria-label="Aula" /> : <NotebookText className="size-5" aria-label="Plano" />}
        </span>
        <span className="min-w-0 flex-1 basis-52">
          <Link href={`/dashboard/documents/${d.id}`} className="font-bold [overflow-wrap:anywhere] hover:underline">
            {d.title || "Sem título"}
          </Link>
          <span className="block text-sm text-base-content/80">
            {[day && !d.taughtAt && day, d.className, d.subject, d.minutes && `${d.minutes} min`, d.trailId && `trilha ${trailName.get(d.trailId) ?? ""}`].filter(Boolean).join(", ") || (canPublish ? "Sem turma nem data" : "")}
            {pair && (
              <>
                {" "}
                <Link href={`/dashboard/documents/${pair.id}`} className="underline underline-offset-2">
                  {pair.kind === "plano" ? "ver o plano" : "ver a aula"}
                </Link>
              </>
            )}
          </span>
        </span>
        {d.kind === "aula" && <ToolTag tone={d.slug ? (d.changed ? "warning" : "success") : "outline"}>{d.slug ? (d.changed ? "Publicada, com mudanças" : "Publicada") : "Rascunho"}</ToolTag>}
        <span className="flex items-center gap-2">
          {d.kind === "aula" && (
            <Link href={`/apresentar/${d.id}`} className={toolButton({})}>
              <Play /> Dar aula
            </Link>
          )}
          {canPublish && d.kind === "aula" && !d.slug && (
            <ToolButton icon={<Send />} disabled={busy} onClick={() => askPublish(d)}>
              Publicar
            </ToolButton>
          )}
          {canPublish && <ToolMenu label="Mais" title={`Mais ações de ${d.title || "Sem título"}`} align="end" items={menu(d)} />}
        </span>
      </li>
    );
  };

  return (
    <div className="space-y-6">
      {guardDialog}
      <div className={`flex flex-wrap items-center gap-2 rounded-xl ${hint ? "ring-2 ring-primary ring-offset-4 ring-offset-base-100" : ""}`} onFocus={() => setHint(false)}>
        {canPublish && (
          <Link href="/dashboard/ensino/montar" className={toolButton({ variant: "primary", size: "md" })}>
            <LayoutList /> Montar aula
          </Link>
        )}
        <ToolButton size="md" icon={<NotebookText />} disabled={busy} onClick={() => create("plano")}>
          Plano em branco
        </ToolButton>
        <ToolButton size="md" icon={<Presentation />} disabled={busy} onClick={() => create("aula")}>
          Aula em branco
        </ToolButton>
        <ToolButton size="md" icon={<FileUp />} disabled={busy} onClick={() => setImporting(true)}>
          Importar
        </ToolButton>
        {canPublish && (
          <ToolButton size="md" icon={<FileInput />} onClick={() => setAdopting(true)}>
            Trazer dos Documentos
          </ToolButton>
        )}
      </div>

      <ToolTabs
        label="Planos e aulas"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "aulas", label: "Agenda", count: docs.length },
          { value: "trilhas", label: "Trilhas", count: trails.length },
        ]}
      />

      {tab === "trilhas" ? (
        <TrailsPanel key={trails.map((t) => t.id).join()} trails={trails} docs={docs} canEdit={canPublish} onCopy={(slug) => void copy(`trilha/${slug}`)} />
      ) : (
        <>
          {docs.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <ToolInput type="search" icon={<Search />} className="w-full sm:w-64" aria-label="Buscar aula, turma ou tema" placeholder="Buscar aula, turma ou tema" value={filter.query} onChange={(e) => setFilter({ ...filter, query: e.target.value })} />
              <ToolSelect className="w-auto" aria-label="Mostrar" value={filter.show} onChange={(e) => setFilter({ ...filter, show: e.target.value as ShelfFilter["show"] })}>
                <option value="todos">Planos e aulas</option>
                <option value="plano">Só planos</option>
                <option value="aula">Só aulas</option>
                <option value="publicadas">Publicadas</option>
                <option value="por-dar">Ainda não dadas</option>
              </ToolSelect>
              {classes.length > 0 && (
                <ToolSelect className="w-auto" aria-label="Turma" value={filter.className} onChange={(e) => setFilter({ ...filter, className: e.target.value })}>
                  <option value="">Todas as turmas</option>
                  {classes.map((c) => <option key={c}>{c}</option>)}
                </ToolSelect>
              )}
              {subjects.length > 0 && (
                <ToolSelect className="w-auto" aria-label="Tema" value={filter.subject} onChange={(e) => setFilter({ ...filter, subject: e.target.value })}>
                  <option value="">Todos os temas</option>
                  {subjects.map((c) => <option key={c}>{c}</option>)}
                </ToolSelect>
              )}
              {filtering && <ToolButton variant="ghost" onClick={() => setFilter(NO_FILTER)}>Limpar</ToolButton>}
            </div>
          )}
          {chosen.length > 0 && (
            <div role="region" aria-label="Itens selecionados" className="sticky bottom-4 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-base-content bg-base-100 p-3 max-sm:bottom-20">
              <strong className="mr-2 text-sm">{chosen.length === 1 ? "1 selecionado" : `${chosen.length} selecionados`}</strong>
              <ToolButton icon={<FolderInput />} onClick={() => setOrganizing(chosen)}>Turma, data e trilha</ToolButton>
              <ToolButton icon={<Check />} disabled={busy} onClick={() => { act(() => organizeLessons(chosen.map((d) => d.id), { taught: true }), "Marcadas como dadas."); setPicked(new Set()); }}>Marcar como dadas</ToolButton>
              <ToolButton variant="ghost" onClick={() => setPicked(new Set())}>Desmarcar</ToolButton>
            </div>
          )}
          {!docs.length ? (
            <ToolEmpty icon={<Route />} title="Nenhuma aula ainda" description="Monte a primeira a partir de uma aula pronta. Leva alguns minutos, e dá para mudar tudo depois." />
          ) : !shown.length ? (
            <ToolEmpty icon={<Search />} title="Nada com esse filtro" />
          ) : (
            groups.map((g) => (
              <section key={g.id} aria-labelledby={`grupo-${g.id}`}>
                <h2 id={`grupo-${g.id}`} className="border-b-2 border-base-content pb-1.5 text-lg font-black tracking-tight">
                  {g.title} <span className="text-base font-normal tabular-nums text-base-content/80">{g.docs.length}</span>
                </h2>
                <ul>{g.docs.map(row)}</ul>
              </section>
            ))
          )}
        </>
      )}

      {importing && <ImportDialog open what="activities" busy={busy} onClose={() => setImporting(false)} onImport={importAll} />}
      {adopting && <AdoptDialog onClose={() => setAdopting(false)} />}
      {organizing && (
        <OrganizeDialog
          docs={organizing}
          trails={trails}
          classes={classes}
          subjects={subjects}
          onClose={() => {
            setOrganizing(null);
            setPicked(new Set());
          }}
        />
      )}
      {pairing && <PairDialog doc={pairing} docs={docs} onClose={() => setPairing(null)} />}
      {publishing && <PublishDialog check={publishing.check} busy={busy} onClose={() => setPublishing(null)} onPublish={(withExams) => publish(publishing.doc, withExams)} />}
    </div>
  );
}
