"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarCheck, CalendarPlus, Download } from "lucide-react";
import { ToolButton, ToolDialog } from "@robostage/stageui";
import { ToolRadio, ToolSpinner, toolButton } from "@/components/kit";
import { addNectaEvent, listCalendarSpaces } from "../actions";

/** "Adicionar ao meu calendário" (com login) e arquivo .ics (sem login). */
export default function AddToCalendar({ slug, title, canceled = false }: { slug: string; title: string; canceled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [teams, setTeams] = useState<{ id: string; name: string }[] | "login" | null>(null);
  const [where, setWhere] = useState("");
  const [result, setResult] = useState<{ added: boolean; month: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useTransition();
  const path = usePathname();

  const start = () => {
    setOpen(true);
    setResult(null);
    setError(null);
    if (teams !== null && teams !== "login") return;
    run(async () => {
      const r = await listCalendarSpaces().catch(() => null);
      if (!r) setError("Sem conexão. Tente de novo.");
      else setTeams(r.ok ? r.data : "login");
    });
  };
  const add = () =>
    run(async () => {
      const r = await addNectaEvent(slug, where || null).catch(() => null);
      if (r?.ok) setResult(r.data);
      else setError(r?.error ?? "Sem conexão. Tente de novo.");
    });

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {!canceled && (
          <ToolButton icon={<CalendarPlus />} onClick={start}>
            Adicionar ao meu calendário
          </ToolButton>
        )}
        <a href={`/eventos/ics/${encodeURIComponent(slug)}`} download className={toolButton({ variant: "ghost" })} aria-label={`Baixar ${title} em .ics`}>
          <Download size={16} aria-hidden /> .ics
        </a>
      </div>
      <ToolDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Adicionar ao calendário"
        description={title}
        size="sm"
        footer={
          result ? (
            <Link href={`/dashboard/calendar?month=${result.month}`} className={toolButton({ variant: "primary" })}>
              Abrir calendário
            </Link>
          ) : teams === "login" ? (
            <Link href={`/sign-in?redirect_url=${encodeURIComponent(path)}`} className={toolButton({ variant: "primary" })}>
              Entrar
            </Link>
          ) : Array.isArray(teams) ? (
            <ToolButton variant="primary" disabled={busy} onClick={add}>
              Adicionar
            </ToolButton>
          ) : undefined
        }
      >
        {error && (
          <p role="alert" className="mb-3 text-sm text-error">
            {error}
          </p>
        )}
        {result ? (
          <p role="status" className="flex items-start gap-2 text-sm">
            <CalendarCheck size={18} aria-hidden className="mt-0.5 shrink-0 text-success" />
            {result.added ? "Pronto. Se a data ou o local mudar, avisamos você antes de mexer no compromisso." : "Este evento já estava neste calendário. Nada foi duplicado."}
          </p>
        ) : teams === "login" ? (
          <p className="text-sm">Entre na sua conta para guardar o evento e receber aviso se a data mudar. Sem conta, use o arquivo .ics no calendário do celular.</p>
        ) : Array.isArray(teams) ? (
          <fieldset className="space-y-1">
            <legend className="mb-2 text-sm font-semibold">Em qual calendário?</legend>
            {[{ id: "", name: "Meu espaço pessoal" }, ...teams].map((t) => (
              <label key={t.id} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-base-200">
                <ToolRadio name="space" checked={where === t.id} onChange={() => setWhere(t.id)} />
                <span className="text-sm">{t.name}</span>
              </label>
            ))}
          </fieldset>
        ) : (
          !error && <ToolSpinner size="md" aria-label="Carregando seus calendários" />
        )}
      </ToolDialog>
    </>
  );
}
