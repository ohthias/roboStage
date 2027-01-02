"use server";

import { resolveToolScope } from "@/features/account/lib/capabilities.server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { describeError } from "@/lib/security/log";
import { db } from "@/db/client";
import { FUTURE_EDITION_DATA, MISSIONS_CATALOG } from "@/lib/data/static-data";
import { getUserLeagues } from "@/features/stagebook/lib/user-leagues";
import {
  FE_EDITION,
  getMatchDuration,
  buildFEResult,
  normalizeFEResult,
} from "@/features/labtest/lib/future-edition";
import { KIT_IA_ID, getKitPreset, type KitPreset } from "@/features/labtest/lib/kit-ia";
import { OBR_LEAGUE, getObrPreset } from "@/features/labtest/lib/obr-presets";
import { getLibrary, getLibraryPreset } from "@/features/labtest/lib/calibra-libraries";
import { getCompetition, getModality, modalitiesForLeague } from "@/features/labtest/competitions/registry";
import { accessFromLeagues, protocolAllowed } from "@/features/labtest/competitions/access";
import type { ProtocolDefinition } from "@/features/labtest/core/types";
import { OBR_EDITION, getObrArena, isObrConfig, validateObrResult } from "@/features/labtest/lib/obr";
import { calcInputs, computeCalc, isValidCalc } from "@/features/labtest/lib/calc";
import { sanitizeProject } from "@/features/quickbrick/arena-builder/lib/project";
import { folders } from "@/db/schema/notebook";
import { tests, testExecutions, testVersions } from "@/db/schema/labtest";
import { rebuildFllRun } from "@/features/labtest/lib/fll-run-results";
import type { FllMissionDefinition } from "@/features/labtest/lib/fll";
import { attachCatalogSnapshot } from "@/features/labtest/competitions/fll/catalog.server";
import { resolveTestProtocol } from "@/features/labtest/protocols/runtime";
import {
  buildProtocolConfig,
  parseProtocolRecord,
  readProtocolConfig,
  type ProtocolTestInput,
} from "@/features/labtest/protocols/runtime";
import { revalidatePath } from "next/cache";
import {
  StagebookAuthError,
  type StagebookScope,
} from "@/features/stagebook/lib/scope";
import { creatorScopeWhere, scopeWhere } from "@/features/stagebook/lib/permissions";
import { canDeleteResource } from "@/features/stagebook/lib/team-permissions";
import { ValidationError, isUuid, requireUuidList } from "@/features/stagebook/lib/validation";
import { runAction } from "@/lib/action-result";
import { recordTeamActivity } from "@/features/stagebook/lib/team-activity";
import { activeSessionIdFor, scoreExecutions } from "@/features/stagebook/lib/training-core";
import { checkAdmin, checkDenied, checkExecution } from "@/features/trust/lib/integrity.server";
import { recordAccountEvent } from "@/features/trust/lib/records.server";
import { teamMembers } from "@/db/schema/teams";
import { normalizeStatus } from "@/features/labtest/lib/catalog";

/* =========================================================================
 * Tipos de entrada — espelham o estado que o hook `useCreateTest` produz
 * (t.mode, t.orderedSelected, t.answers, t.calibraMode, t.motors,
 * t.customParams etc). Ajuste os nomes de campo se o hook usar outros.
 * ========================================================================= */

type MissionAnswer = {
  value?: number; // resposta principal (missão legada)
  objectiveAnswers?: Record<string, number>; // resposta por objetivo (missão FE)
  subAnswers?: Record<string, number>; // resposta por sub-missão (missão legada)
};

type RunsPayload = {
  mode: "runs";
  competitionId: string;
  competitionName?: string | null;
  season?: string | null;
  runMode?: string | null; // modo dentro da competição (ex.: "round")
  competitionCode?: string | null; // ex.: "FLL" (usado no ícone do card)
  missionOrder: string[]; // t.orderedSelected.map(m => m.id) — ordem definida pelo usuário
  answers: Record<string, MissionAnswer>; // t.answers
  /**
   * "future-edition" => partida cronometrada (missões fixas da temporada).
   * "obr-resgate"    => rodada da OBR Resgate (sem missões; pontuação do Pontuador).
   */
  edition?: string;
  /** OBR: cópia da arena do Criador de Arenas (opcional). */
  arena?: unknown;
  /** Duração da partida em segundos (Future Edition). */
  matchDuration?: number;
};

type CalibrabotMotoresPayload = {
  mode: "calibrabot";
  calibraMode: "motores";
  motores: string[]; // t.motors
  motorTestType: "individual" | "duplas"; // t.motorTestType
};

type CalibrabotGiroPayload = {
  mode: "calibrabot";
  calibraMode: "giroscópio";
  giroAngle: number; // t.giroAngle
  giroAnalysis: string[]; // t.giroAnalysis
};

type CalibrabotPidPayload = {
  mode: "calibrabot";
  calibraMode: "pid";
  pidDistance: number; // t.pidDistance
  pidParams: string[]; // t.pidParams
};

/** Testes prontos do kit LEGO Education Ciência e IA (só com a liga Future Edition ativa). */
type CalibrabotKitPayload = {
  mode: "calibrabot";
  calibraMode: "kit-ia";
  kitPreset: string;
  kitParams: string[]; // nomes dos parâmetros escolhidos dentro do preset
};

/** Testes prontos do CalibraBot para a OBR Resgate (só com a liga OBR ativa). */
type CalibrabotObrPayload = {
  mode: "calibrabot";
  calibraMode: "obr";
  obrPreset: string;
  obrParams: string[];
};

/** Teste pronto de uma biblioteca de liga (FLL, OBR, FTC…): só com a liga ativa. */
type CalibrabotLibraryPayload = {
  mode: "calibrabot";
  calibraMode: "biblioteca";
  biblioteca: string;
  libPreset: string;
  libParams: string[];
};

type CalibrabotPayload =
  | CalibrabotLibraryPayload
  | CalibrabotMotoresPayload
  | CalibrabotGiroPayload
  | CalibrabotPidPayload
  | CalibrabotKitPayload
  | CalibrabotObrPayload;

type CustomParamPayload = {
  id: string;
  name: string; // p.name
  type: string; // p.type
  required?: boolean;
  description?: string;
  min?: number; // p.min (apenas type === "number")
  max?: number; // p.max (apenas type === "number")
  unit?: string; // número e duração
  target?: number; // meta (número e duração)
  lowerIsBetter?: boolean;
  options?: string[]; // tipo "select"
};

