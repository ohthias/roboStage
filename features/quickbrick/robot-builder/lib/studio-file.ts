/** Texto LDraw de um arquivo do BrickLink Studio (.io) ou de um .ldr/.mpd. */
const MAX_TEXT = 30 * 1024 * 1024;
const MAX_IO = 4 * 1024 * 1024;

export async function readStudioFile(file: File): Promise<string> {
  if (/\.(ldr|mpd)$/i.test(file.name)) {
    if (file.size > MAX_TEXT) throw new Error("Arquivo grande demais para abrir no navegador.");
    return file.text();
  }
  if (!/\.io$/i.test(file.name)) throw new Error("Escolha um arquivo .io do Studio, ou .ldr.");
  if (file.size > MAX_IO) throw new Error("Arquivo maior que 4 MB. No Studio, exporte como LDraw (.ldr) e abra o .ldr aqui.");
  // o .io tem senha, que fica no servidor: ele devolve só a lista de peças e não guarda nada
  const res = await fetch("/api/quickbrick/abrir", { method: "POST", body: file, headers: { "Content-Type": "application/octet-stream" } }).catch(() => null);
  if (!res) throw new Error("Sem conexão. Para abrir sem internet, exporte do Studio como LDraw (.ldr).");
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Não conseguimos abrir este arquivo.");
  return res.text();
}
