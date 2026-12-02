/**
 * Migração de projetos antigos do Mapa de palco (StageDoc v1, em cm, quadros-chave
 * com duração fixa) para o ShowDoc v2 (mm, keyframes com tempo e palco separado).
 * Nada é descartado: notas de quadros viram rubricas do roteiro, recursos são mantidos.
 */
import { createLibrary, type KV } from "@/features/quickbrick/shared/lib/localLibrary";
import { defaultDoc, sanitizeDoc } from "@/features/quickbrick/stage-map/lib/stage";
import type { StageDoc } from "@/features/quickbrick/stage-map/lib/types";
import { MM_PER_CM } from "@/features/quickbrick/shared/lib/stage-core/contract";
import { defaultStageSpec, uid } from "@/features/quickbrick/shared/lib/stage-core/spec";
import { defaultShow, newKeyframe, newScene, PARTICIPANT_LIBRARY, sanitizeShow } from "@/features/quickbrick/stage-map/lib/model";
import { SHOW_FORMAT, type Keyframe, type Participant, type ShowDoc } from "@/features/quickbrick/stage-map/lib/show-types";

export const LEGACY_STORAGE_KEY = "obr-stage-map:v1";
export const LEGACY_LIBRARY_NS = "obr-stage-map";

/**
 * Apresentações do Mapa de palco antigo guardadas no navegador: a biblioteca local
 * (`obr-stage-map:library`, vários arquivos) e, se ela estiver vazia, a chave única
 * `obr-stage-map:v1`. Só lê — nada é apagado. O arquivo que estava aberto vem primeiro.
 */
export function legacyStageDocs(kv: KV): StageDoc[] {
  const lib = createLibrary<StageDoc>(kv, { ns: LEGACY_LIBRARY_NS, legacyKey: LEGACY_STORAGE_KEY, sanitize: sanitizeDoc, fallback: defaultDoc, nameOf: (d) => d.name });
  let current: string | null = null;
  try {
    current = JSON.parse(kv.getItem(`${LEGACY_LIBRARY_NS}:current`) ?? "null");
  } catch {
    /* ignora */
  }
  const items = lib.list().sort((a, b) => (a.id === current ? -1 : b.id === current ? 1 : 0));
  const docs = items.map((i) => lib.load(i.id)).filter((d): d is StageDoc => !!d);
  if (docs.length) return docs;
  try {
    const raw = kv.getItem(LEGACY_STORAGE_KEY);
    const one = raw ? sanitizeDoc(JSON.parse(raw)) : null;
    return one ? [one] : [];
  } catch {
    return [];
  }
}

export function migrateV1(old: StageDoc): ShowDoc {
  const k = MM_PER_CM;
  const spec = defaultStageSpec(old.name ? `Palco — ${old.name}` : undefined);
  spec.stage = { ...spec.stage, width: old.stage.width * k, depth: old.stage.depth * k };
  spec.markings = old.markings.map((m) => ({
    id: m.id,
    kind: m.kind,
    points: m.points.map((p) => ({ x: p.x * k, y: p.y * k })),
    color: m.color,
    width: m.width * k,
    label: m.label,
    layerId: "layer-floor",
  }));
  spec.drawings = old.drawings.map((d) => ({ id: d.id, points: d.points.map((p) => ({ x: p.x * k, y: p.y * k })), color: d.color, width: d.width * k, layerId: "layer-floor" }));
  spec.track = old.track;
  spec.trackVisible = old.trackVisible;

  const show = defaultShow(spec);
  show.stage.sourceId = null;
  show.stage.sourceRevision = null;
  show.title = old.name || show.title;
  show.technical.safety = old.safety * k;
  show.technical.setupTime = old.setupTime;
  show.technical.teardownTime = old.teardownTime;

  const tpl = (key: string) => PARTICIPANT_LIBRARY.find((t) => t.key === key)!.build();
  show.participants = old.actors.map((a, i): Participant => {
    const b = a.kind === "robot" ? tpl("robot-2w") : a.kind === "human" ? tpl("actor") : tpl("object");
    const size = a.size * k;
    return {
      ...b,
      id: a.id,
      name: a.name,
      code: `${a.kind === "robot" ? "R" : a.kind === "human" ? "A" : "O"}${i + 1}`,
      color: a.color,
      w: size,
      d: a.kind === "human" ? Math.round(size * 0.56) : size,
      h: a.kind === "human" ? 1650 : a.kind === "robot" ? 220 : size,
      // o v1 não tinha perfis: começa livre para não gerar alertas falsos
      motion: { ...b.motion, mode: a.kind === "robot" ? "free" : b.motion.mode, maxSpeed: a.kind === "robot" ? 600 : b.motion.maxSpeed },
    };
  });
  show.laneOrder = show.participants.map((p) => p.id);

  show.resources = old.resources.map((r) => ({ id: r.id, name: r.name, participantId: r.actorId }));

  show.scenes = old.scenes.map((s, si) => {
    const n = s.frames.length;
    const fd = s.frameDuration;
    const scene = newScene(si + 1, {
      id: s.id,
      title: s.name,
      duration: Math.max(fd, (n - 1) * fd),
      technicalNotes: s.notes,
    });
    const interp = s.smooth ? "smooth" : "linear";
    for (const a of old.actors) {
      const kfs: Keyframe[] = [];
      s.frames.forEach((f, fi) => {
        const p = f.poses[a.id];
        const t = fi * fd;
        if (p) kfs.push(newKeyframe(t, p.x * k, p.y * k, p.angle, { interp, id: `${f.id}-${a.id}` }));
        else {
          // ausente: entra/sai de cena a partir da pose vizinha (fade, como no v1)
          const near = s.frames[fi - 1]?.poses[a.id] ?? s.frames[fi + 1]?.poses[a.id];
          if (near) kfs.push(newKeyframe(t, near.x * k, near.y * k, near.angle, { interp, visible: false, id: `${f.id}-${a.id}` }));
        }
      });
      if (kfs.length) scene.tracks[a.id] = { keyframes: kfs };
    }
    scene.resources = [...new Set(s.frames.flatMap((f) => f.resources))];
    s.frames.forEach((f, fi) => {
      if (f.note.trim())
        show.script.push({ id: uid("sc-"), sceneId: s.id, kind: "stage-direction", participantId: null, text: f.note, t: fi * fd, duration: Math.min(fd, 4) });
    });
    return scene;
  });
  return show;
}

/** aceita ShowDoc v2, StageDoc v1 (JSON exportado do Mapa de palco antigo) ou nada */
export function migrateAny(raw: unknown): { doc: ShowDoc; migrated: boolean } | null {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  if (!r) return null;
  if (r.format === SHOW_FORMAT) {
    const doc = sanitizeShow(r);
    return doc ? { doc, migrated: false } : null;
  }
  if (r.version === 1 && Array.isArray(r.scenes)) {
    const old = sanitizeDoc(r);
    return old ? { doc: migrateV1(old), migrated: true } : null;
  }
  return null;
}
