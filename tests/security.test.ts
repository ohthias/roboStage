// Segurança do que fica na frente das ações: rotas de API, cabeçalhos, segredos,
// arquivos e registros. O isolamento entre contas está em isolamento.test.ts, e
// injeção, limites de uso e travas do banco, em attacks.test.ts.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import * as zip from "@zip.js/zip.js";
import { eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as fileRoute } from "@/app/api/arquivos/[token]/route";
import { db } from "@/db/client";
import { boardCardDocuments, boardCards, boardColumns, boards, documents, eetGuardianRequests, notifications, quickscoutRateLimits, users } from "@/db/schema";
import { LEGAL_VERSION } from "@/features/account/lib/legal-version";
import { applyRetention } from "@/features/account/lib/retention.server";
import { PUBLIC_API_PREFIXES, requiresAuth } from "@/features/leagues/shared/lib/routes";
import { missingOnboardingFields } from "@/features/onboarding/lib/completeness";
import { readStudioModel } from "@/features/quickbrick/notebook/lib/studio-model.server";
import { updatePreferences } from "@/features/stagebook/actions/preferences";
import { getCardLinks } from "@/features/stagebook/kanban/actions/board";
import { FILE_CSP, FILE_ROUTES, contentSecurityPolicy, securityHeaders } from "@/lib/security/headers";
import { createFileLink } from "@/lib/security/file-links";
import { describeError, maskSecrets } from "@/lib/security/log";
import { bearerMatches, serverSalt } from "@/lib/security/secrets";
import nextConfig from "@/next.config";
import vercel from "@/vercel.json";
import { sources } from "./helpers/actions-scan";
import { actAs } from "./helpers/context";
import { applySchema, createTeam, createUser } from "./helpers/db";

const r2 = vi.hoisted(() => ({ type: "image/png" }));
vi.mock("@/lib/r2", () => ({
  isR2Configured: () => true,
  fetchObject: async (_key: string, range: string | null) =>
    new Response(range ? "ab" : "abcde", {
      status: range ? 206 : 200,
      headers: { "content-type": r2.type, ...(range ? { "content-range": "bytes 0-1/5" } : {}) },
    }),
}));

beforeAll(applySchema);
// `stubEnv` volta ao valor de antes mesmo se o teste falhar no meio.
afterEach(() => {
  vi.unstubAllEnvs();
  actAs(null);
});

const SOURCE_DIRS = ["app", "features", "lib", "components", "db", "hooks"].filter((d) => existsSync(d));
const allSources = () => SOURCE_DIRS.flatMap((d) => [...sources(d)]);
const ID = "11111111-1111-4111-8111-111111111111";

/* ------------------------------------------------------------- rotas de API */

type Handler = (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response> | Response;
const routeFiles = [...sources("app")].filter((f) => /route\.tsx?$/.test(f));
/** "app/(public)/news/[slug]/ics/route.ts" → "/news/x/ics" (com um valor em cada parâmetro). */
const urlOf = (file: string) => {
  const p = path.dirname(file).replace(/^app/, "").replace(/\/\([^)]+\)/g, "");
  return p.replace(/\[(\w+)\]/g, (_m, k) => PARAMS[k] ?? ID);
};
const PARAMS: Record<string, string> = { kind: "document", token: "a".repeat(60), slug: "termos", asset: ID, season: "2025", eventCode: "BRSP", teamNumber: "1", id: ID };
const run = async (file: string, method: string, init: RequestInit = {}) => {
  const mod = (await import(path.resolve(file))) as Record<string, Handler>;
  return mod[method](new Request(`https://x.test${urlOf(file)}`, { method, ...init }), { params: Promise.resolve(PARAMS) });
};

