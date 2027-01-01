import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildNavModel, competitionOptions, siteEntries, type NavEntry } from "@/features/leagues/shared/lib/nav-model";
import { ShellMenu } from "@/features/stagebook/shell/components/shell-menu";

const LEAGUES = competitionOptions().map((c) => c.key);
const items = (entries: NavEntry[]) => entries.flatMap((e) => (e.kind === "link" ? [e.item] : e.group.items));
const labels = (key: string) => items(buildNavModel(key).entries).map((i) => i.label);

/** Só os nomes de `order` que existem, na ordem em que aparecem. */
const inOrder = (found: string[], order: string[]) => found.filter((l) => order.includes(l));

describe("ordem dos menus das competições", () => {
  it("o Pontuador vem primeiro em todas", () => {
    for (const key of LEAGUES) {
      const first = buildNavModel(key).entries[0];
      expect(first.kind === "link" ? first.item.label : first.group.label, key).toBe("Pontuador");
    }
  });
  it("treinar antes de consultar, e o calendário por último", () => {
    const order = ["Timers", "Recall", "Confia, mas confira!", "Documentação", "Calendário de eventos"];
    for (const key of LEAGUES) expect(inOrder(labels(key), order), key).toEqual(order);
  });
  it("a mesma página tem o mesmo nome em todas", () => {
    const names = new Map<string, Set<string>>();
    for (const key of LEAGUES)
      for (const i of items(buildNavModel(key).entries)) {
        const path = i.href.replace(`/${key}/`, "").replace(/liga=[A-Z]+/, "");
        names.set(path, (names.get(path) ?? new Set()).add(i.label));
      }
    expect([...names].filter(([, n]) => n.size > 1)).toEqual([]);
  });
  it("dentro da competição dá para chegar ao resto do site", () => {
    const hrefs = items(siteEntries()).map((i) => i.href);
    for (const h of ["/recursos", "/news", "/labtest", "/help"]) expect(hrefs).toContain(h);
    const navbar = readFileSync("components/layout/Navbar.tsx", "utf8");
    expect(navbar).toContain("Trocar de competição");
    expect(navbar).toContain("siteEntries()");
  });
});

describe("painel", () => {
  it("a barra lateral vem antes do conteúdo, na ordem em que se vê", () => {
    const layout = readFileSync("app/(protected)/dashboard/layout.tsx", "utf8");
    expect(layout.indexOf('id="lt-sidebar"')).toBeGreaterThan(0);
    expect(layout.indexOf('id="lt-sidebar"')).toBeLessThan(layout.indexOf('id="conteudo"'));
  });
  it("o CSS da barra e da navbar fixas está ligado", () => {
    // Já se perdeu uma vez, numa refatoração do globals.css, e nada acusou.
    expect(readFileSync("app/globals.css", "utf8")).toContain("features/stagebook/shell/dashboard-shell.css");
  });
  it("menu fechado: botão de verdade, e nada do conteúdo no caminho do Tab", () => {
    const html = renderToStaticMarkup(
      createElement(ShellMenu, { label: "Criar", trigger: "+" } as Parameters<typeof ShellMenu>[0], (() => createElement("a", { href: "/x" }, "Item")) as never),
    );
    expect(html).toMatch(/<button[^>]*aria-label="Criar"[^>]*aria-expanded="false"/);
    expect(html).not.toContain("Item");
  });
  it("os menus do painel usam o ShellMenu, não o dropdown por foco", () => {
    for (const f of [
      "features/engrena/shared/components/quick-create.tsx",
      "features/stagebook/components/notifications-bell.tsx",
      "features/stagebook/components/sidebar-space-switcher.tsx",
      "features/stagebook/shell/components/nav-links.tsx",
    ]) {
      const code = readFileSync(f, "utf8");
      expect(code, f).toContain("<ShellMenu");
      expect(code, f).not.toMatch(/role="button"|dropdown-content/);
    }
  });
  it("Moderação só aparece para quem modera", () => {
    const code = readFileSync("features/stagebook/shell/components/nav-links.tsx", "utf8");
    expect(code).toContain("visibleMoreLinks(ctx)");
    expect(code).not.toContain("MORE_LINKS");
    expect(readFileSync("app/(protected)/dashboard/layout.tsx", "utf8")).toContain("canSeeModeration(");
  });
});
