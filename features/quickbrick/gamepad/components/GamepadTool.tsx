"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Bluetooth,
  CircleAlert,
  FileDown,
  FileUp,
  FilePlus2,
  FolderOpen,
  Gamepad2,
  ImageDown,
  Printer,
  ScrollText,
  Stethoscope,
  Usb,
  Workflow,
} from "lucide-react";
import {
  InlineAlert,
  Segmented,
  ToolBadge,
  ToolButton,
  ToolDialog,
  ToolEmpty,
  ToolInput,
  ToolMenu,
  ToolScope,
  cn,
  useToast,
} from "@/components/stage";
import { downloadFile, slug, usePersistentState } from "@/features/leagues/ftc/lib/storage";
import { LibraryDialog, useLibraryAutosave, useLocalLibrary } from "@/features/quickbrick/shared/components/LocalLibrary";
import { downloadBlob, readTextFile } from "@/features/quickbrick/shared/lib/svgExport";
import { svgToCanvas } from "@/features/quickbrick/shared/lib/stage-core/raster";
import type { GamepadProfile, PadFrame, Slot } from "../types";
import { pressedEdges, useGamepadListener, useGamepadSnapshot, useGamepadStore } from "../hooks/useGamepads";
import { describePad, isStandard } from "../lib/layout";
import { MAX_PROFILE_BYTES, PROFILE_NS, exportProfile, importProfile, newProfile, sanitizeProfile } from "../lib/profiles";
import { CommandSheet } from "./CommandSheet";
import DiagnoseView from "./DiagnoseView";
import MapView from "./MapView";
import TestView from "./TestView";

type Space = "test" | "map" | "diagnose";
const PRINT_ID = "na-mao-print";

const withName = (p: GamepadProfile, name: string): GamepadProfile => ({ ...p, name });

