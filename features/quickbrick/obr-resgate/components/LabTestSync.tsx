"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ExternalLink, FlaskConical, Link2, Link2Off, RefreshCw, TriangleAlert } from "lucide-react";
import {
  IconButton,
  ToolBadge,
  ToolButton,
  ToolDialog,
  ToolEmpty,
  ToolSelect,
  useToolConfirm,
} from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import { listObrLabTests, syncObrLabTests } from "@/features/quickbrick/obr-resgate/actions";
import { CHALLENGES } from "@/features/quickbrick/obr-resgate/lib/challenges";
import {
  KIND_META,
  MAX_LINKS,
  labTestHref,
  linkFromPayload,
  type CustomMapping,
  type LabTestKind,
  type LabTestLink,
  type LabTestSummary,
  type SyncPayload,
} from "@/features/quickbrick/obr-resgate/lib/labtest-sync";
import { toolButton } from "@/components/kit";

/** Para que diagrama a sincronização é (muda textos e o que pode ser vinculado). */
export type SyncTarget = "falhas" | "desafios";

const fmtTime = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    : "nunca";

const MODE_GROUPS: { mode: string; kinds: LabTestKind[] }[] = [
  { mode: "Competitivo", kinds: ["rodada", "protocolo"] },
  { mode: "CalibraBot", kinds: ["calibrabot"] },
  { mode: "Personalizado", kinds: ["personalizado"] },
];

/**
 * Barra "LabTest" dos diagramas da OBR Resgate: testes vinculados, botão de
 * sincronizar e o diálogo para vincular testes do Competitivo, do CalibraBot
 * e do Personalizado. Sincroniza sozinha ao abrir o diagrama.
 */
