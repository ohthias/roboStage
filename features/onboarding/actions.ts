"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { describeError } from "@/lib/security/log";
import { redirect } from "next/navigation";
import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { isAgeBand, isMinorBand, type AgeBand } from "@/features/account/lib/age";
import { LEGAL_VERSION } from "@/features/account/lib/legal-version";
import { recordAccountEvent } from "@/features/trust/lib/records.server";
import { legalAcceptances, leagues, userLeagueInterests, userPreferences, users } from "@/db/schema";
import { isPersonaType, type PersonaType } from "@/features/stagebook/lib/persona";
import {
  describeMissing,
  missingOnboardingFields,
} from "@/features/onboarding/lib/completeness";

const RELATION_VALUES = ["participante", "interessado"] as const;

const NAME_MAX = 80;
const TEAM_MAX = 80;
const SEASON_MAX = 40;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PersonaValue = PersonaType;

export type LeagueSelectionInput = {
  leagueId: string;
  relationType: (typeof RELATION_VALUES)[number];
  teamName?: string;
  season?: string;
};

export type OnboardingInput = {
  /** users.name — como a pessoa aparece para a equipe. */
  name: string;
  /** users.persona_type */
  personaType: PersonaValue;
  /** users.age_band */
  ageBand: AgeBand;
  /** Marcou "li e aceito" para a versão atual dos textos legais. */
  acceptedLegal: boolean;
  /** user_league_interests */
  leagues: LeagueSelectionInput[];
  /** user_preferences.allow_team_invites */
  allowTeamInvites: boolean;
  /** user_preferences.email_product_updates (opt-in explícito) */
  emailProductUpdates: boolean;
};

/** Erros de validação voltam como valor: mensagens lançadas são mascaradas em produção. */
export type OnboardingResult = { ok: false; error: string };

function clip(value: string | undefined, max: number) {
  const clean = value?.replace(/\s+/g, " ").trim() ?? "";
  return clean ? clean.slice(0, max) : null;
}

