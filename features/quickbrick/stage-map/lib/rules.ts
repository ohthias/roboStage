/**
 * Regras da OBR Robótica Artística 2026 aplicadas ao ShowDoc (v2).
 * Os números vêm de `OBR` (stage.ts) — a mesma fonte usada pela página da OBR.
 * Complementa a análise espacial (collision.ts) e cinemática (kinematics.ts).
 */
import { angleDelta } from "@/features/quickbrick/shared/lib/stage-core/geometry";
import { fmtClock, OBR } from "./stage";
import { sampleTrack } from "./interp";
import { isActor, isRobot, sceneStart, showDuration } from "./model";
import type { ShowDoc } from "./show-types";

export type RuleLevel = "error" | "warn" | "info";

export interface RuleIssue {
  id: string;
  level: RuleLevel;
  title: string;
  detail: string;
  sceneIndex?: number;
  /** tempo global (s) para posicionar a reprodução */
  globalT?: number;
  participants: string[];
}

const MM = 10; // OBR está em cm; o ShowDoc em mm

export function obrRules(doc: ShowDoc): RuleIssue[] {
  const out: RuleIssue[] = [];
  const push = (i: Omit<RuleIssue, "participants"> & { participants?: string[] }) => out.push({ participants: [], ...i });
  const total = showDuration(doc);
  const W = doc.stage.snapshot.stage.width;
  const D = doc.stage.snapshot.stage.depth;
  const actors = doc.participants.filter(isActor);
  const robots = doc.participants.filter(isRobot);
  const hasShow = doc.participants.length > 0;

  /* tempo */
  if (hasShow && total < OBR.minTime)
    push({ id: "min", level: "error", title: `Apresentação curta demais (${fmtClock(total)})`, detail: `O mínimo é ${fmtClock(OBR.minTime)}: abaixo disso a apresentação recebe zero pontos.` });
  else if (hasShow && total < OBR.minTime + 10)
    push({ id: "min-margin", level: "warn", title: `Pouca margem sobre o mínimo (${fmtClock(total)})`, detail: `Com menos de ${fmtClock(OBR.minTime)} a nota é zero. Deixe alguns segundos de folga.` });
  if (total > OBR.maxTime)
    push({
      id: "max",
      level: "error",
      title: `Passa do máximo de ${fmtClock(OBR.maxTime)} (${fmtClock(total)})`,
      detail: `São −${OBR.penalty} pontos a cada 10 s completos além do tempo (≈ −${Math.floor((total - OBR.maxTime) / 10) * OBR.penalty} pts).`,
    });
  else if (total > OBR.maxTime - 20)
    push({ id: "max-margin", level: "warn", title: `Sem folga para recomeços (${fmtClock(total)})`, detail: `Os ${fmtClock(OBR.maxTime)} incluem os recomeços (−${OBR.penalty} pts cada).` });
  const slot = doc.technical.setupTime + total + doc.technical.teardownTime;
  if (hasShow && slot > OBR.slot)
    push({
      id: "slot",
      level: "warn",
      title: `Não cabe na janela de 7 min (${fmtClock(slot)})`,
      detail: `Montagem (${fmtClock(doc.technical.setupTime)}) + apresentação (${fmtClock(total)}) + desmontagem (${fmtClock(doc.technical.teardownTime)}) passam de ${fmtClock(OBR.slot)}.`,
    });

  /* elenco */
  if (hasShow && !actors.length) push({ id: "nohuman", level: "error", title: "Nenhum integrante em cena", detail: "Ao menos um membro da equipe deve se apresentar com os robôs no palco." });
  if (actors.length > OBR.teamMax) push({ id: "team", level: "warn", title: `${actors.length} pessoas no elenco`, detail: `Cada equipe tem de ${OBR.teamMin} a ${OBR.teamMax} integrantes.` });
  if (hasShow && !robots.length) push({ id: "norobot", level: "warn", title: "Nenhum robô no elenco", detail: "A apresentação é avaliada pelos robôs: adicione ao menos um." });

  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x <= W && y <= D;

  // robô que começa fora do palco não é avaliado na apresentação inteira
  for (const r of robots) {
    for (let si = 0; si < doc.scenes.length; si++) {
      const k = doc.scenes[si].tracks[r.id]?.keyframes.find((x) => x.visible);
      if (!k) continue;
      if (!inside(k.x, k.y))
        push({
          id: `start-${r.id}`,
          level: "error",
          title: `${r.name} começa fora do palco`,
          detail: "Robôs que iniciam fora da área de apresentação não são avaliados durante toda a apresentação.",
          sceneIndex: si,
          globalT: sceneStart(doc, si) + k.t,
          participants: [r.id],
        });
      break;
    }
  }

  doc.scenes.forEach((sc, si) => {
    const base = sceneStart(doc, si);
    const present = (id: string, t: number) => {
      const s = sampleTrack(sc.tracks[id]?.keyframes, t);
      return s && s.opacity >= 0.5 && inside(s.x, s.y) ? s : null;
    };
    const steps = Math.max(1, Math.ceil(sc.duration / 0.5));
    let robotsSeen = false;
    let humanSeen = false;
    const backs = new Set<string>();
    const blocks = new Set<string>();
    for (let i = 0; i <= steps; i++) {
      const t = (sc.duration * i) / steps;
      for (const r of robots) if (present(r.id, t)) robotsSeen = true;
      for (const h of actors) {
        const p = present(h.id, t);
        if (!p) continue;
        humanSeen = true;
        if (Math.abs(angleDelta(0, p.angle)) > 100 && !backs.has(h.id)) {
          backs.add(h.id);
          push({
            id: `back-${sc.id}-${h.id}`,
            level: "warn",
            title: `${h.name} de costas para a plateia`,
            detail: `${sc.title}, em ${t.toFixed(1)} s. As regras pedem que os integrantes não fiquem de costas para o público.`,
            sceneIndex: si,
            globalT: base + t,
            participants: [h.id],
          });
        }
        for (const r of robots) {
          const q = present(r.id, t);
          const key = `${h.id}|${r.id}`;
          if (!q || blocks.has(key)) continue;
          const dy = p.y - q.y; // integrante mais perto da plateia que o robô
          if (dy > 5 * MM && dy < 120 * MM && Math.abs(p.x - q.x) < (Math.max(h.w, h.d) + Math.max(r.w, r.d)) * 0.35) {
            blocks.add(key);
            push({
              id: `block-${sc.id}-${key}`,
              level: "warn",
              title: `${h.name} encobre ${r.name}`,
              detail: `${sc.title}, em ${t.toFixed(1)} s. Quem está à frente não deve bloquear a visão dos robôs pelo público e pelos jurados.`,
              sceneIndex: si,
              globalT: base + t,
              participants: [h.id, r.id],
            });
          }
        }
      }
    }
    if (actors.length && robotsSeen && !humanSeen)
      push({ id: `alone-${sc.id}`, level: "warn", title: `“${sc.title}” sem integrante no palco`, detail: "Ao menos um membro da equipe deve se apresentar com os robôs.", sceneIndex: si, globalT: base });
  });

  /* recursos */
  const named = doc.resources.filter((r) => r.name.trim());
  if (named.length < OBR.resources)
    push({ id: "res-count", level: "info", title: `${named.length} de ${OBR.resources} recursos definidos`, detail: "A equipe escolhe 4 recursos (10 pts cada). Cada um deve ser uma ação visível do robô, não só um sensor." });
  for (const r of named)
    if (!doc.scenes.some((s) => s.resources.includes(r.id)))
      push({ id: `res-${r.id}`, level: "warn", title: `Recurso “${r.name}” não aparece`, detail: "Marque em quais cenas ele é demonstrado (propriedades da cena). Os jurados só pontuam o que conseguem ver." });

  const rank: Record<RuleLevel, number> = { error: 0, warn: 1, info: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}