export function LabTestSync({
  target,
  links,
  onSynced,
  onUnlink,
}: {
  target: SyncTarget;
  links: LabTestLink[];
  /** `links` = lista completa de vínculos depois da sincronização */
  onSynced: (payloads: SyncPayload[], links: LabTestLink[]) => void;
  onUnlink: (testId: string) => void;
}) {
  const { addToast } = useToast();
  const { confirm, dialog } = useToolConfirm();
  const [syncing, setSyncing] = useState(false);
  const [open, setOpen] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const [notes, setNotes] = useState<{ name: string; text: string }[]>([]);
  // A sincronização é assíncrona: lê os vínculos e o callback da renderização mais recente.
  const linksRef = useRef(links);
  const onSyncedRef = useRef(onSynced);
  useEffect(() => {
    linksRef.current = links;
    onSyncedRef.current = onSynced;
  });

  /** Sincroniza `list` (vínculos novos entram no fim). */
  const run = async (list: LabTestLink[], opts: { quiet?: boolean } = {}) => {
    if (!list.length) return;
    setSyncing(true);
    const res = await syncObrLabTests(list.map((l) => ({ testId: l.testId, mapping: l.mapping ?? null })));
    setSyncing(false);
    if (!res.ok) {
      if (!opts.quiet) addToast(res.error, "error");
      return;
    }
    const { payloads, missing: gone } = res.data;
    const byId = new Map(payloads.map((p) => [p.testId, p]));
    const current = linksRef.current;
    const merged = [
      ...current.map((l) => {
        const p = byId.get(l.testId);
        const req = list.find((x) => x.testId === l.testId);
        return p ? linkFromPayload(p, req?.mapping ?? l.mapping) : l;
      }),
      ...list
        .filter((l) => !current.some((c) => c.testId === l.testId))
        .flatMap((l) => {
          const p = byId.get(l.testId);
          return p ? [linkFromPayload(p, l.mapping)] : [];
        }),
    ];
    setMissing(gone);
    setNotes(payloads.flatMap((p) => p.notes.map((text) => ({ name: p.name, text }))));
    onSyncedRef.current(payloads, merged);
    if (!opts.quiet) {
      const n = payloads.reduce((s, p) => s + p.executions, 0);
      addToast(`LabTest sincronizado: ${payloads.length} ${payloads.length === 1 ? "teste" : "testes"}, ${n} execuções.`, "success");
    }
  };

  // Ao abrir o diagrama, atualiza os vínculos em silêncio (uma vez).
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    if (linksRef.current.length) void run(linksRef.current, { quiet: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const unlink = async (l: LabTestLink) => {
    const ok = await confirm({
      title: `Desvincular “${l.name}”?`,
      message:
        target === "falhas"
          ? "As falhas que vieram deste teste saem do mapa. Nada muda no LabTest."
          : "As tentativas que vieram deste teste saem da tabela. Nada muda no LabTest.",
      confirmLabel: "Desvincular",
      intent: "danger",
    });
    if (!ok) return;
    setMissing((m) => m.filter((id) => id !== l.testId));
    onUnlink(l.testId);
  };

  const lastSync = links.reduce<string | null>((a, l) => (l.syncedAt && (!a || l.syncedAt > a) ? l.syncedAt : a), null);

  return (
    <div className="rounded-lg border border-base-300 bg-base-100 px-3 py-2">
      {dialog}
      {open && (
        <LinkDialog
          target={target}
          links={links}
          onClose={() => setOpen(false)}
          onLink={(link) => void run([link])}
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          <FlaskConical className="size-4 text-primary" /> LabTest
        </span>
        {links.length === 0 ? (
          <span className="text-xs text-base-content/55">
            {target === "falhas"
              ? "Traga as falhas das rodadas, do CalibraBot e dos testes personalizados."
              : "Some as tentativas do Competitivo, do CalibraBot e dos testes personalizados."}
          </span>
        ) : (
          links.map((l) => (
            <span
              key={l.testId}
              className={`inline-flex max-w-72 items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs ${
                missing.includes(l.testId) ? "border-warning/60 bg-warning/10" : "border-base-300 bg-base-200/50"
              }`}
              title={`${KIND_META[l.kind].mode} · ${l.detail} · ${l.executions} execuções · sincronizado ${fmtTime(l.syncedAt)}`}
            >
              {missing.includes(l.testId) && <TriangleAlert className="size-3 text-warning" />}
              <span className="font-semibold text-base-content/50">{KIND_META[l.kind].mode}</span>
              <Link href={labTestHref(l.testId)} className="truncate hover:text-primary hover:underline">
                {l.name}
              </Link>
              <span className="tabular-nums text-base-content/50">{l.executions}×</span>
              <button
                type="button"
                aria-label={`Desvincular ${l.name}`}
                className="text-base-content/40 hover:text-error"
                onClick={() => void unlink(l)}
              >
                <Link2Off className="size-3" />
              </button>
            </span>
          ))
        )}
        <span className="flex-1" />
        {links.length > 0 && <span className="text-[11px] text-base-content/45">Sincronizado {fmtTime(lastSync)}</span>}
        <ToolButton size="xs" icon={<Link2 />} onClick={() => setOpen(true)} disabled={links.length >= MAX_LINKS}>
          Vincular testes
        </ToolButton>
        {links.length > 0 && (
          <IconButton
            size="xs"
            label="Sincronizar com o LabTest"
            icon={<RefreshCw className={syncing ? "animate-spin" : ""} />}
            onClick={() => void run(links)}
            disabled={syncing}
          />
        )}
      </div>
      {(missing.length > 0 || notes.length > 0) && (
        <ul className="mt-1.5 space-y-0.5 text-[11px] text-base-content/60">
          {missing.length > 0 && (
            <li className="text-warning">
              {missing.length} {missing.length === 1 ? "teste vinculado não foi encontrado" : "testes vinculados não foram encontrados"} (apagado ou de
              outro espaço). Os dados já sincronizados continuam até você desvincular.
            </li>
          )}
          {notes.map((n, i) => (
            <li key={i}>
              <b>{n.name}:</b> {n.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Diálogo de vínculo
// ---------------------------------------------------------------------------

function LinkDialog({
  target,
  links,
  onClose,
  onLink,
}: {
  target: SyncTarget;
  links: LabTestLink[];
  onClose: () => void;
  onLink: (link: LabTestLink) => void;
}) {
  const [list, setList] = useState<LabTestSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mapping, setMapping] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listObrLabTests().then((res) => {
      if (cancelled) return;
      if (res.ok) setList(res.data);
      else setError(res.error);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const linked = useMemo(() => new Set(links.map((l) => l.testId)), [links]);
  const full = links.length >= MAX_LINKS;

  const linkOf = (t: LabTestSummary, m: CustomMapping | null = null): LabTestLink => ({
    testId: t.id,
    name: t.name,
    kind: t.kind,
    detail: t.detail,
    mapping: m,
    syncedAt: null,
    executions: t.executions,
  });

  return (
    <ToolDialog
      open
      onClose={onClose}
      title="Vincular testes do LabTest"
      description={`Testes da OBR Resgate deste espaço (e os Personalizados). O caderno só lê o LabTest; a sincronização troca apenas o que veio de cada teste. Até ${MAX_LINKS} testes.`}
      size="lg"
    >
      <div className="space-y-5 pb-2">
        {error && <p className="text-sm text-error">{error}</p>}
        {!error && list === null && <p className="text-sm text-base-content/55">Carregando testes do LabTest…</p>}
        {list && list.length === 0 && (
          <ToolEmpty
            icon={<FlaskConical />}
            title="Nenhum teste da OBR Resgate"
            description="Crie no LabTest um Percurso completo (Competitivo), um teste da biblioteca OBR Resgate (CalibraBot) ou um teste Personalizado."
            action={
              <Link href="/dashboard/labtest/new" className={toolButton({ variant: "primary" })}>
                Abrir o LabTest
              </Link>
            }
          />
        )}
        {list &&
          list.length > 0 &&
          MODE_GROUPS.map((g) => {
            const items = list.filter((t) => g.kinds.includes(t.kind));
            return (
              <section key={g.mode}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-base-content/55">
                  {g.mode} <span className="font-normal normal-case tracking-normal">· {KIND_META[g.kinds[0]].feeds}</span>
                </h3>
                {items.length === 0 ? (
                  <p className="text-sm text-base-content/45">Nenhum teste.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {items.map((t) => {
                      const isLinked = linked.has(t.id);
                      const blocked = target === "desafios" && t.noChallenge;
                      return (
                        <li key={t.id} className="rounded-lg border border-base-300">
                          <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-semibold">{t.name}</span>
                              <span className="text-xs text-base-content/55">
                                {t.detail} · {t.executions} {t.executions === 1 ? "execução" : "execuções"}
                                {blocked && " · sem desafio na tabela"}
                              </span>
                            </span>
                            <Link
                              href={labTestHref(t.id)}
                              target="_blank"
                              className="text-base-content/40 hover:text-primary"
                              aria-label={`Abrir ${t.name} no LabTest`}
                            >
                              <ExternalLink className="size-3.5" />
                            </Link>
                            {isLinked ? (
                              <ToolBadge tone="success">Vinculado</ToolBadge>
                            ) : t.kind === "personalizado" ? (
                              <ToolButton size="xs" disabled={full} onClick={() => setMapping(mapping === t.id ? null : t.id)}>
                                {mapping === t.id ? "Cancelar" : "Escolher campos"}
                              </ToolButton>
                            ) : (
                              <ToolButton
                                size="xs"
                                variant="primary"
                                disabled={full || blocked}
                                onClick={() => {
                                  onLink(linkOf(t));
                                  onClose();
                                }}
                              >
                                Vincular
                              </ToolButton>
                            )}
                          </div>
                          {mapping === t.id && (
                            <MappingForm
                              fields={t.fields ?? []}
                              onConfirm={(m) => {
                                onLink(linkOf(t, m));
                                onClose();
                              }}
                            />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
      </div>
    </ToolDialog>
  );
}

/** Personalizado: qual desafio o teste mede e como ler as execuções. */
function MappingForm({ fields, onConfirm }: { fields: LabTestSummary["fields"] & object; onConfirm: (m: CustomMapping) => void }) {
  const bools = fields.filter((f) => f.type === "boolean");
  const nums = fields.filter((f) => f.type === "number");
  const [challenge, setChallenge] = useState(CHALLENGES[0].id);
  const [read, setRead] = useState<"boolean" | "counts">(bools.length ? "boolean" : "counts");
  const [field, setField] = useState(bools[0]?.key ?? "");
  const [attemptsField, setAttempts] = useState(nums[0]?.key ?? "");
  const [successesField, setSuccesses] = useState(nums[1]?.key ?? nums[0]?.key ?? "");

  const valid = read === "boolean" ? Boolean(field) : Boolean(attemptsField && successesField && attemptsField !== successesField);
  const selectCls = "h-8 w-full text-xs";

  return (
    <div className="grid gap-2 border-t border-base-300 bg-base-200/40 px-3 py-3 text-xs sm:grid-cols-2">
      <label className="space-y-1">
        <span className="font-semibold">Desafio medido</span>
        <ToolSelect className={selectCls} value={challenge} onChange={(e) => setChallenge(e.target.value)}>
          {CHALLENGES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </ToolSelect>
      </label>
      <label className="space-y-1">
        <span className="font-semibold">Como ler cada execução</span>
        <ToolSelect className={selectCls} value={read} onChange={(e) => setRead(e.target.value as "boolean" | "counts")}>
          <option value="boolean" disabled={!bools.length}>
            Um campo sim/não = acertou
          </option>
          <option value="counts" disabled={nums.length < 2}>
            Campos de tentativas e acertos
          </option>
        </ToolSelect>
      </label>
      {read === "boolean" ? (
        <label className="space-y-1 sm:col-span-2">
          <span className="font-semibold">Campo sim/não</span>
          <ToolSelect className={selectCls} value={field} onChange={(e) => setField(e.target.value)}>
            {bools.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </ToolSelect>
        </label>
      ) : (
        <>
          <label className="space-y-1">
            <span className="font-semibold">Tentativas</span>
            <ToolSelect className={selectCls} value={attemptsField} onChange={(e) => setAttempts(e.target.value)}>
              {nums.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </ToolSelect>
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Acertos</span>
            <ToolSelect className={selectCls} value={successesField} onChange={(e) => setSuccesses(e.target.value)}>
              {nums.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </ToolSelect>
          </label>
        </>
      )}
      {!bools.length && nums.length < 2 ? (
        <p className="text-warning sm:col-span-2">
          Este teste não tem um campo sim/não nem dois campos numéricos. Adicione um deles no LabTest para sincronizar.
        </p>
      ) : (
        <div className="flex justify-end sm:col-span-2">
          <ToolButton
            size="xs"
            variant="primary"
            disabled={!valid}
            onClick={() =>
              onConfirm(
                read === "boolean"
                  ? { challenge, read, field }
                  : { challenge, read, attemptsField, successesField },
              )
            }
          >
            Vincular e sincronizar
          </ToolButton>
        </div>
      )}
    </div>
  );
}
