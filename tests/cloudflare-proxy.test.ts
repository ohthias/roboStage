import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";
import { visitorKey } from "@/features/quickscout/lib/server/rate-limit";
import { clientIp, isCloudflareIp, rateLimitAddress } from "@/lib/security/client-ip";
import { NOT_STATIC, STATIC_FOLDERS } from "@/lib/security/headers";
import { GENERAL_PER_MINUTE, limitRequest } from "@/lib/security/limits";

const CF = "172.68.10.20";
const h = (values: Record<string, string>) => new Headers(values);
const post = (values: Record<string, string>) => new Request("https://x/api/x", { method: "POST", headers: values });

describe("IP da pessoa atrás do Cloudflare", () => {
  it("reconhece a rede do Cloudflare", () => {
    for (const ip of [CF, "104.16.0.1", "104.27.255.255", "2606:4700::1", "2a06:98c0:3600::103"]) expect(isCloudflareIp(ip)).toBe(true);
    for (const ip of ["104.28.0.1", "177.10.0.1", "2804:14c::1", "unknown", ""]) expect(isCloudflareIp(ip)).toBe(false);
  });
  it("usa o cf-connecting-ip só quando a conexão veio do Cloudflare", () => {
    expect(clientIp(h({ "x-forwarded-for": CF, "cf-connecting-ip": "177.10.0.1" }))).toBe("177.10.0.1");
    expect(clientIp(h({ "x-forwarded-for": "2606:4700::1", "cf-connecting-ip": "2804:14c::1" }))).toBe("2804:14c::1");
    // direto na Vercel, com o cabeçalho falsificado
    expect(clientIp(h({ "x-forwarded-for": "200.1.1.1", "cf-connecting-ip": "177.10.0.1" }))).toBe("200.1.1.1");
  });
  it("sem o proxy, tudo segue como antes", () => {
    expect(clientIp(h({ "x-forwarded-for": "200.1.1.1, 10.0.0.1" }))).toBe("200.1.1.1");
    expect(clientIp(h({ "x-real-ip": "200.1.1.1" }))).toBe("200.1.1.1");
    expect(rateLimitAddress(h({}))).toBe("unknown");
  });
  it("cabeçalho ausente ou estranho não derruba nem libera", () => {
    expect(clientIp(h({ "x-forwarded-for": CF }))).toBe(CF);
    expect(clientIp(h({ "x-forwarded-for": CF, "cf-connecting-ip": "<script>" }))).toBe(CF);
  });
  it("IPv6 conta por rede, e IPv4 dentro de IPv6 continua sendo um endereço", () => {
    const at = (ip: string) => rateLimitAddress(h({ "x-forwarded-for": ip }));
    expect(at("2804:14c:1:2::1")).toBe(at("2804:14c:1:2:ffff:abcd:1:9"));
    expect(at("2804:14c:1:2::1")).not.toBe(at("2804:14c:1:3::1"));
    expect(at("::ffff:200.1.1.1")).toBe("200.1.1.1");
    expect(at("::1")).toBe("0:0:0:0::/64");
  });
  it("quem passa do limite não trava os outros visitantes do mesmo servidor do Cloudflare", async () => {
    const a = () => post({ "x-forwarded-for": CF, "cf-connecting-ip": "177.10.0.1" });
    const b = () => post({ "x-forwarded-for": CF, "cf-connecting-ip": "177.10.0.2" });
    expect(visitorKey(a())).not.toBe(visitorKey(b()));
    for (let i = 0; i < GENERAL_PER_MINUTE.visitor; i++) expect(await limitRequest(a(), null)).toBeNull();
    expect((await limitRequest(a(), null))?.status).toBe(429);
    expect(await limitRequest(b(), null)).toBeNull();
  });
  it("trocar o cf-connecting-ip direto na Vercel não fura o limite", async () => {
    const fake = (i: number) => post({ "x-forwarded-for": "200.9.9.9", "cf-connecting-ip": `177.20.0.${i}` });
    for (let i = 0; i < GENERAL_PER_MINUTE.visitor; i++) await limitRequest(fake(i), null);
    expect((await limitRequest(fake(99), null))?.status).toBe(429);
  });
});

describe("cache do Cloudflare", () => {
  const matches = (p: string) => new RegExp(`^${NOT_STATIC}$`).test(p);
  it("páginas e APIs ficam fora; arquivos fixos podem entrar", () => {
    for (const p of ["/", "/dashboard", "/dashboard/x.css", "/api/arquivos/x", "/fll/score", "/imagesx", "/_next/image"]) expect(matches(p), p).toBe(true);
    for (const p of ["/_next/static/chunks/a.js", "/images/a.png", "/fonts/a.woff2"]) expect(matches(p), p).toBe(false);
  });
  it("a regra está ligada no next.config", async () => {
    expect(await nextConfig.headers!()).toContainEqual({ source: NOT_STATIC, headers: [{ key: "Cloudflare-CDN-Cache-Control", value: "no-store" }] });
  });
  it("a lista acompanha as pastas de public/", () => {
    const folders = readdirSync("public", { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
    expect([...STATIC_FOLDERS].sort()).toEqual(folders.sort());
  });
});
