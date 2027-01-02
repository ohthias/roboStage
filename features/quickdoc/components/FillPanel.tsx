"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { InlineAlert, Panel, ToolButton, ToolSelect } from "@robostage/stageui";
import { ToolSpinner } from "@/components/kit";
import type { DocImage, DocTemplate, DocValues } from "@/features/quickdoc/types";
import { fromArena, fromDocs, fromProgram, fromTheory, mergeFill, pickFill, robotFillFor, type Fill } from "@/features/quickdoc/lib/fill";
import { listDrafts } from "@/features/quickdoc/lib/storage";
import { allFields } from "@/features/quickdoc/lib/values";
import { ARENA_LIBRARY } from "@/features/quickbrick/obr-resgate/lib/arena";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import { createLibrary, type LibraryItem } from "@/features/quickbrick/shared/lib/localLibrary";
import { useRobotLibrary } from "@/features/quickbrick/shared/components/stage/RobotPicker";
import { ROBOT_BUILDER_PATH } from "@/features/quickbrick/shared/lib/robot-core/library";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { openArena } from "@/features/leagues/obr/simulador/lib/arenas";
import { programNote } from "@/features/leagues/obr/simulador/lib/notes";
import { readState } from "@/features/leagues/obr/simulador/lib/programs";
import { readRounds } from "@/features/leagues/obr/simulador/lib/rounds";
import { lerHistorico } from "@/features/leagues/obr/teorica/lib/teorica-quiz";
import { useDocImages } from "./images-context";

const RobotShot = dynamic(() => import("./SceneShot").then((m) => m.RobotShot), { ssr: false });
const ArenaShot = dynamic(() => import("./SceneShot").then((m) => m.ArenaShot), { ssr: false });

const arenas = () => createLibrary<Project>(window.localStorage, ARENA_LIBRARY);
const link = "font-semibold text-primary underline-offset-2 hover:underline";

type Pending = { kind: "robot"; robot: RobotSpec } | { kind: "arena"; arena: Project };
type Report = { filled: string[]; kept: string[]; fill: Fill } | "nothing";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 py-2 first:pt-0 last:pb-0">
      <span className="w-full shrink-0 text-[12px] sm:w-24 font-semibold text-base-content/75">{label}</span>
      {children}
    </div>
  );
}