const CUSTOM_TYPES = new Set(["number", "duration", "boolean", "select", "text"]);
const CUSTOM_MAX_PARAMS = 15;
const MAX_MOTORS = 12;
const MAX_MISSIONS = 60;
const MAX_NOTES = 2000;
/** Lista de textos curtos sem repetição (motores, missões, indicadores). */
const isShortList = (list: unknown, max: number): list is string[] =>
  Array.isArray(list) &&
  list.length > 0 &&
  list.length <= max &&
  list.every((v) => typeof v === "string" && v.trim() !== "" && v.length <= 60) &&
  new Set(list).size === list.length;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Opções limpas de uma lista (sem vazias nem repetidas). */
function cleanOptions(options: unknown): string[] {
  if (!Array.isArray(options)) return [];
  const seen = new Set<string>();
  return options.flatMap((o) => {
    const v = typeof o === "string" ? o.trim().slice(0, 40) : "";
    if (!v || seen.has(v.toLowerCase())) return [];
    seen.add(v.toLowerCase());
    return [v];
  });
}

type CustomPayload = {
  mode: "custom";
  params: CustomParamPayload[]; // t.customParams
};

export type CreateTestInput = (RunsPayload | CalibrabotPayload | CustomPayload) & {
  name: string;
  description?: string;
  folderId?: string | null;
};

/* =========================================================================
 * Helpers
 * ========================================================================= */

/** Mesma lógica de `t.motorPairs()` do hook: todas as combinações 2 a 2. */
function buildMotorPairs(motores: string[]): [string, string][] {
  const pairs: [string, string][] = [];
  for (let i = 0; i < motores.length; i++) {
    for (let j = i + 1; j < motores.length; j++) {
      pairs.push([motores[i], motores[j]]);
    }
  }
  return pairs;
}

/** Monta o jsonb `config` de acordo com o modo, seguindo o formato pedido:
 *  - runs      -> { missions: [id, id, id...], answers }
 *  - calibrabot -> { tipo, modo, ... } (motores | giroscópio | pid)
 *  - custom    -> { parametros: [{ nome, obrigatorio, descricao, tipo, min, max }] }
 */
/**
 * Parâmetros escolhidos de um preset, na ordem do preset. Um campo calculado
 * leva junto os campos de que depende (senão nunca teria valor).
 */
function presetParams(preset: KitPreset, chosen: string[]) {
  const names = new Set(chosen);
  for (const param of preset.params) {
    if (param.calc && names.has(param.nome)) calcInputs(param.calc).forEach((n) => names.add(n));
  }
  return preset.params
    .filter((param) => names.has(param.nome))
    .map((param) => ({
      nome: param.nome,
      rotulo: param.rotulo,
      descricao: param.descricao,
      tipo: param.tipo,
      ...(param.unidade ? { unidade: param.unidade } : {}),
      ...(param.opcoes ? { opcoes: param.opcoes } : {}),
      ...(param.meta !== undefined ? { meta: param.meta } : {}),
      ...(param.calc ? { calc: param.calc } : {}),
      ...(param.menorMelhor ? { menorMelhor: true } : {}),
    }));
}

function buildConfig(input: CreateTestInput) {
  switch (input.mode) {
    case "runs": {
      // OBR Resgate: rodada sem missões; a arena é opcional.
      if (input.edition === OBR_EDITION) {
        const arena = input.arena ? sanitizeProject(input.arena) : null;
        return {
          edition: OBR_EDITION,
          ...(input.competitionId ? { competitionId: input.competitionId } : {}),
          ...(input.competitionName ? { competitionName: input.competitionName } : {}),
          ...(input.competitionCode ? { competitionCode: input.competitionCode } : {}),
          ...(arena ? { arena } : {}),
        };
      }
      return {
        missions: input.missionOrder,
        answers: input.answers,
        ...(input.competitionId ? { competitionId: input.competitionId } : {}),
        ...(input.competitionName ? { competitionName: input.competitionName } : {}),
        ...(input.runMode ? { runMode: input.runMode } : {}),
        ...(input.competitionCode ? { competitionCode: input.competitionCode } : {}),
        ...(input.edition === FE_EDITION
          ? { edition: FE_EDITION, matchDuration: getMatchDuration({ matchDuration: input.matchDuration }) }
          : {}),
      };
    }

    case "calibrabot": {
      if (input.calibraMode === "motores") {
        const pares =
          input.motorTestType === "duplas"
            ? buildMotorPairs(input.motores)
            : undefined;

        return {
          tipo: "motores",
          modo: input.motorTestType,
          motores: input.motores,
          ...(pares ? { pares } : {}),
        };
      }

      if (input.calibraMode === "biblioteca") {
        const library = getLibrary(input.biblioteca)!;
        const preset = getLibraryPreset(input.biblioteca, input.libPreset)!;
        return {
          tipo: "biblioteca",
          biblioteca: library.id,
          bibliotecaNome: library.nome,
          liga: library.modalidade,
          preset: preset.id,
          presetNome: preset.label,
          componente: preset.componente,
          ...(preset.comoMedir?.length ? { comoMedir: preset.comoMedir } : {}),
          ...(preset.repeticoes ? { repeticoes: preset.repeticoes } : {}),
          ...(preset.bomSinal ? { bomSinal: preset.bomSinal } : {}),
          parametros: presetParams(preset, input.libParams),
        };
      }

      if (input.calibraMode === "obr") {
        const preset = getObrPreset(input.obrPreset)!;
        return {
          tipo: "obr",
          preset: preset.id,
          presetNome: preset.label,
          liga: OBR_LEAGUE,
          parametros: presetParams(preset, input.obrParams),
        };
      }

      if (input.calibraMode === "kit-ia") {
        const preset = getKitPreset(input.kitPreset)!;
        return {
          tipo: "kit-ia",
          preset: preset.id,
          presetNome: preset.label,
          kit: KIT_IA_ID,
          liga: FE_EDITION,
          parametros: preset.params
            .filter((param) => input.kitParams.includes(param.nome))
            .map((param) => ({
              nome: param.nome,
              rotulo: param.rotulo,
              descricao: param.descricao,
              tipo: param.tipo,
              ...(param.unidade ? { unidade: param.unidade } : {}),
              ...(param.opcoes ? { opcoes: param.opcoes } : {}),
              ...(param.meta !== undefined ? { meta: param.meta } : {}),
            })),
        };
      }

      if (input.calibraMode === "giroscópio") {
        return {
          tipo: "giroscopio",
          anguloAlvo: input.giroAngle,
          indicadores: input.giroAnalysis,
        };
      }

      // pid
      return {
        tipo: "pid",
        distanciaAlvo: input.pidDistance,
        parametros: input.pidParams,
      };
    }

    case "custom": {
      return {
        parametros: input.params.map((p) => {
          const numeric = p.type === "number" || p.type === "duration";
          const unit = typeof p.unit === "string" ? p.unit.trim().slice(0, 12) : "";
          return {
            nome: p.name.trim(),
            rotulo: p.name.trim(),
            obrigatorio: p.required ?? false,
            descricao: (p.description ?? "").slice(0, 200),
            tipo: p.type,
            ...(p.type === "number" ? { min: p.min ?? 0, max: p.max ?? 100 } : {}),
            ...(p.type === "number" && unit ? { unidade: unit } : {}),
            ...(p.type === "duration" ? { unidade: "s" } : {}),
            ...(numeric && finite(p.target) ? { meta: p.target } : {}),
            ...(numeric && p.lowerIsBetter === true ? { menorMelhor: true } : {}),
            ...(p.type === "select" ? { opcoes: cleanOptions(p.options) } : {}),
          };
        }),
      };
    }
  }
}

