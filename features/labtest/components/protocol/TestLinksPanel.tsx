"use client";

// Ligações entre o Competitivo e o CalibraBot: teste → falha → estudo →
// correção → comparação antes/depois. Aparece nos dois lados do vínculo.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FlaskConical, Link2, Loader2, Plus, Trophy, Unlink } from "lucide-react";
import { IconButton, Panel, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { kit } from "@robostage/stageui/tool/kit-classes";
import { unwrapAction } from "@/lib/action-result";
import { useToast } from "@/components/providers/ToastContext";
import {
  linkStudyToTest,
  listLinkableStudies,
  listTestLinks,
  unlinkTests,
  type TestLinkDTO,
} from "@/features/labtest/actions/links";
import { calibrabotHref } from "@/features/labtest/lib/calibra-libraries";
import { ToolSelectBox } from "@/components/kit";
import { textLink } from "@/components/kit/TextLink";

export default function TestLinksPanel({
  testId,
  competitive,
  locked,
  library,
}: {
  testId: string;
  competitive: boolean;
  locked: boolean;
  /** Biblioteca do CalibraBot da mesma liga (abre o estudo já nela). */
  library?: string;
}) {
  const { addToast } = useToast();
  const [links, setLinks] = useState<TestLinkDTO[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [studies, setStudies] = useState<{ id: string; name: string; mode: string }[] | null>(null);
  const [studyId, setStudyId] = useState("");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listTestLinks(testId)
      .then(unwrapAction)
      .then(setLinks)
      .catch(() => setLinks([]));
  }, [testId]);
  useEffect(load, [load]);

  const openPicker = () => {
    setPicking(true);
    if (!studies) {
      listLinkableStudies()
        .then(unwrapAction)
        .then(setStudies)
        .catch(() => setStudies([]));
    }
  };

  const link = async () => {
    if (!studyId) return;
    setBusy(true);
    try {
      unwrapAction(await linkStudyToTest({ fromTestId: testId, toTestId: studyId, failure: failure || null }));
      setPicking(false);
      setStudyId("");
      setFailure("");
      load();
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Não foi possível ligar.", "error");
    } finally {
      setBusy(false);
    }
  };

  const unlink = async (id: string) => {
    try {
      unwrapAction(await unlinkTests(id, testId));
      load();
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Não foi possível desligar.", "error");
    }
  };

  // Estudo sem vínculo: nada a mostrar (o vínculo nasce no teste competitivo).
  if (!competitive && links && links.length === 0) return null;

  return (
    <Panel title={competitive ? "Estudos no CalibraBot" : "Origem do estudo"} icon={competitive ? <FlaskConical /> : <Trophy />}>
      {!links ? (
        <p className="flex items-center gap-2 text-xs text-base-content/55">
          <Loader2 className="size-3.5 animate-spin" /> Carregando…
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {links.length === 0 ? (
            <p className="text-xs text-base-content/55">
              Uma falha se repete? Investigue o componente num estudo do CalibraBot, corrija e volte aqui para comparar antes e depois.
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {links.map((l) => (
                <li key={l.id} className="flex items-center gap-2 rounded-md border border-base-300 px-2.5 py-1.5">
                  <Link2 className="size-3.5 shrink-0 text-base-content/45" />
                  <span className="min-w-0 flex-1">
                    <Link href={`/dashboard/labtest/${l.other.id}`} className={textLink("quiet", "block truncate text-sm font-medium")}>
                      {l.other.name}
                    </Link>
                    <span className="block truncate text-[11px] text-base-content/55">
                      {l.direction === "investigated-by" ? "investiga" : "veio do teste competitivo"}
                      {l.failure ? ` · falha: ${l.failure}` : ""}
                    </span>
                  </span>
                  {!locked && <IconButton size="xs" label={`Desligar ${l.other.name}`} icon={<Unlink />} onClick={() => unlink(l.id)} />}
                </li>
              ))}
            </ul>
          )}
          {competitive && !locked && (
            <div className="flex flex-wrap gap-1.5">
              <Link href={calibrabotHref({ origem: testId, biblioteca: library })} className={`${kit.btn} ${kit.xs} ${kit.primary}`}>
                <Plus /> Criar estudo no CalibraBot
              </Link>
              {!picking && (
                <ToolButton size="xs" icon={<Link2 />} onClick={openPicker}>
                  Ligar estudo existente
                </ToolButton>
              )}
            </div>
          )}
          {picking && (
            <div className="flex flex-col gap-2 rounded-md border border-base-300 bg-base-200/40 p-2.5">
              <ToolSelectBox aria-label="Estudo" className="w-full" value={studyId} onChange={(e) => setStudyId(e.target.value)}>
                <option value="">{studies ? (studies.length ? "Escolha o estudo…" : "Nenhum estudo do CalibraBot ainda") : "Carregando…"}</option>
                {(studies ?? []).map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </ToolSelectBox>
              <ToolInput
                aria-label="Falha investigada"
                className="w-full"
                maxLength={120}
                placeholder="Falha investigada (opcional)"
                value={failure}
                onChange={(e) => setFailure(e.target.value)}
              />
              <div className="flex gap-1.5">
                <ToolButton size="xs" variant="primary" disabled={!studyId || busy} onClick={link}>
                  Ligar
                </ToolButton>
                <ToolButton size="xs" variant="ghost" onClick={() => setPicking(false)}>
                  Cancelar
                </ToolButton>
              </div>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
