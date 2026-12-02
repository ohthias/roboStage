/**
 * Tipos do Simulador de Engrenagens (QuickBrick Studio).
 *
 * Todas as medidas estão em milímetros e todos os ângulos de projeto em graus
 * (exceto onde o nome diz `Rad`). As engrenagens são cilíndricas externas de
 * dentes retos, com perfil evolvente e cremalheira de referência padrão
 * (adendo 1·m, dedendo 1,25·m).
 */

/** Grandeza que o usuário controla diretamente junto com o número de dentes. */
export type SizingMode = "module" | "pitch" | "outside";

export type BoreShape = "circle" | "square" | "hex" | "polygon" | "d" | "double-d" | "key" | "cross" | "custom" | "none";

export interface GearSizing {
  mode: SizingMode;
  /** Módulo (mode = module), diâmetro primitivo (pitch) ou externo (outside), em mm. */
  value: number;
}

export interface GearBore {
  shape: BoreShape;
  /**
   * Medida principal do eixo em mm: diâmetro (círculo, D, duplo D, chaveta),
   * lado (quadrado), distância entre faces (hexágono e polígono) ou largura
   * de ponta a ponta (cruz). A folga de fabricação do projeto é somada.
   */
  size: number;
  /** Rotação do furo em graus (anti-horário). */
  rotation?: number;
  /** Formato D: profundidade do rebaixo plano, mm. */
  flatDepth?: number;
  /** Duplo D: distância entre as duas faces planas, mm. */
  flatsWidth?: number;
  /** Chaveta: largura e profundidade do rasgo (a partir da borda do furo), mm. */
  keyWidth?: number;
  keyDepth?: number;
  /** Polígono regular: número de lados (3 a 12). */
  sides?: number;
  /** Cruz (eixo tipo LEGO): espessura de cada braço, mm. */
  armWidth?: number;
  /** Personalizado: vértices do contorno em mm, relativos ao centro. */
  points?: Array<[number, number]>;
}

export interface Gear {
  id: string;
  name: string;
  color: string;
  teeth: number;
  sizing: GearSizing;
  /** Ângulo de pressão em graus (14,5°, 20° ou 25°). */
  pressureAngle: number;
  /** Espessura axial (largura da face), mm. */
  thickness: number;
  bore: GearBore;
  /**
   * Folga entre dentes (backlash) total desejada no par, medida no círculo
   * primitivo, mm. Cada engrenagem afina o próprio dente em metade desse valor.
   */
  backlash: number;
  /** Centro do eixo no plano XY e base da engrenagem no eixo Z, mm. */
  x: number;
  y: number;
  z: number;
  /** Rotação inicial (fase) em graus, sentido anti-horário visto de +Z. */
  rotation: number;
  /** Velocidade de entrada em RPM (usada quando a engrenagem é a motora). */
  inputRpm: number;
}

export type ConnectionType = "mesh" | "shaft";

export interface Connection {
  id: string;
  type: ConnectionType;
  /** Engrenagem de referência (motora no par, quando aplicável). */
  a: string;
  b: string;
}

export type MeshResolution = "draft" | "normal" | "fine";

export interface FabricationSettings {
  /** Pontos por flanco evolvente (resolução geométrica). */
  resolution: MeshResolution;
  /** Folga somada à medida do furo, mm (compensa a contração da impressão). */
  boreClearance: number;
  /** Mesa de impressão (para o arranjo), mm. */
  bedWidth: number;
  bedDepth: number;
  /** Distância mínima entre peças na mesa, mm. */
  bedSpacing: number;
}

export interface GearProject {
  format: "robostage.gears";
  version: 1;
  id: string;
  name: string;
  gears: Gear[];
  connections: Connection[];
  driverId: string | null;
  outputId: string | null;
  fabrication: FabricationSettings;
  createdAt: string;
  updatedAt: string;
}

export type Severity = "error" | "warning" | "info";

export interface Issue {
  severity: Severity;
  code: string;
  message: string;
  /** Engrenagens e conexões envolvidas (para destacar na interface). */
  gearIds?: string[];
  connectionIds?: string[];
}
