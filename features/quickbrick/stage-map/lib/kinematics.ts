/**
 * Motor cinemático: confere se a coreografia planejada é coerente com o perfil de
 * movimento de cada participante. São estimativas geométricas (velocidade, giro,
 * raio de curva, deslocamento lateral) — não simulam motores, atrito, sensores
 * nem o sistema de controle do robô.
 */
import type { Vec2 } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { angleDelta, dist, headingOf, nearestOnTrack, trackCenterlines } from "@/features/quickbrick/shared/lib/stage-core/geometry";
import { sampleTrack } from "@/features/quickbrick/stage-map/lib/interp";
import type { Keyframe, Participant, Scene, ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";

export type KinematicKind = "speed" | "turn-rate" | "lateral" | "radius" | "abrupt" | "off-track" | "track-gap" | "static-move" | "spin" | "accel" | "time";

export interface KinematicIssue {
  kind: KinematicKind;
  participantId: string;
  sceneId: string;
  /** tempo da cena (s) */
  t: number;
  at: Vec2;
  message: string;
  severity: "warn" | "error";
}

export const KINEMATIC_LABEL: Record<KinematicKind, string> = {
  speed: "Velocidade acima da configurada",
  "turn-rate": "Giro rápido demais",
  lateral: "Movimento lateral impossível",
  radius: "Curva mais fechada que o raio mínimo",
  abrupt: "Mudança abrupta de direção",
  "off-track": "Fora da pista",
  "track-gap": "Descontinuidade na pista",
  "static-move": "Participante estacionário se desloca",
  spin: "Giro no próprio eixo não permitido",
  accel: "Aceleração acima da estimada",
  time: "Tempo insuficiente para o trecho",
};

interface Sample {
  t: number;
  x: number;
  y: number;
  angle: number;
  visible: boolean;
}

function samples(kfs: Keyframe[], t0: number, t1: number, dt: number): Sample[] {
  const out: Sample[] = [];
  for (let t = t0; t <= t1 + 1e-9; t += dt) {
    const s = sampleTrack(kfs, t)!;
    out.push({ t, x: s.x, y: s.y, angle: s.angle, visible: s.visible });
  }
  return out;
}

/**
 * Analisa um participante numa cena. `lines` = linhas centrais da pista (para seguidores de linha).
 * Agrupa ocorrências consecutivas do mesmo tipo em um único aviso (no pior instante).
 */
export function analyzeParticipant(p: Participant, scene: Scene, lines: Vec2[][] = []): KinematicIssue[] {
  const kfs = scene.tracks[p.id]?.keyframes;
  if (!kfs || kfs.length < 2) return [];
  const m = p.motion;
  const t0 = kfs[0].t;
  const t1 = kfs[kfs.length - 1].t;
  const dt = Math.max(0.02, Math.min(0.1, (t1 - t0) / 400));
  const S = samples(kfs, t0, t1, dt);
  const found = new Map<string, KinematicIssue & { score: number }>();
  const flag = (kind: KinematicKind, s: Sample, score: number, message: string, severity: "warn" | "error" = "warn") => {
    // um aviso por tipo a cada trecho de 1 s
    const keyT = Math.floor(s.t);
    const k = `${kind}:${keyT}`;
    const prev = found.get(k);
    if (!prev || score > prev.score) found.set(k, { kind, participantId: p.id, sceneId: scene.id, t: s.t, at: { x: s.x, y: s.y }, message, severity, score });
  };

  const isStatic = m.mode === "static" || p.kind === "robot-static" || p.kind === "set-static" || p.kind === "zone";
  let prevHeading: number | null = null;
  let prevSpeed = 0;

  for (let i = 1; i < S.length; i++) {
    const a = S[i - 1];
    const b = S[i];
    if (!a.visible || !b.visible) {
      prevHeading = null;
      continue;
    }
    const d = dist(a, b);
    const v = d / dt;
    const turn = Math.abs(angleDelta(a.angle, b.angle)) / dt;
    const moving = v > 5;

    if (isStatic && d > 2) flag("static-move", b, d, `${p.name} está configurado como estacionário, mas se desloca.`, "error");
    if (m.maxSpeed > 0 && v > m.maxSpeed * 1.02 && !isStatic)
      flag("speed", b, v, `${Math.round(v)} mm/s planejados; o máximo configurado é ${Math.round(m.maxSpeed)} mm/s.`, v > m.maxSpeed * 1.5 ? "error" : "warn");
    if (m.maxTurnRate > 0 && turn > m.maxTurnRate * 1.05)
      flag("turn-rate", b, turn, `Giro de ${Math.round(turn)}°/s; o máximo configurado é ${Math.round(m.maxTurnRate)}°/s.`);
    if (m.maxAccel > 0 && Math.abs(v - prevSpeed) / dt > m.maxAccel * 1.1 && i > 1)
      flag("accel", b, Math.abs(v - prevSpeed) / dt, `Variação de ${Math.round(Math.abs(v - prevSpeed) / dt)} mm/s²; estimado ${Math.round(m.maxAccel)} mm/s².`);

    if (moving) {
      const heading = headingOf(b.x - a.x, b.y - a.y);
      const facingDiff = Math.abs(angleDelta(b.angle, heading));
      // tração diferencial e seguidores andam para frente ou para trás, nunca de lado
      if ((m.mode === "differential" || m.mode === "line") && facingDiff > 25 && facingDiff < 155)
        flag("lateral", b, facingDiff, `Desloca-se ${Math.round(facingDiff)}° fora da direção em que está virado (rodas não andam de lado).`, "error");
      if (prevHeading !== null) {
        const dh = Math.abs(angleDelta(prevHeading, heading));
        // raio de curvatura aproximado: ds / dθ
        const radius = dh > 0.01 ? d / ((dh * Math.PI) / 180) : Infinity;
        if (m.minTurnRadius > 0 && radius < m.minTurnRadius * 0.95 && m.mode !== "omni")
          flag("radius", b, m.minTurnRadius - radius, `Raio de curva de ~${Math.round(radius)} mm; o mínimo é ${Math.round(m.minTurnRadius)} mm.`);
        if (dh > 60 && v > 50) flag("abrupt", b, dh, `Mudança de ${Math.round(dh)}° na direção em ${Math.round(dt * 1000)} ms, sem parada.`);
      }
      prevHeading = heading;
    } else {
      if (turn > 1 && !m.spinInPlace && (m.mode === "differential" || m.mode === "line"))
        flag("spin", b, turn, `${p.name} gira parado, mas o perfil não permite girar no próprio eixo.`);
      prevHeading = null;
    }

    if (m.mode === "line" && lines.length) {
      const snap = nearestOnTrack(b, lines);
      if (!snap) flag("track-gap", b, 1, "Não há pista no palco para este seguidor de linha.", "error");
      else if (snap.d > m.lineTolerance) flag("off-track", b, snap.d, `${Math.round(snap.d)} mm fora da linha (tolerância ${m.lineTolerance} mm).`);
    }
    prevSpeed = v;
  }

  if (m.mode === "line" && !lines.length)
    found.set("track-gap:none", { kind: "track-gap", participantId: p.id, sceneId: scene.id, t: t0, at: { x: kfs[0].x, y: kfs[0].y }, message: "Seguidor de linha sem pista no palco.", severity: "error", score: 1 });

  // tempo insuficiente por trecho: comprimento / tempo disponível > velocidade máxima
  if (m.maxSpeed > 0 && !isStatic) {
    for (let i = 0; i < kfs.length - 1; i++) {
      const span = kfs[i + 1].t - kfs[i].t;
      const d = dist(kfs[i], kfs[i + 1]);
      if (d > 5 && span > 0 && d / span > m.maxSpeed * 1.02) {
        found.set(`time:${i}`, {
          kind: "time",
          participantId: p.id,
          sceneId: scene.id,
          t: kfs[i].t,
          at: { x: kfs[i].x, y: kfs[i].y },
          message: `Trecho ${i + 1}→${i + 2}: precisa de ${(d / m.maxSpeed).toFixed(1)} s, há ${span.toFixed(1)} s.`,
          severity: "error",
          score: d / span,
        });
      }
    }
  }
  return [...found.values()].map(({ score: _s, ...rest }) => rest).sort((a, b) => a.t - b.t);
}

export function analyzeKinematics(doc: ShowDoc): KinematicIssue[] {
  const lines = doc.stage.snapshot.trackVisible ? trackCenterlines(doc.stage.snapshot.track) : [];
  const out: KinematicIssue[] = [];
  for (const scene of doc.scenes) for (const p of doc.participants) out.push(...analyzeParticipant(p, scene, lines));
  return out;
}
