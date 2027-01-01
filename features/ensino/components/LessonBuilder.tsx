"use client";

import { useEffect, useId, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Copy, GripVertical, Plus, Trash2 } from "lucide-react";
import { IconButton, ToolButton, ToolInput, ToolScope } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { useToolConfirm } from "@robostage/stageui";
import { ToolSelectBox, ToolSpinner, ToolTextarea, toolButton } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { SIMULATOR_CHALLENGES } from "@/features/leagues/obr/simulador/lib/challenges";
import { createFromDraft } from "../lib/create-pages";
import type { Trail } from "../lib/lessons.server";
import { draftIssues, fitTo, materialsOf, MAX_MOMENTS, MOMENT_KINDS, MOMENTS, readDraft, READY_LESSONS, totalMinutes, type LessonDraft, type Moment, type MomentKind } from "../lib/moments";
import { SHEET_MARKS } from "../lib/sheet";
import { THEMES, type Theme } from "../lib/slides";
import { MomentSlides, ThemeSample } from "./MomentSlides";
import { Labeled } from "./ui";

const KEY = "robostage:montar-aula:v1";
const uid = () => Math.random().toString(36).slice(2, 10);
/** Prática é cheia; o que é só ouvir é claro. A cor diz quem trabalha, e o nome vai junto. */
const TONE: Record<MomentKind, string> = {
  abertura: "bg-accent text-accent-content",
  explicacao: "bg-base-content/25 text-base-content",
  pratica: "bg-secondary text-secondary-content",
  jogo: "bg-primary text-primary-content",
  conversa: "bg-base-content/70 text-base-100",
  fechamento: "bg-base-content text-base-100",
};

function stored(): LessonDraft {
  try {
    return readDraft(JSON.parse(window.localStorage.getItem(KEY) ?? "null"));
  } catch {
    return readDraft(null);
  }
}

