"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, CircleAlert, Copy, Download, TriangleAlert, Zap } from "lucide-react";
import { Segmented, ToolButton, ToolDialog, ToolEmpty } from "@robostage/stageui";
import { ToolRange, ToolSelectBox } from "@/components/kit";
import { useToast } from "@/components/providers/ToastContext";
import { download } from "@/features/quickbrick/arena-builder/lib/export";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { darkToAdc, PinBoard, sharpToAdc } from "@/features/quickbrick/shared/lib/robot-core/pins";
import { autoWire, checkWiring, DRIVERS, mainBoard, powerHint, readChannel, setWire, sideOf, sketch, targetsFor, tractionMotors, wiredParts, wireOf } from "@/features/quickbrick/shared/lib/robot-core/wiring";
import { slugify } from "@/features/quickbrick/shared/lib/stage-core/raster";
import { Thumb } from "./PartsTray";

interface Props {
  robot: RobotSpec;
  selected: string | null;
  onSelect: (id: string | null) => void;
  commit: (r: RobotSpec) => void;
}

/** Fios de cada peça e o teste na mesa: o que o robô faria com estas ligações. */
export default function WiringPanel({ robot, selected, onSelect, commit }: Props) {
  const [tab, setTab] = useState<"wires" | "test">("wires");
  const [code, setCode] = useState(false);
  const { addToast } = useToast();
  const main = mainBoard(robot);
  const parts = useMemo(() => wiredParts(robot), [robot]);
  const issues = useMemo(() => checkWiring(robot), [robot]);
  const program = useMemo(() => sketch(robot), [robot]);
  const used = useMemo(() => new Map(robot.wiring.map((w) => [w.to, w])), [robot]);
  const errors = issues.filter((i) => i.level === "error").length;

  if (!parts.length) return <ToolEmpty title="Nada para ligar ainda" description="Adicione uma placa ou hub, os motores e os sensores. Os fios aparecem aqui." />;
  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-base-300 p-3">
        <Segmented<"wires" | "test">
          label="Ligações"
          value={tab}
          onChange={setTab}
          options={[
            { value: "wires", label: "Fios" },
            { value: "test", label: "Testar na mesa" },
          ]}
        />
        <span className="flex-1" />
        <span role="status" className={`text-sm font-semibold ${errors ? "text-error" : "text-success"}`}>
          {errors ? `${errors} ${errors === 1 ? "problema" : "problemas"}` : "Tudo ligado"}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {tab === "test" ? (
          <BenchTest robot={robot} onShow={onSelect} />
        ) : (
          <>
            <div className="mb-3 flex flex-wrap gap-2">
              <ToolButton size="sm" variant="primary" icon={<Zap />} disabled={!main} onClick={() => commit(autoWire(robot))}>
                Ligar o que falta
              </ToolButton>
              <ToolButton size="sm" disabled={!robot.wiring.length} onClick={() => commit({ ...robot, wiring: [] })}>
                Tirar todos
              </ToolButton>
              {program && (
                <ToolButton size="sm" onClick={() => setCode(true)}>
                  Ver programa
                </ToolButton>
              )}
            </div>
            {issues.length > 0 && (
              <ul className="mb-3 flex flex-col gap-2 text-xs leading-relaxed">
                {issues.map((i) => (
                  <li key={i.id} className="flex gap-2">
                    {i.level === "error" ? <CircleAlert className="mt-0.5 size-4 shrink-0 text-error" aria-label="Problema" /> : <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-label="Atenção" />}
                    <span>
                      <b className="block">{i.title}</b>
                      <span className="text-base-content/70">{i.detail}</span>
                      {i.partId && (
                        <button type="button" className="ml-1 font-semibold text-primary underline underline-offset-2" onClick={() => onSelect(i.partId!)}>
                          Mostrar
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {main && <p className="mb-1 text-xs text-base-content/65">{`Os fios saem de cada peça para ${main.def.name}.`}</p>}
            <ul>
              {parts.map(({ part, def, terminals }) => {
                const hint = main && powerHint(def, main.board.volts);
                const name = part.name || def.name;
                return (
                  <li key={part.id} className={`border-b border-base-300/70 py-2 last:border-0 ${part.id === selected ? "bg-primary/5" : ""}`}>
                    <button type="button" aria-pressed={part.id === selected} className="flex w-full items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-primary" onClick={() => onSelect(part.id === selected ? null : part.id)}>
                      <Thumb id={def.id} size={32} />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{name}</span>
                    </button>
                    <div className="mt-1.5 flex flex-col gap-1 pl-10">
                      {terminals.map((x) => {
                        const to = wireOf(robot, part.id, x.id);
                        return (
                          <label key={x.id} className="grid grid-cols-[minmax(0,1fr)_9.5rem] items-center gap-2 text-xs">
                            <span className="min-w-0">
                              {!["MOTOR", "CABO"].includes(x.id) && <b className="font-mono">{x.id} </b>}
                              <span className="text-base-content/70">{x.label}</span>
                            </span>
                            <ToolSelectBox className="h-8 w-full text-xs" aria-label={`${name}, ${x.id}: ${x.label}`} aria-invalid={!to && !x.optional} value={to ?? ""} onChange={(e) => commit(setWire(robot, part.id, x.id, e.target.value || null))}>
                              <option value="">{x.optional ? "Sem fio (pode)" : "Sem fio"}</option>
                              {targetsFor(robot, x).map((o) => {
                                const by = used.get(o.to);
                                const busy = by && (by.part !== part.id || by.pin !== x.id) && !["sda", "scl", "channel"].includes(x.need);
                                return (
                                  <option key={o.to} value={o.to}>
                                    {`${o.label}${busy ? ", em uso" : ""}`}
                                  </option>
                                );
                              })}
                            </ToolSelectBox>
                            {x.optional && !to && <span className="col-span-2 text-base-content/60">{x.optional}</span>}
                          </label>
                        );
                      })}
                      {hint && <p className="text-xs leading-relaxed text-base-content/60">{hint}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      <ToolDialog
        open={code}
        onClose={() => setCode(false)}
        title="Programa com os seus pinos"
        description="Os pinos, a função dos motores e um seguidor de linha para começar. Roda no Arduino IDE e no Simulador do Resgate, em C++."
        size="lg"
        footer={
          <>
            <ToolButton icon={<Download />} onClick={() => download(new Blob([program ?? ""], { type: "text/plain;charset=utf-8" }), `${slugify(robot.name, "robo")}.ino`)}>
              Baixar .ino
            </ToolButton>
            <ToolButton
              variant="primary"
              icon={<Copy />}
              onClick={() =>
                navigator.clipboard.writeText(program ?? "").then(
                  () => addToast("Programa copiado."),
                  () => addToast("Não foi possível copiar. Selecione o texto e use Ctrl+C.", "error"),
                )
              }
            >
              Copiar
            </ToolButton>
          </>
        }
      >
        <pre className="max-h-[55vh] overflow-auto rounded-md border border-base-300 bg-base-200/60 p-3 font-mono text-xs leading-relaxed" tabIndex={0}>
          {program}
        </pre>
      </ToolDialog>
    </div>
  );
}

/* ------------------------------ teste na mesa ------------------------------ */

const WAY = (v: number) => (Math.abs(v) < 0.02 ? "parada" : v > 0 ? "gira para a frente" : "gira para trás");

function BenchTest({ robot, onShow }: { robot: RobotSpec; onShow: (id: string) => void }) {
  const pins = useMemo(() => new PinBoard(robot), [robot]);
  const main = mainBoard(robot);
  const [run, setRun] = useState<{ channel: string; dir: 1 | -1 } | null>(null);
  const motors = tractionMotors(robot);

  if (!main) return <ToolEmpty title="Falta a placa" description="Adicione uma placa ou hub para testar." />;
  if (main.board.ports)
    return (
      <ul className="text-sm">
        {wiredParts(robot).map(({ part, def }) => {
          const port = wireOf(robot, part.id, "CABO");
          return (
            <li key={part.id} className="flex items-center gap-2 border-b border-base-300/70 py-2 last:border-0">
              <b className={`grid h-7 min-w-7 place-items-center rounded border px-1 font-mono text-xs ${port ? "border-base-content/40" : "border-error text-error"}`}>{port ?? "?"}</b>
              <button type="button" className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => onShow(part.id)}>
                {part.name || def.name}
              </button>
              <span className="text-xs text-base-content/65">{port ? "ligado" : "sem cabo"}</span>
            </li>
          );
        })}
      </ul>
    );

  // canais usados e os comandos que os ligam
  const channels = [...new Set(motors.map((m) => wireOf(robot, m.part.id, "MOTOR")?.replace(/[+-]$/, "")).filter((x): x is string => !!x))];
  const commands = (key: string, dir: 1 | -1) => {
    const c = readChannel(`${key}+`)!;
    const map = DRIVERS[robot.parts.find((p) => p.id === c.driver)?.ref ?? ""]?.[c.channel];
    if (!map) return null;
    const at = (id: string | null) => (id ? wireOf(robot, c.driver, id) : null);
    return { en: map.en ? at(map.en) : null, on: at(dir > 0 ? map.a : map.b), off: at(dir > 0 ? map.b : map.a) };
  };
  const sides: [number, number] = (() => {
    pins.clear();
    const c = run && commands(run.channel, run.dir);
    if (!c) return [0, 0];
    if (c.en) pins.write(c.en, 0.6);
    if (c.on) pins.write(c.on, 1);
    if (c.off) pins.write(c.off, 0);
    return pins.sides();
  })();
  const now = run && commands(run.channel, run.dir);
  // os dois canais ligados para a frente têm de levar o robô para a frente
  const flipped = motors.filter((m) => readChannel(wireOf(robot, m.part.id, "MOTOR") ?? "")?.sign === -1);

  return (
    <div className="flex flex-col gap-4 text-sm">
      <section>
        <h3 className="font-bold">Motores</h3>
        <p className="mb-2 text-xs leading-relaxed text-base-content/65">Ligue um canal e veja qual roda responde e para que lado.</p>
        {channels.length === 0 && <p className="text-xs text-error">Nenhum motor ligado a uma ponte H.</p>}
        {channels.map((key) => {
          const c = readChannel(`${key}+`)!;
          const usable = !!commands(key, 1);
          return (
            <div key={key} className="flex items-center gap-2 border-b border-base-300/70 py-1.5">
              <span className="flex-1">{/^M/.test(c.channel) ? c.channel : `Canal ${c.channel}`}</span>
              {usable ? (
                ([1, -1] as const).map((dir) => {
                  const on = run?.channel === key && run.dir === dir;
                  return (
                    <ToolButton key={dir} size="sm" active={on} aria-pressed={on} icon={dir > 0 ? <ArrowUp /> : <ArrowDown />} onClick={() => setRun(on ? null : { channel: key, dir })}>
                      {dir > 0 ? "Frente" : "Trás"}
                    </ToolButton>
                  );
                })
              ) : (
                <span className="text-xs text-base-content/65">usa a biblioteca do shield</span>
              )}
            </div>
          );
        })}
        <div role="status" className="mt-2 grid grid-cols-2 gap-2">
          {(["Roda esquerda", "Roda direita"] as const).map((label, i) => (
            <div key={label} className={`rounded-md border px-2.5 py-2 ${sides[i] ? "border-primary bg-primary/5" : "border-base-300"}`}>
              <span className="block text-xs text-base-content/65">{label}</span>
              <b className={sides[i] < 0 ? "text-warning" : ""}>{WAY(sides[i])}</b>
            </div>
          ))}
        </div>
        {now && (
          <pre className="mt-2 overflow-auto rounded-md bg-base-200/70 p-2 font-mono text-xs leading-relaxed">
            {[now.on && `digitalWrite(${now.on}, HIGH);`, now.off && `digitalWrite(${now.off}, LOW);`, now.en && `analogWrite(${now.en}, 153);`].filter(Boolean).join("\n")}
          </pre>
        )}
        {run && !sides[0] && !sides[1] && <p className="mt-2 text-xs text-error">Nada se mexe: falta um fio da ponte H até a placa.</p>}
        {flipped.length > 0 && (
          <p className="mt-2 text-xs leading-relaxed text-base-content/70">{`${flipped.map((m) => (sideOf(m) ? "O motor direito" : "O motor esquerdo")).join(" e ")} está com os fios trocados: “frente” no programa vira ré. Troque os fios ou inverta no programa.`}</p>
        )}
      </section>
      <SensorTest robot={robot} pins={pins} />
    </div>
  );
}

const FLOOR = [
  { label: "Branco", dark: 0, color: "#ffffff" },
  { label: "Verde", dark: 60, color: "#16a34a" },
  { label: "Preto", dark: 100, color: "#111827" },
];

function SensorTest({ robot, pins }: { robot: RobotSpec; pins: PinBoard }) {
  const [floor, setFloor] = useState(0);
  const [cm, setCm] = useState(20);
  const [touch, setTouch] = useState(false);
  const board = pins.board!;
  const rows = [...pins.uses].flatMap(([pin, u]) => {
    const analog = !!board.pins.find((p) => p.id === pin)?.analog;
    const name = `${u.part.name || u.def.name}${u.def.sensor?.offsets ? `, ${u.terminal.id}` : ""}`;
    if (u.def.sensor?.kinds[0] === "line") return [{ pin, name, kind: "line", call: analog ? `analogRead(${pin})` : `digitalRead(${pin})`, value: analog ? String(darkToAdc(FLOOR[floor].dark, board.adc)) : FLOOR[floor].dark >= 50 ? "HIGH" : "LOW" }];
    if (u.def.id === "sharp-2y0a21") return [{ pin, name, kind: "far", call: `analogRead(${pin})`, value: String(sharpToAdc(cm, board.volts, board.adc)) }];
    if (u.terminal.id === "ECHO") return [{ pin, name, kind: "far", call: `pulseIn(${pin}, HIGH)`, value: `${cm * 58} µs` }];
    if (u.def.id === "microswitch") return [{ pin, name, kind: "touch", call: `digitalRead(${pin})`, value: touch ? "LOW" : "HIGH" }];
    return [];
  });
  const other = wiredParts(robot).filter((p) => p.def.sensor && p.terminals.some((x) => x.need === "sda") && wireOf(robot, p.part.id, "SDA"));
  if (!rows.length && !other.length) return null;
  const has = (k: string) => rows.some((r) => r.kind === k);
  return (
    <section>
      <h3 className="font-bold">Sensores</h3>
      <p className="mb-2 text-xs leading-relaxed text-base-content/65">Mude o que está na frente deles e veja o valor que o programa recebe.</p>
      <div className="mb-2 flex flex-col gap-2">
        {has("line") && (
          <div className="flex gap-1.5" role="group" aria-label="Cor sob os sensores">
            {FLOOR.map((f, i) => (
              <button key={f.label} type="button" aria-pressed={i === floor} className="flex items-center gap-1.5 rounded-md border border-base-300 px-2 py-1.5 text-xs aria-pressed:border-primary aria-pressed:font-semibold focus-visible:outline-2 focus-visible:outline-primary" onClick={() => setFloor(i)}>
                <span className="size-3.5 rounded-sm border border-base-content/40" style={{ background: f.color }} />
                {f.label}
              </button>
            ))}
          </div>
        )}
        {has("far") && (
          <label className="flex items-center gap-3 text-xs">
            <span className="w-32 shrink-0">{`Objeto a ${cm} cm`}</span>
            <ToolRange min={3} max={100} value={cm} aria-valuetext={`${cm} centímetros`} onChange={(e) => setCm(Number(e.target.value))} />
          </label>
        )}
        {has("touch") && (
          <ToolButton size="sm" className="self-start" active={touch} aria-pressed={touch} onClick={() => setTouch(!touch)}>
            {touch ? "Soltar a chave" : "Apertar a chave"}
          </ToolButton>
        )}
      </div>
      <ul>
        {rows.map((r) => (
          <li key={r.pin} className="flex items-baseline gap-2 border-b border-base-300/70 py-1.5 last:border-0">
            <span className="min-w-0 flex-1">
              <span className="block truncate">{r.name}</span>
              <code className="text-xs text-base-content/60">{r.call}</code>
            </span>
            <b className="font-mono tabular-nums">{r.value}</b>
          </li>
        ))}
        {other.map(({ part, def }) => (
          <li key={part.id} className="flex items-center gap-2 border-b border-base-300/70 py-1.5 last:border-0">
            <span className="min-w-0 flex-1 truncate">{part.name || def.name}</span>
            <span className="flex items-center gap-1 text-xs text-base-content/65">
              <Check className="size-3.5 text-success" /> I2C ligado
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs leading-relaxed text-base-content/60">Valores aproximados. Cada sensor de linha lê um pouco diferente: calibre o seu na pista.</p>
    </section>
  );
}