export default function GamepadTool() {
  const { addToast } = useToast();
  const store = useGamepadStore();
  const snap = useGamepadSnapshot(store);
  const [space, setSpace] = useState<Space>("test");
  const [deadzone, setDeadzone] = usePersistentState<number>("robostage:ftc-gamepad-deadzone:v1", () => 0.05, (raw) =>
    typeof raw === "number" && raw >= 0 && raw <= 0.3 ? raw : null,
  );
  const [assigned, setAssigned] = useState<Record<Slot, number | null>>({ g1: null, g2: null });
  const [picked, setPicked] = useState<number | null>(null);
  const [mapSlot, setMapSlot] = useState<Slot>("g1");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetSlot, setSheetSlot] = useState<Slot>("g1");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [printing, setPrinting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<SVGSVGElement>(null);

  /* ------------------------------------------------ perfis */
  const [profileState, setProfile] = useState<GamepadProfile | null>(null);
  const library = useLocalLibrary<GamepadProfile>(
    { ns: PROFILE_NS, sanitize: sanitizeProfile, fallback: () => newProfile(), nameOf: (p) => p.name, withName },
    (doc) => setProfile(doc),
  );
  const profile = profileState ?? library.initial;
  useLibraryAutosave(library, profile);

  /* ------------------------------------------------ Gamepad 1 e 2 */
  const pads = snap.pads;
  const slots = useMemo(() => {
    const has = (i: number | null) => i != null && pads.some((p) => p.index === i);
    const g1 = has(assigned.g1) ? assigned.g1 : (pads.find((p) => p.index !== assigned.g2)?.index ?? null);
    const g2 = has(assigned.g2) && assigned.g2 !== g1 ? assigned.g2 : (pads.find((p) => p.index !== g1)?.index ?? null);
    return { g1, g2 } as Record<Slot, number | null>;
  }, [pads, assigned]);
  const slotOf = (index: number): Slot | null => (slots.g1 === index ? "g1" : slots.g2 === index ? "g2" : null);
  const current: PadFrame | null = pads.find((p) => p.index === picked) ?? pads.find((p) => p.index === slots.g1) ?? pads[0] ?? null;

  useGamepadListener(store, (cur, prev) => {
    // conexões
    for (const p of cur.pads) if (!prev.pads.some((q) => q.index === p.index)) addToast(`${describePad(p.id).model} conectado.`, "success");
    for (const p of prev.pads) if (!cur.pads.some((q) => q.index === p.index)) addToast(`${describePad(p.id).model} desconectado.`, "warning");
    // START + A → Gamepad 1, START + B → Gamepad 2 (como na Driver Station)
    for (const p of cur.pads) {
      if (!isStandard(p) || !p.buttons[9]?.pressed) continue;
      const edges = pressedEdges(p, prev.pads.find((q) => q.index === p.index));
      const slot: Slot | null = edges.includes(0) ? "g1" : edges.includes(1) ? "g2" : null;
      if (!slot) continue;
      setAssigned((a) => {
        const otherSlot: Slot = slot === "g1" ? "g2" : "g1";
        return { ...a, [slot]: p.index, [otherSlot]: a[otherSlot] === p.index ? null : a[otherSlot] };
      });
      addToast(`Controle ${p.index + 1} agora é o Gamepad ${slot === "g1" ? 1 : 2}.`, "info");
    }
  });

  const swapSlots = () => setAssigned({ g1: slots.g2, g2: slots.g1 });
  const makeSlot = (index: number, slot: Slot) =>
    setAssigned((a) => {
      const otherSlot: Slot = slot === "g1" ? "g2" : "g1";
      return { ...a, [slot]: index, [otherSlot]: a[otherSlot] === index ? null : (a[otherSlot] ?? (slot === "g1" ? slots.g2 : slots.g1)) };
    });

  /* ------------------------------------------------ arquivo */
  const onImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const res = importProfile(await readTextFile(file, MAX_PROFILE_BYTES));
      if (!res.ok) return addToast(res.error, "error");
      library.create(res.profile);
      addToast(`Perfil “${res.profile.name}” importado.`, "success");
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Não foi possível ler o arquivo.", "error");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const exportPng = async () => {
    const svg = sheetRef.current;
    if (!svg) return;
    try {
      const canvas = await svgToCanvas(svg, 2400, "#ffffff");
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
      if (!blob) throw new Error();
      downloadBlob(`comandos-${slug(profile.name)}-gamepad${sheetSlot === "g1" ? 1 : 2}.png`, blob);
      addToast("Ficha exportada em PNG.", "success");
    } catch {
      addToast("Não foi possível gerar a imagem neste navegador.", "error");
    }
  };

  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);

  /* ------------------------------------------------ telas */
  const unsupported = !snap.supported;
  const insecure = !snap.secure;

  return (
    <ToolScope className="space-y-4 rounded-xl border border-base-300 p-3 sm:p-4">
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onImport(e.target.files?.[0])} />

      {/* ------------------------------------------- bancada: conexões */}
      <section aria-label="Controles conectados" className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="flex items-center gap-2 text-[15px] font-bold">
            <span className={cn("size-2.5 rounded-full", pads.length ? "bg-success motion-safe:animate-pulse" : "bg-base-content/25")} aria-hidden />
            {pads.length ? `${pads.length} controle${pads.length > 1 ? "s" : ""} conectado${pads.length > 1 ? "s" : ""}` : "Nenhum controle conectado"}
          </h2>
          {pads.length > 1 && (
            <ToolButton size="xs" variant="ghost" icon={<ArrowLeftRight />} onClick={swapSlots}>
              Trocar Gamepad 1 e 2
            </ToolButton>
          )}
        </div>

        {unsupported ? (
          <InlineAlert type="error" title="Este navegador não oferece a Gamepad API">
            Use uma versão recente do Chrome, Edge, Firefox ou Safari no computador. Em celulares, o suporte a controles varia de aparelho para aparelho.
          </InlineAlert>
        ) : insecure ? (
          <InlineAlert type="warning" title="Conexão sem HTTPS">
            O navegador só libera os controles em páginas seguras (https). Abra o RoboStage pelo endereço com https.
          </InlineAlert>
        ) : pads.length === 0 ? (
          <div className="grid gap-3 rounded-lg border border-dashed border-base-300 bg-base-100 p-4 sm:grid-cols-3">
            <Step icon={<Usb />} n={1} title="Conecte o controle" text="Cabo USB ou Bluetooth (pareie antes nas configurações do sistema). Logitech F310: chave na posição X." />
            <Step icon={<Gamepad2 />} n={2} title="Aperte qualquer botão" text="Por privacidade, o navegador só mostra o controle depois do primeiro toque num botão." />
            <Step icon={<Bluetooth />} n={3} title="Escolha o Gamepad" text="Como na Driver Station: START + A vira Gamepad 1; START + B vira Gamepad 2." />
          </div>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {pads.map((p) => {
              const d = describePad(p.id);
              const slot = slotOf(p.index);
              const on = current?.index === p.index;
              return (
                <li key={p.index}>
                  <div
                    className={cn(
                      "flex items-center gap-3 rounded-lg border bg-base-100 px-3 py-2 transition-colors motion-safe:animate-pop",
                      on ? "border-primary ring-2 ring-primary/15" : "border-base-300",
                    )}
                  >
                    <button type="button" onClick={() => setPicked(p.index)} className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-primary" aria-pressed={on}>
                      <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg", on ? "bg-primary text-primary-content" : "bg-base-200")}>
                        <Gamepad2 size={20} />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-[13px] font-bold">{d.model}</span>
                          {slot && <ToolBadge tone="primary">Gamepad {slot === "g1" ? 1 : 2}</ToolBadge>}
                        </span>
                        <span className="block truncate text-[11px] text-base-content/55">
                          {d.brand} · porta {p.index + 1} · {isStandard(p) ? "mapeamento padrão" : "mapeamento não padrão"}
                        </span>
                      </span>
                    </button>
                    {slot !== "g1" && (
                      <ToolButton size="xs" variant="ghost" onClick={() => makeSlot(p.index, "g1")}>
                        Tornar G1
                      </ToolButton>
                    )}
                    {slot !== "g2" && (
                      <ToolButton size="xs" variant="ghost" onClick={() => makeSlot(p.index, "g2")}>
                        Tornar G2
                      </ToolButton>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ------------------------------------------- espaços */}
      <div className="flex flex-wrap items-center gap-2 border-b border-base-300 pb-3">
        <Segmented
          label="Espaço da bancada"
          value={space}
          onChange={setSpace}
          options={[
            { value: "test", label: "Testar", icon: <Gamepad2 /> },
            { value: "map", label: "Mapear", icon: <Workflow /> },
            { value: "diagnose", label: "Diagnosticar", icon: <Stethoscope /> },
          ]}
        />
        <span className="flex-1" />
        {space === "map" && (
          <>
            <ToolInput value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value.slice(0, 60) })} aria-label="Nome do perfil" className="w-44 font-semibold" />
            <ToolInput value={profile.team} onChange={(e) => setProfile({ ...profile, team: e.target.value.replace(/\D/g, "").slice(0, 6) })} placeholder="Equipe nº" inputMode="numeric" aria-label="Número da equipe" className="w-24 font-mono" />
          </>
        )}
        <ToolMenu
          label="Perfis"
          icon={<FolderOpen />}
          align="end"
          items={[
            { label: "Meus perfis", icon: <FolderOpen />, onSelect: () => setLibraryOpen(true) },
            { label: "Novo perfil", icon: <FilePlus2 />, onSelect: () => library.create(newProfile("Novo perfil")) },
            "divider",
            { label: "Importar .json", icon: <FileUp />, onSelect: () => fileRef.current?.click() },
            { label: "Salvar .json", icon: <FileDown />, onSelect: () => downloadFile(`na-mao-${slug(profile.name)}.json`, exportProfile(profile)) },
            "divider",
            { label: "Ficha dos pilotos", icon: <ScrollText />, onSelect: () => setSheetOpen(true) },
            { label: "Imprimir ficha", icon: <Printer />, onSelect: () => setPrinting(true) },
          ]}
        />
      </div>

      {space === "map" ? (
        <MapView profile={profile} onChange={setProfile} slot={mapSlot} onSlot={setMapSlot} pad={pads.find((p) => p.index === slots[mapSlot]) ?? null} store={store} />
      ) : !current ? (
        <ToolEmpty
          icon={<CircleAlert />}
          title={space === "test" ? "Conecte um controle para testar" : "Conecte um controle para diagnosticar"}
          description="Depois de conectar, aperte qualquer botão. Enquanto isso, você já pode montar o mapa de comandos em Mapear."
          action={
            <ToolButton icon={<Workflow />} onClick={() => setSpace("map")}>
              Ir para Mapear
            </ToolButton>
          }
        />
      ) : space === "test" ? (
        <TestView pad={current} deadzone={deadzone} />
      ) : (
        <DiagnoseView key={current.index} pad={current} store={store} deadzone={deadzone} onDeadzone={setDeadzone} />
      )}

      <p className="text-[11px] text-base-content/45">
        Tudo roda no seu navegador: nada dos controles nem dos perfis é enviado para servidores. O Na Mão não altera o controle, o robô nem o FTC SDK.
      </p>

      {/* ------------------------------------------- diálogos */}
      <ToolDialog
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        size="lg"
        title="Ficha dos pilotos"
        description="Referência rápida para treinar os pilotos e documentar a programação."
        footer={
          <>
            <ToolButton icon={<ImageDown />} onClick={exportPng}>
              Exportar PNG
            </ToolButton>
            <ToolButton variant="primary" icon={<Printer />} onClick={() => setPrinting(true)}>
              Imprimir (G1 e G2)
            </ToolButton>
          </>
        }
      >
        <Segmented
          label="Gamepad da ficha"
          value={sheetSlot}
          onChange={setSheetSlot}
          options={[
            { value: "g1", label: "Gamepad 1" },
            { value: "g2", label: "Gamepad 2" },
          ]}
          className="mb-2"
        />
        <CommandSheet ref={sheetRef} profile={profile} slot={sheetSlot} className="w-full rounded-md border border-base-300" />
      </ToolDialog>
      <LibraryDialog
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        library={library}
        noun={{ one: "perfil", many: "perfis", gender: "o" }}
        icon={<Gamepad2 />}
        onNew={() => library.create(newProfile("Novo perfil"))}
      />
      {printing && (
        <div id={PRINT_ID} className="hidden print:block" aria-hidden>
          <style>{`@media print { @page { size: A4 landscape; margin: 8mm; } body * { visibility: hidden !important; } #${PRINT_ID}, #${PRINT_ID} * { visibility: visible !important; } #${PRINT_ID} { position: absolute; left: 0; top: 0; width: 100%; } #${PRINT_ID} svg { break-after: page; } }`}</style>
          <CommandSheet profile={profile} slot="g1" className="w-full" />
          <CommandSheet profile={profile} slot="g2" className="w-full" />
        </div>
      )}
    </ToolScope>
  );
}

function Step({ icon, n, title, text }: { icon: React.ReactNode; n: number; title: string; text: string }) {
  return (
    <div className="flex gap-3">
      <span className="relative grid size-10 shrink-0 place-items-center rounded-lg bg-base-200 text-base-content/70 [&>svg]:size-5">
        {icon}
        <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-primary font-mono text-[10px] font-bold text-primary-content">{n}</span>
      </span>
      <div>
        <p className="text-[13px] font-bold">{title}</p>
        <p className="text-[12px] text-base-content/60">{text}</p>
      </div>
    </div>
  );
}
