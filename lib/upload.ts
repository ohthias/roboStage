/**
 * Envio direto do navegador para uma URL pré-assinada (R2), com progresso.
 * O servidor só assina e depois confere o objeto (ver `lib/r2.ts`).
 * Usa XHR porque `fetch` ainda não informa progresso de upload.
 */
export function putToSignedUrl(url: string, file: File, onProgress?: (fraction: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    if (file.type) xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`O armazenamento recusou o envio (${xhr.status}).`));
    xhr.onerror = () =>
      reject(new Error("Falha de rede ao enviar o arquivo. Verifique a conexão (ou o CORS do bucket R2)."));
    xhr.send(file);
  });
}
