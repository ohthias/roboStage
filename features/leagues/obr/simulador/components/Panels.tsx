"use client";

import { useEffect, useRef } from "react";
import { CircleAlert, ClipboardList, Flag, Gauge, ListTree, MapPin } from "lucide-react";
import { InlineAlert, ToolBadge, ToolEmpty } from "@robostage/stageui/tool/Tool";
import type { Project } from "@/features/quickbrick/arena-builder/lib/types";
import type { RobotSpec } from "@/features/quickbrick/shared/lib/robot-core/contract";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { CAMERA_H, CAMERA_W, SEEN_COLOR, type CameraImage } from "../lib/sim/camera";
import { useSim, type Batch, type SimStore } from "../hooks/useSimulation";
import { API, COLOR_LABEL, UNSUPPORTED } from "../lib/lang/api";
import { FAILURES } from "../lib/sim/failures";
import type { FailureLog, Stage } from "../lib/sim/referee";
import { STAGES } from "../lib/sim/referee";
import type { EndReason } from "../lib/sim/runner";

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const pts = (n: number) => `${n} ${n === 1 ? "ponto" : "pontos"}`;

/** "Tablado 2, linha 1, coluna 3 (em cima)" */
export function tileName(f: FailureLog, arena: Project) {
  if (!f.tile) return "Sala de resgate";
  const { boardId, idx, layer } = f.tile;
  const stacked = arena.boards.find((b) => b.id === boardId)?.tiles[idx]?.over;
  return `Tablado ${boardId}, linha ${Math.floor(idx / 3) + 1}, coluna ${(idx % 3) + 1}${stacked ? (layer ? " (em cima)" : " (embaixo)") : ""}`;
}

/* ------------------------------ sensores ------------------------------ */

const SWATCH = ["#ffffff", "#111827", "#16a34a", "#dc2626", "#cbd5e1"];

function Row({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2 py-1 text-xs">
      <span className="w-36 shrink-0 truncate" title={name}>
        {name}
      </span>
      {children}
    </li>
  );
}

export function SensorsPanel({ store, robot }: { store: SimStore; robot: RobotSpec }) {
  const frame = useSim(store, (s) => s.frame, 100);
  const by = (k: string) => robot.sensors.filter((s) => s.kind === k);
  if (!frame) return <ToolEmpty icon={<Gauge />} title="Sensores desligados" description="Inicie a simulação para ver o que o robô está lendo." />;
  const { sensors: v } = frame;
  const cap = robot.gripper?.capacity ?? 0;
  return (
    <ul className="divide-y divide-base-300/60">
      {frame.camera && (
        <li className="pb-2">
          <CameraView image={frame.camera} />
        </li>
      )}
      {cap > 0 && (
        <Row name="carga() vítimas">
          <span className="tabular-nums">{frame.cargo ? `${frame.cargo} de ${cap}` : "vazia"}</span>
        </Row>
      )}
      <Row name="Motores">
        <span className="font-mono tabular-nums">{`esq ${Math.round(frame.power[0])}  dir ${Math.round(frame.power[1])}`}</span>
      </Row>
      {by("line").map((s, i) => (
        <Row key={s.id} name={`linha(${i + 1}) ${s.name}`}>
          <span className="relative h-3 flex-1 overflow-hidden rounded-sm border border-base-300 bg-base-100">
            <span className="absolute inset-y-0 left-0 bg-base-content" style={{ width: `${v.line[i]}%` }} />
          </span>
          <span className="w-8 text-right font-mono tabular-nums">{v.line[i]}</span>
        </Row>
      ))}
      {by("color").map((s, i) => (
        <Row key={s.id} name={`cor(${i + 1}) ${s.name}`}>
          <span className="size-3.5 rounded-sm border border-base-content/40" style={{ background: SWATCH[v.color[i]] }} />
          {COLOR_LABEL[v.color[i]]}
        </Row>
      ))}
      {by("distance").map((s, i) => (
        <Row key={s.id} name={`distancia(${i + 1}) ${s.name}`}>
          <span className="font-mono tabular-nums">{`${v.distance[i].toFixed(1).replace(".", ",")} cm`}</span>
        </Row>
      ))}
      {by("touch").map((s, i) => (
        <Row key={s.id} name={`toque(${i + 1}) ${s.name}`}>
          {v.touch[i] ? "apertado" : "solto"}
        </Row>
      ))}
      {v.rotation && (
        <Row name="rotação das rodas">
          <span className="font-mono tabular-nums">{`esq ${Math.round(v.rotation[0])}°  dir ${Math.round(v.rotation[1])}°`}</span>
        </Row>
      )}
      {v.gyro !== null && (
        <Row name="giro e inclinação">
          <span className="font-mono tabular-nums">{`${Math.round(v.gyro)}°  ${Math.round(frame.pose.pitch)}°`}</span>
        </Row>
      )}
    </ul>
  );
}