/** Montar aula: momentos em sequência, dentro do tempo. No fim viram um plano e uma aula do Engrena. */
export default function LessonBuilder({ trails, classes, subjects }: { trails: Trail[]; classes: string[]; subjects: string[] }) {
  const ids = useId();
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const [busy, run] = useTransition();
  const [d, setD] = useState<LessonDraft>(() => readDraft(null));
  const [ready, setReady] = useState(false);
  const [minutes, setMinutes] = useState(50);
  const [trail, setTrail] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const [made, setMade] = useState<{ plan: string; lesson: string } | null>(null);

  // O rascunho mora no navegador: o servidor não o conhece.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setD(stored());
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(d));
    } catch {
      /* sem armazenamento: vale até fechar */
    }
  }, [d, ready]);

  const put = (change: Partial<LessonDraft>) => setD((c) => ({ ...c, ...change }));
  const total = totalMinutes(d.moments);
  const issues = useMemo(() => draftIssues(d, minutes), [d, minutes]);
  const materials = materialsOf(d.moments);
  const full = d.moments.length >= MAX_MOMENTS;
  const patch = (id: string, change: Partial<Moment>) => put({ moments: d.moments.map((x) => (x.id === id ? { ...x, ...change } : x)) });
  const add = (m: Moment) => {
    const id = uid();
    put({ moments: [...d.moments, { ...m, id }] });
    setMade(null);
  };
  const place = (id: string, to: number) => {
    const from = d.moments.findIndex((x) => x.id === id);
    if (from < 0 || to < 0 || to >= d.moments.length || from === to) return;
    const list = [...d.moments];
    list.splice(to, 0, ...list.splice(from, 1));
    put({ moments: list });
  };
  const [level, setLevel] = useState("");
  const themes = useMemo(() => [...new Set(READY_LESSONS.map((l) => l.subject))], []);
  const startFrom = async (id: string) => {
    const l = READY_LESSONS.find((x) => x.id === id);
    if (!l) return;
    if (d.moments.length && !(await confirm({ title: `Usar “${l.title}”?`, message: "Os momentos que estão na montagem saem. A turma e a data ficam.", confirmLabel: "Usar esta aula" }))) return;
    put({ title: l.title, goal: l.goal, subject: l.subject, level: l.level, moments: fitTo(l.moments, minutes).map((x) => ({ ...x, id: uid() })) });
    setMade(null);
  };
  const create = () =>
    run(async () => {
      try {
        setMade(await createFromDraft(d, trail || null));
        put({ moments: [], title: "", goal: "" });
        addToast("Plano e aula criados e ligados.", "success");
      } catch (e) {
        addToast(e instanceof Error ? e.message : "Não foi possível criar.", "error");
      }
    });

  return (
    <ToolScope className="bg-transparent">
      {made && (
        <section role="status" className="mb-8 rounded-xl border border-base-300 bg-base-100 p-5">
          <h2 className="text-lg font-black">Plano e aula prontos</h2>
          <p className="mt-1 text-sm">Confira o texto da aula, publique em Planos e aulas e dê a aula no telão.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link className={toolButton({ variant: "primary", size: "md" })} href={`/apresentar/${made.lesson}`}>Ver no telão</Link>
            <Link className={toolButton({ size: "md" })} href={`/dashboard/documents/${made.lesson}`}>Editar a aula</Link>
            <Link className={toolButton({ size: "md" })} href={`/dashboard/documents/${made.plan}`}>Editar o plano</Link>
          </div>
        </section>
      )}

      <section aria-labelledby={`${ids}-prontas`}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id={`${ids}-prontas`} className="text-lg font-black tracking-tight">Começar de uma aula pronta</h2>
          <ToolSelectBox className="w-48" aria-label="Tema das aulas prontas" value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="">Todos os temas</option>
            {themes.map((t) => <option key={t}>{t}</option>)}
          </ToolSelectBox>
        </div>
        <ul className="mt-3 grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
          {READY_LESSONS.filter((l) => !level || l.subject === level).map((l) => (
            <li key={l.id} className="border-b border-base-300">
              <button type="button" onClick={() => void startFrom(l.id)} className="block w-full py-3 text-left hover:bg-base-content/5">
                <span className="block font-bold">{l.title}</span>
                <span className="block text-sm text-base-content/80">{l.goal}</span>
                <span className="mt-0.5 block text-[13px] text-base-content/80">
                  {l.subject}, {l.level}, {totalMinutes(l.moments)} min
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-10 grid items-start gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-8">
          <section aria-label="Sobre a aula" className="grid gap-3 sm:grid-cols-6">
            <Labeled label="Título" className="sm:col-span-6">
              <ToolInput value={d.title} maxLength={120} placeholder="Como o robô segue a linha" onChange={(e) => put({ title: e.target.value })} />
            </Labeled>
            <Labeled label="Ao final, a turma consegue" className="sm:col-span-6">
              <ToolInput value={d.goal} maxLength={300} placeholder="Explicar como o sensor distingue o preto do branco" onChange={(e) => put({ goal: e.target.value })} />
            </Labeled>
            <Labeled label="Turma" className="sm:col-span-2">
              <ToolInput value={d.className} maxLength={60} list={`${ids}-turmas`} placeholder="7º B" onChange={(e) => put({ className: e.target.value })} />
            </Labeled>
            <Labeled label="Tema" className="sm:col-span-2">
              <ToolInput value={d.subject} maxLength={60} list={`${ids}-temas`} placeholder="Sensores" onChange={(e) => put({ subject: e.target.value })} />
            </Labeled>
            <Labeled label="Data" className="sm:col-span-2">
              <ToolInput type="date" value={d.date} onChange={(e) => put({ date: e.target.value })} />
            </Labeled>
            <datalist id={`${ids}-turmas`}>{classes.map((c) => <option key={c} value={c} />)}</datalist>
            <datalist id={`${ids}-temas`}>{subjects.map((c) => <option key={c} value={c} />)}</datalist>
          </section>

          <section aria-label="Sequência da aula">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <h2 className="text-lg font-black tracking-tight">
                {total} de {minutes} min
              </h2>
              <div className="flex items-end gap-2">
                <Labeled label="Tempo da aula">
                  <ToolSelectBox className="w-28" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
                    {[30, 40, 45, 50, 60, 80, 90, 100, 120, 150, 180].map((n) => (
                      <option key={n} value={n}>{n} min</option>
                    ))}
                  </ToolSelectBox>
                </Labeled>
                <ToolButton disabled={!d.moments.length || total === minutes} onClick={() => put({ moments: fitTo(d.moments, minutes) })}>
                  Ajustar ao tempo
                </ToolButton>
              </div>
            </div>
            <div className="flex h-14 overflow-hidden rounded-md bg-base-300/60" role="img" aria-label={d.moments.map((x) => `${x.title}, ${x.minutes} minutos`).join("; ") || "Aula vazia"}>
              {d.moments.map((x) => (
                <span key={x.id} title={`${x.title}, ${x.minutes} min`} className={cn("grid min-w-0 place-items-center overflow-hidden border-r-2 border-base-100 text-sm font-bold tabular-nums", TONE[x.kind])} style={{ width: `${(x.minutes / Math.max(total, minutes)) * 100}%` }}>
                  {x.minutes}
                </span>
              ))}
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
              {(Object.keys(MOMENT_KINDS) as MomentKind[]).filter((k) => d.moments.some((x) => x.kind === k)).map((k) => (
                <li key={k} className="flex items-center gap-1.5">
                  <span aria-hidden className={cn("size-3 rounded-sm", TONE[k])} /> {MOMENT_KINDS[k]}
                </li>
              ))}
            </ul>

            {d.moments.length ? (
              <ol className="mt-5">
                {d.moments.map((x, i) => (
                  <li
                    key={x.id}
                    onDragOver={(e) => {
                      if (drag && drag !== x.id) {
                        e.preventDefault();
                        place(drag, i);
                      }
                    }}
                    onDrop={(e) => e.preventDefault()}
                    className={cn("border-b border-base-300 py-3", drag === x.id && "opacity-50")}
                  >
                    <div className="flex items-center gap-2">
                      <span draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", x.id); setDrag(x.id); }} onDragEnd={() => setDrag(null)} className="cursor-grab text-base-content/60 max-sm:hidden" aria-hidden>
                        <GripVertical className="size-4" />
                      </span>
                      <button type="button" aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)} className="min-w-0 flex-1 text-left">
                        <span className="block font-bold [overflow-wrap:anywhere]">{x.title || "Sem nome"}</span>
                        <span className="block text-sm text-base-content/80">
                          {MOMENT_KINDS[x.kind]}, {x.minutes} min. {open === x.id ? "Fechar" : "Editar"}
                        </span>
                      </button>
                      <span className="flex shrink-0">
                        <IconButton size="xs" label={`Subir ${x.title}`} icon={<ArrowUp />} disabled={i === 0} onClick={() => place(x.id, i - 1)} />
                        <IconButton size="xs" label={`Descer ${x.title}`} icon={<ArrowDown />} disabled={i === d.moments.length - 1} onClick={() => place(x.id, i + 1)} />
                        <IconButton size="xs" label={`Repetir ${x.title}`} icon={<Copy />} disabled={full} onClick={() => put({ moments: [...d.moments.slice(0, i + 1), { ...x, id: uid() }, ...d.moments.slice(i + 1)] })} />
                        <IconButton size="xs" label={`Tirar ${x.title}`} icon={<Trash2 />} className="hover:text-error" onClick={() => put({ moments: d.moments.filter((y) => y.id !== x.id) })} />
                      </span>
                    </div>
                    {open === x.id && (
                      <div className="mt-3 grid gap-3 sm:grid-cols-6 sm:pl-6">
                        <Labeled label="Nome" className="sm:col-span-3">
                          <ToolInput value={x.title} maxLength={80} onChange={(e) => patch(x.id, { title: e.target.value })} />
                        </Labeled>
                        <Labeled label="Tipo" className="sm:col-span-2">
                          <ToolSelectBox className="w-full" value={x.kind} onChange={(e) => patch(x.id, { kind: e.target.value as MomentKind })}>
                            {Object.entries(MOMENT_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                          </ToolSelectBox>
                        </Labeled>
                        <Labeled label="Minutos">
                          <ToolInput type="number" inputMode="numeric" min={1} max={240} value={x.minutes || ""} onChange={(e) => patch(x.id, { minutes: Math.min(240, Math.max(0, Math.round(Number(e.target.value) || 0))) })} onBlur={() => x.minutes < 1 && patch(x.id, { minutes: 5 })} />
                        </Labeled>
                        <Labeled label="Você faz" className="sm:col-span-3">
                          <ToolTextarea rows={3} maxLength={400} value={x.teacher} onChange={(e) => patch(x.id, { teacher: e.target.value })} />
                        </Labeled>
                        <Labeled label="A turma faz" className="sm:col-span-3">
                          <ToolTextarea rows={3} maxLength={400} value={x.students} onChange={(e) => patch(x.id, { students: e.target.value })} />
                        </Labeled>
                        <Labeled label="O que a turma lê no telão e no celular" hint="Escolha um modelo embaixo ou use as marcas da ajuda." className="sm:col-span-6">
                          <ToolTextarea rows={8} maxLength={2000} value={x.sheet} onChange={(e) => patch(x.id, { sheet: e.target.value })} />
                        </Labeled>
                        <div className="space-y-4 sm:col-span-6">
                          <details className="text-sm">
                            <summary className="w-fit cursor-pointer font-semibold underline underline-offset-4">Marcas que mudam o slide</summary>
                            <dl className="mt-2 grid gap-x-8 gap-y-1 sm:grid-cols-2">
                              {SHEET_MARKS.map(([mark, what]) => (
                                <div key={mark} className="flex gap-3">
                                  <dt className="w-24 shrink-0 font-mono text-[13px]">{mark}</dt>
                                  <dd>{what}</dd>
                                </div>
                              ))}
                            </dl>
                          </details>
                          <MomentSlides title={x.title} sheet={x.sheet} theme={d.theme} onSheet={(sheet) => patch(x.id, { sheet: sheet.slice(0, 2000) })} />
                        </div>
                        <Labeled label="Materiais, separados por vírgula" className="sm:col-span-3">
                          <ToolInput key={x.id} defaultValue={x.materials.join(", ")} maxLength={400} onBlur={(e) => patch(x.id, { materials: e.target.value.split(",").map((m) => m.trim()).filter(Boolean).slice(0, 12) })} />
                        </Labeled>
                        <Labeled label="Desafio no simulador" className="sm:col-span-3">
                          <ToolSelectBox className="w-full" value={x.challenge ?? ""} onChange={(e) => patch(x.id, { challenge: (e.target.value || undefined) as Moment["challenge"] })}>
                            <option value="">Nenhum</option>
                            {SIMULATOR_CHALLENGES.map((c) => <option key={c.id} value={c.id}>{c.label}, {c.level.toLowerCase()}</option>)}
                          </ToolSelectBox>
                        </Labeled>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-5 rounded-lg border border-dashed border-base-content/30 px-4 py-6 text-center text-sm">Escolha uma aula pronta ou some momentos da lista.</p>
            )}
          </section>
        </div>

        <aside className="space-y-6 xl:sticky xl:top-20">
          <section aria-label="Conferir e criar" className="space-y-4 rounded-xl border border-base-300 bg-base-100 p-5">
            <div role="status">
              <h2 className="text-base font-bold">{issues.length ? "Para acertar" : d.moments.length ? "Aula equilibrada" : "Conferência"}</h2>
              {issues.length ? (
                <ul className="mt-2 space-y-2 text-sm">
                  {issues.map((t) => <li key={t} className="border-l-2 border-warning pl-3">{t}</li>)}
                </ul>
              ) : (
                <p className="mt-1 text-sm">{d.moments.length ? "Cabe no tempo, a turma põe a mão na massa e há um fechamento." : "Aparece aqui enquanto você monta."}</p>
              )}
            </div>
            {materials.length > 0 && (
              <div>
                <h2 className="text-base font-bold">Separar antes</h2>
                <ul className="mt-1 list-disc pl-5 text-sm">{materials.map((m) => <li key={m}>{m}</li>)}</ul>
              </div>
            )}
            <div>
              <Labeled label="Visual no telão">
                <ToolSelectBox className="w-full" value={d.theme} onChange={(e) => put({ theme: e.target.value as Theme })}>
                  {(Object.keys(THEMES) as Theme[]).map((t) => <option key={t} value={t}>{THEMES[t].label}</option>)}
                </ToolSelectBox>
              </Labeled>
              <ThemeSample theme={d.theme} title={d.title} className={d.className} />
            </div>
            {trails.length > 0 && (
              <Labeled label="Pôr na trilha">
                <ToolSelectBox className="w-full" value={trail} onChange={(e) => setTrail(e.target.value)}>
                  <option value="">Nenhuma</option>
                  {trails.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </ToolSelectBox>
              </Labeled>
            )}
            <ToolButton variant="primary" size="md" className="w-full" icon={busy ? <ToolSpinner size="xs" /> : <Plus />} disabled={busy || !d.moments.length || !d.title.trim()} onClick={create}>
              {busy ? "Criando…" : "Criar plano e aula"}
            </ToolButton>
            {!d.title.trim() && d.moments.length > 0 && <p className="text-sm">Dê um título para criar.</p>}
          </section>
          <section aria-label="Momentos">
            <h2 className="text-base font-bold">Somar um momento</h2>
            {(Object.keys(MOMENT_KINDS) as MomentKind[]).map((k) => (
              <div key={k} className="mt-3">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                  <span aria-hidden className={cn("size-3 rounded-sm", TONE[k])} /> {MOMENT_KINDS[k]}
                </h3>
                <ul>
                  {MOMENTS.filter((m) => m.kind === k).map((m) => (
                    <li key={m.title}>
                      <button type="button" disabled={full} title={m.students} onClick={() => add(m)} className="flex w-full items-center gap-2 border-b border-base-300 py-2 text-left text-sm enabled:hover:bg-base-content/5 disabled:opacity-50">
                        <Plus className="size-4 shrink-0" aria-hidden />
                        <span className="min-w-0 flex-1">{m.title}</span>
                        <span className="tabular-nums text-base-content/80">{m.minutes} min</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {full && <p className="mt-2 text-sm">Chegou a {MAX_MOMENTS} momentos. Divida em duas aulas.</p>}
          </section>
        </aside>
      </div>
      {dialog}
    </ToolScope>
  );
}
