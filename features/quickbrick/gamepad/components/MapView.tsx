"use client";

import { useState } from "react";
import { Keyboard, MousePointerClick, Plus, Trash2, X } from "lucide-react";
import { IconButton, Panel, Segmented, ToolBadge, ToolButton, ToolEmpty, ToolInput, cn } from "@/components/stage";
import type { GamepadProfile, InputId, PadFrame, Slot } from "../types";
import type { GamepadStore } from "../hooks/useGamepads";
import { pressedEdges, useGamepadListener } from "../hooks/useGamepads";
import { INPUTS, SUGGESTED_ACTIONS, inputDef, isStandard } from "../lib/layout";
import { mappedList, setMapping } from "../lib/profiles";
import { ControllerSvg } from "./ControllerSvg";

const STICK_THRESHOLD = 0.6;

export default function MapView({
  profile,
  onChange,
  slot,
  onSlot,
  pad,
  store,
}: {
  profile: GamepadProfile;
  onChange: (p: GamepadProfile) => void;
  slot: Slot;
  onSlot: (s: Slot) => void;
  /** controle físico atribuído a este gamepad (opcional) */
  pad: PadFrame | null;
  store: GamepadStore;
}) {
  const [selected, setSelected] = useState<InputId | null>(null);
  const [custom, setCustom] = useState("");
  const map = profile.gamepads[slot];
  const entry = selected ? map[selected] : undefined;
  const livePad = pad && isStandard(pad) ? pad : null;

  // Apertar um botão (ou empurrar um analógico) no controle seleciona a entrada.
  useGamepadListener(store, (cur, prev) => {
    if (!livePad) return;
    const now = cur.pads.find((p) => p.index === livePad.index);
    if (!now) return;
    const edges = pressedEdges(now, prev.pads.find((p) => p.index === livePad.index));
    const def = INPUTS.find((d) => d.button != null && edges.includes(d.button));
    if (def) {
      setSelected(def.id);
      return;
    }
    const was = prev.pads.find((p) => p.index === livePad.index);
    for (const id of ["lstick", "rstick"] as const) {
      const [ix, iy] = inputDef(id).axes!;
      const m = Math.hypot(now.axes[ix] ?? 0, now.axes[iy] ?? 0);
      const pm = was ? Math.hypot(was.axes[ix] ?? 0, was.axes[iy] ?? 0) : 0;
      if (m > STICK_THRESHOLD && pm <= STICK_THRESHOLD) setSelected(id);
    }
  });

  const assign = (action: string) => {
    if (!selected) return;
    onChange(setMapping(profile, slot, selected, { action, note: entry?.note ?? "" }));
  };
  const addCustom = () => {
    const a = custom.trim().slice(0, 60);
    if (!a || !selected) return;
    const actions = profile.customActions.includes(a) ? profile.customActions : [...profile.customActions, a].slice(-40);
    onChange({ ...setMapping(profile, slot, selected, { action: a, note: entry?.note ?? "" }), customActions: actions });
    setCustom("");
  };
  const list = mappedList(profile, slot);
  const actions = [...SUGGESTED_ACTIONS, ...profile.customActions.filter((a) => !(SUGGESTED_ACTIONS as readonly string[]).includes(a))];
  const def = selected ? inputDef(selected) : null;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Gamepad"
            value={slot}
            onChange={(s) => {
              onSlot(s);
              setSelected(null);
            }}
            options={[
              { value: "g1", label: `Gamepad 1 · ${Object.keys(profile.gamepads.g1).length}` },
              { value: "g2", label: `Gamepad 2 · ${Object.keys(profile.gamepads.g2).length}` },
            ]}
          />
          <span className="text-[12px] text-base-content/55">{slot === "g1" ? "Normalmente o piloto (movimentação)." : "Normalmente o operador (mecanismos)."}</span>
        </div>
        <ControllerSvg pad={livePad} mode="map" selected={selected} mapped={map} onSelectInput={setSelected} className="mx-auto w-full max-w-2xl" title={`Controle do Gamepad ${slot === "g1" ? 1 : 2}: escolha uma entrada`} />
        <p className="flex items-center gap-1.5 text-[12px] text-base-content/55">
          <MousePointerClick size={14} /> Toque numa entrada do desenho
          {livePad ? " ou aperte o botão no controle conectado" : ""}. <Keyboard size={14} className="ml-1" /> Tab e Enter também funcionam.
        </p>
      </div>

      <div className="space-y-3">
        <Panel title={def ? def.label : "Entrada"} actions={selected && <IconButton size="xs" label="Fechar" icon={<X />} onClick={() => setSelected(null)} />}>
          {!def ? (
            <ToolEmpty icon={<MousePointerClick />} title="Escolha uma entrada" description="Selecione um botão, gatilho ou analógico para associar a uma ação do robô." />
          ) : (
            <div className="space-y-3">
              <p className="font-mono text-[11px] text-base-content/55">
                gamepad{slot === "g1" ? 1 : 2}.{def.sdk}
                {def.ps ? ` · PlayStation: ${def.ps}` : ""}
              </p>
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-base-content/50">Ação</p>
                <div role="radiogroup" aria-label="Ação do robô" className="flex flex-wrap gap-1">
                  {actions.map((a) => {
                    const on = entry?.action === a;
                    return (
                      <button
                        key={a}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => assign(a)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                          on ? "border-primary bg-primary text-primary-content" : "border-base-300 hover:border-primary/50 hover:text-primary",
                        )}
                      >
                        {a}
                      </button>
                    );
                  })}
                </div>
              </div>
              <form
                className="flex gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  addCustom();
                }}
              >
                <ToolInput value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={60} placeholder="Ação própria (ex.: lançar POLLEN)" aria-label="Nova ação" />
                <ToolButton type="submit" icon={<Plus />} disabled={!custom.trim()}>
                  Usar
                </ToolButton>
              </form>
              {entry && (
                <>
                  <label className="block text-[11px] font-semibold text-base-content/60">
                    Observação
                    <ToolInput
                      value={entry.note}
                      maxLength={140}
                      placeholder="Ex.: segurar para subir; soltar para manter"
                      onChange={(e) => onChange(setMapping(profile, slot, selected!, { action: entry.action, note: e.target.value }))}
                      className="mt-1 font-normal"
                    />
                  </label>
                  <ToolButton size="xs" variant="danger" icon={<Trash2 />} onClick={() => onChange(setMapping(profile, slot, selected!, null))}>
                    Remover ação
                  </ToolButton>
                </>
              )}
            </div>
          )}
        </Panel>

        <Panel title={`Comandos do Gamepad ${slot === "g1" ? 1 : 2}`} padded={list.length === 0}>
          {list.length === 0 ? (
            <ToolEmpty title="Nenhum comando ainda" description="As ações que você associar aparecem aqui e na ficha dos pilotos." />
          ) : (
            <ul className="divide-y divide-base-300">
              {list.map(({ input, entry: e }) => (
                <li key={input.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(input.id)}
                    className={cn("flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-base-content/[0.04] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary", selected === input.id && "bg-primary/[0.07]")}
                  >
                    <ToolBadge tone="secondary" className="w-16 justify-center">
                      {input.label.replace(" (clique)", "")}
                    </ToolBadge>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold">{e.action}</span>
                      {e.note && <span className="block truncate text-[11px] text-base-content/55">{e.note}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