describe("rotas de API", () => {
  /** Rotas sem login. Rota nova cai no teste abaixo até alguém dizer por que é pública. */
  const PUBLIC_ROUTES: Record<string, string> = {
    "/api/aula": "só a imagem que está na aula publicada",
    "/api/cron": "segredo CRON_SECRET",
    "/api/data": "arquivos estáticos do site",
    "/api/faz-parte/cover": "só capa de relato publicado, ou de quem pede",
    "/api/every-emotions-together/cover": "endereço antigo da capa",
    "/api/legal": "textos legais",
    "/api/quickbrick/abrir": "abre um .io do Studio sem guardar nada, com limite por visitante",
    "/api/quickscout": "dados públicos de eventos, com limite por visitante",
    "/api/torque": "jogo: a palavra só sai no fim",
    "/api/revalidate": "segredo NEWS_REVALIDATE_SECRET",
    "/api/webhooks": "assinatura do Clerk",
  };
  const api = routeFiles.filter((f) => f.startsWith("app/api/"));

  it("a lista de rotas públicas é esta, e cada uma existe", () => {
    expect([...PUBLIC_API_PREFIXES].sort()).toEqual(Object.keys(PUBLIC_ROUTES).sort());
    for (const p of PUBLIC_API_PREFIXES) expect(api.some((f) => urlOf(f).startsWith(p)), p).toBe(true);
  });

  const privateRoutes = api.filter((f) => requiresAuth(urlOf(f)));
  it("há rota privada para testar", () => expect(privateRoutes.length).toBeGreaterThanOrEqual(6));
  // O proxy já barra, mas a rota não pode depender só dele.
  it.each(privateRoutes)("%s recusa quem não tem login", async (file) => {
    const methods = [...readFileSync(file, "utf8").matchAll(/export (?:async function|const|function) (GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]);
    expect(methods).not.toEqual([]);
    for (const method of methods) {
      const res = await run(file, method);
      expect([401, 404]).toContain(res.status);
      expect((await res.text()).length).toBeLessThan(200);
    }
  });

  it.each([
    ["app/api/cron/retencao/route.ts", "GET", "CRON_SECRET"],
    ["app/api/cron/eventos/route.ts", "GET", "CRON_SECRET"],
    ["app/api/revalidate/news/route.ts", "POST", "NEWS_REVALIDATE_SECRET"],
  ])("%s só roda com o segredo", async (file, method, name) => {
    vi.stubEnv(name, "");
    expect((await run(file, method, { headers: { authorization: "Bearer " } })).status).toBe(500);
    vi.stubEnv(name, "segredo-de-teste");
    for (const authorization of ["", "Bearer errado", "segredo-de-test", "Bearer undefined"]) {
      expect((await run(file, method, { headers: { authorization } })).status, authorization).toBe(401);
    }
  });

  it("os agendamentos da Vercel apontam para rotas que existem", () => {
    for (const { path: p } of vercel.crons) expect(existsSync(`app${p}/route.ts`), p).toBe(true);
  });

  it("o webhook do Clerk recusa aviso sem assinatura", async () => {
    vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", `whsec_${Buffer.from("a".repeat(32)).toString("base64")}`);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const body = JSON.stringify({ type: "user.deleted", data: { id: "vitima" } });
    await createUser("vitima");
    const res = await run("app/api/webhooks/clerk/route.ts", "POST", { body, headers: { "content-type": "application/json" } });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(await db.select().from(users).where(eq(users.id, "vitima"))).toHaveLength(1);
  });
});

describe("vínculos do cartão", () => {
  it("só respondem para quem está no espaço do quadro", async () => {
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
    // Um quadro próprio não serve de porta para o cartão de outro.
    const [mine] = await db.insert(boards).values({ userId: "k_fora", name: "Meu", createdBy: "k_fora" }).returning();
    actAs("k_fora");
    await expect(getCardLinks(mine.id, card.id)).rejects.toThrow("Card não encontrado");
  });
});

/* -------------------------------------------------------------- cabeçalhos */

describe("cabeçalhos", () => {
  const rules = () => nextConfig.headers!();
  const directive = (csp: string, name: string) => csp.split("; ").find((d) => d.startsWith(`${name} `))?.split(" ").slice(1) ?? [];

  it("vão em todas as rotas, com os valores de hoje", async () => {
    const all = (await rules()).find((r) => r.source === "/:path*")!;
    const sent = Object.fromEntries(all.headers.map((h) => [h.key, h.value]));
    for (const { key } of securityHeaders({})) expect(sent).toHaveProperty(key);
    expect(sent["X-Content-Type-Options"]).toBe("nosniff");
    expect(sent["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(Number(/max-age=(\d+)/.exec(sent["Strict-Transport-Security"])![1])).toBeGreaterThanOrEqual(31_536_000);
    expect(sent["Permissions-Policy"]).toMatch(/camera=\(\), microphone=\(\), geolocation=\(\)/);
  });

  it("arquivo de pessoa tem regra própria, sem script, depois da geral", async () => {
    const list = await rules();
    const general = list.findIndex((r) => r.source === "/:path*");
    for (const source of FILE_ROUTES) {
      const i = list.findIndex((r) => r.source === source);
      expect(i, source).toBeGreaterThan(general);
      expect(list[i].headers).toContainEqual({ key: "Content-Security-Policy", value: FILE_CSP });
    }
    expect(directive(FILE_CSP, "default-src")).toEqual(["'none'"]);
    expect(FILE_CSP).not.toMatch(/script-src/);
  });

  it("toda rota que devolve arquivo está na regra", () => {
    const serving = routeFiles.filter((f) => /fileResponse\(|serveStoryCover\(/.test(readFileSync(f, "utf8")));
    const prefixes = FILE_ROUTES.map((r) => `app${r.replace("/:path*", "/")}`);
    expect(serving.length).toBeGreaterThanOrEqual(4);
    expect(serving.filter((f) => !prefixes.some((p) => f.startsWith(p)))).toEqual([]);
  });

  it("em produção, a CSP libera só o que o site usa", () => {
    const key = `pk_live_${Buffer.from("clerk.robostage.com.br$").toString("base64")}`;
    const csp = contentSecurityPolicy({ publishableKey: key });
    expect(directive(csp, "script-src")).toEqual(["'self'", "'unsafe-inline'", "https://clerk.robostage.com.br", "https://challenges.cloudflare.com", "https://*.protect.clerk.com"]);
    for (const [name, value] of [["default-src", "'self'"], ["object-src", "'none'"], ["frame-ancestors", "'self'"], ["base-uri", "'self'"], ["form-action", "'self'"]]) {
      expect(directive(csp, name), name).toEqual([value]);
    }
    expect(directive(csp, "connect-src")).not.toContain("https:");
    expect(csp).not.toMatch(/unsafe-eval|vercel\.live|ws:/);
  });

  it("o que é de desenvolvimento e de prévia não passa para a produção", () => {
    expect(contentSecurityPolicy({ dev: true })).toContain("'unsafe-eval'");
    expect(contentSecurityPolicy({ preview: true })).toContain("https://vercel.live");
    // Chave pública estranha não injeta nada na política.
    const evil = `pk_live_${Buffer.from("x.com; script-src *$").toString("base64")}`;
    expect(contentSecurityPolicy({ publishableKey: evil })).not.toContain("script-src *");
  });
});

/* ---------------------------------------------------------------- segredos */

describe("segredos", () => {
  it("o sal vem da variável própria ou da chave do Clerk, e nunca é fixo em produção", () => {
    expect(serverSalt("x", "proprio")).toBe("proprio");
    vi.stubEnv("CLERK_SECRET_KEY", "a");
    const a = serverSalt("x", undefined);
    expect(serverSalt("y", undefined)).not.toBe(a);
    vi.stubEnv("CLERK_SECRET_KEY", "b");
    expect(serverSalt("x", undefined)).not.toBe(a);
    vi.stubEnv("CLERK_SECRET_KEY", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => serverSalt("x", undefined)).toThrow(/ausente/);
  });

  it("Bearer: compara o valor inteiro, e sem segredo configurado ninguém entra", () => {
    const req = (v?: string) => new Request("https://x.test", v ? { headers: { authorization: v } } : {});
    expect(bearerMatches(req("Bearer abc"), "abc")).toBe(true);
    expect(bearerMatches(req("bearer abc"), "abc")).toBe(true);
    for (const v of ["Bearer abd", "Bearer ab", "Bearer abcd", undefined]) expect(bearerMatches(req(v), "abc"), v).toBe(false);
    for (const none of ["", undefined]) expect(bearerMatches(req("Bearer "), none)).toBe(false);
  });

  it("variável secreta só é lida em arquivo de servidor", () => {
    const open = new Set(["NODE_ENV", "VERCEL_ENV"]);
    const bad = allSources().filter((file) => {
      const text = readFileSync(file, "utf8");
      // process.env.X, process.env["X"] e const { X } = process.env.
      const names = [
        ...[...text.matchAll(/process\.env(?:\.|\[["'])([A-Z0-9_]+)/g)].map((m) => m[1]),
        ...[...text.matchAll(/\{([^}]*)\}\s*=\s*process\.env\b/g)].flatMap((m) => m[1].split(",").map((n) => n.split(":")[0].trim())),
      ];
      if (!names.some((n) => n && !n.startsWith("NEXT_PUBLIC_") && !open.has(n))) return false;
      return !/^import "server-only";/m.test(text) && !/^"use server";/m.test(text) && !/^app\/.*route\.ts$/.test(file);
    });
    expect(bad).toEqual([]);
  });

  it("variável pública nova passa por aqui antes", () => {
    const names = new Set(allSources().flatMap((f) => readFileSync(f, "utf8").match(/NEXT_PUBLIC_[A-Z0-9_]+/g) ?? []));
    names.delete("NEXT_PUBLIC_");
    expect([...names].sort()).toEqual(["NEXT_PUBLIC_APP_VERSION", "NEXT_PUBLIC_LDRAW_LIBRARY_URL", "NEXT_PUBLIC_SHOWLIVE_URL"]);
  });

  it("nenhuma chave de verdade está escrita no código", () => {
    const KEY = /\b(?:sk_live_[A-Za-z0-9]{10,}|whsec_[A-Za-z0-9+/=]{20,}|re_[A-Za-z0-9]{8,}_[A-Za-z0-9]{10,}|npg_[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{16}|eyJ[\w-]{20,}\.[\w-]{20,}\.[\w-]{10,})\b|postgres(?:ql)?:\/\/[^\s:"'`]+:[^\s@"'`$]{6,}@/;
    expect(allSources().filter((f) => KEY.test(readFileSync(f, "utf8")))).toEqual([]);
  });

  it("os registros não levam dados da consulta nem senhas", () => {
    const failed = new Error("Failed query: select 1 where email = $1\nparams: ana@x.com", { cause: new Error("value too long") });
    expect(describeError(failed)).toBe("Error: value too long");
    expect(describeError(new Error("Failed query: x\nparams: ana@x.com"))).not.toContain("ana@x.com");
    expect(describeError({ senha: "x" })).toBe("object");
    const masked = maskSecrets("postgresql://dono:senha123@ep.neon.tech/db ana@escola.com X-Amz-Credential=AKID%2F2026&x=1 sk_live_abcdefghij");
    for (const leak of ["senha123", "ana@escola", "AKID", "abcdefghij"]) expect(masked).not.toContain(leak);
  });

  describe("conferidor do build", () => {
    const scan = (files: Record<string, string>, env: Record<string, string> = {}) => {
      const dir = mkdtempSync(path.join(tmpdir(), "rs-"));
      try {
        mkdirSync(path.join(dir, "static"));
        for (const [name, text] of Object.entries(files)) writeFileSync(path.join(dir, "static", name), text);
        return spawnSync("node", ["scripts/check-client-secrets.mjs", dir], { encoding: "utf8", env: { PATH: process.env.PATH, ...env } as unknown as NodeJS.ProcessEnv });
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    };
    it("deixa passar um build limpo", () => {
      expect(scan({ "a.js": 'const a="tudo certo", b="pk_live_abc"' }, { CRON_SECRET: "valor-secreto-1" }).status).toBe(0);
    });
    it("acha o valor de uma variável secreta e não o imprime", () => {
      const r = scan({ "b.js": 'x="valor-secreto-1"' }, { CRON_SECRET: "valor-secreto-1" });
      expect(r.status).toBe(1);
      expect(r.stderr).toContain("CRON_SECRET");
      expect(r.stdout + r.stderr).not.toContain("valor-secreto-1");
    });
    it("acha uma chave pelo formato, mesmo sem a variável", () => {
      expect(scan({ "c.js": `x="sk_live_${"a".repeat(24)}"` }).status).toBe(1);
    });
  });
});

/* ------------------------------------------------------ dados das pessoas */

describe("idade, aceite e prazos de guarda", () => {
  const full = {
    name: "Ana",
    personaType: "competidor",
    onboardingCompletedAt: new Date(),
    hasPreferences: true,
    leagues: [{ relationType: "interessado" as const, teamName: null, season: null }],
    ageBand: "12_17",
    legalVersion: LEGAL_VERSION,
  };
  it("sem faixa de idade ou com Termos antigos, o cadastro fica pendente", () => {
    expect(missingOnboardingFields(full)).toEqual([]);
    expect(missingOnboardingFields({ ...full, ageBand: null })).toEqual(["age"]);
    expect(missingOnboardingFields({ ...full, legalVersion: "2025-01-01" })).toEqual(["legal"]);
  });

  it.each([
    ["12_17", false],
    ["18_plus", true],
  ] as const)("faixa %s: pode ligar e-mails de novidades = %s", async (ageBand, can) => {
    const id = `idade_${ageBand}`;
    await createUser(id);
    await db.update(users).set({ ageBand }).where(eq(users.id, id));
    actAs(id);
    expect((await updatePreferences({ emailProductUpdates: true })).ok).toBe(can);
    // Desligar, qualquer pessoa pode.
    expect(await updatePreferences({ emailProductUpdates: false })).toMatchObject({ ok: true, data: { emailProductUpdates: false } });
  });

  it("a limpeza apaga só o que venceu, e repetir não apaga mais", async () => {
    await createUser("r_ana");
    const old = new Date(Date.now() - 400 * 864e5);
    await db.insert(notifications).values([
      { userId: "r_ana", type: "x", title: "velha", createdAt: old },
      { userId: "r_ana", type: "x", title: "nova" },
    ]);
    expect(await applyRetention()).toMatchObject({ notificacoes: 1 });
    expect(await applyRetention()).toMatchObject({ notificacoes: 0 });
    expect((await db.select().from(notifications).where(eq(notifications.userId, "r_ana"))).map((n) => n.title)).toEqual(["nova"]);
    expect(await db.select().from(eetGuardianRequests)).toHaveLength(0);
  });

  it("a cópia dos dados é só da própria conta e tem limite", async () => {
    const { GET } = await import("@/app/api/conta/dados/route");
    await db.delete(quickscoutRateLimits);
    await createUser("copia");
    expect((await GET()).status).toBe(401);
    actAs("copia");
    const first = await GET();
    expect(first.headers.get("cache-control")).toBe("private, no-store");
    const text = await first.text();
    expect(text).toContain("copia@example.com");
    expect(text).not.toContain("r_ana");
    for (let i = 0; i < 4; i++) expect((await GET()).status).toBe(200);
    const blocked = await GET();
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});

/* ---------------------------------------------------------------- arquivos */

describe("links de arquivo", () => {
  const tokenOf = (url: string) => url.split("/").pop()!;
  const get = (token: string, headers = {}) => fileRoute(new Request(`https://x.test/api/arquivos/${token}`, { headers }), { params: Promise.resolve({ token }) });

  it("não mostram nada do armazenamento, e só abrem para quem pediu", async () => {
    actAs("f_ana");
    const url = await createFileLink("engrena/personal/segredo.png", { fileName: "robô.png" });
    expect(url).toMatch(/^\/api\/arquivos\/[\w-]+$/);
    expect(Buffer.from(tokenOf(url), "base64url").toString("latin1")).not.toContain("segredo");
    // O mesmo arquivo nunca gera o mesmo código.
    expect(await createFileLink("engrena/personal/segredo.png", { fileName: "robô.png" })).not.toBe(url);

    r2.type = "image/png";
    const ok = await get(tokenOf(url));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-disposition")).toContain("filename*=UTF-8''rob%C3%B4.png");
    expect(ok.headers.get("content-security-policy")).toBe(FILE_CSP);

    actAs("f_outra");
    expect((await get(tokenOf(url))).status).toBe(404);
    actAs(null);
    expect((await get(tokenOf(url))).status).toBe(401);
    await expect(createFileLink("x")).rejects.toThrow("sem sessão");
  });

  it("vencido, adulterado, cortado ou inventado: 404", async () => {
    actAs("f_ana");
    const good = tokenOf(await createFileLink("a.png"));
    expect((await get(good)).status).toBe(200);
    const flip = (i: number) => good.slice(0, i) + (good[i] === "A" ? "B" : "A") + good.slice(i + 1);
    const expired = tokenOf(await createFileLink("a.png", { expiresIn: -1 }));
    // Um caractere trocado no vetor, na assinatura e no conteúdo.
    for (const bad of [expired, flip(2), flip(20), flip(50), good.slice(0, -4), "a".repeat(80), "x", "../../etc/passwd"]) {
      expect((await get(bad)).status, bad.slice(0, 12)).toBe(404);
    }
  });

  it("trocar a chave do servidor invalida os links antigos", async () => {
    actAs("f_ana");
    vi.stubEnv("FILE_LINK_SECRET", "chave-1");
    const token = tokenOf(await createFileLink("a.png"));
    expect((await get(token)).status).toBe(200);
    vi.stubEnv("FILE_LINK_SECRET", "chave-2");
    expect((await get(token)).status).toBe(404);
  });

  it.each(["text/html", "application/javascript", "application/xhtml+xml"])("%s enviado por alguém vira download", async (type) => {
    actAs("f_ana");
    r2.type = type;
    const res = await get(tokenOf(await createFileLink("a.html")));
    expect(res.headers.get("content-type")).toBe("application/octet-stream");
    expect(res.headers.get("content-disposition")).toMatch(/^attachment/);
  });

  it("vídeo aceita trechos", async () => {
    actAs("f_ana");
    r2.type = "video/mp4";
    const part = await get(tokenOf(await createFileLink("a.mp4")), { range: "bytes=0-1" });
    expect(part.status).toBe(206);
    expect(part.headers.get("content-range")).toBe("bytes 0-1/5");
  });
});

describe("arquivo do Studio", () => {
  it("abre no servidor com a senha; com a errada, não", async () => {
    const w = new zip.ZipWriter(new zip.BlobWriter(), { password: "senha-studio", zipCrypto: true, useWebWorkers: false });
    await w.add("model.ldr", new zip.TextReader("0 Robo\n1 16 0 0 0 1 0 0 0 1 0 0 0 1 3001.dat"));
    const io = await w.close();
    vi.stubEnv("STUDIO_ZIP_PASSWORD", "senha-studio");
    expect(await readStudioModel(io)).toMatchObject({ text: expect.stringContaining("3001.dat"), thumbnail: null });
    vi.stubEnv("STUDIO_ZIP_PASSWORD", "errada");
    await expect(readStudioModel(io)).rejects.toThrow();
  });
});
