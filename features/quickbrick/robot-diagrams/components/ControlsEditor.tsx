"use client";

import Link from "next/link";
import { textLink } from "@/components/kit/TextLink";
import { useId, useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { InlineAlert, Segmented, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolTextarea } from "@/components/kit";
import { INPUTS, SUGGESTED_ACTIONS } from "@/features/quickbrick/gamepad/lib/layout";
import { exportProfile, importProfile, mappedList, MAX_PROFILE_BYTES, setMapping } from "@/features/quickbrick/gamepad/lib/profiles";
import type { InputId, MappingEntry, Slot } from "@/features/quickbrick/gamepad/types";
import { controlCode, controlIssues, PADS, sanitizeControls } from "../lib/controls";
import { plural } from "../lib/shared";
import { Block, CodeBlock, EditorLayout, Issues, useDiagram, type EditorProps } from "./ui";

export function ControlsEditor({ title, initial, onChange }: EditorProps) {
  const [p, setP] = useDiagram(sanitizeControls, initial, onChange);
  const [slot, setSlot] = useState<Slot>("g1");
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const actions = useId();
  const pad = PADS.find((x) => x.slot === slot)!;
  const code = controlCode(p);
  // Enquanto se digita, a ação guarda o espaço do fim ("Abrir garra"): `setMapping` apara, e a tela perderia a tecla.
  const [draft, setDraft] = useState<{ id: string; value: string } | null>(null);
  const put = (id: InputId, change: Partial<MappingEntry>) => {
    const next = { action: "", note: "", ...p.gamepads[slot][id], ...change };
    setP((c) => setMapping(c, slot, id, next.action.trim() ? next : null));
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
          <Issues issues={controlIssues(p)} ok="Nenhuma ação repetida entre os pilotos." />
          <div className="space-y-2">
            <h2 className="text-base font-bold">Testar com o controle na mão</h2>
            <p className="text-sm text-base-content/80">O <Link href="/ftc/quickbrick/gamepad" className={textLink()}>Na Mão</Link> lê o controle ligado ao computador. Os dois usam o mesmo arquivo.</p>
            <ToolButton className="w-full" icon={<Download />} onClick={download}>
              Baixar para o Na Mão
            </ToolButton>
            <ToolButton className="w-full" icon={<Upload />} onClick={() => file.current?.click()}>
              Trazer do Na Mão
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
      <Segmented label="Piloto" value={slot} onChange={setSlot} options={PADS.map((x) => ({ value: x.slot, label: `${x.label} (${mappedList(p, x.slot).length})` }))} />
      <Block title={pad.label} text={`${plural(mappedList(p, slot).length, "comando", "comandos")}. No código é ${pad.field}. Deixe em branco o que não usa.`}>
        <datalist id={actions}>
          {SUGGESTED_ACTIONS.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
        <ul className="divide-y divide-base-300">
          {INPUTS.filter((i) => i.id !== "guide").map((i) => {
            const m = p.gamepads[slot][i.id];
            const key = `${slot}-${i.id}`;
            return (
              <li key={key} className="grid items-center gap-x-3 gap-y-1.5 py-2 sm:grid-cols-[10.5rem_minmax(0,1fr)_minmax(0,1fr)]">
                <span className="text-sm">
                  <strong>{i.label}</strong>
                  {i.ps && <span className="ml-1.5 text-base-content/80">{i.ps}</span>}
                </span>
                <ToolInput list={actions} aria-label={`${i.label}: ação`} placeholder="Ação" maxLength={60} value={draft?.id === key ? draft.value : (m?.action ?? "")} onChange={(e) => {
                  setDraft({ id: key, value: e.target.value });
                  put(i.id, { action: e.target.value });
                }} onBlur={() => setDraft(null)} />
                <ToolInput className={m ? undefined : "max-sm:hidden"} aria-label={`${i.label}: detalhe`} placeholder={m ? "Detalhe: segurar, alternar" : ""} disabled={!m} maxLength={140} value={m?.note ?? ""} onChange={(e) => put(i.id, { note: e.target.value })} />
              </li>
            );
          })}
        </ul>
      </Block>
      {code && <CodeBlock text="Java, para o loop do TeleOp." code={code} />}
      <Block title="Anotações">
        <ToolTextarea aria-label="Anotações" rows={3} maxLength={1000} value={p.notes} placeholder="Quem troca de controle se um falhar" onChange={(e) => setP((c) => ({ ...c, notes: e.target.value }))} />
      </Block>
    </EditorLayout>
  );
}
