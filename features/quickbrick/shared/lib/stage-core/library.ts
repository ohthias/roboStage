import type { CollisionShape, MaterialKind, StageObjectKind } from "@/features/quickbrick/shared/lib/stage-core/contract";

/**
 * Biblioteca inicial de componentes procedurais (sem arquivos externos).
 * As medidas são sugestões em mm; tudo pode ser alterado depois.
 */
export type LibraryCategory = "construcao" | "cenografia" | "estruturas" | "equipamentos" | "areas" | "robotica" | "participantes";

export const LIBRARY_CATEGORIES: { id: LibraryCategory; label: string }[] = [
  { id: "construcao", label: "Construção" },
  { id: "cenografia", label: "Cenografia" },
  { id: "estruturas", label: "Estruturas" },
  { id: "equipamentos", label: "Equipamentos" },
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
  { key: "platform", label: "Plataforma", category: "construcao", kind: "platform", w: 900, d: 600, h: 150, color: "#dcbd90", material: "wood", collision: "box", walkable: true },
  { key: "wall", label: "Parede", category: "construcao", kind: "wall", w: 900, d: 30, h: 800, thickness: 30, color: "#b9b2a1", material: "matte", collision: "box" },
  { key: "divider", label: "Biombo", category: "construcao", kind: "divider", w: 900, d: 150, h: 900, thickness: 20, color: "#ddd0b4", material: "matte", collision: "box" },
  { key: "curtain", label: "Cortina", category: "construcao", kind: "curtain", w: 1200, d: 130, h: 1500, thickness: 60, color: "#6d1f22", material: "fabric", collision: "box" },
  { key: "ramp", label: "Rampa", category: "construcao", kind: "ramp", w: 300, d: 600, h: 120, color: "#dcbd90", material: "wood", collision: "box", walkable: true },
  { key: "stairs", label: "Escada", category: "construcao", kind: "stairs", w: 400, d: 450, h: 300, thickness: 150, color: "#dcbd90", material: "wood", collision: "box" },
  { key: "panel", label: "Telão pintado", category: "construcao", kind: "panel", w: 900, d: 20, h: 900, thickness: 20, color: "#48697a", material: "matte", collision: "box" },
  { key: "pedestal", label: "Pedestal", category: "construcao", kind: "pedestal", w: 300, d: 300, h: 400, color: "#e6dfd0", material: "matte", collision: "box" },
  { key: "tunnel", label: "Túnel", category: "construcao", kind: "tunnel", w: 400, d: 600, h: 300, thickness: 20, color: "#3f5a4a", material: "matte", collision: "box" },
  { key: "obstacle", label: "Obstáculo", category: "construcao", kind: "obstacle", w: 150, d: 150, h: 150, color: "#e0a526", material: "matte", collision: "box" },
  // cenografia
  { key: "tree", label: "Árvore", category: "cenografia", kind: "tree", w: 400, d: 400, h: 900, color: "#5f7a4c", material: "matte", collision: "cylinder" },
  { key: "rock", label: "Rocha", category: "cenografia", kind: "rock", w: 300, d: 250, h: 180, color: "#8d877c", material: "matte", collision: "cylinder" },
  { key: "building", label: "Sobrado", category: "cenografia", kind: "building", w: 700, d: 300, h: 780, color: "#ece3d1", material: "matte", collision: "box" },
  { key: "furniture", label: "Mesa", category: "cenografia", kind: "furniture", w: 600, d: 400, h: 450, color: "#dcbd90", material: "wood", collision: "box", movable: true },
  { key: "decor", label: "Engrenagem", category: "cenografia", kind: "decor", w: 200, d: 200, h: 300, color: "#b5763a", material: "matte", collision: "cylinder", movable: true },
  // estruturas
  { key: "box", label: "Case de estrada", category: "estruturas", kind: "box", w: 500, d: 350, h: 380, color: "#2d3b45", material: "matte", collision: "box", movable: true },
  { key: "cylinder", label: "Tambor", category: "estruturas", kind: "cylinder", w: 250, d: 250, h: 400, color: "#8f3f2c", material: "matte", collision: "cylinder", movable: true },
  { key: "sphere", label: "Esfera", category: "estruturas", kind: "sphere", w: 250, d: 250, h: 250, color: "#c08a3a", material: "matte", collision: "cylinder", movable: true },
  { key: "prism", label: "Periacto", category: "estruturas", kind: "prism", w: 300, d: 300, h: 300, color: "#a8432f", material: "matte", collision: "box", movable: true },
  { key: "tube", label: "Tubo", category: "estruturas", kind: "tube", w: 200, d: 200, h: 500, thickness: 15, color: "#b98f61", material: "matte", collision: "cylinder" },
  { key: "plate", label: "Placa", category: "estruturas", kind: "plate", w: 600, d: 600, h: 10, color: "#dcbd90", material: "wood", collision: "none", walkable: true },
  // equipamentos
  { key: "screen", label: "Tela de exibição", category: "equipamentos", kind: "screen", w: 2000, d: 60, h: 1800, color: "#eeeae1", material: "matte", collision: "box" },
  { key: "speaker", label: "Caixa de som", category: "equipamentos", kind: "speaker", w: 350, d: 350, h: 1600, color: "#232427", material: "matte", collision: "cylinder" },
  { key: "truss", label: "Treliça", category: "equipamentos", kind: "truss", w: 290, d: 290, h: 1500, color: "#a9adb2", material: "metal", collision: "box" },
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
  divider: "Biombo",
  curtain: "Cortina",
  ramp: "Rampa",
  stairs: "Escada",
  panel: "Telão pintado",
  pedestal: "Pedestal",
  tunnel: "Túnel",
  obstacle: "Obstáculo",
  tree: "Árvore",
  rock: "Rocha",
  building: "Sobrado",
  furniture: "Móvel",
  decor: "Decorativo",
  box: "Case de estrada",
  cylinder: "Tambor",
  sphere: "Esfera",
  prism: "Periacto",
  tube: "Tubo",
  plate: "Placa",
  screen: "Tela de exibição",
  speaker: "Caixa de som",
  truss: "Treliça",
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
