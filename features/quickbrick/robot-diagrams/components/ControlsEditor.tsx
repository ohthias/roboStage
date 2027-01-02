"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, Download, Gamepad2, Trash2, Upload } from "lucide-react";
import { InlineAlert, Segmented, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { cn } from "@robostage/stageui/lib";
import { ToolTextarea } from "@/components/kit";
import { textLink } from "@/components/kit/TextLink";
import { pressedEdges, useGamepadListener, useGamepadSnapshot, useGamepadStore } from "@/features/quickbrick/gamepad/hooks/useGamepads";
import { describePad, INPUTS, inputDef, isStandard, SUGGESTED_ACTIONS } from "@/features/quickbrick/gamepad/lib/layout";
import { exportProfile, importProfile, mappedList, MAX_PROFILE_BYTES, setMapping } from "@/features/quickbrick/gamepad/lib/profiles";
import type { InputId, MappingEntry, Slot } from "@/features/quickbrick/gamepad/types";
import { controlCode, controlIssues, moveMapping, PADS, sanitizeControls } from "../lib/controls";
import { plural } from "../lib/shared";
import { ControllerMap } from "./ControllerMap";
import { Block, CodeBlock, EditorLayout, Issues, Labeled, useDiagram, type EditorProps } from "./ui";

const PUSHED = 0.6;

/**
 * O controle é o editor: toca-se no botão do desenho, ou aperta-se no controle
 * ligado ao computador, e a ação é escrita embaixo dele.
 */
export function ControlsEditor({ title, initial, onChange }: EditorProps) {
  const [p, setP] = useDiagram(sanitizeControls, initial, onChange);
  const [slot, setSlot] = useState<Slot>("g1");
  const [selected, setSelected] = useState<InputId>("a");
  const [moving, setMoving] = useState<InputId | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Enquanto se digita, a ação guarda o espaço do fim ("Abrir garra"): `setMapping` apara, e a tela perderia a tecla.
  const [draft, setDraft] = useState<{ id: string; value: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const actions = useId();

  const store = useGamepadStore();
  const { pads } = useGamepadSnapshot(store);
  const live = pads.find(isStandard) ?? null;

  const pad = PADS.find((x) => x.slot === slot)!;
  const map = p.gamepads[slot];
  const def = inputDef(selected);
  const entry = map[selected];
  const key = `${slot}-${selected}`;
  const code = controlCode(p);

  const pick = (id: InputId) => {
    if (moving) {
      setP((c) => moveMapping(c, slot, moving, id));
      setMoving(null);
    }
    setDraft(null);
    setSelected(id);
  };
  useGamepadListener(store, (cur, prev) => {
    // Com a pessoa escrevendo, um esbarrão no controle não troca o campo.
    if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) return;
    const now = cur.pads.find(isStandard);
    if (!now) return;
    const was = prev.pads.find((x) => x.index === now.index);
    const edges = pressedEdges(now, was);
    const hit = INPUTS.find((d) => d.button != null && edges.includes(d.button));
    if (hit && hit.id !== "guide") return pick(hit.id);
    for (const id of ["lstick", "rstick"] as const) {
      const [x, y] = inputDef(id).axes!;
      const far = (f: typeof now | undefined) => (f ? Math.hypot(f.axes[x] ?? 0, f.axes[y] ?? 0) : 0);
      if (far(now) > PUSHED && far(was) <= PUSHED) pick(id);
    }
  });

  const put = (change: Partial<MappingEntry>) => {
    const next = { action: "", note: "", ...entry, ...change };
    setP((c) => setMapping(c, slot, selected, next.action.trim() ? next : null));
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([exportProfile({ ...p, name: title.slice(0, 60) })], { type: "application/json" }));
    a.download = "controles-ftc.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const load = async (f: File | undefined) => {
    if (!f) return;
    const res = f.size > MAX_PROFILE_BYTES ? { ok: false as const, error: "Arquivo grande demais (máximo de 256 KB)." } : importProfile(await f.text());
    if (!res.ok) return setError(res.error);
    setError(null);
    setDraft(null);
    setP(res.profile);
  };

  return (
    <EditorLayout
      title={title}
      kind="controles-ftc"
      data={p}
      aside={
        <>
          <div role="status">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Gamepad2 className="size-5" aria-hidden /> {live ? describePad(live.id).model : "Nenhum controle ligado"}
            </h2>
            <p className="mt-1 text-sm text-base-content/80">{live ? "Aperte um botão nele para escolher no desenho." : "Ligue um no USB e aperte qualquer botão. Sem ele, toque no desenho."}</p>
          </div>
          <Issues issues={controlIssues(p)} ok="Nenhuma ação repetida entre os pilotos." />
          <div className="space-y-2">
            <h2 className="text-base font-bold">Levar para o Na Mão</h2>
            <p className="text-sm text-base-content/80">
              O <Link href="/ftc/quickbrick/gamepad" className={textLink()}>Na Mão</Link> testa folga e falha do controle. Os dois usam o mesmo arquivo.
            </p>
            <ToolButton className="w-full" icon={<Download />} onClick={download}>
              Baixar arquivo
            </ToolButton>
            <ToolButton className="w-full" icon={<Upload />} onClick={() => file.current?.click()}>
              Trazer arquivo
            </ToolButton>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              className="hidden"
              aria-label="Arquivo do Na Mão"
              onChange={(e) => {
                void load(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {error && (
              <InlineAlert type="error" title="O arquivo não abriu">
                {error}
              </InlineAlert>
            )}
          </div>
        </>
      }
    >
      <section aria-label={pad.label}>
        <Segmented
          label="Piloto"
          value={slot}
          onChange={(s) => {
            setSlot(s);
            setMoving(null);
            setDraft(null);
          }}
          options={PADS.map((x) => ({ value: x.slot, label: `${x.label} (${mappedList(p, x.slot).length})` }))}
        />
        <ControllerMap pad={live} selected={selected} mapped={map} onSelect={pick} className={cn("mt-3", moving && "[&_.np-input]:cursor-crosshair")} title={`Controle do ${pad.label}: escolha um botão`} />

        <div className="mx-auto mt-4 max-w-3xl rounded-xl border border-base-300 bg-base-100 p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="text-lg font-black tracking-tight" aria-live="polite">
              {def.label}
              {def.ps && <span className="ml-2 text-sm font-normal text-base-content/80">{def.ps} no PlayStation</span>}
            </h2>
            <code className="text-[13px] text-base-content/80">{def.sdk.split(" / ").map((s) => `${pad.field}.${s}`).join(", ")}</code>
          </div>
          <datalist id={actions}>
            {[...new Set([...SUGGESTED_ACTIONS, ...PADS.flatMap((x) => mappedList(p, x.slot).map((m) => m.entry.action))])].map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Labeled label="O que faz">
              <ToolInput
                list={actions}
                placeholder="Abrir garra"
                maxLength={60}
                value={draft?.id === key ? draft.value : (entry?.action ?? "")}
                onChange={(e) => {
                  setDraft({ id: key, value: e.target.value });
                  put({ action: e.target.value });
                }}
                onBlur={() => setDraft(null)}
              />
            </Labeled>
            <Labeled label="Como usar">
              <ToolInput placeholder={entry ? "Segurar, alternar, tocar duas vezes" : "Escreva a ação primeiro"} disabled={!entry} maxLength={140} value={entry?.note ?? ""} onChange={(e) => put({ note: e.target.value })} />
            </Labeled>
          </div>
          {entry && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <ToolButton icon={<ArrowLeftRight />} aria-pressed={moving === selected} onClick={() => setMoving(moving ? null : selected)}>
                {moving ? "Cancelar troca" : "Trocar de botão"}
              </ToolButton>
              <ToolButton icon={<Trash2 />} onClick={() => setP((c) => setMapping(c, slot, selected, null))}>
                Limpar
              </ToolButton>
              {moving && <p role="status" className="text-sm font-medium">Toque no botão de destino. Se ele já tiver ação, as duas trocam de lugar.</p>}
            </div>
          )}
        </div>
      </section>

      <Block title={`Comandos do ${pad.label}`} text={plural(mappedList(p, slot).length, "comando", "comandos")}>
        {mappedList(p, slot).length ? (
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {mappedList(p, slot).map((m) => (
              <li key={m.input.id} className="border-b border-base-300">
                <button type="button" aria-pressed={selected === m.input.id} onClick={() => pick(m.input.id)} className={cn("flex w-full items-baseline gap-3 px-1 py-2.5 text-left text-sm hover:bg-base-content/5", selected === m.input.id && "font-semibold")}>
                  <span className="w-32 shrink-0 font-bold">{m.input.label}</span>
                  <span className="min-w-0">
                    {m.entry.action}
                    {m.entry.note && <span className="font-normal text-base-content/80">, {m.entry.note}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-base-content/80">Toque num botão do controle e diga o que ele faz.</p>
        )}
      </Block>
      {code && <CodeBlock text="Java, para o loop do TeleOp." code={code} />}
      <Block title="Anotações">
        <ToolTextarea aria-label="Anotações" rows={3} maxLength={1000} value={p.notes} placeholder="Quem troca de controle se um falhar" onChange={(e) => setP((c) => ({ ...c, notes: e.target.value }))} />
      </Block>
    </EditorLayout>
  );
}
