"use client";

// ---------------------------------------------------------------------------
// /dashboard/labtest/[id]/execute
// Página dedicada (não modal) para registrar uma execução do teste e enviar
// ao banco via createTestExecution. Carrega o mesmo pacote de dados que a
// tela de visualização (getLabTestViewData) para saber quais campos exibir —
// no CalibraBot · Motores isso já inclui rotação/tempo por motor; no
// Personalizado, os parâmetros definidos na criação do teste.
// ---------------------------------------------------------------------------

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { InlineAlert } from "@robostage/stageui/tool/Tool";
import { kit } from "@robostage/stageui/tool/kit-classes";

import type { FieldDefinition } from "@/features/labtest/types";
import ExecuteTestForm from "@/features/labtest/components/ExecuteTestForm";
import FutureEditionMatch from "@/features/labtest/components/future-edition/FutureEditionMatch";
import { getMatchDuration, isFutureEditionConfig } from "@/features/labtest/lib/future-edition";
import ObrRoundExecution from "@/features/labtest/components/obr/ObrRoundExecution";
import { getObrArena, isObrConfig } from "@/features/labtest/lib/obr";
import { getLabTestViewData } from "@/features/labtest/actions/labtest";
import { unwrapAction } from "@/lib/action-result";
import { normalizeStatus } from "@/features/labtest/lib/catalog";
import { getExecutionContext, type ExecutionContext } from "@/features/stagebook/actions/roster";
import { ExecutionOperatorProvider } from "@/features/labtest/components/execution-operator";
import { OperatorSelect, TrainingSessionBanner } from "@/features/stagebook/components/training-session-banner";
import FllRoundExecution from "@/features/labtest/components/fll/FllRoundExecution";
import ProtocolExecution from "@/features/labtest/components/protocol/ProtocolExecution";
import { readProtocolConfig } from "@/features/labtest/protocols/runtime";
import { getProtocol } from "@/features/labtest/competitions/registry";