/** o que a câmera enxerga, já separado por cor */
function CameraView({ image }: { image: CameraImage }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c) return;
    image.forEach((code, i) => {
      c.fillStyle = SEEN_COLOR[code] ?? "#000";
      c.fillRect(i % CAMERA_W, Math.floor(i / CAMERA_W), 1, 1);
    });
  }, [image]);
  return (
    <figure className="flex flex-col gap-1">
      <canvas ref={canvas} width={CAMERA_W} height={CAMERA_H} role="img" aria-label="Imagem da câmera do robô" className="w-full max-w-60 rounded-md border border-base-300 [image-rendering:pixelated]" />
      <figcaption className="text-xs text-base-content/65">O que a câmera vê, separado por cor. As vítimas vivas aparecem em prata, e as mortas em cinza escuro.</figcaption>
    </figure>
  );
}

/* ------------------------------ tarefas ------------------------------ */

/** nome de tela: o C++ não aceita espaço nem acento */
const taskTitle = (name: string, board: 0 | 1, two: boolean) => `${name ? name.replaceAll("_", " ") : "programa principal"}${two ? ` (placa ${board + 1})` : ""}`;

export function TasksPanel({ store, sourceOf, onLearn }: { store: SimStore; /** texto da linha do programa em que a tarefa está */ sourceOf: (line: number, board: 0 | 1) => string; onLearn: () => void }) {
  const frame = useSim(store, (s) => s.frame, 150);
  const tasks = frame?.tasks ?? [];
  const two = tasks.some((t) => t.board === 1);
  if (!frame)
    return (
      <ToolEmpty
        icon={<ListTree />}
        title="Nada rodando ainda"
        description="Uma tarefa roda ao mesmo tempo que o resto do programa. Inicie para ver o que cada uma está fazendo."
        action={
          <ToolButton size="xs" onClick={onLearn}>
            Como criar uma tarefa
          </ToolButton>
        }
      />
    );
  return (
    <div className="flex flex-col gap-3 text-xs">
      {frame.clash && (
        <InlineAlert type="warning" title="Duas tarefas mandam nos motores">
          {`${frame.clash.map((n) => taskTitle(n, 0, false)).join(" e ")} dão ordens ao mesmo tempo, e o robô obedece à última. Pare uma antes de a outra dirigir.`}
        </InlineAlert>
      )}
      <ul className="divide-y divide-base-300/60">
        {tasks.map((t) => (
          <li key={`${t.board}:${t.name}`} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2">
            <b className="min-w-36 first-letter:uppercase">{taskTitle(t.name, t.board, two)}</b>
            <ToolBadge tone={t.waiting ? "ink" : "success"} dot>
              {t.waiting ? "esperando" : "rodando"}
            </ToolBadge>
            <code className="min-w-0 flex-1 basis-40 truncate text-base-content/70">{sourceOf(t.line, t.board)}</code>
          </li>
        ))}
      </ul>
      {tasks.length === 1 && (
        <p className="text-base-content/70">
          Só o programa principal está rodando.{" "}
          <button type="button" className="font-semibold text-primary underline-offset-2 hover:underline" onClick={onLearn}>
            Como criar uma tarefa
          </button>
        </p>
      )}
    </div>
  );
}

