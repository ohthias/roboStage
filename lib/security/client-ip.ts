import { BlockList, isIP } from "node:net";

/**
 * Endereço de quem fez a requisição, com ou sem o proxy do Cloudflare na frente.
 *
 * A Vercel sempre reescreve o `x-forwarded-for` com quem se conectou a ela. Com
 * o proxy ligado, esse alguém é o Cloudflare: visitantes diferentes chegariam
 * com o mesmo endereço e dividiriam o mesmo limite de uso. O endereço de verdade
 * vem no `cf-connecting-ip`, mas qualquer pessoa pode mandar esse cabeçalho
 * direto ao endereço *.vercel.app. Por isso ele só vale quando a conexão veio
 * mesmo da rede do Cloudflare.
 *
 * Lista oficial: https://www.cloudflare.com/ips/ (conferida em 29/12/2026). Se o
 * Cloudflare abrir uma faixa nova, inclua aqui.
 */
const CLOUDFLARE_V4 = [
  "173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18",
  "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20", "197.234.240.0/22", "198.41.128.0/17",
  "162.158.0.0/15", "104.16.0.0/13", "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22",
];
const CLOUDFLARE_V6 = ["2400:cb00::/32", "2606:4700::/32", "2803:f800::/32", "2405:b500::/32", "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32"];

const cloudflare = new BlockList();
const add = (ranges: string[], type: "ipv4" | "ipv6") => {
  for (const range of ranges) {
    const [net, prefix] = range.split("/");
    cloudflare.addSubnet(net, Number(prefix), type);
  }
};
add(CLOUDFLARE_V4, "ipv4");
add(CLOUDFLARE_V6, "ipv6");

export function isCloudflareIp(ip: string): boolean {
  const version = isIP(ip);
  return version !== 0 && cloudflare.check(ip, version === 6 ? "ipv6" : "ipv4");
}

/** Endereço da pessoa, ou `null` quando a requisição não traz nenhum. */
export function clientIp(headers: Headers): string | null {
  const peer = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim() || null;
  if (!peer || !isCloudflareIp(peer)) return peer;
  const visitor = headers.get("cf-connecting-ip")?.trim();
  return visitor && isIP(visitor) ? visitor : peer;
}

/**
 * Endereço usado para contar o limite. No IPv6 vale a rede (/64): cada casa ou
 * celular recebe uma inteira, e trocar de endereço dentro dela é de graça.
 */
export function rateLimitAddress(headers: Headers): string {
  const ip = clientIp(headers);
  if (!ip) return "unknown";
  if (isIP(ip) !== 6) return ip;
  // A URL devolve o IPv6 na forma curta e única, com IPv4 embutido em hexadecimal.
  const [head, tail] = new URL(`http://[${ip.split("%")[0]}]`).hostname.slice(1, -1).split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = tail === undefined ? left : [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right];
  // IPv4 escrito como IPv6 (::ffff:1.2.3.4): o /64 juntaria todo mundo.
  if (groups.slice(0, 5).every((g) => g === "0") && groups[5] === "ffff") {
    const n = groups.slice(6).map((g) => parseInt(g, 16));
    return n.flatMap((v) => [v >> 8, v & 255]).join(".");
  }
  return `${groups.slice(0, 4).join(":")}::/64`;
}