function validateCreateInput(input: CreateTestInput) {
  if (input.mode === "runs" && input.edition === OBR_EDITION) {
    if (input.arena && !sanitizeProject(input.arena)) {
      throw new ValidationError("A arena importada é inválida.");
    }
    return;
  }
  if (input.mode === "runs") {
    if (!isShortList(input.missionOrder, MAX_MISSIONS)) {
      throw new ValidationError("Selecione ao menos uma missão para a run.");
    }
    return;
  }

  if (input.mode === "calibrabot") {
    if (input.calibraMode === "motores") {
      if (!isShortList(input.motores, MAX_MOTORS)) {
        throw new ValidationError(`Adicione de 1 a ${MAX_MOTORS} motores com nomes diferentes.`);
      }
      if (input.motorTestType === "duplas" && input.motores.length < 2) {
        throw new ValidationError("O teste em duplas precisa de pelo menos 2 motores.");
      }
      return;
    }
    if (input.calibraMode === "biblioteca") {
      const library = getLibrary(input.biblioteca);
      if (!library) throw new ValidationError("Escolha a biblioteca da liga.");
      const preset = getLibraryPreset(input.biblioteca, input.libPreset);
      if (!preset) throw new ValidationError("Escolha um teste da biblioteca.");
      const valid = new Set(preset.params.map((param) => param.nome));
      if (
        !Array.isArray(input.libParams) ||
        input.libParams.length === 0 ||
        input.libParams.some((name) => typeof name !== "string" || !valid.has(name))
      ) {
        throw new ValidationError("Selecione ao menos uma medição válida do teste.");
      }
      return;
    }
    if (input.calibraMode === "obr") {
      const preset = getObrPreset(input.obrPreset);
      if (!preset) throw new ValidationError("Escolha um teste da OBR.");
      const valid = new Set(preset.params.map((param) => param.nome));
      if (
        !Array.isArray(input.obrParams) ||
        input.obrParams.length === 0 ||
        input.obrParams.some((name) => !valid.has(name))
      ) {
        throw new ValidationError("Selecione ao menos uma medição válida do teste.");
      }
      return;
    }
    if (input.calibraMode === "kit-ia") {
      const preset = getKitPreset(input.kitPreset);
      if (!preset) throw new ValidationError("Escolha um teste do kit Ciência e IA.");
      const valid = new Set(preset.params.map((param) => param.nome));
      if (
        !Array.isArray(input.kitParams) ||
        input.kitParams.length === 0 ||
        input.kitParams.some((name) => !valid.has(name))
      ) {
        throw new ValidationError("Selecione ao menos um parâmetro válido do teste.");
      }
      return;
    }
    if (
      input.calibraMode === "giroscópio" &&
      (!isShortList(input.giroAnalysis, CUSTOM_MAX_PARAMS) || !finite(input.giroAngle))
    ) {
      throw new ValidationError("Informe o ângulo e selecione ao menos um indicador.");
    }
    if (
      input.calibraMode === "pid" &&
      (!isShortList(input.pidParams, CUSTOM_MAX_PARAMS) || !finite(input.pidDistance))
    ) {
      throw new ValidationError("Informe a distância e selecione ao menos um parâmetro do PID.");
    }
    return;
  }

  if (
    !Array.isArray(input.params) ||
    input.params.length === 0 ||
    input.params.some((param) => typeof param?.name !== "string" || !param.name.trim()) ||
    new Set(input.params.map((param) => param.name.trim().toLowerCase())).size !==
      input.params.length
  ) {
    throw new ValidationError("Adicione ao menos um parâmetro com nome.");
  }
  if (input.params.length > CUSTOM_MAX_PARAMS) {
    throw new ValidationError(`Use no máximo ${CUSTOM_MAX_PARAMS} parâmetros.`);
  }
  for (const p of input.params) {
    const name = p.name.trim();
    if (name.length > 50) throw new ValidationError(`O nome "${name.slice(0, 20)}…" passa de 50 caracteres.`);
    if (!CUSTOM_TYPES.has(p.type)) throw new ValidationError(`Tipo inválido em "${name}".`);
    if (p.type === "number") {
      if ((p.min !== undefined && !finite(p.min)) || (p.max !== undefined && !finite(p.max))) {
        throw new ValidationError(`Mínimo e máximo de "${name}" precisam ser números.`);
      }
      if ((p.min ?? 0) > (p.max ?? 100)) throw new ValidationError(`Em "${name}", o mínimo é maior que o máximo.`);
    }
    if (p.target !== undefined && p.target !== null && !finite(p.target)) {
      throw new ValidationError(`A meta de "${name}" precisa ser um número.`);
    }
    if (p.type === "select") {
      const options = cleanOptions(p.options);
      if (options.length < 2) throw new ValidationError(`A lista "${name}" precisa de pelo menos 2 opções diferentes.`);
      if (options.length > 12) throw new ValidationError(`A lista "${name}" pode ter no máximo 12 opções.`);
    }
  }
}