/** "Trazer do RoboStage": usa o robô, a arena, os simulados e os outros documentos da equipe. */
export function FillPanel({ template, docId, values, onApply }: { template: DocTemplate; docId: string; values: DocValues; onApply: (next: DocValues) => void }) {
  const sources = template.sources ?? [];
  const robots = useRobotLibrary();
  const { add } = useDocImages();
  const [arenaList, setArenaList] = useState<LibraryItem[]>([]);
  const [robotId, setRobotId] = useState("");
  const [arenaId, setArenaId] = useState("");
  const [simList, setSimList] = useState<{ key: string; name: string }[]>([]);
  const [simKey, setSimKey] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [report, setReport] = useState<Report | null>(null);

  useEffect(() => {
    const load = () => {
      setArenaList(arenas().list());
      // a pista aberta por último vem primeiro
      const s = readState();
      const keys = [...new Set([s.arena, ...Object.keys(s.programs).filter((k) => !k.endsWith("#2"))])];
      setSimList(keys.flatMap((key) => (key === "gen:livre" ? (s.arena.startsWith("gen:") ? [] : [{ key, name: "Pistas sorteadas" }]) : [{ key, name: openArena(key)?.arena.name ?? "" }])).filter((x) => x.name));
    };
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, []);

  const label = (ids: string[]) =>
    ids
      .map((id) => allFields(template).find((f) => f.id === id)?.label ?? "")
      .filter(Boolean)
      .join(", ");
  const apply = (fill: Fill, replace = false) => {
    const r = mergeFill(template, values, fill, replace);
    if (r.filled.length) onApply(r.values);
    setReport(r.filled.length || r.kept.length ? { ...r, fill } : "nothing");
  };

  const robot = robots.find((r) => r.id === robotId) ?? robots[0];
  const arenaPick = arenaList.find((a) => a.id === arenaId) ?? arenaList[0];
  const wantsPhoto = (ids: string[]) => allFields(template).some((f) => f.type === "images" && ids.includes(f.id) && !((values[f.id] as DocImage[]) ?? []).length);

  const bringRobot = () => {
    if (!robot) return;
    if (wantsPhoto(["foto", "fotos", "fotosRobo"])) setPending({ kind: "robot", robot });
    else apply(robotFillFor(template, robot));
  };
  const bringArena = () => {
    const arena = arenaPick && arenas().load(arenaPick.id);
    if (!arena) return;
    if (wantsPhoto(["mapa"])) setPending({ kind: "arena", arena });
    else apply(fromArena(arena));
  };
  const bringProgram = (key: string) => {
    const rounds = readRounds();
    const name = openArena(key)?.arena.name;
    const note = programNote(readState(), key, rounds.find((r) => r.arena === name)?.robot ?? "", rounds);
    if (note) apply(fromProgram(note));
    else setReport("nothing");
  };
  const shot = async (blob: Blob | null) => {
    if (!pending) return;
    const name = pending.kind === "robot" ? pending.robot.name : pending.arena.name;
    const photo = blob ? await add(blob, `${name}, no modelo 3D`).catch(() => undefined) : undefined;
    setPending(null);
    apply(pending.kind === "robot" ? robotFillFor(template, pending.robot, photo) : fromArena(pending.arena, photo));
  };

  if (!sources.length) return null;
  const busy = pending !== null;
  const spin = (on: boolean) => (on ? <ToolSpinner size="xs" /> : undefined);

  return (
    <Panel title="Trazer do RoboStage" collapsible>
      <div className="divide-y divide-base-300">
        {sources.includes("robot") && (
          <Row label="Robô">
            {robot ? (
              <>
                <ToolSelect aria-label="Robô salvo" className="min-w-0 flex-1" value={robot.id} onChange={(e) => setRobotId(e.target.value)}>
                  {robots.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </ToolSelect>
                <ToolButton onClick={bringRobot} disabled={busy} icon={spin(pending?.kind === "robot")}>
                  Trazer robô
                </ToolButton>
              </>
            ) : (
              <span className="text-[12px] text-base-content/70">
                Nenhum robô salvo neste navegador.{" "}
                <Link className={link} href={ROBOT_BUILDER_PATH}>
                  Montar um robô
                </Link>
              </span>
            )}
          </Row>
        )}
        {sources.includes("arena") && (
          <Row label="Arena">
            {arenaPick ? (
              <>
                <ToolSelect aria-label="Arena salva" className="min-w-0 flex-1" value={arenaPick.id} onChange={(e) => setArenaId(e.target.value)}>
                  {arenaList.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </ToolSelect>
                <ToolButton onClick={bringArena} disabled={busy} icon={spin(pending?.kind === "arena")}>
                  Trazer arena
                </ToolButton>
              </>
            ) : (
              <span className="text-[12px] text-base-content/70">
                Nenhuma arena salva neste navegador.{" "}
                <Link className={link} href="/obr/quickbrick/criador-de-arenas">
                  Montar uma arena
                </Link>
              </span>
            )}
          </Row>
        )}
        {sources.includes("sim") && simList.length > 0 && (
          <Row label="Simulador">
            <ToolSelect aria-label="Programa do Simulador" className="min-w-0 flex-1" value={simList.some((x) => x.key === simKey) ? simKey : simList[0].key} onChange={(e) => setSimKey(e.target.value)}>
              {simList.map((x) => (
                <option key={x.key} value={x.key}>
                  {x.name}
                </option>
              ))}
            </ToolSelect>
            <ToolButton onClick={() => bringProgram(simList.some((x) => x.key === simKey) ? simKey : simList[0].key)} disabled={busy}>
              Trazer programa
            </ToolButton>
          </Row>
        )}
        {sources.includes("theory") && (
          <Row label="Simulados">
            <span className="min-w-0 flex-1 text-[12px] text-base-content/70">Resultados dos simulados feitos neste navegador.</span>
            <ToolButton onClick={() => apply(fromTheory(lerHistorico()))}>Trazer resultados</ToolButton>
          </Row>
        )}
        {sources.includes("docs") && (
          <Row label="Documentos">
            <span className="min-w-0 flex-1 text-[12px] text-base-content/70">
              {allFields(template).some((f) => f.id === "problemas") ? "Falhas dos registros de rodada e dos relatórios de falhas, e os dados da equipe." : "Equipe e linguagem que já estão no Relatório de Evolução."}
            </span>
            <ToolButton onClick={() => apply(fromDocs(template, listDrafts().filter((d) => d.draft.id !== docId)))}>Trazer dados</ToolButton>
          </Row>
        )}
      </div>
      <div role="status">
        {report === "nothing" && (
          <InlineAlert type="info" className="mt-3" onClose={() => setReport(null)}>
            Não há nada para trazer ainda.
          </InlineAlert>
        )}
        {report && report !== "nothing" && (
          <InlineAlert type={report.filled.length ? "success" : "info"} className="mt-3" onClose={() => setReport(null)}>
            {report.filled.length > 0 && <p>Preenchido: {label(report.filled)}.</p>}
            {report.kept.length > 0 && (
              <p>
                Já tinham resposta e ficaram como estavam: {label(report.kept)}.{" "}
                <button type="button" className={link} onClick={() => apply(pickFill(report.fill, report.kept), true)}>
                  Trocar também
                </button>
              </p>
            )}
          </InlineAlert>
        )}
      </div>
      {pending?.kind === "robot" && <RobotShot robot={pending.robot} onDone={(b) => void shot(b)} />}
      {pending?.kind === "arena" && <ArenaShot arena={pending.arena} onDone={(b) => void shot(b)} />}
    </Panel>
  );
}
