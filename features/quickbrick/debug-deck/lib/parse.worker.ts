/**
 * Web Worker do DebugDeck: lê e interpreta arquivos grandes fora da thread
 * da interface. Nada sai do navegador; o worker só devolve o resultado.
 */
import { processText } from "./engine";

type Job = { id: number; name: string; size: number; file?: File; text?: string };

self.onmessage = async (event: MessageEvent<Job>) => {
  const { id, name, size, file, text } = event.data;
  try {
    const content = text ?? (file ? await file.text() : "");
    (self as unknown as Worker).postMessage({ id, output: processText(name, size, content) });
  } catch {
    (self as unknown as Worker).postMessage({ id, output: { ok: false, error: "Não foi possível ler o arquivo neste navegador." } });
  }
};
