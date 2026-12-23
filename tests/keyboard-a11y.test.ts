import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { A11Y_BOOT_SCRIPT, CONTRAST_STORAGE_KEY, MOTION_STORAGE_KEY } from "@/components/stage/core/a11y-prefs";
import { nextIndex, rovingTabIndex } from "@/components/stage/core/keyboard";
import { GO_SHORTCUTS, findGoShortcut } from "@/features/stagebook/shell/lib/shortcuts";

describe("setas em grupos (abas, rádios, menus)", () => {
  it("anda e dá a volta nas pontas", () => {
    expect(nextIndex("ArrowRight", 0, 3, "horizontal")).toBe(1);
    expect(nextIndex("ArrowRight", 2, 3, "horizontal")).toBe(0);
    expect(nextIndex("ArrowLeft", 0, 3, "horizontal")).toBe(2);
    expect(nextIndex("Home", 2, 3, "vertical")).toBe(0);
    expect(nextIndex("End", 0, 3, "vertical")).toBe(2);
  });

  it("ignora teclas que não são do grupo", () => {
    expect(nextIndex("ArrowDown", 0, 3, "horizontal")).toBeNull();
    expect(nextIndex("ArrowRight", 0, 3, "vertical")).toBeNull();
    expect(nextIndex("a", 0, 3, "both")).toBeNull();
    expect(nextIndex("Home", 0, 0, "both")).toBeNull();
  });

  it("entra na lista pelo começo ou pelo fim quando nada está focado", () => {
    expect(nextIndex("ArrowDown", -1, 4, "vertical")).toBe(0);
    expect(nextIndex("ArrowUp", -1, 4, "vertical")).toBe(3);
  });

  it("só um item recebe o Tab: o escolhido ou, sem escolha, o primeiro habilitado", () => {
    const tabs = (items: { active: boolean; disabled?: boolean }[]) => items.map((_, i) => rovingTabIndex(i, items));
    expect(tabs([{ active: false }, { active: true }, { active: false }])).toEqual([-1, 0, -1]);
    expect(tabs([{ active: false, disabled: true }, { active: false }])).toEqual([-1, 0]);
    expect(tabs([{ active: true, disabled: true }, { active: false }])).toEqual([-1, 0]);
  });
});

describe("atalhos do painel", () => {
  it("não repete letra e não usa a própria tecla G", () => {
    const keys = GO_SHORTCUTS.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).not.toContain("g");
    expect(findGoShortcut("K")?.href).toBe("/dashboard/kanban");
    expect(findGoShortcut("z")).toBeNull();
  });

  it("todo atalho leva a uma página que existe", () => {
    for (const { href } of GO_SHORTCUTS) {
      const page = path.join(process.cwd(), "app", "(protected)", ...href.split("/").filter(Boolean), "page.tsx");
      expect(fs.existsSync(page), href).toBe(true);
    }
  });
});

describe("preferências antes da 1ª pintura", () => {
  const boot = (saved: Record<string, string>) => {
    const attrs: Record<string, string> = {};
    vm.runInNewContext(A11Y_BOOT_SCRIPT, {
      document: { documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } },
      localStorage: { getItem: (k: string) => saved[k] ?? null },
    });
    return attrs;
  };

  it("sem escolha, não força nada: vale o sistema", () => {
    expect(boot({})).toEqual({});
    expect(boot({ [MOTION_STORAGE_KEY]: "lixo" })).toEqual({});
  });

  it("aplica o que a pessoa escolheu", () => {
    expect(boot({ [MOTION_STORAGE_KEY]: "off", [CONTRAST_STORAGE_KEY]: "more" })).toEqual({
      "data-motion": "off",
      "data-contrast": "more",
    });
  });

  it("o layout raiz não volta a forçar as animações", () => {
    const layout = fs.readFileSync(path.join(process.cwd(), "app/layout.tsx"), "utf8");
    expect(layout).not.toMatch(/<html[^>]*data-motion/);
    expect(layout).toContain("A11Y_BOOT_SCRIPT");
  });
});