/**
 * Partida da Future Edition: o resultado precisa ser o pacote
 * `futureEdition` e o total enviado tem de bater com o recálculo feito aqui
 * a partir dos eventos (o cliente não é a fonte da verdade da pontuação).
 */
function futureEditionResults(results: Record<string, unknown>) {
  const extra = Object.keys(results).filter((key) => key !== "futureEdition");
  const fe = normalizeFEResult(results.futureEdition);

  if (!fe || extra.length > 0) {
    throw new ValidationError("Partida inválida: resultado da Future Edition ausente ou incompleto.");
  }

  if (fe.events.length > 2000) throw new ValidationError("Partida inválida: eventos demais.");

  // Grava o que foi recalculado, não o que veio do navegador.
  const rebuilt = buildFEResult(FUTURE_EDITION_DATA, fe.events, fe.durationSec, fe.elapsedSec, fe.finishedBy);
  if (rebuilt.scores.total !== fe.scores.total) {
    throw new ValidationError("A pontuação enviada não confere com os eventos da partida.");
  }
  return { futureEdition: rebuilt };
}

function validateExecutionResults(
  config: Record<string, unknown>,
  results: Record<string, unknown>,
) {
  const configuredFields = new Set<string>();

  if (Array.isArray(config.missions)) {
    config.missions.forEach((mission) => {
      if (typeof mission === "string") configuredFields.add(mission);
    });
    // Run completa (FLL): a inspeção de equipamentos entra em toda run,
    // mesmo nos testes criados só com as missões "M".
    if (config.runMode === "run-completa") configuredFields.add("EL");

    const answers = results.answers;
    const resultFields =
      answers && typeof answers === "object" && !Array.isArray(answers)
        ? Object.keys(answers)
        : Object.keys(results);

    if (
      resultFields.length === 0 ||
      resultFields.some((fieldKey) =>
        fieldKey === "answers" || fieldKey === "missions" || fieldKey === "precisionDiscs"
          ? false
          : !configuredFields.has(fieldKey),
      )
    ) {
      throw new ValidationError("A execução contém um campo que não pertence a este teste.");
    }
    return;
  }

  if (config.tipo === "motores") {
    const motores = Array.isArray(config.motores)
      ? config.motores.filter((motor): motor is string => typeof motor === "string")
      : [];
    const pares = Array.isArray(config.pares) ? config.pares : [];
    const bases = config.modo === "duplas"
      ? pares.flatMap((pair) =>
          Array.isArray(pair) && pair.every((motor) => typeof motor === "string")
            ? [`${pair[0]}__${pair[1]}`]
            : [],
        )
      : motores;
    bases.forEach((base) => {
      configuredFields.add(`${base}__rotacao`);
      configuredFields.add(`${base}__tempo`);
    });
  } else if (Array.isArray(config.parametros)) {
    config.parametros.forEach((param) => {
      if (typeof param === "string") configuredFields.add(param);
      else if (param && typeof param === "object" && typeof param.nome === "string") {
        configuredFields.add(param.nome);
      }
    });
  } else if (Array.isArray(config.indicadores)) {
    config.indicadores.forEach((indicator) => {
      if (typeof indicator === "string") configuredFields.add(indicator);
    });
  }

  const isEmpty = (v: unknown) =>
    v === null || v === undefined || (typeof v === "string" && !v.trim());

  const resultKeys = Object.keys(results);
  if (
    configuredFields.size === 0 ||
    resultKeys.length === 0 ||
    resultKeys.some((fieldKey) => !configuredFields.has(fieldKey))
  ) {
    throw new ValidationError("A execução contém campos inválidos para este teste.");
  }

  if (resultKeys.every((key) => isEmpty(results[key]))) {
    throw new ValidationError("Preencha ao menos um campo da execução.");
  }

  // Motores, giroscópio e PID só têm medições: número ou vazio.
  const parametros = Array.isArray(config.parametros) ? config.parametros : [];
  if (parametros.every((p) => typeof p === "string") && resultKeys.some((key) => !isEmpty(results[key]) && !finite(results[key]))) {
    throw new ValidationError("As medições deste teste precisam ser números.");
  }

  // Cada valor precisa combinar com o tipo do parâmetro (lista só aceita as
  // opções configuradas; número respeita mínimo e máximo do Personalizado).
  if (Array.isArray(config.parametros)) {
    for (const raw of config.parametros) {
      if (!raw || typeof raw !== "object") continue;
      const p = raw as { nome?: unknown; rotulo?: unknown; tipo?: unknown; opcoes?: unknown; min?: unknown; max?: unknown; calc?: unknown };
      if (typeof p.nome !== "string" || p.calc) continue;
      const v = results[p.nome];
      if (isEmpty(v)) continue;
      const label = typeof p.rotulo === "string" ? p.rotulo : p.nome;
      if (p.tipo === "select") {
        const options = Array.isArray(p.opcoes) ? p.opcoes : [];
        if (typeof v !== "string" || (options.length > 0 && !options.includes(v))) {
          throw new ValidationError(`Escolha uma opção da lista em "${label}".`);
        }
      } else if (p.tipo === "boolean") {
        if (typeof v !== "boolean") throw new ValidationError(`"${label}" aceita só sim ou não.`);
      } else if (p.tipo === "text") {
        if (typeof v !== "string" || v.length > 1000) throw new ValidationError(`Texto inválido em "${label}".`);
      } else if (p.tipo === "number" || p.tipo === "duration") {
        if (!finite(v)) throw new ValidationError(`"${label}" precisa ser um número.`);
        if (p.tipo === "duration" && v < 0) throw new ValidationError(`"${label}" não pode ser negativo.`);
        if (finite(p.min) && v < p.min) throw new ValidationError(`"${label}" precisa ser no mínimo ${p.min}.`);
        if (finite(p.max) && v > p.max) throw new ValidationError(`"${label}" precisa ser no máximo ${p.max}.`);
      }
    }
  }

  // Parâmetros personalizados marcados como obrigatórios.
  if (Array.isArray(config.parametros)) {
    const missing = config.parametros
      .filter(
        (p): p is { nome: string; obrigatorio?: boolean } =>
          !!p && typeof p === "object" && typeof (p as { nome?: unknown }).nome === "string",
      )
      .filter((p) => p.obrigatorio === true && isEmpty(results[p.nome]))
      .map((p) => p.nome);
    if (missing.length) {
      throw new ValidationError(`Preencha os campos obrigatórios: ${missing.join(", ")}.`);
    }
  }
}

