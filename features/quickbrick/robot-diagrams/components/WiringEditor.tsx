"use client";

import { useState } from "react";
import { Plus, Wand2 } from "lucide-react";
import { ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolSelectBox, ToolTextarea } from "@/components/kit";
import { useToolConfirm } from "@robostage/stageui";
import { plural, uid } from "../lib/shared";
import { autoAssign, BOARDS, boardOf, deviceKind, deviceName, devicesFor, MAX_DEVICES, portsFor, sanitizeWiring, usage, wiringCode, wiringIssues, type Device } from "../lib/wiring";
import { WiringView } from "./diagram-views";
import { Block, CodeBlock, EditorLayout, Issues, Labeled, Row, RowTools, useDiagram, type EditorProps } from "./ui";

export function WiringEditor({ title, initial, onChange }: EditorProps) {
  const [w, setW] = useDiagram(sanitizeWiring, initial, onChange);
  const { confirm, dialog: confirmDialog } = useToolConfirm();
  const board = boardOf(w.board);
  const kinds = devicesFor(board);
  const [adding, setAdding] = useState("");
  const chosen = kinds.some((k) => k.id === adding) ? adding : kinds[0].id;
  const used = usage(w);
  const { language, code } = wiringCode(w);
  const open = w.devices.some((d) => Object.values(d.pins).some((p) => !p));
  const patch = (id: string, change: Partial<Device>) => setW((c) => ({ ...c, devices: c.devices.map((d) => (d.id === id ? { ...d, ...change } : d)) }));

  const changeBoard = async (id: string) => {
    const next = boardOf(id);
    // Outra família tem outras peças: os motores LEGO não vão para um Arduino.
    const lost = next.family === board.family ? 0 : w.devices.length;
    if (lost && !(await confirm({ title: `Trocar para ${next.name}?`, message: `${plural(lost, "dispositivo sai", "dispositivos saem")} do mapa, porque essa placa usa outro tipo de conexão.`, confirmLabel: "Trocar placa", intent: "danger" }))) return;
    setW((c) => sanitizeWiring({ ...c, board: id, devices: c.devices.map((d) => ({ ...d, pins: Object.fromEntries(Object.entries(d.pins).map(([r, p]) => [r, next.ports.some((x) => x.id === p) ? p : ""])) })) }));
  };
  const add = () => {
    const kind = deviceKind(chosen)!;
    setW((c) => ({ ...c, devices: [...c.devices, { id: uid(), kind: kind.id, label: "", pins: Object.fromEntries(kind.roles.map((r) => [r.id, ""])) }] }));
  };

  return (
    <EditorLayout title={title} kind="conexoes" data={w} aside={<Issues issues={wiringIssues(w)} ok={w.devices.length ? "Nenhuma porta repetida e tudo no lugar que aceita." : "Adicione motores e sensores para conferir as portas."} />}>
      <Block title="Mapa" action={
        <Labeled label="Placa" className="w-56">
          <ToolSelectBox className="w-full" value={w.board} onChange={(e) => void changeBoard(e.target.value)}>
            {BOARDS.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </ToolSelectBox>
        </Labeled>
      }>
        <div className="overflow-x-auto rounded-xl border border-base-300 bg-base-100 p-3" tabIndex={0} role="group" aria-label="Mapa de conexões">
          <div className="min-w-[34rem]">
            <WiringView wiring={w} />
          </div>
        </div>
      </Block>

      <Block
        title="Dispositivos"
        action={
          open ? (
            <ToolButton icon={<Wand2 />} onClick={() => setW(autoAssign)}>
              Preencher portas vazias
            </ToolButton>
          ) : undefined
        }
      >
        {w.devices.length > 0 && (
          <ul className="mb-4">
            {w.devices.map((d, i) => {
              const kind = deviceKind(d.kind)!;
              return (
                <Row key={d.id}>
                  <div className="flex items-end gap-2">
                    <Labeled label={kind.name} className="flex-1">
                      <ToolInput value={d.label} maxLength={60} placeholder="Nome no robô: motor esquerdo" onChange={(e) => patch(d.id, { label: e.target.value })} />
                    </Labeled>
                    <RowTools name={deviceName(d)} index={i} total={w.devices.length} onRemove={() => setW((c) => ({ ...c, devices: c.devices.filter((x) => x.id !== d.id) }))} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {kind.roles.map((r) => (
                      <label key={r.id} className="flex items-center gap-1.5 text-sm">
                        {r.label}
                        <ToolSelectBox className="w-auto min-w-24" value={d.pins[r.id]} onChange={(e) => patch(d.id, { pins: { ...d.pins, [r.id]: e.target.value } })}>
                          <option value="">Escolher</option>
                          {/* Um pino que esta placa não aceita aqui continua na lista: sumir esconderia o erro. */}
                          {d.pins[r.id] && !portsFor(board, r).some((p) => p.id === d.pins[r.id]) && <option value={d.pins[r.id]}>{d.pins[r.id]} (não serve)</option>}
                          {portsFor(board, r).map((p) => {
                            const other = (used.get(p.id) ?? []).find((u) => u.device.id !== d.id && !(["sda", "scl"].includes(u.role.cap) && u.role.cap === r.cap));
                            return (
                              <option key={p.id} value={p.id}>
                                {p.id}
                                {other ? `, com ${deviceName(other.device)}` : ""}
                              </option>
                            );
                          })}
                        </ToolSelectBox>
                      </label>
                    ))}
                  </div>
                </Row>
              );
            })}
          </ul>
        )}
        <div className="flex flex-wrap items-end gap-2">
          <Labeled label="Adicionar" className="w-64 max-w-full">
            <ToolSelectBox className="w-full" value={chosen} onChange={(e) => setAdding(e.target.value)}>
              {kinds.map((k) => (
                <option key={k.id} value={k.id}>{k.name}</option>
              ))}
            </ToolSelectBox>
          </Labeled>
          <ToolButton variant="primary" icon={<Plus />} onClick={add} disabled={w.devices.length >= MAX_DEVICES}>
            Adicionar
          </ToolButton>
        </div>
      </Block>

      {w.devices.length > 0 && (
        <CodeBlock text={`${language}. Cole no programa: os nomes são os que vocês deram aqui.`} code={code} />
      )}

      <Block title="Anotações">
        <ToolTextarea aria-label="Anotações" rows={3} maxLength={1000} value={w.notes} placeholder="Comprimento dos cabos, cor de cada fio, o que não pode encostar" onChange={(e) => setW((c) => ({ ...c, notes: e.target.value }))} />
      </Block>
      {confirmDialog}
    </EditorLayout>
  );
}