export async function completeOnboarding(
  input: OnboardingInput,
): Promise<OnboardingResult | void> {
  const { userId } = await auth();
  if (!userId) return { ok: false, error: "Sua sessão expirou. Entre de novo." };

  const name = clip(input.name, NAME_MAX);
  if (!name || name.length < 2) {
    return { ok: false, error: "Conte como podemos te chamar (pelo menos 2 letras)." };
  }

  if (!isPersonaType(input.personaType)) {
    return { ok: false, error: "Escolha um perfil válido." };
  }

  // A faixa de idade é respondida uma vez só. Se já existe, vale a gravada,
  // mesmo que o navegador mande outra: senão, um menor desligaria as proteções.
  const existing = await db.query.users.findFirst({ where: eq(users.id, userId) });
  const ageBand = isAgeBand(existing?.ageBand) ? existing.ageBand : input.ageBand;
  if (!isAgeBand(ageBand)) {
    return { ok: false, error: "Escolha a sua faixa de idade." };
  }
  if (input.acceptedLegal !== true) {
    return { ok: false, error: "Para continuar, aceite os Termos de Uso e a Política de Privacidade." };
  }

  if (typeof input.allowTeamInvites !== "boolean" || typeof input.emailProductUpdates !== "boolean") {
    return { ok: false, error: "Preferências inválidas." };
  }

  // Uma linha por liga (a última escolha vence) e só ids com formato válido.
  const byLeague = new Map<string, LeagueSelectionInput>();
  for (const l of Array.isArray(input.leagues) ? input.leagues : []) {
    if (l && UUID_RE.test(l.leagueId) && RELATION_VALUES.includes(l.relationType)) {
      byLeague.set(l.leagueId, l);
    }
  }
  if (byLeague.size === 0) {
    return { ok: false, error: "Selecione ao menos uma competição." };
  }

  // Confere se as ligas existem antes de gravar (evita erro de FK opaco).
  const known = await db
    .select({ id: leagues.id })
    .from(leagues)
    .where(inArray(leagues.id, [...byLeague.keys()]));
  const knownIds = new Set(known.map((k) => k.id));

  const cleanLeagues = [...byLeague.values()]
    .filter((l) => knownIds.has(l.leagueId))
    .map((l) => {
      const participates = l.relationType === "participante";
      return {
        userId,
        leagueId: l.leagueId,
        relationType: l.relationType,
        teamName: participates ? clip(l.teamName, TEAM_MAX) : null,
        season: participates ? clip(l.season, SEASON_MAX) : null,
      };
    });

  if (cleanLeagues.length === 0) {
    return { ok: false, error: "As competições escolhidas não estão mais disponíveis." };
  }

  // Mesma regra do guard do dashboard: nada é gravado com campo faltando.
  const missing = missingOnboardingFields({
    name,
    personaType: input.personaType,
    onboardingCompletedAt: new Date(),
    leagues: cleanLeagues,
    hasPreferences: true,
    ageBand,
    legalVersion: LEGAL_VERSION,
  });
  if (missing.length > 0) {
    return { ok: false, error: `Falta preencher ${describeMissing(missing)}.` };
  }

  const client = await clerkClient();
  const now = new Date();

  // O webhook do Clerk normalmente já criou a linha; isso cobre a corrida
  // entre o webhook e o primeiro acesso.
  let email = existing?.email ?? "";
  let avatarUrl = existing?.avatarUrl ?? null;
  if (!existing) {
    const clerkUser = await client.users.getUser(userId);
    email = clerkUser.emailAddresses[0]?.emailAddress ?? "";
    avatarUrl = clerkUser.imageUrl ?? null;
  }

  const preferences = {
    allowTeamInvites: input.allowTeamInvites,
    // Menores não recebem divulgação, mesmo que o navegador mande "sim".
    emailProductUpdates: input.emailProductUpdates && !isMinorBand(ageBand),
  };
  const consent = { legalVersion: LEGAL_VERSION, legalAcceptedAt: now };

  // neon-http: batch roda tudo numa única transação.
  await db.batch([
    db
      .insert(users)
      .values({
        id: userId,
        email,
        name,
        avatarUrl,
        personaType: input.personaType,
        onboardingCompletedAt: now,
        ageBand,
        ...consent,
      })
      .onConflictDoUpdate({
        target: users.id,
        set: { name, personaType: input.personaType, onboardingCompletedAt: now, updatedAt: now, ageBand: sql`coalesce(${users.ageBand}, ${ageBand})`, ...consent },
      }),
    // Substitui as escolhas anteriores (idempotente ao reabrir o formulário).
    db.delete(userLeagueInterests).where(eq(userLeagueInterests.userId, userId)),
    db.insert(userLeagueInterests).values(cleanLeagues),
    db
      .insert(userPreferences)
      .values({ userId, ...preferences })
      .onConflictDoUpdate({
        target: userPreferences.userId,
        set: { ...preferences, updatedAt: now },
      }),
    // Uma linha por versão: o histórico de aceites aparece na Central.
    db.insert(legalAcceptances).values({ userId, version: LEGAL_VERSION, acceptedAt: now }).onConflictDoNothing(),
  ]);
  if (existing?.legalVersion !== LEGAL_VERSION) await recordAccountEvent(userId, "legal_accepted", { version: LEGAL_VERSION });

  // Mantém o nome igual no Clerk: o webhook user.updated sobrescreve users.name
  // com first/last name do Clerk. Falhar aqui não deve travar o onboarding.
  try {
    const [firstName, ...rest] = name.split(" ");
    await client.users.updateUser(userId, { firstName, lastName: rest.join(" ") });
  } catch (error) {
    console.warn("[onboarding] não foi possível atualizar o nome no Clerk", describeError(error));
  }

  // O proxy lê essa flag direto do token de sessão, sem consultar o banco.
  await client.users.updateUserMetadata(userId, {
    publicMetadata: { onboardingComplete: true },
  });

  redirect("/dashboard");
}