/** O form tem 3 abas (runs | calibrabot | custom), mas o enum do banco tem 4
 * valores (runs | calibrabot | individual | custom) — "individual" existe
 * separadamente para o sub-caso "motores". Aqui eu direciono "motores" para
 * "individual" e mantenho giroscópio/pid como "calibrabot".
 * Se preferir manter tudo simplesmente como "calibrabot", troque o enum
 * no schema para 3 valores e remova esta função (use input.mode direto). */
function resolveTestMode(
  input: CreateTestInput,
): "runs" | "calibrabot" | "individual" | "custom" {
  if (input.mode === "calibrabot" && input.calibraMode === "motores") {
    return "individual";
  }
  return input.mode;
}

/** A liga Future Edition está entre as ligas/competições do usuário? */
async function userHasFutureEdition(userId: string) {
  return (await getUserLeagues(userId)).some(
    (row) => /future/i.test(row.code) || /future edition/i.test(row.name),
  );
}

/** A OBR está entre as ligas/competições do usuário? */
/** OBR Resgate ativa na conta (uma liga só da Artística não conta). */
async function userHasObr(userId: string) {
  return (await getUserLeagues(userId)).some((row) =>
    modalitiesForLeague({ code: row.code ?? "", name: row.name ?? "" }).some(
      (m) => m.competition.id === "obr" && m.modality.id === "rescue",
    ),
  );
}

/** Testes visíveis no scope atual (o criador fica em `userId` mesmo na equipe). */
function testScope(scope: StagebookScope) {
  return creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId });
}

const MAX_EXECUTION_INSERT_ATTEMPTS = 5;

function isUniqueViolation(error: unknown): boolean {
  // O driver do Neon expõe o SQLSTATE em `code`; o Drizzle embrulha o erro em `cause`.
  for (let current = error, depth = 0; current && depth < 4; depth++) {
    if ((current as { code?: unknown }).code === "23505") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/**
 * Grava um lançamento com o próximo número do teste. O número é calculado no
 * próprio INSERT e a constraint única `(test_id, execution_number)` rejeita o
 * perdedor de uma corrida (duas abas salvando juntas), que tenta de novo.
 * O driver HTTP do Neon não tem transação interativa, por isso a constraint.
 */
async function insertNextExecution(values: {
  testId: string;
  notes: string | null;
  results: Record<string, unknown>;
  trainingSessionId: string | null;
  createdBy: string | null;
  versionId: string | null;
}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const [created] = await db
        .insert(testExecutions)
        .values({
          ...values,
          executionNumber: sql<number>`(
            select coalesce(max(${testExecutions.executionNumber}), 0) + 1
            from ${testExecutions}
            where ${testExecutions.testId} = ${values.testId}
          )`,
        })
        .returning();
      return created;
    } catch (error) {
      if (attempt >= MAX_EXECUTION_INSERT_ATTEMPTS || !isUniqueViolation(error)) throw error;
    }
  }
}

/* =========================================================================
 * createTest — action principal, chamada pelo botão "Gerar teste"
 * ========================================================================= */

/** Nome e descrição, com os mesmos limites da edição (`updateTestDetails`). */
function readTestTexts(input: { name?: unknown; description?: unknown }) {
  const name = String(input.name ?? "").trim();
  if (!name) throw new ValidationError("Informe um nome para o teste.");
  if (name.length > 100) throw new ValidationError("O nome deve ter no máximo 100 caracteres.");
  const description = String(input.description ?? "").trim();
  if (description.length > 200) throw new ValidationError("A descrição deve ter no máximo 200 caracteres.");
  return { name, description: description || null };
}

/** Sem isto o Postgres recusa o id e a pessoa vê só "Não foi possível concluir a ação". */
function assertTestId(testId: unknown): asserts testId is string {
  if (!isUuid(testId)) throw new ValidationError("Teste não encontrado ou sem permissão.");
}

async function assertFolderInScope(scope: StagebookScope, folderId: string | null | undefined) {
  if (!folderId) return;
  if (!isUuid(folderId)) throw new ValidationError("Pasta inválida ou sem permissão.");
  const [folder] = await db
    .select({ id: folders.id })
    .from(folders)
    .where(
      and(
        eq(folders.id, folderId),
        scopeWhere(scope, { userId: folders.userId, teamId: folders.teamId }),
      ),
    )
    .limit(1);
  if (!folder) throw new ValidationError("Pasta inválida ou sem permissão.");
}

async function createTestRecord(input: CreateTestInput) {
  const scope = await resolveToolScope("labtest");

  const { name, description } = readTestTexts(input);
  validateCreateInput(input);

  // Future Edition (partidas e testes do kit) só para quem tem a liga ativa.
  const needsFutureEdition =
    (input.mode === "runs" && input.edition === FE_EDITION) ||
    (input.mode === "calibrabot" && input.calibraMode === "kit-ia");

  if (needsFutureEdition && !(await userHasFutureEdition(scope.userId))) {
    throw new ValidationError(
      "Ative a liga FLL Future Edition em Ligas e Competições para criar este teste.",
    );
  }

  // Rodadas e presets da OBR só para quem tem a liga OBR ativa.
  const needsObr =
    (input.mode === "runs" && input.edition === OBR_EDITION) ||
    (input.mode === "calibrabot" && input.calibraMode === "obr");

  if (needsObr && !(await userHasObr(scope.userId))) {
    throw new ValidationError("Ative a liga OBR em Ligas e Competições para criar este teste.");
  }

  // Bibliotecas de liga: só com a liga (modalidade) entre as do usuário.
  if (input.mode === "calibrabot" && input.calibraMode === "biblioteca") {
    const library = getLibrary(input.biblioteca)!;
    const modalities = new Set(
      (await getUserLeagues(scope.userId)).flatMap((row) =>
        modalitiesForLeague({ code: row.code ?? "", name: row.name ?? "" }).map((m) => `${m.competition.id}/${m.modality.id}`),
      ),
    );
    if (!modalities.has(library.modalidade)) {
      throw new ValidationError(`Ative a liga ${library.nome} em Ligas e Competições para usar esta biblioteca.`);
    }
  }

  await assertFolderInScope(scope, input.folderId);

  const config = buildConfig(input);
  const mode = resolveTestMode(input);
  // Rounds dos fluxos antigos (Competitivo): mesma regra de ligas dos protocolos.
  if (mode === "runs") {
    const protocol = resolveTestProtocol({ mode, config });
    if (protocol) await assertCompetitiveAccess(scope.userId, protocol);
  }

  // "season: se tiver a da fll registra o nome da temporada em minúsculo"
  const season =
    "season" in input && input.season ? input.season.toLowerCase() : null;

  const [created] = await db
    .insert(tests)
    .values({
      userId: scope.userId,
      teamId: scope.type === "team" ? scope.teamId : null,
      folderId: input.folderId ?? null,
      name,
      description,
      mode,
      season,
      status: "planejamento", // "começa com planejamento"
      config,
    })
    .returning();

  if (created.teamId) {
    await recordTeamActivity({
      teamId: created.teamId,
      actorId: scope.userId,
      verb: "test.created",
      entityType: "test",
      entityId: created.id,
      data: { name: created.name },
    });
  }

  revalidatePath("/dashboard/labtest");
  revalidatePath("/dashboard/folders", "layout");

  return created;
}

