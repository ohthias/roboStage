import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ts from "typescript";
import * as zip from "@zip.js/zip.js";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { boardCardDocuments, boardCards, boardColumns, boards, documents, eetGuardianRequests, notifications, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { contentSecurityPolicy, FILE_CSP, FILE_ROUTES, securityHeaders } from "@/lib/security/headers";
import { createFileLink } from "@/lib/security/file-links";
import { describeError, maskSecrets } from "@/lib/security/log";
import { GET as fileRoute } from "@/app/api/arquivos/[token]/route";
import { readStudioModel } from "@/features/quickbrick/notebook/lib/studio-model.server";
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

const r2 = vi.hoisted(() => ({ type: "image/png" }));
vi.mock("@/lib/r2", () => ({
  isR2Configured: () => true,
  fetchObject: async (_key: string, range: string | null) =>
    new Response(range ? "ab" : "abcde", { status: range ? 206 : 200, headers: { "content-type": r2.type, ...(range ? { "content-range": "bytes 0-1/5" } : {}) } }),
}));

beforeAll(applySchema);

/* ------------------------------------------------ toda ação tem porteira */

const GUARD =
  /requireAuthenticatedUser|resolveStagebookScope|resolveToolScope|requireStagebookAccess|requireTeamAccess|requireModerator|managerScope|requireUser\(|await auth\(|currentUser\(/;

/** Ações sem login, de propósito. Cada uma diz como se protege. */
const PUBLIC_ACTIONS: Record<string, string> = {
  "features/emotions/actions/guardian.ts:answerGuardianRequest": "código de 256 bits do link enviado ao responsável",
  // Prova sem login: o código (com limite de erros) ou a tentativa deste aparelho/conta, em ensino/lib/answer.server.ts.
  "features/ensino/actions/answer.ts:openExam": "findExam",
  "features/ensino/actions/answer.ts:beginExam": "findExam + limite por rede",
  "features/ensino/actions/answer.ts:saveAnswers": "findExam + ownAttempt",
  "features/ensino/actions/answer.ts:finishExam": "findExam + ownAttempt",
};
/** Só repassam para uma função que confere o acesso em outro arquivo. */
const DELEGATES: Record<string, string> = {
  "features/emotions/actions/reflections.ts:getMyReflections": "lib/queries.ts (requireUser)",
  "features/labtest/actions/labtest.ts:createTestExecution": "actions/create.ts",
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
  it("arquivos de pessoas têm regra própria, sem script, depois da geral", async () => {
    const rules = await nextConfig.headers!();
    const general = rules.findIndex((r) => r.source === "/:path*");
    for (const source of FILE_ROUTES) {
      const i = rules.findIndex((r) => r.source === source);
      expect(i).toBeGreaterThan(general);
      expect(rules[i].headers).toContainEqual({ key: "Content-Security-Policy", value: FILE_CSP });
    }
    // Toda rota que usa fileResponse (direto ou pela capa) está na lista.
    const routes = [...sources("app/api")].filter((f) => /fileResponse\(|serveStoryCover\(/.test(readFileSync(f, "utf8")));
    const prefixes = FILE_ROUTES.map((r) => `app${r.replace("/:path*", "/")}`);
    expect(routes.filter((f) => !prefixes.some((p) => f.startsWith(p)))).toEqual([]);
    expect(FILE_CSP).not.toMatch(/script-src/);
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

/* ------------------------------------------------ chaves fora do navegador */

describe("chaves", () => {
  it("variável secreta só é lida em arquivo de servidor", () => {
    const bad: string[] = [];
    for (const file of ["app", "features", "lib", "components", "db", "hooks"].filter((d) => existsSync(d)).flatMap((d) => [...sources(d)])) {
      const text = readFileSync(file, "utf8");
      const secret = [...text.matchAll(/process\.env\.([A-Z0-9_]+)/g)].some(([, n]) => !n.startsWith("NEXT_PUBLIC_") && !["NODE_ENV", "VERCEL_ENV"].includes(n));
      if (secret && !/^import "server-only";/m.test(text) && !/^"use server";/m.test(text) && !/^app\/.*route\.ts$/.test(file)) bad.push(file);
    }
    expect(bad).toEqual([]);
  });
  it("variável pública nova passa por aqui antes", () => {
    const names = new Set<string>();
    for (const d of ["app", "features", "lib", "components", "db"]) for (const f of sources(d)) for (const [n] of readFileSync(f, "utf8").matchAll(/NEXT_PUBLIC_[A-Z0-9_]+/g)) names.add(n);
    names.delete("NEXT_PUBLIC_");
    expect([...names].sort()).toEqual(["NEXT_PUBLIC_APP_VERSION", "NEXT_PUBLIC_LDRAW_LIBRARY_URL", "NEXT_PUBLIC_SHOWLIVE_URL"]);
  });
  it("os registros não levam dados da consulta nem senhas", () => {
    const e = new Error('Failed query: select 1 where email = $1\nparams: ana@x.com', { cause: new Error("value too long") });
    expect(describeError(e)).toBe("Error: value too long");
    const masked = maskSecrets("postgresql://dono:senha123@ep.neon.tech/db ana@escola.com X-Amz-Credential=AKID%2F2026&x=1 sk_live_abcdefghij");
    for (const leak of ["senha123", "ana@escola", "AKID", "abcdefghij"]) expect(masked).not.toContain(leak);
  });
  it("o conferidor do build acha um segredo e não o imprime", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "rs-"));
    mkdirSync(path.join(dir, "static"));
    const run = (env = {}) => spawnSync("node", ["scripts/check-client-secrets.mjs", dir], { encoding: "utf8", env: { PATH: process.env.PATH, ...env } as unknown as NodeJS.ProcessEnv });
    writeFileSync(path.join(dir, "static", "a.js"), 'const a="tudo certo", b="pk_live_abc"');
    expect(run({ CRON_SECRET: "valor-secreto-1" }).status).toBe(0);
    writeFileSync(path.join(dir, "static", "b.js"), 'x="valor-secreto-1"');
    const r = run({ CRON_SECRET: "valor-secreto-1" });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("CRON_SECRET");
    expect(r.stderr).not.toContain("valor-secreto-1");
    writeFileSync(path.join(dir, "static", "b.js"), `x="sk_live_${"a".repeat(24)}"`);
    expect(run().status).toBe(1);
  });
});

describe("links de arquivo", () => {
  const get = (url: string, headers = {}) =>
    fileRoute(new Request(`https://x.test${url}`, { headers }), { params: Promise.resolve({ token: url.split("/").pop()! }) });

  it("não mostra nada do armazenamento, e só abre para quem pediu", async () => {
    actAs("f_ana");
    const url = await createFileLink("engrena/personal/segredo.png", { fileName: "robô.png" });
    expect(url).toMatch(/^\/api\/arquivos\/[\w-]+$/);
    expect(Buffer.from(url.split("/").pop()!, "base64url").toString("latin1")).not.toContain("segredo");

    r2.type = "image/png";
    const ok = await get(url);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-disposition")).toContain("filename*=UTF-8''rob%C3%B4.png");
    expect(ok.headers.get("content-security-policy")).toBe(FILE_CSP);

    actAs("f_outra");
    expect((await get(url)).status).toBe(404);
    actAs(null);
    expect((await get(url)).status).toBe(401);
    await expect(createFileLink("x")).rejects.toThrow("sem sessão");
  });
  it("recusa link vencido ou adulterado", async () => {
    actAs("f_ana");
    expect((await get(await createFileLink("a.png", { expiresIn: -1 }))).status).toBe(404);
    const good = await createFileLink("a.png");
    const token = good.split("/").pop()!;
    const flipped = token.slice(0, 50) + (token[50] === "A" ? "B" : "A") + token.slice(51);
    expect((await get(`/api/arquivos/${flipped}`)).status).toBe(404);
  });
  it("HTML enviado por alguém vira download; vídeo aceita trechos", async () => {
    actAs("f_ana");
    r2.type = "text/html";
    const html = await get(await createFileLink("a.html"));
    expect(html.headers.get("content-type")).toBe("application/octet-stream");
    expect(html.headers.get("content-disposition")).toMatch(/^attachment/);
    r2.type = "video/mp4";
    const part = await get(await createFileLink("a.mp4"), { range: "bytes=0-1" });
    expect(part.status).toBe(206);
    expect(part.headers.get("content-range")).toBe("bytes 0-1/5");
  });
});

describe("arquivo do Studio", () => {
  it("abre no servidor com a senha, sem mandá-la ao navegador", async () => {
    const w = new zip.ZipWriter(new zip.BlobWriter(), { password: "senha-studio", zipCrypto: true, useWebWorkers: false });
    await w.add("model.ldr", new zip.TextReader("0 Robo\n1 16 0 0 0 1 0 0 0 1 0 0 0 1 3001.dat"));
    const io = await w.close();
    process.env.STUDIO_ZIP_PASSWORD = "senha-studio";
    expect(await readStudioModel(io)).toMatchObject({ text: expect.stringContaining("3001.dat"), thumbnail: null });
    process.env.STUDIO_ZIP_PASSWORD = "errada";
    await expect(readStudioModel(io)).rejects.toThrow();
    delete process.env.STUDIO_ZIP_PASSWORD;
  });
});
