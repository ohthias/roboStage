import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { teamMembers, teams, users } from "@/db/schema";
import type { TeamRole } from "@/features/stagebook/lib/team-permissions";

let applied = false;

/** Cria as tabelas do schema atual no Postgres em memória (uma vez por arquivo). */
export async function applySchema() {
  if (applied) return;
  const { pushSchema } = await import("drizzle-kit/api");
  // `db` aqui é o drizzle/pglite que `tests/setup.ts` colocou no lugar do Neon.
  const { apply } = await pushSchema(schema, db as never);
  await apply();
  applied = true;
}

export async function createUser(id: string) {
  await db.insert(users).values({ id, email: `${id}@example.com`, name: id }).onConflictDoNothing();
  return id;
}

export async function createTeam(
  name: string,
  members: Array<{ userId: string; role: TeamRole }>,
) {
  for (const member of members) await createUser(member.userId);
  const [team] = await db
    .insert(teams)
    .values({ name, createdBy: members[0].userId })
    .returning({ id: teams.id });
  await db
    .insert(teamMembers)
    .values(members.map((member) => ({ teamId: team.id, ...member })));
  return team.id;
}

/**
 * Ligas como estão cadastradas em produção (códigos com espaço/tabulação
 * sobrando inclusive). "OBR" liga as duas ligas da OBR (Resgate e Artística).
 */
export const REAL_LEAGUES: Record<string, { code: string; name: string }[]> = {
  FLL: [{ code: "FLLc", name: "FIRST LEGO League Challenge" }],
  FE: [{ code: "FLL Future Edition\t", name: "FIRST LEGO League Future Edition" }],
  FTC: [{ code: "FTC", name: "FIRST Tech Challenge" }],
  OBR_ART: [{ code: "OBR Artística", name: "Olimpíada Brasileira de Robótica- Artística" }],
  OBR_RES: [{ code: "OBR Resgate\t", name: "Olimpíada Brasileira de Robótica- Resgate" }],
};
REAL_LEAGUES.OBR = [...REAL_LEAGUES.OBR_RES, ...REAL_LEAGUES.OBR_ART];

/** Liga o usuário a ligas (cria a liga se ainda não existir). */
export async function joinLeagues(
  userId: string,
  keys: string[],
  relationType: "participante" | "interessado" = "participante",
) {
  const { eq } = await import("drizzle-orm");
  for (const { code, name } of keys.flatMap((k) => REAL_LEAGUES[k] ?? [{ code: k, name: k }])) {
    let [league] = await db.select().from(schema.leagues).where(eq(schema.leagues.code, code));
    if (!league) {
      [league] = await db.insert(schema.leagues).values({ code, name }).returning();
    }
    await db
      .insert(schema.userLeagueInterests)
      .values({ userId, leagueId: league.id, relationType })
      .onConflictDoUpdate({
        target: [schema.userLeagueInterests.userId, schema.userLeagueInterests.leagueId],
        set: { relationType },
      });
  }
}
