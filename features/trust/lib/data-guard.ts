/**
 * Data Guard: procura dados pessoais em um texto que está para sair da
 * plataforma (compartilhar, exportar, publicar). Roda onde o texto já está:
 * nada é enviado nem guardado. Sem dependência de servidor.
 *
 * É um aviso, não um filtro: pode deixar passar e pode apontar demais. Por isso
 * mostra o que achou e quem decide é a pessoa.
 */
export type FindingKind = "email" | "phone" | "cpf" | "rg" | "address" | "cep";
export type Finding = { kind: FindingKind; sample: string };
export const FINDING_LABEL: Record<FindingKind, string> = { email: "E-mail", phone: "Telefone", cpf: "CPF", rg: "RG", address: "Endereço", cep: "CEP" };

/** Acima disto, confere só o começo: o aviso não pode travar a tela. */
const MAX_TEXT = 400_000;

const digits = (s: string) => s.replace(/\D/g, "");

/** Dígitos verificadores: separa um CPF de um número qualquer de 11 dígitos. */
export function isCpf(value: string): boolean {
  const d = digits(value);
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const check = (n: number) => {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Number(d[i]) * (n + 1 - i);
    return ((sum * 10) % 11) % 10;
  };
  return check(9) === Number(d[9]) && check(10) === Number(d[10]);
}

/** DDDs em uso no Brasil. */
const DDD = new Set("11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99".split(" "));

/** Endereços da própria plataforma e de exemplo não expõem ninguém. */
const OWN_EMAIL = /@(?:example\.(?:com|org)|robostage\.com\.br)$|^robostage\.dev@gmail\.com$/i;

function isPhone(raw: string): boolean {
  let d = digits(raw);
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  if (d.length !== 10 && d.length !== 11) return false;
  // Celular tem 11 dígitos e começa com 9; fixo tem 10 e começa de 2 a 5.
  return DDD.has(d.slice(0, 2)) && (d.length === 11 ? d[2] === "9" : /[2-5]/.test(d[2]));
}

const RULES: readonly { kind: FindingKind; re: RegExp; ok?: (m: string) => boolean }[] = [
  { kind: "email", re: /[\w.+-]{1,64}@[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){1,4}/gi, ok: (m) => !OWN_EMAIL.test(m) },
  { kind: "cpf", re: /(?<![\d.,-])\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?![\d.,-]*\d)/g, ok: isCpf },
  // Sem pontuação só vale com o DDD entre parênteses, +55 ou hífen: medida de sensor também é número.
  { kind: "phone", re: /(?<![\d.,])(?:\+?55[\s-]?)?(?:\(\d{2}\)\s?|\d{2}[\s-])9?\s?\d{4}[\s-]?\d{4}(?![\d.,]*\d)/g, ok: isPhone },
  { kind: "phone", re: /(?:telefone|celular|whats(?:app)?|zap|fone|contato)\W{0,4}(\d{10,11})(?!\d)/gi, ok: isPhone },
  { kind: "rg", re: /\bRG\b\W{0,6}(?:n[ºo°]?\W{0,3})?\d{1,2}\.?\d{3}\.?\d{3}-?[\dXx]\b/gi },
  { kind: "cep", re: /\bCEP\b\W{0,4}\d{5}-?\d{3}\b|(?<![\d-])\d{5}-\d{3}(?![\d-])/gi },
  // "Rua das Flores, 123", "Av. Brasil nº 45". Precisa do número: "na rua" sozinho não expõe ninguém.
  { kind: "address", re: /(?<!\p{L})(?:rua|r\.|avenida|av\.?|travessa|alameda|rodovia|praça)\s+(?:\p{L}[\p{L}'.]*\s+){0,6}?\p{L}[\p{L}'.]*\s*(?:,|-|n[ºo°.]?)\s*(?:n[ºo°.]?\s*)?\d{1,5}\b/giu },
];

/** Mostra só o bastante para a pessoa reconhecer o que é. */
export function maskSample(kind: FindingKind, raw: string): string {
  const text = raw.trim().replace(/\s+/g, " ");
  if (kind === "email") {
    const [name, domain] = text.split("@");
    return `${name.slice(0, 2)}…@${domain}`;
  }
  if (kind === "address") return text.replace(/\d+$/, "…").slice(0, 60);
  let left = Math.max(0, digits(text).length - 4);
  return text.replace(/\d/g, (d) => (left-- > 0 ? "•" : d));
}

/** Dados pessoais no texto, sem repetição, na ordem em que aparecem por tipo. */
export function findPersonalData(...parts: (string | null | undefined)[]): Finding[] {
  const text = parts.filter(Boolean).join("\n").slice(0, MAX_TEXT);
  const found = new Map<string, Finding>();
  for (const { kind, re, ok } of RULES) {
    for (const m of text.matchAll(re)) {
      if (ok && !ok(m[1] ?? m[0])) continue;
      const key = `${kind}:${kind === "email" ? m[0].toLowerCase() : kind === "address" ? m[0].toLowerCase() : digits(m[0])}`;
      if (!found.has(key)) found.set(key, { kind, sample: maskSample(kind, m[0]) });
      if (found.size >= 50) return [...found.values()];
    }
  }
  return [...found.values()];
}

/** Todos os textos de um objeto (questões, tabelas, blocos), para conferir de uma vez. */
export function textOf(value: unknown, depth = 0): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object" || depth > 40) return "";
  return Object.values(value).map((v) => textOf(v, depth + 1)).filter(Boolean).join("\n");
}