export async function createTest(input: CreateTestInput) {
  return runAction(() => createTestRecord(input));
}

/* =========================================================================
 * createProtocolTest — testes do modo Competitivo criados por um protocolo
 * do registry (OBR Artística, FTC, experimentos de FLL/OBR). Gravados com o
 * modo legado "runs" e o protocolo/configuração validados no `config`.
 * ========================================================================= */

export type CreateProtocolTestInput = ProtocolTestInput & {
  name: string;
  description?: string;
  folderId?: string | null;
};

/**
 * Competitivo: só cria teste de liga ativa na conta. Quem acompanha a liga
 * (interessado) cria só os protocolos de entrada; quem participa, todos.
 * Testes que já existem não são afetados.
 */
async function assertCompetitiveAccess(userId: string, protocol: ProtocolDefinition) {
  const access = accessFromLeagues(await getUserLeagues(userId))[`${protocol.competition}/${protocol.modality}`];
  const modality = getModality(protocol.competition, protocol.modality);
  const name = modality?.name ?? getCompetition(protocol.competition)?.name ?? protocol.competition.toUpperCase();
  if (!access) {
    throw new ValidationError(`Ative a liga ${name} em Ligas e Competições para criar testes dela.`);
  }
  if (!protocolAllowed(protocol, access)) {
    throw new ValidationError(
      `"${protocol.name}" é para quem participa da ${name}. Em Ligas e Competições, marque que você participa da liga.`,
    );
  }
}

async function createProtocolTestRecord(input: CreateProtocolTestInput) {
  const scope = await resolveToolScope("labtest");
  const { name, description } = readTestTexts(input);

  const { protocol, config } = buildProtocolConfig(input, attachCatalogSnapshot);
  await assertCompetitiveAccess(scope.userId, protocol);
  await assertFolderInScope(scope, input.folderId);

  // Estratégia: os testes comparados precisam estar no mesmo espaço e ser da
  // mesma competição/modalidade (nada atravessa escopos).
  if (config.compare) {
    const ids = [...new Set(config.compare.groups.flatMap((g) => g.testIds))];
    const rows = await db
      .select({ id: tests.id, mode: tests.mode, config: tests.config })
      .from(tests)
      .where(and(inArray(tests.id, ids), creatorScopeWhere(scope, { userId: tests.userId, teamId: tests.teamId })));
    const ok = new Set(
      rows
        .filter((row) => {
          const p = resolveTestProtocol(row);
          return p && p.competition === protocol.competition && p.modality === protocol.modality && !p.compares;
        })
        .map((row) => row.id),
    );
    if (ids.some((id) => !ok.has(id))) {
      throw new ValidationError("Algum teste comparado não existe, é de outra competição ou está fora deste espaço.");
    }
  }

  const [created] = await db
    .insert(tests)
    .values({
      userId: scope.userId,
      teamId: scope.type === "team" ? scope.teamId : null,
      folderId: input.folderId ?? null,
      name,
      description,
      mode: "runs",
      // A temporada do regulamento fica em `config.ruleset`: a coluna `season`
      // é lida como temporada da FLL em várias telas antigas.
      season: null,
      status: "planejamento",
      config,
    })
    .returning();

  if (created.teamId) {
    await recordTeamActivity({
      teamId: created.teamId,
      actorId: scope.userId,
      verb: "test.created",
      entityType: "test",
      entityId: created.id,
      data: { name: created.name, protocol: protocol.name },
    });
  }

  revalidatePath("/dashboard/labtest");
  revalidatePath("/dashboard/labtest/competitivo");
  revalidatePath("/dashboard/folders", "layout");
  return created;
}

export async function createProtocolTest(input: CreateProtocolTestInput) {
  return runAction(() => createProtocolTestRecord(input));
}

/* =========================================================================
 * updateTestStatus — "futuramente o usuário poderá alterar" o status
 * ========================================================================= */

export async function updateTestStatus(testId: string, status: string) {
  return runAction(async () => {
    assertTestId(testId);
    const scope = await resolveToolScope("labtest");
    const [existing] = await db
      .select({ status: tests.status })
      .from(tests)
      .where(and(eq(tests.id, testId), testScope(scope)))
      .limit(1);

    if (!existing) throw new ValidationError("Teste não encontrado ou sem permissão.");
    if (normalizeStatus(existing.status) === "cancelado") {
      throw new ValidationError("Um teste cancelado não pode ter o estado alterado.");
    }
    const nextStatus = normalizeStatus(status);
    if (!nextStatus) throw new ValidationError("Estado do teste inválido.");
    if (nextStatus === "reaberto") {
      throw new ValidationError("Use a confirmação de reabertura nas configurações do teste.");
    }
    if (normalizeStatus(existing.status) === "concluido" && nextStatus !== "concluido") {
      throw new ValidationError("Use a confirmação de reabertura nas configurações do teste.");
    }

    const completedAt =
      nextStatus === "concluido" && normalizeStatus(existing.status) !== "concluido"
        ? new Date()
        : undefined;

    const [updated] = await db
      .update(tests)
      .set({ status: nextStatus, ...(completedAt ? { completedAt } : {}), updatedAt: new Date() })
      .where(and(eq(tests.id, testId), eq(tests.status, existing.status), testScope(scope)))
      .returning();

    if (!updated) {
      throw new ValidationError("Teste não encontrado ou sem permissão.");
    }

    revalidatePath("/dashboard/labtest");
    revalidatePath(`/dashboard/labtest/${testId}`);

    return updated;
  });
}

