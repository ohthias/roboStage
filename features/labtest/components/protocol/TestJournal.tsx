"use client";

// Aba "Versões" da página do teste: versões do experimento (o que mudou e
// por quê), evidências ligadas a elas e conclusões da equipe. Vale para
// qualquer teste do LabTest, inclusive os antigos.

import { useEffect, useState } from "react";
import { ExternalLink, GitBranch, Lightbulb, Link2, Loader2, Paperclip, Plus, Trash2 } from "lucide-react";
import { IconButton, InlineAlert, Panel, ToolBadge, ToolButton } from "@/components/stage/tool/Tool";
import { useToast } from "@/components/providers/ToastContext";
import { unwrapAction } from "@/lib/action-result";
import {
  createTestConclusion,
  createTestVersion,
  deleteTestConclusion,
  getTestJournal,
} from "@/features/labtest/actions/versions";
import {
  CONCLUSION_KINDS,
  isSafeUrl,
  type ConclusionKind,
  type TestConclusionDTO,
  type TestVersionDTO,
} from "@/features/labtest/lib/versions";
import { fmtDate } from "@/features/labtest/components/shared";

const KIND_TONE: Record<ConclusionKind, "info" | "success" | "accent"> = {
  descoberta: "info",
  decisao: "success",
  proximo_passo: "accent",
};

export function useTestJournal(testId: string) {
  const [versions, setVersions] = useState<TestVersionDTO[]>([]);
  const [conclusions, setConclusions] = useState<TestConclusionDTO[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!testId) return;
    let active = true;
    getTestJournal(testId)
      .then((data) => {
        if (!active) return;
        setVersions(data.versions);
        setConclusions(data.conclusions);
      })
      .catch((err) => active && setError(err instanceof Error ? err.message : "Não foi possível carregar as versões."))
      .finally(() => active && setLoaded(true));
    return () => {
      active = false;
    };
  }, [testId]);
  return { versions, setVersions, conclusions, setConclusions, loaded, error };
}

