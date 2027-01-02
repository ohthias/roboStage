"use client";

import { useState, type PointerEvent as ReactPointerEvent } from "react";
import { FlipHorizontal2, Plus } from "lucide-react";
import { Segmented, ToolButton, ToolInput } from "@robostage/stageui/tool/Tool";
import { ToolCheckbox, ToolTextarea } from "@/components/kit";
import { FIELD_INCHES } from "@/features/leagues/ftc/lib/arena";
import { flipRoute, HALF, MAX_POSES, routeCode, routeIssues, routeResult, sanitizeRoute, type AutoRoute, type Pose } from "../lib/ftc-auto";
import { fmt, move, uid } from "../lib/shared";
import { FieldMap } from "./league-views";
import { Block, CodeBlock, EditorLayout, Issues, Labeled, NumberField, Result, Row, RowTools, useDiagram, type EditorProps } from "./ui";

export function AutoRouteEditor({ title, initial, onChange }: EditorProps) {
  const [r, setR] = useDiagram(sanitizeRoute, initial, onChange);
  const [active, setActive] = useState<string | null>(null);
  const res = routeResult(r);
  const put = (change: Partial<AutoRoute>) => setR((c) => ({ ...c, ...change }));
  const pose = (id: string, change: Partial<Pose>) => setR((c) => ({ ...c, points: c.points.map((p) => (p.id === id ? { ...p, ...change } : p)) }));
  const add = (x: number, y: number) => {
    const id = uid();
    setR((c) => (c.points.length >= MAX_POSES ? c : { ...c, points: [...c.points, { id, x, y, heading: c.points.at(-1)?.heading ?? 0, action: "", pause: 0 }] }));
    setActive(id);
  };
  const grab = (id: string, e: ReactPointerEvent<SVGGElement>) => {
    const svg = e.currentTarget.ownerSVGElement!;
    const box = svg.getBoundingClientRect();
    const k = (FIELD_INCHES + 8) / box.width;
    const hold = (v: number) => Math.round(Math.min(HALF, Math.max(-HALF, v)));
    setActive(id);
    const drag = (m: PointerEvent) => pose(id, { x: hold((m.clientX - box.left) * k - 4 - HALF), y: hold(HALF - ((m.clientY - box.top) * k - 4)) });
    const drop = () => {
      window.removeEventListener("pointermove", drag);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", drop);
    };
    window.addEventListener("pointermove", drag);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);
  };

  return (
    <EditorLayout
      title={title}
      kind="autonomo-ftc"
      data={r}
      aside={
        <>
          <Result value={`${fmt(res.seconds)} s`} label={`de 30 no AUTO, andando ${fmt(res.distance, 0)} pol`} />
          <Result value={fmt(res.expected, 0)} label={`pontos esperados, de ${res.points} se tudo der certo`} />
          <Issues issues={routeIssues(r)} ok="Cabe no tempo, não bate na parede e contorna a HIVE." />
        </>
      }
    >
      <Block
        title="Campo"
        text="Clique para pôr o próximo ponto e arraste para mover. O centro do campo é 0; 0, e a aliança vermelha fica embaixo."
        action={
          <span className="flex flex-wrap items-center gap-2">
            <Segmented label="Aliança" value={r.side} onChange={(side) => put({ side })} options={[{ value: "red", label: "Vermelha" }, { value: "blue", label: "Azul" }]} />
            <ToolButton icon={<FlipHorizontal2 />} onClick={() => setR(flipRoute)} title="Gira a rota meia volta">
              Passar para a outra aliança
            </ToolButton>
          </span>
        }
      >
        <FieldMap route={r} onPoint={add} onGrab={grab} active={active} className="mx-auto max-w-xl" />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:max-w-md">
          <Labeled label="Lado do robô">
            <NumberField label="Lado do robô em polegadas" suffix="pol" min={4} max={18} value={r.robot} onChange={(v) => put({ robot: v ?? 18 })} />
          </Labeled>
          <Labeled label="Velocidade média">
            <NumberField label="Velocidade média em polegadas por segundo" suffix="pol/s" min={1} max={120} value={r.speed} onChange={(v) => put({ speed: v ?? 30 })} />
          </Labeled>
        </div>
      </Block>

      <Block title="Pontos">
        <ol>
          {r.points.map((p, i) => (
            <Row key={p.id}>
              <div onFocus={() => setActive(p.id)}>
                <div className="flex items-end gap-2">
                  <Labeled label={i ? `Ponto ${i + 1}, chega em ${fmt(res.at[i].arrive)} s` : "Ponto 1, a largada"} className="flex-1">
                    <ToolInput value={p.action} maxLength={80} placeholder="O que faz aqui: lança 4 POLLEN" onChange={(e) => pose(p.id, { action: e.target.value })} />
                  </Labeled>
                  {r.points.length > 1 && <RowTools name={`ponto ${i + 1}`} index={i} total={r.points.length} onMove={(d) => put({ points: move(r.points, i, d) })} onRemove={() => put({ points: r.points.filter((x) => x.id !== p.id) })} />}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Labeled label="X">
                    <NumberField label={`X do ponto ${i + 1}`} suffix="pol" min={-HALF} max={HALF} value={p.x} onChange={(v) => pose(p.id, { x: v ?? 0 })} />
                  </Labeled>
                  <Labeled label="Y">
                    <NumberField label={`Y do ponto ${i + 1}`} suffix="pol" min={-HALF} max={HALF} value={p.y} onChange={(v) => pose(p.id, { y: v ?? 0 })} />
                  </Labeled>
                  <Labeled label="Ângulo">
                    <NumberField label={`Ângulo no ponto ${i + 1}`} suffix="°" min={-360} max={360} value={p.heading} onChange={(v) => pose(p.id, { heading: v ?? 0 })} />
                  </Labeled>
                  <Labeled label="Parado">
                    <NumberField label={`Segundos parado no ponto ${i + 1}`} suffix="s" max={30} value={p.pause} onChange={(v) => pose(p.id, { pause: v ?? 0 })} />
                  </Labeled>
                </div>
              </div>
            </Row>
          ))}
        </ol>
        <ToolButton className="mt-3" icon={<Plus />} disabled={r.points.length >= MAX_POSES} onClick={() => add(r.points.at(-1)!.x, r.points.at(-1)!.y)}>
          Adicionar ponto
        </ToolButton>
      </Block>

      <Block title="Pontos do AUTO" text="Só do seu robô.">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          {([["leave", "LEAVE, sai da parede (3)"], ["park", "PARK no fim do AUTO (5)"]] as const).map(([k, label]) => (
            <label key={k} className="flex min-h-9 items-center gap-2 text-sm">
              <ToolCheckbox checked={r[k]} onChange={(e) => put({ [k]: e.target.checked })} />
              {label}
            </label>
          ))}
          <Labeled label="TIPs (20 cada)" className="w-28">
            <NumberField label="TIPs no AUTO" max={9} value={r.tips} onChange={(v) => put({ tips: Math.round(v ?? 0) })} />
          </Labeled>
          <Labeled label="Dá certo" className="w-28">
            <NumberField label="Vezes que a rota dá certo" suffix="%" max={100} value={r.rate} onChange={(v) => put({ rate: v ?? 0 })} />
          </Labeled>
        </div>
      </Block>

      {r.points.length > 1 && <CodeBlock text="Java, para o Road Runner 1.0. Confira se os eixos do seu localizador são os deste desenho antes de rodar." code={routeCode(r)} />}

      <Block title="Anotações">
        <ToolTextarea aria-label="Anotações" rows={3} maxLength={1000} value={r.notes} placeholder="O que combinar com o parceiro de aliança" onChange={(e) => put({ notes: e.target.value })} />
      </Block>
    </EditorLayout>
  );
}
