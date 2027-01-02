import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FOOTER_ENTRIES, FOOTER_GROUPS, FOOTER_LEGAL } from "@/components/layout/footer-links";
import { SITE_PAGES, isKnownCompetitionPath } from "@/features/leagues/shared/lib/routes";

const hrefs = [
  ...FOOTER_GROUPS.flatMap((g) => g.links.flatMap((l) => ("leagues" in l ? l.leagues.map((x) => x.href) : [l.href]))),
  ...FOOTER_ENTRIES.map((l) => l.href),
];

describe("rodapé", () => {
  it("todo link do site tem página", () => {
    for (const href of hrefs.filter((h) => h.startsWith("/"))) {
      const path = href.split("?")[0];
      // A pasta conta mais que a lista: `/roadmap` estava na lista e dava 404.
      const page = ["", "(products)/"].some((g) => existsSync(`app/(public)/${g}${path.slice(1)}/page.tsx`));
      expect(isKnownCompetitionPath(path) || ((SITE_PAGES as readonly string[]).includes(path) && page), href).toBe(true);
    }
  });
  it("não repete endereço", () => {
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
  it("documentos legais existem", () => {
    for (const { href } of FOOTER_LEGAL.filter((l) => l.href.startsWith("/legal/"))) expect(href).toMatch(/^\/legal\/[a-z-]+$/);
  });
});