function VersionForm({ testId, onCreated }: { testId: string; onCreated: (v: TestVersionDTO) => void }) {
  const { addToast } = useToast();
  const [name, setName] = useState("");
  const [hypothesis, setHypothesis] = useState("");
  const [description, setDescription] = useState("");
  const [changes, setChanges] = useState("");
  const [refs, setRefs] = useState<{ label: string; url: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (refs.some((r) => r.url && !isSafeUrl(r.url))) {
      setError("Use links completos (https://…) nas evidências.");
      return;
    }
    setSaving(true);
    try {
      const created = unwrapAction(
        await createTestVersion(testId, {
          name,
          hypothesis,
          description,
          changes: changes.split("\n"),
          references: refs,
        }),
      );
      onCreated(created);
      addToast(`Versão ${created.number} registrada. As próximas execuções ficam ligadas a ela.`, "success");
      setName("");
      setHypothesis("");
      setDescription("");
      setChanges("");
      setRefs([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar a versão.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-base-content/80">
            Nome <span className="text-error">*</span>
          </span>
          <input className="input input-sm w-full" maxLength={80} required placeholder="Garra com 3 dedos" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-base-content/80">Hipótese</span>
          <input className="input input-sm w-full" maxLength={300} placeholder="Menos falhas na coleta" value={hypothesis} onChange={(e) => setHypothesis(e.target.value)} />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-base-content/80">Alterações (uma por linha)</span>
        <textarea className="textarea textarea-sm w-full" rows={3} placeholder={"Kp 1.2 → 1.4\nRoda dianteira trocada"} value={changes} onChange={(e) => setChanges(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-base-content/80">Descrição</span>
        <textarea className="textarea textarea-sm w-full" rows={2} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-base-content/80">Evidências e referências</span>
        {refs.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[12rem_1fr_auto]">
            <input
              className="input input-sm col-span-2 w-full sm:col-span-1"
              placeholder="Vídeo do teste"
              maxLength={80}
              aria-label={`Nome da evidência ${i + 1}`}
              value={r.label}
              onChange={(e) => setRefs(refs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
            />
            <input
              className="input input-sm w-full"
              placeholder="https://…"
              type="url"
              aria-label={`Link da evidência ${i + 1}`}
              value={r.url}
              onChange={(e) => setRefs(refs.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))}
            />
            <IconButton label={`Remover evidência ${i + 1}`} icon={<Trash2 />} variant="danger" onClick={() => setRefs(refs.filter((_, j) => j !== i))} />
          </div>
        ))}
        <ToolButton size="sm" icon={<Link2 />} className="self-start" disabled={refs.length >= 10} onClick={() => setRefs([...refs, { label: "", url: "" }])}>
          Adicionar link
        </ToolButton>
        <p className="text-[11px] text-base-content/50">
          Vídeos, fotos, projetos do QuickBrick ou documentos já hospedados (Drive, YouTube, Stagebook…).
        </p>
      </div>
      {error && <InlineAlert type="error">{error}</InlineAlert>}
      <ToolButton type="submit" variant="primary" disabled={saving || !name.trim()} icon={saving ? <Loader2 className="animate-spin" /> : <Plus />} className="self-start">
        Registrar versão
      </ToolButton>
    </form>
  );
}

function ConclusionForm({
  testId,
  versions,
  onCreated,
}: {
  testId: string;
  versions: TestVersionDTO[];
  onCreated: (c: TestConclusionDTO) => void;
}) {
  const [kind, setKind] = useState<ConclusionKind>("descoberta");
  const [body, setBody] = useState("");
  const [versionId, setVersionId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
          onCreated(unwrapAction(await createTestConclusion(testId, { kind, body, versionId: versionId || null })));
          setBody("");
        } catch (err) {
          setError(err instanceof Error ? err.message : "Não foi possível salvar.");
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="grid gap-2 sm:grid-cols-2">
        <select aria-label="Tipo" className="select select-sm w-full" value={kind} onChange={(e) => setKind(e.target.value as ConclusionKind)}>
          {CONCLUSION_KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
        <select aria-label="Versão relacionada" className="select select-sm w-full" value={versionId} onChange={(e) => setVersionId(e.target.value)}>
          <option value="">Sem versão específica</option>
          {versions.map((v) => (
            <option key={v.id} value={v.id}>
              v{v.number} · {v.name}
            </option>
          ))}
        </select>
      </div>
      <textarea
        aria-label="Conclusão"
        className="textarea textarea-sm w-full"
        rows={2}
        maxLength={1000}
        placeholder="O rolete reduziu as falhas de coleta; manter para o regional."
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      {error && <InlineAlert type="error">{error}</InlineAlert>}
      <ToolButton type="submit" size="sm" variant="primary" icon={<Plus />} disabled={saving || !body.trim()} className="self-start">
        Registrar
      </ToolButton>
    </form>
  );
}

export default function TestJournal({
  testId,
  journal,
  locked,
}: {
  testId: string;
  journal: ReturnType<typeof useTestJournal>;
  locked: boolean;
}) {
  const { versions, setVersions, conclusions, setConclusions, loaded, error } = journal;
  const evidence = versions.flatMap((v) => v.references.map((r) => ({ ...r, version: v })));

  if (!loaded) {
    return <div className="h-40 animate-pulse rounded-lg bg-base-300/50" aria-busy="true" aria-label="Carregando versões" />;
  }
  if (error) return <InlineAlert type="error">{error}</InlineAlert>;

  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <div className="flex flex-col gap-5">
        <Panel title="Versões do experimento" icon={<GitBranch />}>
          {versions.length === 0 ? (
            <p className="text-sm text-base-content/55">
              Nenhuma versão ainda. Registre uma quando mudar algo no robô ou na estratégia: as execuções seguintes
              ficam ligadas a ela e as anteriores continuam onde estavam.
            </p>
          ) : (
            <ol className="relative flex flex-col gap-4 border-l border-base-300 pl-4">
              {[...versions].reverse().map((v, i) => (
                <li key={v.id} className="relative">
                  <span className={`absolute -left-[1.4rem] top-1 size-3 rounded-full ${i === 0 ? "bg-primary" : "bg-base-300"}`} />
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-mono text-xs text-base-content/50">v{v.number}</span>
                    <span className="font-semibold">{v.name}</span>
                    {i === 0 && <ToolBadge tone="primary">vigente</ToolBadge>}
                    <span className="text-xs text-base-content/50">
                      {fmtDate(v.createdAt)} · {v.attempts} {v.attempts === 1 ? "execução" : "execuções"}
                    </span>
                  </p>
                  {v.hypothesis && <p className="mt-1 text-[13px] text-base-content/70">Hipótese: {v.hypothesis}</p>}
                  {v.changes.length > 0 && (
                    <ul className="mt-1 list-disc pl-5 text-[13px] text-base-content/70">
                      {v.changes.map((c, j) => (
                        <li key={j}>{c}</li>
                      ))}
                    </ul>
                  )}
                  {v.description && <p className="mt-1 whitespace-pre-wrap text-[13px] text-base-content/60">{v.description}</p>}
                </li>
              ))}
            </ol>
          )}
        </Panel>

        {!locked && (
          <Panel title="Nova versão" icon={<Plus />} collapsible defaultOpen={versions.length === 0}>
            <VersionForm testId={testId} onCreated={(v) => setVersions([...versions, v])} />
          </Panel>
        )}
      </div>

      <div className="flex flex-col gap-5">
        <Panel title="Conclusões" icon={<Lightbulb />}>
          {conclusions.length === 0 ? (
            <p className="mb-3 text-sm text-base-content/55">Registre descobertas, decisões e próximos passos.</p>
          ) : (
            <ul className="mb-4 flex flex-col gap-2">
              {conclusions.map((c) => {
                const version = versions.find((v) => v.id === c.versionId);
                return (
                  <li key={c.id} className="flex items-start gap-2 rounded-md border border-base-300 p-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="mb-1 flex flex-wrap items-center gap-1.5">
                        <ToolBadge tone={KIND_TONE[c.kind]}>{CONCLUSION_KINDS.find((k) => k.value === c.kind)?.label}</ToolBadge>
                        {version && <ToolBadge>v{version.number}</ToolBadge>}
                        <span className="text-[11px] text-base-content/45">{fmtDate(c.createdAt)}</span>
                      </p>
                      <p className="whitespace-pre-wrap text-[13px]">{c.body}</p>
                    </div>
                    <IconButton
                      size="xs"
                      label="Excluir conclusão"
                      icon={<Trash2 />}
                      variant="danger"
                      onClick={async () => {
                        try {
                          unwrapAction(await deleteTestConclusion(testId, c.id));
                          setConclusions(conclusions.filter((x) => x.id !== c.id));
                        } catch {
                          /* mantém na lista se falhar */
                        }
                      }}
                    />
                  </li>
                );
              })}
            </ul>
          )}
          <ConclusionForm testId={testId} versions={versions} onCreated={(c) => setConclusions([c, ...conclusions])} />
        </Panel>

        <Panel title="Evidências" icon={<Paperclip />}>
          {evidence.length === 0 ? (
            <p className="text-sm text-base-content/55">Os links anexados às versões aparecem aqui.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {evidence.map((e, i) => (
                <li key={i} className="flex items-center gap-2 text-[13px]">
                  <ToolBadge>v{e.version.number}</ToolBadge>
                  <a href={e.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-w-0 items-center gap-1 text-primary hover:underline">
                    <span className="truncate">{e.label}</span>
                    <ExternalLink className="size-3 shrink-0" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
