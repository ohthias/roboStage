import { beforeAll, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { leagues, userPreferences, users } from "@/db/schema";
import * as account from "@/features/stagebook/actions/account";
import { completeOnboarding } from "@/features/onboarding/actions";
import { actAs } from "./helpers/context";
import { applySchema } from "./helpers/db";

vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => ({ userId: (await import("./helpers/context")).requestContext.userId }),
  clerkClient: async () => ({
    users: {
      getUser: async () => ({ emailAddresses: [{ emailAddress: "ana@example.com" }], imageUrl: null }),
      updateUser: async () => ({}),
      updateUserMetadata: async () => ({}),
    },
  }),
}));

beforeAll(async () => {
  await applySchema();
  // `batch` só existe no driver do Neon.
  Object.assign(db, { batch: async (ops: PromiseLike<unknown>[]) => { for (const op of ops) await op; } });
});

it("a faixa de idade é respondida uma vez e não muda mais", async () => {
  const [league] = await db.insert(leagues).values({ code: "OBR", name: "OBR" }).returning();
  const input = {
    name: "Ana Souza", personaType: "competidor", acceptedLegal: true, allowTeamInvites: false, emailProductUpdates: false,
    leagues: [{ leagueId: league.id, relationType: "interessado" }],
  };
  const send = (over: object) => completeOnboarding({ ...input, ...over } as never);
  const row = async () => (await db.select().from(users).where(eq(users.id, "user_ana")))[0];
  actAs("user_ana");

  expect(await send({})).toMatchObject({ ok: false, error: "Escolha a sua faixa de idade." });
  // Deu certo = vai para o painel.
  await expect(send({ ageBand: "12_17" })).rejects.toThrow("NEXT_REDIRECT /dashboard");
  expect((await row()).ageBand).toBe("12_17");

  // Refaz o cadastro dizendo ser adulto: nada muda, e as proteções continuam.
  await expect(send({ ageBand: "18_plus", emailProductUpdates: true })).rejects.toThrow("NEXT_REDIRECT /dashboard");
  expect((await row()).ageBand).toBe("12_17");
  const [prefs] = await db.select().from(userPreferences).where(eq(userPreferences.userId, "user_ana"));
  expect(prefs.emailProductUpdates).toBe(false);

  expect(Object.keys(account).filter((name) => /age|idade/i.test(name))).toEqual([]);
});
