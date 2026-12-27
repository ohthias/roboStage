"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { InlineAlert, ToolButton } from "@robostage/stageui";
import { getNectaChange, resolveNectaChange } from "../actions";
import { NewTabNote, textLink } from "@/components/kit/TextLink";

/** No compromisso que veio do NECTA: link para a publicação e, se mudou lá, a escolha de atualizar. */
export default function NectaChange({ eventId, onDone }: { eventId: string; onDone: () => void }) {
  const [info, setInfo] = useState<{ slug: string; changes: string[]; canUpdate: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useTransition();
  const router = useRouter();
  useEffect(() => {
    let alive = true;
    getNectaChange(eventId).then(
      (r) => alive && r.ok && setInfo(r.data),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [eventId]);
  if (!info) return null;
  const decide = (accept: boolean) =>
    run(async () => {
      const r = await resolveNectaChange(eventId, accept).catch(() => null);
      if (!r?.ok) return setError(r?.error ?? "Sem conexão. Tente de novo.");
      router.refresh();
      onDone();
    });
  const link = (
    <Link href={`/news/${encodeURIComponent(info.slug)}`} target="_blank" className={textLink()}>
      Ver publicação no NECTA
    <NewTabNote /></Link>
  );
  if (!info.changes.length) return <p className="text-sm">{link}</p>;
  return (
    <InlineAlert type="warning" title="Este evento mudou">
      <ul className="list-disc pl-4">
        {info.changes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      {error && <p role="alert">{error}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {info.canUpdate && (
          <ToolButton type="button" variant="primary" disabled={busy} onClick={() => decide(true)}>
            Atualizar compromisso
          </ToolButton>
        )}
        <ToolButton type="button" disabled={busy} onClick={() => decide(false)}>
          Manter como está
        </ToolButton>
        {link}
      </div>
    </InlineAlert>
  );
}
