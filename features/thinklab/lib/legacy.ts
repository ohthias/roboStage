import type { Item, LineEnd, Look, Point, ShapeKind } from "@/features/thinklab/types";
import { pointsBox, sampleCurve } from "./geometry";
import { nearestTone } from "./tones";

/**
 * Quadros anteriores a 2027.2: `config.elements`, cada um com cor, fonte e
 * rugosidade próprias. Aqui viram itens do formato atual. O original continua no
 * banco (`config.legacy`, ver `saveThinkLab`), então nada se perde na conversão.
 */
type Legacy = {
  id?: string;
  type?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  points?: Point[];
  controlPoint1?: Point;
  controlPoint2?: Point;
  hasArrowhead?: boolean;
  isClosed?: boolean;
  strokeColor?: string;
  backgroundColor?: string;
  fillStyle?: string;
  strokeWidth?: number;
  strokeStyle?: string;
  roughness?: number;
  opacity?: number;
  roundness?: boolean;
  text?: string;
  fontSize?: number;
  textAlign?: "left" | "center" | "right";
  emoji?: string;
  iconName?: string;
  imageSrc?: string;
  startBindingId?: string;
  endBindingId?: string;
  startPort?: LineEnd["side"];
  endPort?: LineEnd["side"];
  groupId?: string;
  zIndex?: number;
};

const SHAPE: Record<string, ShapeKind> = { diamond: "diamond", ellipse: "ellipse", cylinder: "data", parallelogram: "input", capsule: "pill", document: "doc", cloud: "cloud" };

const finite = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const safeId = (v: unknown, i: number) => (typeof v === "string" && /^[\w-]{1,64}$/.test(v) ? v : `antigo-${i}`);

const rows = (elements: unknown[]): Legacy[] =>
  elements
    .filter((e): e is Legacy => typeof e === "object" && e !== null)
    .map((e) => ({ ...e, x: finite(e.x), y: finite(e.y), width: finite(e.width), height: finite(e.height) }))
    .sort((a, b) => finite(a.zIndex) - finite(b.zIndex));

/** Quadro que era quase todo "à mão" continua à mão. */
export function lookFromElements(elements: unknown[]): Look {
  const drawn = rows(elements).filter((e) => typeof e.roughness === "number" && e.type !== "text");
  return drawn.length > 0 && drawn.filter((e) => e.roughness! > 0.6).length * 2 > drawn.length ? "hand" : "clean";
}

export function itemsFromElements(elements: unknown[]): Item[] {
  return rows(elements).flatMap((e, i): Item[] => {
    const id = safeId(e.id, i);
    const box = { x: Math.min(e.x, e.x + e.width), y: Math.min(e.y, e.y + e.height), w: Math.abs(e.width), h: Math.abs(e.height) };
    const base = { id, ...box, ...(e.groupId ? { group: String(e.groupId).replace(/[^\w-]/g, "").slice(0, 64) } : {}), ...(finite(e.opacity, 1) < 1 ? { opacity: finite(e.opacity, 1) } : {}) };
    const empty = e.fillStyle === "none" || !e.backgroundColor || e.backgroundColor === "transparent";
    const line = nearestTone(e.strokeColor);
    const back = nearestTone(e.backgroundColor);
    // Post-it e cartão colorido com contorno preto: quem manda é o fundo.
    const tone = !empty && line === "ink" && back !== "ink" ? back : line;
    const white = /^#f?f[89a-f]f?f?[89a-f]?f?f?[89a-f]?$/i.test(e.backgroundColor ?? "");
    const fill = empty ? "none" : white ? "paper" : "soft";
    const dash = e.strokeStyle === "dashed" || e.strokeStyle === "dotted" || undefined;
    const size = finite(e.fontSize, 16);
    const align = e.textAlign ?? "center";
    const weight = Math.max(1, finite(e.strokeWidth, 2));

    const label = (): Item[] => (e.text?.trim() ? [{ id: `${id}-t`, x: box.x, y: box.y + box.h / 2 - size * 0.65, w: Math.max(box.w, 80), h: size * 1.3, type: "text", text: e.text, tone: line, size, align: "center", wrap: true, ...(base.group ? { group: base.group } : {}) }] : []);
    const polyline = (pts: Point[], extra: { closed?: boolean; head?: boolean }): Item[] => {
      const b = pointsBox(pts);
      return [
        {
          ...base,
          ...b,
          type: "draw",
          points: pts.map((p) => [b.w ? (p.x - b.x) / b.w : 0, b.h ? (p.y - b.y) / b.h : 0]),
          ...extra,
          dash,
          fill: extra.closed ? fill : "none",
          tone,
          weight,
        },
      ];
    };

    switch (e.type) {
      case "text":
        return [{ ...base, type: "text", text: e.text ?? "", tone: line, size, align: align === "center" ? "left" : align, w: Math.max(box.w, 20), h: Math.max(box.h, size * 1.3) }];
      case "arrow":
      case "line":
        return [
          {
            ...base,
            type: "line",
            a: { x: e.x, y: e.y, ...(e.startBindingId ? { item: e.startBindingId, side: e.startPort } : {}) },
            b: { x: e.x + e.width, y: e.y + e.height, ...(e.endBindingId ? { item: e.endBindingId, side: e.endPort } : {}) },
            route: "straight",
            headB: e.type === "arrow" || undefined,
            dash,
            tone: line,
            weight,
            label: e.text?.trim() || undefined,
          },
        ];
      case "bezier": {
        const c1 = e.controlPoint1 ?? { x: e.width * 0.3, y: -e.height * 0.4 - 30 };
        const c2 = e.controlPoint2 ?? { x: e.width * 0.7, y: e.height * 1.4 + 30 };
        const at = (p: Point) => ({ x: e.x + finite(p.x), y: e.y + finite(p.y) });
        return [...polyline(sampleCurve({ x: e.x, y: e.y }, at(c1), at(c2), { x: e.x + e.width, y: e.y + e.height }), { head: e.hasArrowhead !== false || undefined }), ...label()];
      }
      case "path":
      case "freedraw": {
        const pts = (Array.isArray(e.points) ? e.points : []).map((p) => ({ x: e.x + finite(p?.x), y: e.y + finite(p?.y) }));
        if (pts.length < 2) return [];
        return [...polyline(pts, { closed: (e.type === "path" && e.isClosed) || undefined }), ...label()];
      }
      case "emoji":
        return e.emoji ? [{ ...base, type: "emoji", emoji: e.emoji }] : [];
      case "icon":
        return e.iconName ? [{ ...base, type: "icon", icon: e.iconName, tone: line }] : [];
      case "image":
        return e.imageSrc ? [{ ...base, type: "image", src: e.imageSrc, alt: "", round: e.roundness || undefined }] : [];
      case "rectangle":
      case "diamond":
      case "ellipse":
      case "cylinder":
      case "parallelogram":
      case "capsule":
      case "document":
      case "cloud":
        return [{ ...base, type: "shape", shape: SHAPE[e.type] ?? (e.roundness ? "card" : "rect"), text: e.text ?? "", tone, fill, size, align, dash }];
      default:
        return [];
    }
  });
}