export default function ExecuteTestPage() {
  const params = useParams();
  const testId = String(params.id ?? "");

  const [test, setTest] = useState<any>(null);
  const [fields, setFields] = useState<FieldDefinition[]>([]);
  const [nextExecutionNumber, setNextExecutionNumber] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Testes de equipe: sessão de treino ativa (banner) e operador da rodada.
  const [context, setContext] = useState<ExecutionContext | null>(null);
  const [operatorId, setOperatorId] = useState("");

  useEffect(() => {
    if (!testId) return;

    let active = true;
    setLoading(true);
    setError(null);

    getLabTestViewData(testId)
      .then(unwrapAction)
      .then((data) => {
        if (!active) return;
        setTest(data.test);
        setFields(data.fields);
        setNextExecutionNumber(data.nextExecutionNumber);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Erro ao carregar o teste.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [testId]);

  useEffect(() => {
    if (!testId) return;
    let active = true;
    getExecutionContext(testId)
      .then((ctx) => {
        if (!active) return;
        setContext(ctx);
        // Pré-seleciona quem está escalado na função de operador (editável).
        if (ctx.suggestedOperatorId && ctx.suggestedOperatorId !== ctx.viewerId) {
          setOperatorId(ctx.suggestedOperatorId);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [testId]);

  const operatorPicker =
    context && context.members.length > 1 ? (
      <OperatorSelect
        members={context.members}
        viewerId={context.viewerId}
        value={operatorId}
        onChange={setOperatorId}
        suggestedDuty={context.suggestedDuty}
        suggestedOperatorId={context.suggestedOperatorId}
      />
    ) : null;
  const isCancelled = normalizeStatus(test?.status) === "cancelado";
  // Teste de protocolo do Competitivo (registry): tela do motor do protocolo.
  const protocolConfig = test ? readProtocolConfig(test.config) : null;
  const protocol = protocolConfig ? getProtocol(protocolConfig.protocol.id) : null;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-12 pt-6 md:px-8">
      <Link href={`/dashboard/labtest/${testId}`} className={`${kit.btn} ${kit.xs} ${kit.ghost} mb-4 max-w-full text-base-content/60`}>
        <ArrowLeft />
        <span className="truncate">{test?.name ?? "Voltar ao teste"}</span>
      </Link>

      {context?.session ? (
        <TrainingSessionBanner
          session={context.session}
          onEnded={() => setContext({ ...context, session: null })}
        >
          {operatorPicker}
        </TrainingSessionBanner>
      ) : (
        operatorPicker && <div className="mb-4 flex justify-end">{operatorPicker}</div>
      )}

      <ExecutionOperatorProvider operatorId={operatorId || null}>
        {loading ? (
          <div className="flex flex-col gap-4" aria-busy="true" aria-label="Carregando teste">
            <div className="h-4 w-40 animate-pulse rounded bg-base-300/70" />
            <div className="h-8 w-72 animate-pulse rounded bg-base-300/70" />
            <div className="mt-4 h-64 animate-pulse rounded-lg bg-base-300/50" />
          </div>
        ) : error || !test ? (
          <InlineAlert
            type="error"
            title="Não foi possível carregar o teste."
            className="motion-safe:animate-rise"
            action={
              <Link href="/dashboard/labtest" className={`${kit.btn} ${kit.xs}`}>
                Voltar aos testes
              </Link>
            }
          >
            {error ?? "Teste não encontrado."}
          </InlineAlert>
        ) : isCancelled ? (
          <InlineAlert
            type="warning"
            title="Teste cancelado"
            className="motion-safe:animate-rise"
            action={
              <Link href={`/dashboard/labtest/${testId}/edit`} className={`${kit.btn} ${kit.xs}`}>
                Configurações do teste
              </Link>
            }
          >
            Este teste não aceita novos lançamentos e seu estado não pode ser alterado.
          </InlineAlert>
        ) : normalizeStatus(test.status) === "concluido" ? (
          <InlineAlert
            type="warning"
            title="Teste concluído"
            className="motion-safe:animate-rise"
            action={
              <Link href={`/dashboard/labtest/${testId}/edit`} className={`${kit.btn} ${kit.xs}`}>
                Configurações do teste
              </Link>
            }
          >
            Novos lançamentos estão bloqueados. O teste só pode ser reaberto após 2 dias, nas configurações.
          </InlineAlert>
        ) : protocolConfig ? (
          protocol?.compares ? (
            <InlineAlert
              type="info"
              title="Comparações não têm tentativas"
              action={
                <Link href={`/dashboard/labtest/${testId}`} className={`${kit.btn} ${kit.xs}`}>
                  Ver a comparação
                </Link>
              }
            >
              Esta comparação usa as tentativas dos testes escolhidos. Para alimentá-la, registre tentativas nesses testes.
            </InlineAlert>
          ) : protocol ? (
            <ProtocolExecution
              testId={test.id}
              testName={test.name}
              protocol={protocol}
              config={protocolConfig}
              nextExecutionNumber={nextExecutionNumber}
            />
          ) : (
            <InlineAlert type="error" title="Protocolo indisponível">
              O protocolo deste teste não está mais no registry. Os dados continuam salvos.
            </InlineAlert>
          )
        ) : isObrConfig(test.config) ? (
          <ObrRoundExecution
            testId={test.id}
            testName={test.name}
            nextExecutionNumber={nextExecutionNumber}
            arena={getObrArena(test.config)}
          />
        ) : isFutureEditionConfig(test.config) ? (
          <FutureEditionMatch
            testId={test.id}
            testName={test.name}
            nextExecutionNumber={nextExecutionNumber}
            durationSec={getMatchDuration(test.config)}
          />
        ) : test.mode === "runs" &&
          test.config?.runMode === "round" &&
          test.season ? (
          <FllRoundExecution
            testId={test.id}
            testName={test.name}
            season={test.season}
            missionIds={
              Array.isArray(test.config?.missions)
                ? test.config.missions.filter(
                    (m: unknown): m is string => typeof m === "string",
                  )
                : []
            }
            nextExecutionNumber={nextExecutionNumber}
          />
        ) : (
          <ExecuteTestForm
            testId={test.id}
            mode={test.mode}
            season={test.season}
            testName={test.name}
            fields={fields}
            nextExecutionNumber={nextExecutionNumber}
            isMotorPairs={test.config?.modo === "duplas"}
            config={test.config}
          />
        )}
      </ExecutionOperatorProvider>
    </div>
  );
}
