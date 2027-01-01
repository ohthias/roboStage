/**
 * O que dá para saber de um arquivo de modelo 3D sem abrir: formato, tamanho e
 * escala. Fica fora de `models.ts` para a tela não carregar o three.js inteiro.
 */
import type { AssetFormat, Vec3 } from "@/features/quickbrick/shared/lib/stage-core/contract";

export const MAX_MODEL_BYTES = 25 * 1024 * 1024;

export function formatOf(name: string): AssetFormat | null {
  const ext = name.toLowerCase().split(".").pop();
  return ext === "glb" || ext === "gltf" || ext === "stl" || ext === "obj" ? ext : null;
}

/** valida antes de importar */
export function validateModelFile(file: File): string | null {
  const f = formatOf(file.name);
  if (!f) return "Formato não suportado. Use GLB, glTF (embutido), STL ou OBJ.";
  if (file.size > MAX_MODEL_BYTES) return `Arquivo grande demais (${(file.size / 1024 / 1024).toFixed(1)} MB). O limite é 25 MB.`;
  return null;
}

/**
 * Sugere a escala para chegar a milímetros: GLB/glTF usam metros por especificação;
 * STL/OBJ são heurísticos (muito pequeno = metros, muito grande = décimos de mm).
 */
export function suggestUnitScale(format: AssetFormat, raw: Vec3): number {
  if (format === "glb" || format === "gltf") return 1000;
  const m = Math.max(raw.x, raw.y, raw.z);
  if (m < 5) return 1000; // provavelmente metros
  if (m < 50) return 10; // provavelmente centímetros
  return 1; // milímetros
}
