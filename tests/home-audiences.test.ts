import { describe, expect, it } from "vitest";
import { AUDIENCES, QUICK_LINKS, audienceById, startsFor } from "@/features/home/lib/audiences";
import { LEAGUES } from "@/features/home/lib/home-data";
import { RESOURCES, resourceFits } from "@/features/guide/lib/resources";
import { INITIAL_DEMO, demoReducer, demoStatus, demoStep } from "@/features/guide/lib/lesson-demo";
import { parseClassEntry } from "@/features/ensino/lib/entry";
import { SITE_PAGES, isKnownCompetitionPath, requiresAuth } from "@/features/leagues/shared/lib/routes";
import { PERSONA_TYPES } from "@/features/stagebook/lib/persona";

const exists = (href: string) => {
  const path = href.split(/[?#]/)[0];
  return (SITE_PAGES as readonly string[]).includes(path) || path === "/aula/exemplo" || isKnownCompetitionPath(path);
};

describe("públicos da home", () => {
  it("são os cinco tipos de conta mais o aluno", () => {
    expect(AUDIENCES.map((a) => a.id).sort()).toEqual([...PERSONA_TYPES, "aluno"].sort());
  });

  it("todo caminho abre, e só pede login o que está marcado", () => {
    for (const a of AUDIENCES)
      for (const l of LEAGUES) {
        const starts = startsFor(a, l);
        expect(starts.length).toBe(4);
        for (const s of starts) {
          expect(requiresAuth(s.href.split(/[?#]/)[0]), s.href).toBe(!!s.account);
          if (!s.account) expect(exists(s.href), s.href).toBe(true);
        }
      }
    for (const q of QUICK_LINKS) expect(exists(q.href), q.href).toBe(true);
  });

  it("aluno nunca é mandado para o login", () => {
    expect(startsFor(audienceById("aluno"), "fll").some((s) => s.account)).toBe(false);
  });
});

describe("guia de recursos", () => {
  it("todo recurso abre em uma página pública", () => {
    for (const r of RESOURCES) expect(exists(r.open.href), r.open.href).toBe(true);
  });
  it("cada público tem recursos, e o acesso da conta é respeitado", () => {
    for (const a of AUDIENCES) expect(RESOURCES.some((r) => resourceFits(r, a.id)), a.id).toBe(true);
    const labtest = RESOURCES.find((r) => r.id === "labtest")!;
    expect(resourceFits({ ...labtest, audiences: ["professor"] }, "professor")).toBe(false);
  });
});

describe("entrar em uma aula", () => {
  const code = "aB3_dE-6gH9jKl0m";
  it("aceita o link, a mensagem inteira ou só o código", () => {
    const href = `/aula/${code}`;
    expect(parseClassEntry(`https://robostage.com.br/aula/${code}`)?.href).toBe(href);
    expect(parseClassEntry(`Turma, a aula de hoje: robostage.com.br/aula/${code}?x=1 Até já!`)?.href).toBe(href);
    expect(parseClassEntry(` ${code} `)?.href).toBe(href);
    expect(parseClassEntry("/aula/exemplo")?.href).toBe("/aula/exemplo");
  });
  it("reconhece o código de prova", () => {
    expect(parseClassEntry("abc 234")).toEqual({ kind: "prova", href: "/prova/ABC-234" });
    expect(parseClassEntry("https://robostage.com.br/prova/ABC-234")?.kind).toBe("prova");
  });
  it("recusa o resto e nunca devolve endereço de fora", () => {
    for (const bad of ["", "oi", "https://exemplo.com", "/aula/curto", "javascript:alert(1)"]) expect(parseClassEntry(bad), bad).toBeNull();
    expect(parseClassEntry(`https://outro.com/aula/${code}`)?.href).toBe(`/aula/${code}`);
  });
});

describe("demonstração de publicar", () => {
  const publish = { type: "publish" } as const;
  it("a turma só vê a mudança depois de publicar, no mesmo link", () => {
    let s = demoReducer(INITIAL_DEMO, publish);
    const code = s.live!.code;
    s = demoReducer(s, { type: "title", value: "Outro título" });
    expect(demoStatus(s)).toBe("mudancas");
    expect(s.live!.title).toBe(INITIAL_DEMO.draft.title);
    expect(demoStep(s)).toBe(4);
    s = demoReducer(s, publish);
    expect(s.live).toMatchObject({ title: "Outro título", code });
    expect(demoStatus(s)).toBe("publicada");
  });
  it("tirar do ar apaga o link; publicar de novo cria outro", () => {
    const a = demoReducer(INITIAL_DEMO, publish);
    const off = demoReducer(a, { type: "unpublish" });
    expect(off.live).toBeNull();
    expect(demoReducer(off, publish).live!.code).not.toBe(a.live!.code);
  });
});