/* =========================================================================
 * deleteTest
 * ========================================================================= */

async function deleteTestRecord(testId: string) {
  assertTestId(testId);
  const scope = await resolveToolScope("labtest");

  const [existing] = await db
    .select({ creatorId: tests.userId, name: tests.name, teamId: tests.teamId })
    .from(tests)
    .where(and(eq(tests.id, testId), testScope(scope)))
    .limit(1);

  if (!existing) throw new ValidationError("Teste não encontrado ou sem permissão.");

  // Na equipe, membros excluem só o que criaram; técnicos e mentores, qualquer teste.
  if (scope.type === "team" && !canDeleteResource(scope.role, existing.creatorId, scope.userId)) {
    await checkDenied(scope.userId, "exclusão de testes de outras pessoas");
    throw new StagebookAuthError(
      "Só técnicos e mentores podem excluir testes criados por outras pessoas.",
    );
  }

  await db.delete(tests).where(and(eq(tests.id, testId), testScope(scope)));
  if (existing.teamId) {
    await recordTeamActivity({
      teamId: existing.teamId,
      actorId: scope.userId,
      verb: "test.deleted",
      entityType: "test",
      entityId: testId,
      data: { name: existing.name },
    });
  }
  await recordAccountEvent(scope.userId, "item_deleted", { what: "o teste", name: existing.name });
  await checkAdmin(scope.userId, null);
  revalidatePath("/dashboard/labtest");
}

export async function deleteTest(testId: string) {
  return runAction(() => deleteTestRecord(testId));
}

/* =========================================================================
 * createTestExecution — registra um lançamento/execução de um teste
 * já criado (tabela test_executions)
 * ========================================================================= */

export async function createTestExecution(input: {
  testId: string;
  notes?: string;
  results?: Record<string, unknown>;
  /** Operador da rodada (só em testes de equipe). Padrão: quem está lançando. */
  operatorId?: string | null;
}) {
  return runAction(async () => {
    assertTestId(input.testId);
    const scope = await resolveToolScope("labtest");

    const [owned] = await db
      .select({
        id: tests.id,
        name: tests.name,
        config: tests.config,
        teamId: tests.teamId,
        season: tests.season,
        status: tests.status,
      })
      .from(tests)
      .where(and(eq(tests.id, input.testId), testScope(scope)));

    if (!owned) {
      throw new ValidationError("Teste não encontrado ou sem permissão.");
    }
    const ownedStatus = normalizeStatus(owned.status);
    if (ownedStatus === "concluido" || ownedStatus === "cancelado") {
      throw new ValidationError(
        ownedStatus === "cancelado"
          ? "Este teste está cancelado e não aceita novos lançamentos."
          : "Este teste está concluído e não aceita novos lançamentos.",
      );
    }

    let results = input.results ?? {};
    const ownedConfig = owned.config as Record<string, unknown>;

    const protocolConfig = readProtocolConfig(ownedConfig);
    if (protocolConfig) {
      // Protocolo do Competitivo: só o pacote `protocol`, validado contra a
      // configuração congelada do teste (placar recalculado no servidor).
      const extra = Object.keys(results).filter((key) => key !== "protocol");
      if (extra.length > 0) throw new ValidationError("Tentativa inválida: campos desconhecidos.");
      const record = parseProtocolRecord(protocolConfig, results.protocol);
      // Mesmo toque/envio repetido (rede lenta, duplo clique): não grava duas vezes.
      if (record.clientKey) {
        const [dup] = await db
          .select({ id: testExecutions.id })
          .from(testExecutions)
          .where(
            and(
              eq(testExecutions.testId, input.testId),
              sql`${testExecutions.results} -> 'protocol' ->> 'clientKey' = ${record.clientKey}`,
            ),
          )
          .limit(1);
        if (dup) throw new ValidationError("Esta tentativa já foi salva.");
      }
      results = { protocol: record };
    } else if (ownedConfig.edition === FE_EDITION) {
      results = futureEditionResults(results);
    } else if (isObrConfig(ownedConfig)) {
      // Rodada OBR: só o pacote `obrRound`, coerente e com o placar recalculado.
      const extra = Object.keys(results).filter((key) => key !== "obrRound");
      if (extra.length > 0) throw new ValidationError("Rodada inválida: campos desconhecidos.");
      results = { obrRound: validateObrResult(results.obrRound, getObrArena(ownedConfig)) };
    } else {
      // Campos calculados (presets) são refeitos aqui, não confiados ao cliente.
      if (Array.isArray(ownedConfig.parametros)) {
        const calcs = (ownedConfig.parametros as unknown[]).flatMap((param) => {
          const p = param as { nome?: unknown; calc?: unknown };
          return typeof p?.nome === "string" && isValidCalc(p.calc) ? [{ nome: p.nome, calc: p.calc }] : [];
        });
        if (calcs.length) {
          const next = { ...results };
          for (const { nome, calc } of calcs) {
            const value = computeCalc(calc, results);
            if (value === null) delete next[nome];
            else next[nome] = value;
          }
          results = next;
        }
      }
      validateExecutionResults(ownedConfig, results);
      const season = owned.season ? (MISSIONS_CATALOG[owned.season] as FllMissionDefinition[] | undefined) : undefined;
      if (Array.isArray(ownedConfig.missions) && season) results = rebuildFllRun(season, results);
    }

    // Operador: em testes de equipe pode ser outro membro (o piloto escalado);
    // no espaço pessoal é sempre o próprio usuário.
    let operatorId = scope.userId;
    if (owned.teamId && input.operatorId && input.operatorId !== scope.userId) {
      const [member] = await db
        .select({ userId: teamMembers.userId })
        .from(teamMembers)
        .where(and(eq(teamMembers.teamId, owned.teamId), eq(teamMembers.userId, input.operatorId)))
        .limit(1);
      if (!member) throw new ValidationError("O operador escolhido não é membro da equipe.");
      operatorId = member.userId;
    }

    // Vínculo automático com a sessão de treino em andamento da equipe.
    const trainingSessionId = await activeSessionIdFor(owned.teamId);

    // Recorde do teste antes desta execução (para o evento "novo recorde").
    const previousRows = owned.teamId
      ? await db.select().from(testExecutions).where(eq(testExecutions.testId, owned.id))
      : [];

    // Versão do experimento vigente: a execução fica presa às condições em
    // que foi feita, mesmo que o robô mude depois.
    const [currentVersion] = await db
      .select({ id: testVersions.id })
      .from(testVersions)
      .where(eq(testVersions.testId, owned.id))
      .orderBy(desc(testVersions.number))
      .limit(1);

    const created = await insertNextExecution({
      testId: input.testId,
      notes: typeof input.notes === "string" ? input.notes.trim().slice(0, MAX_NOTES) || null : null,
      results,
      trainingSessionId,
      createdBy: operatorId,
      versionId: currentVersion?.id ?? null,
    });

    if (owned.teamId) {
      await publishExecutionActivity({
        teamId: owned.teamId,
        actorId: scope.userId,
        test: { id: owned.id, name: owned.name },
        previousRows,
        created,
        trainingSessionId,
      });
    }

    // Stage Integrity: roda depois de salvar e nunca impede o lançamento.
    await checkExecution(scope.userId, { id: owned.id, name: owned.name }, created);

    revalidatePath(`/dashboard/labtest/${input.testId}`);

    return created;
  });
}

