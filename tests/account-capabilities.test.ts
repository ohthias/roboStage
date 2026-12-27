import { existsSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { documents, quickbrickNotebooks, tests, userPins, userPreferences, users } from "@/db/schema";
import { CAPABILITIES, TEACHING_AREAS, accountCapabilities, capabilityChanges, deniedReason, type Capability, type TeachingAreas } from "@/features/account/lib/capabilities";
import { blockedBy, requireAccountCapability } from "@/features/account/lib/capabilities.server";
import { searchEngrena } from "@/features/engrena/shared/actions";
import { quickCreateFor } from "@/features/engrena/shared/components/quick-create";
import { buildStations, stationFor } from "@/features/engrena/overview/lib/league-stations";
import { createTest, listTests } from "@/features/labtest/actions/create";
import { getLabTestViewData } from "@/features/labtest/actions/labtest";
import { listAnatixLabs } from "@/features/labtest/anatix/actions";
import { createNotebook, listNotebooks } from "@/features/quickbrick/shared/actions";
import { updatePersonaType } from "@/features/stagebook/actions/account";
import { updatePreferences } from "@/features/stagebook/actions/preferences";
import { getEmbedLabTest, listEmbeddableLabTests } from "@/features/stagebook/documents/actions/embeds";
import { PERSONA_TYPES, type PersonaType } from "@/features/stagebook/lib/persona";
import { personaChoices } from "@/features/stagebook/lib/persona-lock";
import { getPinsForScope } from "@/features/stagebook/lib/pins-core";
import { resolveStagebookScope } from "@/features/stagebook/lib/scope";
import { navGroups, navbarShortcuts, type NavContext } from "@/features/stagebook/shell/nav-model";
import { goShortcutsFor } from "@/features/stagebook/shell/lib/shortcuts";
import { buildTourSteps } from "@/features/stagebook/shell/tour/tour-model";
import { call } from "./helpers/actions";
import { actAs } from "./helpers/context";
import { applySchema, createUser } from "./helpers/db";

const HOUR = 3_600_000;

describe("matriz por tipo de conta", () => {
  // Professor, Técnico (desligado), Técnico (ligado), Competidor, Entusiasta, Organizador, sem tipo
  const COLUMNS: [PersonaType | null, boolean][] = [["professor", false], ["mentor_tecnico", false], ["mentor_tecnico", true], ["competidor", false], ["entusiasta", false], ["organizador", false], [null, false]];
  const TABLE: Record<Capability, string> = {
    "exams.create": "S.S.S..",
    "exams.answer": "SSSSSSS",
    planning: "SSSSSSS",
    engrena: "SSSSSSS",
    labtest: ".SSSSSS",
    quickbrick: ".SSSSSS",
  };
  for (const c of CAPABILITIES)
    it(c, () => {
      expect(COLUMNS.map(([p, on]) => (accountCapabilities(p, { examsEnabled: on })[c] ? "S" : ".")).join("")).toBe(TABLE[c]);
    });

  it("ligar a opção não dá criação de provas a quem não pode", () => {
    for (const p of ["competidor", "organizador", null] as const) expect(accountCapabilities(p, { examsEnabled: true })["exams.create"]).toBe(false);
  });
  it("explica a recusa e aponta onde resolver", () => {
    expect(deniedReason("mentor_tecnico", "exams.create").href).toContain("preferencias");
    expect(deniedReason("professor", "labtest")).toMatchObject({ reason: expect.stringContaining("Professor"), href: expect.stringContaining("perfil") });
  });
  it("mostra o que muda antes de trocar", () => {
    expect(capabilityChanges("entusiasta", "professor")).toEqual({ gains: [], losses: ["labtest", "quickbrick"] });
    expect(capabilityChanges("competidor", "entusiasta")).toEqual({ gains: ["exams.create"], losses: [] });
  });
});

describe("menu, criar, atalhos, tour e estações", () => {
  const ctx = (persona: PersonaType | null, extra: Partial<NavContext> = {}): NavContext => ({ activeTeamId: null, persona, competition: { key: "obr", label: "OBR" }, ...extra });
  const labels = (c: NavContext) => navGroups(c).flatMap((g) => g.items.map((i) => i.label));
  const READY = Object.fromEntries(Object.keys(TEACHING_AREAS).map((k) => [k, true])) as TeachingAreas;

  it("Professor não vê LabTest nem QuickBrick em lugar nenhum", () => {
    const c = ctx("professor", { activeTeamId: "t1" });
    const caps = accountCapabilities("professor");
    const everywhere = [
      ...labels(c),
      ...navbarShortcuts(c).map((i) => i.label),
      ...quickCreateFor("professor", caps).map((i) => i.hint),
      ...goShortcutsFor(caps).map((s) => s.label),
      ...buildTourSteps({ mode: "welcome", context: c, onHome: true }).map((s) => s.description),
    ].join("|");
    expect(everywhere).not.toMatch(/LabTest|QuickBrick/);
    const [station] = buildStations([{ id: "l", code: "OBR Resgate", name: "Olimpíada Brasileira de Robótica- Resgate", relation: "participo" } as never]).map((s) => stationFor(s, caps));
    expect(JSON.stringify([station.platform, station.primary])).not.toMatch(/labtest|quickbrick/);
  });
  it("todo link de ensino tem página, e desligar a área tira o link", () => {
    const OFF = Object.fromEntries(Object.keys(TEACHING_AREAS).map((k) => [k, false])) as TeachingAreas;
    for (const p of [...PERSONA_TYPES, null]) {
      const links = (teaching: TeachingAreas) => {
        const c = ctx(p, { examsEnabled: true, teaching });
        return [...navGroups(c).flatMap((g) => g.items), ...navbarShortcuts(c)].map((i) => i.href).filter((h) => /ensino|provas/.test(h));
      };
      expect(links(OFF)).toEqual([]);
      for (const h of links(TEACHING_AREAS)) expect(existsSync(`app/(protected)${h}/page.tsx`), h).toBe(true);
    }
  });
  it("com as áreas publicadas, cada conta vê a sua", () => {
    const on = { teaching: READY };
    expect(navGroups(ctx("professor", on))[0]).toMatchObject({ label: "Ensino", items: [{ label: "Provas" }, { label: "Simulados" }, { label: "Banco de questões" }, { label: "Planos" }] });
    expect(navbarShortcuts(ctx("professor", on)).map((i) => i.label)).toEqual(["Provas", "Banco de questões", "Calendário"]);
    expect(labels(ctx("mentor_tecnico", on))).not.toContain("Provas");
    const ids = navGroups(ctx("mentor_tecnico", { ...on, examsEnabled: true })).map((g) => g.id);
    expect(ids.indexOf("ensino")).toBe(ids.indexOf("ferramentas") + 1);
    expect(labels(ctx("competidor", on))).toContain("Minhas provas");
    for (const p of ["competidor", "organizador", null] as const) expect(labels(ctx(p, on))).not.toContain("Provas");
    expect(navGroups(ctx("entusiasta", on)).find((g) => g.id === "criar")!.items.map((i) => i.label)).toContain("Provas");
  });
  it("Entusiasta: Explorar, Criar e testar e o resto em Mais recursos", () => {
    expect(navGroups(ctx("entusiasta")).map((g) => g.label)).toEqual(["Explorar", "Criar e testar", "Mais recursos"]);
  });
  it("Professor: Equipe só com equipe ativa", () => {
    expect(navGroups(ctx("professor")).some((g) => g.id === "equipe")).toBe(false);
    expect(navGroups(ctx("professor", { activeTeamId: "t1" })).some((g) => g.id === "equipe")).toBe(true);
  });
});

describe("no servidor", () => {
  beforeAll(async () => {
    await applySchema();
  });
  const user = async (id: string, persona: PersonaType | null, ageMs = 0) => {
    await createUser(id);
    await db.update(users).set({ personaType: persona, createdAt: new Date(Date.now() - ageMs) }).where(eq(users.id, id));
    actAs(id);
  };

  it("chamada direta às ferramentas é recusada ao Professor e nada é gravado", async () => {
    await user("cap_prof", "professor");
    await expect(listTests()).rejects.toThrow(/LabTest.*Professor/);
    await expect(listAnatixLabs()).rejects.toThrow(/LabTest/);
    await expect(listNotebooks()).rejects.toThrow(/QuickBrick/);
    await expect(call(createNotebook({ name: "Caderno", leagueId: "x" } as never))).rejects.toThrow(/QuickBrick/);
    await expect(Promise.resolve(createTest({ mode: "custom", name: "Teste" } as never)).then((r) => call(Promise.resolve(r as never)))).rejects.toThrow(/LabTest/);
    expect(await db.select().from(tests).where(eq(tests.userId, "cap_prof"))).toEqual([]);
    expect(await blockedBy("labtest")).toMatchObject({ href: expect.stringContaining("/dashboard/settings") });
    expect(await blockedBy("planning")).toBeNull();
  });

  it("criar provas: recusado a competidor, organizador, sem tipo e técnico com a opção desligada", async () => {
    for (const [id, p] of [["cap_comp", "competidor"], ["cap_org", "organizador"], ["cap_null", null], ["cap_tec", "mentor_tecnico"]] as const) {
      await user(id, p);
      await expect(requireAccountCapability(id, "exams.create"), id).rejects.toThrow();
    }
    await call(updatePreferences({ examsEnabled: true }));
    await expect(requireAccountCapability("cap_tec", "exams.create")).resolves.toBeUndefined();
    await user("cap_ent", "entusiasta");
    await expect(requireAccountCapability("cap_ent", "exams.create")).resolves.toBeUndefined();
  });
  it("só o técnico liga a opção, mesmo chamando a ação direto", async () => {
    await user("cap_comp2", "competidor");
    await expect(call(updatePreferences({ examsEnabled: true }))).rejects.toThrow(/não existe para o seu tipo/);
    expect(await db.select().from(userPreferences).where(eq(userPreferences.userId, "cap_comp2"))).toEqual([]);
  });

  it("virar Professor esconde, não apaga; voltar traz tudo de volta", async () => {
    await user("cap_troca", "entusiasta", 60 * HOUR);
    const [t] = await db.insert(tests).values({ userId: "cap_troca", name: "Teste de curva", mode: "custom" } as never).returning();
    await db.insert(quickbrickNotebooks).values({ userId: "cap_troca", name: "Caderno curva" } as never);
    await db.insert(documents).values({ userId: "cap_troca", title: "Aula de curva", createdBy: "cap_troca" } as never);
    await db.insert(userPins).values({ userId: "cap_troca", kind: "labtest", resourceId: t.id, position: 0 } as never);
    const kinds = async () => (await call(searchEngrena("curva"))).map((g) => g.kind).sort();
    const pins = async () => (await getPinsForScope(await resolveStagebookScope())).length;
    expect(await kinds()).toEqual(["document", "quickbrick", "test"]);
    expect(await pins()).toBe(1);

    await call(updatePersonaType("professor"));
    expect(await kinds()).toEqual(["document"]);
    expect(await pins()).toBe(0);
    await expect(call(getLabTestViewData(t.id))).rejects.toThrow(/LabTest/);
    // não dá para inserir, mas o gráfico que já está numa página continua visível
    expect(await listEmbeddableLabTests()).toEqual([]);
    expect((await getEmbedLabTest(t.id)).test).toMatchObject({ name: "Teste de curva" });
    expect(await db.select().from(tests).where(eq(tests.userId, "cap_troca"))).toHaveLength(1);

    await call(updatePersonaType("entusiasta"));
    expect(await kinds()).toEqual(["document", "quickbrick", "test"]);
    expect(await pins()).toBe(1);
    // a ida para Professor vale uma vez só
    await expect(call(updatePersonaType("professor"))).rejects.toThrow(/fale com a equipe/);
  });

  it("depois das 48 h só abre Professor, e a volta é só para o tipo de antes", () => {
    const now = new Date("2026-12-26T12:00:00Z");
    const ago = (h: number) => new Date(now.getTime() - h * HOUR);
    expect(personaChoices({ createdAt: ago(1), current: "competidor" }, now).allowed).toHaveLength(PERSONA_TYPES.length - 1);
    expect(personaChoices({ createdAt: ago(99), current: "competidor" }, now)).toMatchObject({ mode: "professor", allowed: ["professor"] });
    const back = { createdAt: ago(99), current: "professor" as const, previous: "competidor" as const };
    expect(personaChoices({ ...back, switchedAt: ago(10) }, now)).toMatchObject({ mode: "undo", allowed: ["competidor"] });
    expect(personaChoices({ ...back, switchedAt: ago(50) }, now)).toMatchObject({ mode: "locked", allowed: [] });
    expect(personaChoices({ createdAt: ago(99), current: "professor" }, now)).toMatchObject({ mode: "locked" });
  });
});

it("toda ação do LabTest e do QuickBrick confere o tipo de conta", () => {
  const files = ["features/labtest/actions", "features/labtest/anatix", "features/quickbrick/shared", "features/quickbrick/obr-resgate"]
    .flatMap((d) => fs.readdirSync(d).map((f) => path.join(d, f)))
    .filter((f) => f.endsWith(".ts") && fs.readFileSync(f, "utf8").startsWith('"use server"'));
  expect(files.length).toBeGreaterThan(6);
  for (const f of files) expect(fs.readFileSync(f, "utf8"), f).not.toMatch(/await resolveStagebookScope\(\)|await requireAuthenticatedUser\(\)/);
});
it("toda página do LabTest e do QuickBrick explica quando não está disponível", () => {
  for (const area of ["labtest", "quickbrick"]) {
    const dir = path.join("app/(protected)/dashboard", area);
    for (const f of fs.readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((x) => x.endsWith("page.tsx"))) {
      const chain = [path.join(dir, f), path.join(dir, path.dirname(f), "layout.tsx"), path.join(dir, path.dirname(path.dirname(f)), "layout.tsx")];
      expect(chain.some((p) => fs.existsSync(p) && fs.readFileSync(p, "utf8").includes(`unavailable("${area}")`)), f).toBe(true);
    }
  }
});
