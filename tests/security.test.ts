import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { boardCardDocuments, boardCards, boardColumns, boards, documents, eetGuardianRequests, notifications, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { contentSecurityPolicy, securityHeaders } from "@/lib/security/headers";
import { bearerMatches, serverSalt } from "@/lib/security/secrets";
import { getCardLinks } from "@/features/stagebook/kanban/actions/board";
import { updatePreferences } from "@/features/stagebook/actions/preferences";
import { applyRetention } from "@/features/account/lib/retention.server";
import { missingOnboardingFields } from "@/features/onboarding/lib/completeness";
import { LEGAL_VERSION } from "@/features/account/lib/legal-version";
import { requiresAuth } from "@/features/leagues/shared/lib/routes";
import nextConfig from "@/next.config";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

beforeAll(applySchema);

/* ------------------------------------------------ toda ação tem porteira */

const GUARD =
  /requireAuthenticatedUser|resolveStagebookScope|requireStagebookAccess|requireTeamAccess|requireModerator|requireUser\(|await auth\(|currentUser\(/;

/** Ações sem login, de propósito. Cada uma diz como se protege. */
const PUBLIC_ACTIONS: Record<string, string> = {
  "features/emotions/actions/guardian.ts:answerGuardianRequest": "código de 256 bits do link enviado ao responsável",
};
/** Só repassam para uma função que confere o acesso em outro arquivo. */
const DELEGATES: Record<string, string> = {
  "features/emotions/actions/reflections.ts:getMyReflections": "lib/queries.ts (requireUser)",
  "features/labtest/actions/labtest.ts:createTestExecution": "actions/create.ts",
  "features/stagebook/documents/actions/embeds.ts:getEmbedLabTest": "getLabTestViewData",
};

function* sources(dir: string): Generator<string> {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* sources(p);
    else if (/\.tsx?$/.test(e.name)) yield p;
  }
}

function unguarded(file: string): string[] {
  const text = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const first = sf.statements[0];
  if (!first || !ts.isExpressionStatement(first) || !ts.isStringLiteral(first.expression) || first.expression.text !== "use server") return [];
  const bodies = new Map<string, string>();
  const exported: string[] = [];
  const add = (name: string, node: ts.Node, st: ts.Statement) => {
    bodies.set(name, node.getText());
    if (ts.canHaveModifiers(st) && ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) exported.push(name);
  };
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name) add(st.name.text, st, st);
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (d.initializer) add(d.name.getText(), d.initializer, st);
  }
  const ok = (name: string, seen = new Set<string>()): boolean => {
    if (seen.has(name)) return false;
    seen.add(name);
    const body = bodies.get(name) ?? "";
    return GUARD.test(body) || [...bodies.keys()].some((o) => o !== name && new RegExp(`\\b${o}\\s*\\(`).test(body) && ok(o, seen));
  };
  return exported.filter((name) => !ok(name)).map((name) => `${file}:${name}`);
}

describe("Server Actions", () => {
  it("toda função exportada confere o acesso (ou está na lista de exceções)", () => {
    const open = ["features", "app"].flatMap((d) => [...sources(d)]).flatMap(unguarded);
    expect(open.sort()).toEqual([...Object.keys(PUBLIC_ACTIONS), ...Object.keys(DELEGATES)].sort());
  });

  it("getCardLinks só responde para quem está no espaço do quadro", async () => {
    const teamId = await createTeam("Kanban", [{ userId: "k_dona", role: "owner" }]);
    await createUser("k_fora");
    const [board] = await db.insert(boards).values({ teamId, name: "Q", createdBy: "k_dona" }).returning();
    const [col] = await db.insert(boardColumns).values({ boardId: board.id, name: "A" }).returning();
    const [card] = await db.insert(boardCards).values({ boardId: board.id, columnId: col.id, title: "C", createdBy: "k_dona" }).returning();
    const [doc] = await db.insert(documents).values({ teamId, title: "Segredo", createdBy: "k_dona" }).returning();
    await db.insert(boardCardDocuments).values({ cardId: card.id, documentId: doc.id, createdBy: "k_dona" } as never);

    actAs("k_dona", teamId);
    expect((await getCardLinks(board.id, card.id)).documents.map((d) => d.title)).toEqual(["Segredo"]);
    actAs(null);
    await expect(getCardLinks(board.id, card.id)).rejects.toThrow();
    actAs("k_fora", teamId);
    await expect(getCardLinks(board.id, card.id)).rejects.toThrow();
    // Um quadro próprio não abre o card de outro quadro.
    const [mine] = await db.insert(boards).values({ userId: "k_fora", name: "Meu", createdBy: "k_fora" }).returning();
    actAs("k_fora");
    await expect(getCardLinks(mine.id, card.id)).rejects.toThrow("Card não encontrado");
  });
});

describe("cabeçalhos", () => {
  it("next.config.ts envia os cabeçalhos em todas as rotas", async () => {
    const rules = await nextConfig.headers!();
    const all = rules.find((r) => r.source === "/:path*");
    const names = all?.headers.map((h) => h.key);
    for (const { key } of securityHeaders({})) expect(names).toContain(key);
  });
  it("a CSP libera só o que o site usa", () => {
    const csp = contentSecurityPolicy({ publishableKey: `pk_live_${Buffer.from("clerk.robostage.com.br$").toString("base64")}` });
    expect(csp).toContain("https://clerk.robostage.com.br");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toContain("vercel.live");
    expect(csp.match(/script-src [^;]+/)![0]).not.toMatch(/ https:( |$)/);
  });
});

describe("segredos", () => {
  it("o sal nunca é um valor fixo em produção", () => {
    expect(serverSalt("x", "proprio")).toBe("proprio");
    const env = process.env as Record<string, string | undefined>;
    const before = { k: env.CLERK_SECRET_KEY, n: env.NODE_ENV };
    env.CLERK_SECRET_KEY = "a";
    const a = serverSalt("x", undefined);
    env.CLERK_SECRET_KEY = "b";
    expect(serverSalt("x", undefined)).not.toBe(a);
    delete env.CLERK_SECRET_KEY;
    env.NODE_ENV = "production";
    expect(() => serverSalt("x", undefined)).toThrow();
    env.NODE_ENV = before.n;
    if (before.k) env.CLERK_SECRET_KEY = before.k;
  });
  it("Bearer: sem segredo configurado, ninguém entra", () => {
    const req = (v?: string) => new Request("https://x.test", v ? { headers: { authorization: v } } : {});
    expect(bearerMatches(req("Bearer abc"), "abc")).toBe(true);
    expect(bearerMatches(req("Bearer abd"), "abc")).toBe(false);
    expect(bearerMatches(req(), "abc")).toBe(false);
    expect(bearerMatches(req("Bearer "), "")).toBe(false);
  });
  it("a cópia dos dados exige login; a rotina de limpeza usa segredo próprio", () => {
    expect(requiresAuth("/api/conta/dados")).toBe(true);
    expect(requiresAuth("/api/cron/retencao")).toBe(false);
  });
});

describe("idade e aceite", () => {
  const full = {
    name: "Ana", personaType: "competidor", onboardingCompletedAt: new Date(), hasPreferences: true,
    leagues: [{ relationType: "interessado" as const, teamName: null, season: null }],
    ageBand: "12_17", legalVersion: LEGAL_VERSION,
  };
  it("sem faixa de idade ou com Termos antigos, o cadastro fica pendente", () => {
    expect(missingOnboardingFields(full)).toEqual([]);
    expect(missingOnboardingFields({ ...full, ageBand: null })).toEqual(["age"]);
    expect(missingOnboardingFields({ ...full, legalVersion: "2025-01-01" })).toEqual(["legal"]);
  });
  it("menor não liga e-mails de novidades; adulto liga e desliga", async () => {
    await createUser("p_menor");
    await createUser("p_adulto");
    await db.update(users).set({ ageBand: "12_17" }).where(eq(users.id, "p_menor"));
    await db.update(users).set({ ageBand: "18_plus" }).where(eq(users.id, "p_adulto"));
    actAs("p_menor");
    expect((await updatePreferences({ emailProductUpdates: true })).ok).toBe(false);
    actAs("p_adulto");
    expect(await updatePreferences({ emailProductUpdates: true })).toMatchObject({ ok: true, data: { emailProductUpdates: true } });
    expect(await updatePreferences({ emailProductUpdates: false })).toMatchObject({ ok: true, data: { emailProductUpdates: false } });
  });
});

describe("prazos de guarda", () => {
  it("apaga só o que venceu", async () => {
    await createUser("r_ana");
    const old = new Date(Date.now() - 400 * 864e5);
    await db.insert(notifications).values([
      { userId: "r_ana", type: "x", title: "velha", createdAt: old },
      { userId: "r_ana", type: "x", title: "nova" },
    ]);
    expect(await applyRetention()).toMatchObject({ notificacoes: 1 });
    expect((await db.select().from(notifications).where(eq(notifications.userId, "r_ana"))).map((n) => n.title)).toEqual(["nova"]);
    expect(await db.select().from(eetGuardianRequests)).toHaveLength(0);
  });
});
