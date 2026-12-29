import type { RobotSpec } from "./contract";
import { defaultRobot, newGripper, newSensor } from "./spec";

/**
 * Modelos prontos. Os ids são fixos para que uma cena possa apontar para um
 * modelo sem que a pessoa precise salvá-lo; no Criador de Robôs, abrir um
 * modelo sempre cria uma cópia.
 */
export const ROBOT_TEMPLATES: { id: string; label: string; description: string; build: () => RobotSpec }[] = [
  {
    id: "tpl-seguidor",
    label: "Seguidor de linha",
    description: "Duas rodas, roda boba e dois sensores de linha. Bom para começar.",
    build: () => ({ ...defaultRobot("Seguidor de linha"), id: "tpl-seguidor", appearance: { body: "#c99f63", accent: "#e8b52f", wheels: "#1d1e20", led: "#22c55e" } }),
  },
  {
    id: "tpl-resgate",
    label: "Resgate completo",
    description: "Quatro rodas, cinco sensores de linha, dois de cor, três de distância, giroscópio e garra.",
    build: () => ({
      ...defaultRobot("Resgate completo"),
      id: "tpl-resgate",
      chassis: { shape: "plates", width: 120, length: 170, height: 70, clearance: 22 },
      drive: { kind: "four-wheel", wheelDiameter: 65, wheelWidth: 26, trackWidth: 152, wheelBase: 100, axleY: -20, casterY: null, grip: 0.9 },
      motors: { maxRpm: 100, responseMs: 100, torque: 50 },
      mass: 1100,
      sensors: [
        ...[-32, -16, 0, 16, 32].map((x, i) => newSensor("line", { id: `s-linha-${i + 1}`, name: `Linha ${i + 1}`, x, y: 78 })),
        newSensor("color", { id: "s-cor-esq", name: "Cor esquerda", x: -26, y: 60 }),
        newSensor("color", { id: "s-cor-dir", name: "Cor direita", x: 26, y: 60 }),
        newSensor("distance", { id: "s-dist-frente", name: "Distância frontal", x: 0, y: 86, z: 84 }),
        newSensor("distance", { id: "s-dist-esq", name: "Distância esquerda", x: -56, y: 10, z: 60, angle: -90 }),
        newSensor("distance", { id: "s-dist-dir", name: "Distância direita", x: 56, y: 10, z: 60, angle: 90 }),
        newSensor("gyro", { id: "s-giro", name: "Giroscópio", x: 0, y: -40, z: 94 }),
      ],
      gripper: newGripper({ kind: "claw", y: 84, z: 62, reach: 75, opening: 90 }),
      appearance: { body: "#2a2c2f", accent: "#cf2a2a", wheels: "#1d1e20", led: "#22c55e" },
    }),
  },
  {
    id: "tpl-esteira",
    label: "Esteira com pá",
    description: "Esteiras para lombadas e rampas, três sensores de linha e uma pá para as vítimas.",
    build: () => ({
      ...defaultRobot("Esteira com pá"),
      id: "tpl-esteira",
      chassis: { shape: "box", width: 100, length: 160, height: 55, clearance: 20 },
      drive: { kind: "tracks", wheelDiameter: 48, wheelWidth: 28, trackWidth: 136, wheelBase: 120, axleY: 0, casterY: null, grip: 0.9 },
      motors: { maxRpm: 110, responseMs: 90, torque: 40 },
      mass: 1000,
      sensors: [
        ...[-20, 0, 20].map((x, i) => newSensor("line", { id: `s-linha-${i + 1}`, name: `Linha ${i + 1}`, x, y: 74 })),
        newSensor("distance", { id: "s-dist-frente", name: "Distância frontal", x: 0, y: 78, z: 66 }),
        newSensor("touch", { id: "s-toque", name: "Toque traseiro", x: 0, y: -84, z: 34, angle: 180 }),
      ],
      gripper: newGripper({ kind: "scoop", y: 80, z: 44, reach: 70, opening: 110 }),
      appearance: { body: "#b9bcb8", accent: "#d9691f", wheels: "#1d1e20", led: "#facc15" },
    }),
  },
  {
    id: "tpl-omni",
    label: "Omni para o palco",
    description: "Base redonda que anda em qualquer direção, pensada para coreografias da Artística.",
    build: () => ({
      ...defaultRobot("Omni para o palco"),
      id: "tpl-omni",
      chassis: { shape: "round", width: 200, length: 200, height: 150, clearance: 18 },
      drive: { kind: "omni", wheelDiameter: 58, wheelWidth: 24, trackWidth: 150, wheelBase: 150, axleY: 0, casterY: null, grip: 0.9 },
      motors: { maxRpm: 110, responseMs: 100, torque: 40 },
      mass: 1200,
      sensors: [
        newSensor("distance", { id: "s-dist-frente", name: "Distância frontal", x: 0, y: 98, z: 90 }),
        newSensor("gyro", { id: "s-giro", name: "Giroscópio", x: 0, y: 0, z: 172 }),
      ],
      appearance: { body: "#ece8df", accent: "#1e459f", wheels: "#1d1e20", led: "#facc15" },
    }),
  },
];

export const robotTemplate = (id: string) => ROBOT_TEMPLATES.find((t) => t.id === id)?.build() ?? null;