/* ------------------------------ mensagens ------------------------------ */

export function MessagesPanel({ store }: { store: SimStore }) {
  const log = useSim(store, (s) => s.log, 150);
  const box = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const b = box.current;
    if (b) b.scrollTop = b.scrollHeight;
  }, [log]);
  if (!log.length) return <ToolEmpty title="Nenhuma mensagem" description="Use Serial.println ou o bloco “escrever nas mensagens” para acompanhar valores." />;
  return (
    <ul ref={box} className="h-full overflow-auto font-mono text-xs leading-relaxed" tabIndex={0} aria-label="Mensagens do programa">
      {log.map((m) => (
        <li key={m.id} className="flex gap-3">
          <span className="w-12 shrink-0 text-base-content/55 tabular-nums">{m.t.toFixed(1)}s</span>
          <span className="min-w-0 break-words whitespace-pre-wrap">{m.text}</span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------ resultado ------------------------------ */

const END: Record<EndReason, { type: "success" | "warning" | "error"; title: string; text: string }> = {
  finish: { type: "success", title: "Chegou!", text: "O robô parou no ladrilho de chegada por 5 segundos." },
  time: { type: "warning", title: "O tempo acabou", text: "A rodada terminou antes de o robô parar na chegada." },
  error: { type: "error", title: "O programa parou com um erro", text: "" },
  failures: { type: "warning", title: "Fim da rodada", text: "As tentativas do último trecho acabaram, e não há outro checkpoint para avançar." },
};

export function ResultPanel({ store, arena, stage, onSend }: { store: SimStore; arena: Project; stage: Stage; /** leva a rodada ao QuickDoc */ onSend: () => void }) {
  const frame = useSim(store, (s) => s.frame, 200);
  if (!frame) return <ToolEmpty icon={<Flag />} title="Sem resultado ainda" description="Tempo, pontos e falhas aparecem aqui durante a rodada." />;
  const { end, score, failures } = frame;
  const e = end && END[end.reason];
  // falhas somadas por ladrilho
  const groups = new Map<string, FailureLog[]>();
  for (const f of failures) groups.set(tileName(f, arena), [...(groups.get(tileName(f, arena)) ?? []), f]);
  return (
    <div className="flex flex-col gap-3">
      {e && (
        <div role="status">
          <InlineAlert type={e.type} title={e.title}>
            {end.error ? `${end.error.second ? "Placa 2, linha" : "Linha"} ${end.error.line}: ${end.error.message}` : e.text}
          </InlineAlert>
        </div>
      )}
      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Tempo", `${clock(frame.t)} de ${clock(STAGES[stage].seconds)}`],
          ["Pontos", String(score.total)],
          ["Falhas", String(failures.length)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-md bg-base-200/60 px-2 py-1.5">
            <dt className="text-[11px] text-base-content/60">{k}</dt>
            <dd className="text-sm font-bold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 sm:grid-cols-2">
        <section>
          <h3 className="mb-1 text-xs font-bold">De onde vêm os pontos</h3>
          <ul className="text-xs">
            {score.lines.map((l) => (
              <li key={l.label} className="flex justify-between gap-2 border-b border-base-300/60 py-1">
                <span>{l.label}</span>
                <span className="tabular-nums">{l.points}</span>
              </li>
            ))}
            <li className="flex justify-between gap-2 py-1">
              <span>Multiplicador do resgate</span>
              <span className="tabular-nums">×{score.multiplier.toFixed(2).replace(".", ",")}</span>
            </li>
          </ul>
        </section>
        <section>
          <h3 className="mb-1 text-xs font-bold">Falhas por ladrilho</h3>
          {groups.size === 0 ? (
            <p className="text-xs text-base-content/65">Nenhuma falha até aqui.</p>
          ) : (
            <ul className="flex flex-col gap-2 text-xs">
              {[...groups].map(([name, list]) => (
                <li key={name} className="flex gap-2">
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-error" />
                  <span>
                    <b>{name}</b> <ToolBadge>{list.length}×</ToolBadge>
                    {[...new Map(list.map((f) => [f.reason, f])).values()].map((f) => (
                      <span key={f.reason} className="block text-base-content/70" title={FAILURES[f.kind].rule}>
                        {`${f.reason} (${FAILURES[f.kind].page})`}
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {end && (
        <ToolButton size="sm" className="self-start" icon={<ClipboardList />} onClick={onSend}>
          Registrar no QuickDoc
        </ToolButton>
      )}
      <p className="text-xs leading-relaxed text-base-content/60">
        {STAGES[stage].note} No evento, quem escolhe os checkpoints é a organização. Não substitui a arbitragem: {pts(score.total)} aqui servem para comparar programas.
      </p>
    </div>
  );
}

/* ------------------------------ várias rodadas ------------------------------ */

const avg = (list: number[]) => list.reduce((a, b) => a + b, 0) / (list.length || 1);

export function BatchPanel({ batch, onRun, onWatch, disabled }: { batch: Batch | null; onRun: () => void; onWatch: (seed: number) => void; disabled: boolean }) {
  const list = batch?.results ?? [];
  const running = !!batch && !batch.error && list.length < batch.total;
  const good = list.filter((r) => r.finished && !r.failures).length;
  const points = list.map((r) => r.points);
  const reasons = new Map<string, number>();
  for (const r of list) if (r.why) reasons.set(r.why, (reasons.get(r.why) ?? 0) + 1);
  const common = [...reasons].sort((a, b) => b[1] - a[1])[0];
  return (
    <div className="flex flex-col gap-3 text-xs leading-relaxed">
      <p className="text-base-content/70">Roda o mesmo programa em dez rodadas de Arena real: largada um pouco torta, motores e luz diferentes, vítimas em outros lugares. Mostra se ele acerta sempre ou se teve sorte.</p>
      <ToolButton className="self-start" variant="primary" size="sm" disabled={disabled || running} onClick={onRun}>
        {running ? `Rodando ${list.length + 1} de ${batch!.total}` : list.length ? "Testar de novo" : "Testar dez rodadas"}
      </ToolButton>
      {batch?.error && <InlineAlert type="error">{batch.error}</InlineAlert>}
      {list.length > 0 && (
        <>
          <div role="status">
            <p className="text-lg font-bold leading-tight">{`${good} de ${list.length} sem falhas`}</p>
            <p className="text-base-content/70">{`Média de ${pts(Math.round(avg(points)))}, de ${Math.min(...points)} a ${Math.max(...points)}.${common ? ` O que mais aconteceu primeiro: ${common[0].replace(/\.$/, "")} (${common[1]}×).` : ""}`}</p>
          </div>
          <ol className="flex flex-col">
            {list.map((r, i) => (
              <li key={r.seed} className="flex items-center gap-3 border-b border-base-300/60 py-1.5 last:border-0">
                <span className="w-4 text-right text-base-content/60 tabular-nums">{i + 1}</span>
                <span className="w-20 shrink-0 font-semibold tabular-nums">{pts(r.points)}</span>
                <span className="w-10 shrink-0 tabular-nums">{clock(r.t)}</span>
                <span className="min-w-0 flex-1 text-base-content/70">{r.why ? `${r.failures ? `${r.failures} ${r.failures === 1 ? "falha" : "falhas"}. ` : ""}${r.why}` : "Chegou sem falhas"}</span>
                <ToolButton size="xs" aria-label={`Assistir à rodada ${i + 1}`} onClick={() => onWatch(r.seed)}>
                  Assistir
                </ToolButton>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

/* -------------------------------- ajuda -------------------------------- */

export function HelpPanel() {
  const groups = [...new Set(API.map((a) => a.group))];
  return (
    <div className="flex flex-col gap-4 text-xs leading-relaxed">
      <p>
        O programa tem duas funções: <code>void setup()</code> roda uma vez e <code>void loop()</code> se repete. Depois de uma falha, o robô volta ao último checkpoint e o programa recomeça.
      </p>
      <section id="ajuda-tarefas">
        <h3 className="mb-1 text-xs font-bold">Fazer duas coisas ao mesmo tempo</h3>
        <p>
          Nos blocos, pegue “tarefa” na categoria Tarefas: o que estiver dentro dela roda junto com “repetir sempre”. Em C++, escreva uma função e chame <code>robo.repetirTarefa(vigiar)</code> no <code>setup</code>. Um <code>delay</code> dentro de uma tarefa só faz ela esperar.
        </p>
        <p className="mt-2">
          Deixe <b>uma tarefa por vez</b> mandar nos motores. Para desviar de um obstáculo, pare a tarefa que segue a linha, desvie e inicie a tarefa de novo. A pista “Tudo ao mesmo tempo” traz um exemplo pronto.
        </p>
        <p className="mt-2 text-base-content/70">No robô de verdade, o ESP32 faz isso com o FreeRTOS (xTaskCreate), e o SPIKE com mais de uma pilha de blocos. No Arduino Uno, o jeito comum é comparar millis() em vez de usar delay.</p>
      </section>
      <section>
        <h3 className="mb-1 text-xs font-bold">Atalhos</h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          {[
            ["Ctrl + Enter", "Iniciar, pausar e continuar"],
            ["Ctrl + Z e Ctrl + Y", "Desfazer e refazer no programa"],
            ["Ctrl + F", "Buscar no C++"],
            ["Setas, na divisória", "Mudar o tamanho dos painéis"],
          ].map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="font-mono font-semibold">{k}</dt>
              <dd className="text-base-content/70">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      {groups.map((g) => (
        <section key={g}>
          <h3 className="mb-1 text-xs font-bold">{g}</h3>
          <dl className="flex flex-col gap-1.5">
            {API.filter((a) => a.group === g).map((a) => (
              <div key={a.name}>
                <dt className="font-mono font-semibold">{`${a.returns === "void" ? "" : `${a.returns} `}${a.name}(${a.args.map((x) => x.name).join(", ")})`}</dt>
                <dd className="text-base-content/70">{a.doc}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <section>
        <h3 className="mb-1 text-xs font-bold">O C++ aceito</h3>
        <p>
          <code>int</code>, <code>float</code>, <code>bool</code>, constantes, <code>#define</code> simples, listas de uma dimensão, <code>if</code>, <code>while</code>, <code>do</code>, <code>for</code>, funções e as contas de sempre.
        </p>
        <p className="mt-2 flex gap-2">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" />
          <span>Não funciona aqui: {UNSUPPORTED.join("; ")}.</span>
        </p>
      </section>
      <section>
        <h3 className="mb-1 text-xs font-bold">O que é Falha de Progresso</h3>
        <dl className="flex flex-col gap-1.5">
          {Object.values(FAILURES).map((f) => (
            <div key={f.label}>
              <dt className="font-semibold">{f.label}</dt>
              <dd className="text-base-content/70">{`${f.rule} (${f.page})`}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-base-content/70">Páginas do manual da etapa Regional e Estadual de 2026, versão 1.2. Depois da falha, gangorras e obstáculos voltam ao lugar, e a vítima que estava na garra volta para a sala.</p>
      </section>
      <section>
        <h3 className="mb-1 text-xs font-bold">O que a simulação não faz</h3>
        <p>A imagem da câmera é calculada, sem sombra nem borrão, e o programa dela é este mesmo C++, não Python. O formato do dedo da garra muda o desenho e a peça impressa, mas não a chance de pegar a vítima. As rodas não deslizam de lado, a bateria não acaba no meio da rodada e a folga das engrenagens não existe. Use a Arena real para ver se o programa aguenta largada torta, motores desiguais e outra luz, e sempre teste no robô de verdade.</p>
      </section>
    </div>
  );
}