/**
 * Feed da equipe: "rodou N execuções" (agregado) e, se bater o melhor placar
 * anterior do teste, "novo recorde". Falhas aqui nunca derrubam o lançamento.
 */
async function publishExecutionActivity(params: {
  teamId: string;
  actorId: string;
  test: { id: string; name: string };
  previousRows: (typeof testExecutions.$inferSelect)[];
  created: typeof testExecutions.$inferSelect;
  trainingSessionId: string | null;
}) {
  let score: number | null = null;
  let previousBest: number | null = null;
  try {
    const scored = await scoreExecutions([...params.previousRows, params.created]);
    score = scored.find((e) => e.id === params.created.id)?.score ?? null;
    const previous = scored
      .filter((e) => e.id !== params.created.id && e.score !== null)
      .map((e) => e.score as number);
    previousBest = previous.length ? Math.max(...previous) : null;
  } catch (error) {
    console.error("[stagebook] falha ao pontuar execução para o feed:", describeError(error));
  }

  await recordTeamActivity({
    teamId: params.teamId,
    actorId: params.actorId,
    verb: "test.executed",
    entityType: "test",
    entityId: params.test.id,
    data: {
      name: params.test.name,
      ...(score !== null ? { bestScore: score, lastScore: score } : {}),
      ...(params.trainingSessionId ? { sessionId: params.trainingSessionId } : {}),
    },
  });

  if (score !== null && previousBest !== null && score > previousBest) {
    await recordTeamActivity({
      teamId: params.teamId,
      actorId: params.actorId,
      verb: "test.record",
      entityType: "test",
      entityId: params.test.id,
      data: { name: params.test.name, score, previous: previousBest },
      aggregate: false,
    });
  }
}

/* =========================================================================
 * listTests — listagem do painel, do teste executado mais recentemente para
 * o mais antigo (testes sem execução entram pela data de criação)
 * ========================================================================= */

export async function listTests() {
  const scope = await resolveToolScope("labtest");

  const stats = db
    .select({
      testId: testExecutions.testId,
      lastExecutedAt: sql<string | Date | null>`max(${testExecutions.createdAt})`.as("last_executed_at"),
      executionCount: sql<number>`count(*)::int`.as("execution_count"),
    })
    .from(testExecutions)
    .groupBy(testExecutions.testId)
    .as("exec_stats");

  const rows = await db
    .select({ test: tests, lastExecutedAt: stats.lastExecutedAt, executionCount: stats.executionCount })
    .from(tests)
    .leftJoin(stats, eq(stats.testId, tests.id))
    .where(testScope(scope))
    .orderBy(sql`coalesce(${stats.lastExecutedAt}, ${tests.createdAt}) desc`, desc(tests.createdAt));

  return rows.map(({ test, lastExecutedAt, executionCount }) => ({
    ...test,
    // Agregados vêm como texto no driver HTTP do Neon.
    lastExecutedAt: lastExecutedAt ? new Date(lastExecutedAt) : null,
    executionCount: Number(executionCount ?? 0),
  }));
}

/**
 * Pontuação da última execução de cada teste (null quando o modo não é de
 * pontuação, ex.: calibração). Só considera testes do escopo atual.
 */
export async function getLatestExecutionScores(testIds: string[]): Promise<Record<string, number | null>> {
  const scope = await resolveToolScope("labtest");
  const wanted = requireUuidList(testIds, "teste");
  if (!wanted.length) return {};

  const latest = await db
    .selectDistinctOn([testExecutions.testId], { exec: testExecutions })
    .from(testExecutions)
    .innerJoin(tests, eq(tests.id, testExecutions.testId))
    .where(and(inArray(testExecutions.testId, wanted), testScope(scope)))
    .orderBy(testExecutions.testId, desc(testExecutions.createdAt));

  const scored = await scoreExecutions(latest.map((r) => r.exec));
  return Object.fromEntries(scored.map((s) => [s.testId, s.score]));
}

export async function updateLabTestStatus({
  testId,
  status,
}: {
  testId: string;
  status: string;
}) {
  return runAction(async () => {
    assertTestId(testId);
    const scope = await resolveToolScope("labtest");
    const [existing] = await db
      .select({ status: tests.status, completedAt: tests.completedAt })
      .from(tests)
      .where(and(eq(tests.id, testId), testScope(scope)))
      .limit(1);

    if (!existing) throw new ValidationError("Teste não encontrado ou sem permissão.");
    if (normalizeStatus(existing.status) === "cancelado") {
      throw new ValidationError("Um teste cancelado não pode ter o estado alterado.");
    }
    const nextStatus = normalizeStatus(status);
    if (!nextStatus) throw new ValidationError("Estado do teste inválido.");
    if (nextStatus === "reaberto") {
      throw new ValidationError("Use a confirmação de reabertura nas configurações do teste.");
    }
    if (
      normalizeStatus(existing.status) === "concluido" &&
      nextStatus !== "concluido"
    ) {
      throw new ValidationError("Este teste está concluído e não aceita novos lançamentos.");
    }

    const [updated] = await db
      .update(tests)
      .set({
        status: nextStatus,
        updatedAt: new Date(),
        ...(nextStatus === "concluido" && !existing.completedAt
          ? { completedAt: new Date() }
          : {}),
      })
      .where(and(eq(tests.id, testId), eq(tests.status, existing.status), testScope(scope)))
      .returning();

    if (!updated) {
      throw new ValidationError("Teste não encontrado ou sem permissão.");
    }

    return updated;
  });
}