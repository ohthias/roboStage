/**
 * Identificadores comuns em logs do Android/FTC. Usados para avisar antes
 * da exportação e, se a pessoa quiser, mascarar no arquivo gerado.
 */
export const SENSITIVE_PATTERNS: { id: string; label: string; re: RegExp; mask: string }[] = [
  { id: "mac", label: "Endereços MAC", re: /\b(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}\b/gi, mask: "<MAC>" },
  { id: "ip", label: "Endereços IP", re: /\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/g, mask: "<IP>" },
  { id: "serial", label: "Números de série", re: /\b(serial(?:\s*number)?|s\/n|sn|device\s*id|android_id|imei)\s*[:=#]?\s*[\w-]{4,}/gi, mask: "<SERIAL>" },
  { id: "ssid", label: "Nomes de rede Wi-Fi", re: /\b(ssid|network name|wifi direct name|passphrase|password)\s*[:=]\s*["']?[^\s"',;]{2,}/gi, mask: "<REDE>" },
  { id: "ftcname", label: "Nomes de dispositivo FTC", re: /\b(?:DIRECT-[\w-]{2,}|FTC-[A-Za-z0-9]{3,})\b/g, mask: "<DISPOSITIVO>" },
  { id: "email", label: "E-mails", re: /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, mask: "<EMAIL>" },
  { id: "path", label: "Caminhos do aparelho", re: /\/(?:storage\/emulated\/\d+|sdcard|data\/(?:user|data))\/[^\s"']*/g, mask: "<CAMINHO>" },
];

export function findSensitive(text: string): { id: string; label: string; count: number; samples: string[] }[] {
  const out: { id: string; label: string; count: number; samples: string[] }[] = [];
  for (const p of SENSITIVE_PATTERNS) {
    const matches = text.match(p.re);
    if (matches?.length) out.push({ id: p.id, label: p.label, count: matches.length, samples: [...new Set(matches)].slice(0, 3) });
  }
  return out;
}

export function redact(text: string): string {
  let out = text;
  for (const p of SENSITIVE_PATTERNS) out = out.replace(p.re, p.mask);
  return out;
}
