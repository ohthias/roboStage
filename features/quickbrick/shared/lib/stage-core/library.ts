import type { CollisionShape, MaterialKind, StageObjectKind } from "@/features/quickbrick/shared/lib/stage-core/contract";

/**
 * Biblioteca inicial de componentes procedurais (sem arquivos externos).
 * As medidas são sugestões em mm; tudo pode ser alterado depois.
 */
export type LibraryCategory = "construcao" | "cenografia" | "estruturas" | "areas" | "robotica" | "participantes";

export const LIBRARY_CATEGORIES: { id: LibraryCategory; label: string }[] = [
  { id: "construcao", label: "Construção" },
  { id: "cenografia", label: "Cenografia" },
  { id: "estruturas", label: "Estruturas" },
  { id: "areas", label: "Áreas e marcações" },
  { id: "robotica", label: "Robótica" },
  { id: "participantes", label: "Participantes" },
];

export interface ObjectTemplate {
  key: string;
  label: string;
  category: Exclude<LibraryCategory, "robotica" | "participantes">;
  kind: StageObjectKind;
  w: number;
  d: number;
  h: number;
  thickness?: number;
  color: string;
  material: MaterialKind;
  collision: CollisionShape;
  walkable?: boolean;
  movable?: boolean;
}

export const OBJECT_LIBRARY: ObjectTemplate[] = [
  // construção
  { key: "platform", label: "Plataforma", category: "construcao", kind: "platform", w: 900, d: 600, h: 150, color: "#a8a29e", material: "wood", collision: "box", walkable: true },
  { key: "wall", label: "Parede", category: "construcao", kind: "wall", w: 900, d: 30, h: 800, thickness: 30, color: "#e7e5e4", material: "matte", collision: "box" },
  { key: "divider", label: "Divisória", category: "construcao", kind: "divider", w: 600, d: 20, h: 500, thickness: 20, color: "#d6d3d1", material: "matte", collision: "box" },
  { key: "curtain", label: "Cortina", category: "construcao", kind: "curtain", w: 1200, d: 60, h: 1500, thickness: 60, color: "#7f1d1d", material: "fabric", collision: "box" },
  { key: "ramp", label: "Rampa", category: "construcao", kind: "ramp", w: 300, d: 600, h: 120, color: "#78716c", material: "wood", collision: "box", walkable: true },
  { key: "stairs", label: "Escada", category: "construcao", kind: "stairs", w: 400, d: 450, h: 300, thickness: 150, color: "#a8a29e", material: "wood", collision: "box" },
  { key: "panel", label: "Painel", category: "construcao", kind: "panel", w: 900, d: 20, h: 900, thickness: 20, color: "#0ea5e9", material: "matte", collision: "box" },
  { key: "pedestal", label: "Pedestal", category: "construcao", kind: "pedestal", w: 300, d: 300, h: 400, color: "#f5f5f4", material: "matte", collision: "box" },
  { key: "tunnel", label: "Túnel", category: "construcao", kind: "tunnel", w: 400, d: 600, h: 300, thickness: 20, color: "#22c55e", material: "plastic", collision: "box" },
  { key: "obstacle", label: "Obstáculo", category: "construcao", kind: "obstacle", w: 150, d: 150, h: 150, color: "#f97316", material: "wood", collision: "box" },
  // cenografia
  { key: "tree", label: "Árvore", category: "cenografia", kind: "tree", w: 400, d: 400, h: 900, color: "#16a34a", material: "matte", collision: "cylinder" },
  { key: "rock", label: "Rocha", category: "cenografia", kind: "rock", w: 300, d: 250, h: 180, color: "#78716c", material: "matte", collision: "cylinder" },
  { key: "building", label: "Construção", category: "cenografia", kind: "building", w: 500, d: 400, h: 700, color: "#fcd34d", material: "matte", collision: "box" },
  { key: "furniture", label: "Mesa", category: "cenografia", kind: "furniture", w: 600, d: 400, h: 450, color: "#92400e", material: "wood", collision: "box", movable: true },
  { key: "decor", label: "Elemento decorativo", category: "cenografia", kind: "decor", w: 200, d: 200, h: 300, color: "#db2777", material: "plastic", collision: "cylinder", movable: true },
  // estruturas
  { key: "box", label: "Cubo", category: "estruturas", kind: "box", w: 300, d: 300, h: 300, color: "#60a5fa", material: "plastic", collision: "box", movable: true },
  { key: "cylinder", label: "Cilindro", category: "estruturas", kind: "cylinder", w: 250, d: 250, h: 400, color: "#a78bfa", material: "plastic", collision: "cylinder", movable: true },
  { key: "sphere", label: "Esfera", category: "estruturas", kind: "sphere", w: 250, d: 250, h: 250, color: "#f472b6", material: "plastic", collision: "cylinder", movable: true },
  { key: "prism", label: "Prisma", category: "estruturas", kind: "prism", w: 300, d: 300, h: 300, color: "#fbbf24", material: "plastic", collision: "box", movable: true },
  { key: "tube", label: "Tubo", category: "estruturas", kind: "tube", w: 200, d: 200, h: 500, thickness: 15, color: "#94a3b8", material: "metal", collision: "cylinder" },
  { key: "plate", label: "Placa", category: "estruturas", kind: "plate", w: 600, d: 600, h: 10, color: "#e2e8f0", material: "matte", collision: "none", walkable: true },
  // áreas
  { key: "zone-entry", label: "Área de entrada", category: "areas", kind: "zone-entry", w: 450, d: 450, h: 0, color: "#22c55e", material: "matte", collision: "none", walkable: true },
  { key: "zone-exit", label: "Área de saída", category: "areas", kind: "zone-exit", w: 450, d: 450, h: 0, color: "#ef4444", material: "matte", collision: "none", walkable: true },
  { key: "zone-restricted", label: "Área restrita", category: "areas", kind: "zone-restricted", w: 600, d: 600, h: 0, color: "#f59e0b", material: "matte", collision: "none", walkable: false },
  { key: "zone-circulation", label: "Área de circulação", category: "areas", kind: "zone-circulation", w: 600, d: 900, h: 0, color: "#3b82f6", material: "matte", collision: "none", walkable: true },
];

export const isZone = (k: StageObjectKind) => k.startsWith("zone-");

export const OBJECT_KIND_LABEL: Record<StageObjectKind, string> = {
  floor: "Piso",
  platform: "Plataforma",
  wall: "Parede",
  divider: "Divisória",
  curtain: "Cortina",
  ramp: "Rampa",
  stairs: "Escada",
  panel: "Painel",
  pedestal: "Pedestal",
  tunnel: "Túnel",
  obstacle: "Obstáculo",
  tree: "Árvore",
  rock: "Rocha",
  building: "Construção",
  furniture: "Móvel",
  decor: "Decorativo",
  box: "Cubo",
  cylinder: "Cilindro",
  sphere: "Esfera",
  prism: "Prisma",
  tube: "Tubo",
  plate: "Placa",
  "zone-entry": "Área de entrada",
  "zone-exit": "Área de saída",
  "zone-restricted": "Área restrita",
  "zone-circulation": "Área de circulação",
  model: "Modelo importado",
};

export const MATERIAL_LABEL: Record<MaterialKind, string> = {
  matte: "Fosco",
  wood: "Madeira",
  metal: "Metal",
  plastic: "Plástico",
  fabric: "Tecido",
  glass: "Vidro",
  emissive: "Luminoso",
};
