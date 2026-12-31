import type { RobotSpec } from "./contract";
import { crawler, dancer, follower, rescuer } from "./designs";

/**
 * Modelos prontos. Os ids são fixos para que uma cena possa apontar para um
 * modelo sem que a pessoa precise salvá-lo; no Criador de Robôs, abrir um
 * modelo sempre cria uma cópia. A montagem de cada um está em `designs.ts`.
 */
export const ROBOT_TEMPLATES: { id: string; label: string; description: string; build: () => RobotSpec }[] = [
  { id: "tpl-seguidor", label: "Seguidor de linha", description: "Uma base, duas rodas e dois sensores de linha na ponta. Bom para começar.", build: follower },
  { id: "tpl-resgate", label: "Resgate completo", description: "Quatro rodas, dois andares, cinco sensores de linha, dois de cor, três de distância, giroscópio e garra em concha.", build: () => rescuer(false) },
  { id: "tpl-camera", label: "Resgate com câmera", description: "O mesmo chassi, com Raspberry Pi e câmera no alto do mastro.", build: () => rescuer(true) },
  { id: "tpl-esteira", label: "Esteira com caçamba", description: "Esteiras para lombadas e rampas, três sensores de linha e caçamba para três vítimas.", build: crawler },
  { id: "tpl-omni", label: "Omni para o palco", description: "Rodas mecanum, três andares e luzes em volta, para coreografias da Artística.", build: dancer },
];

export const robotTemplate = (id: string) => ROBOT_TEMPLATES.find((t) => t.id === id)?.build() ?? null;
