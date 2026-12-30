import { beforeAll, describe, expect, it } from "vitest";
import * as zip from "@zip.js/zip.js";
import { applySchema } from "./helpers/db";

const PASSWORD = "senha-de-teste";
process.env.STUDIO_ZIP_PASSWORD = PASSWORD;
const { POST } = await import("@/app/api/quickbrick/abrir/route");

const MODEL = ["0 FILE model.ldr", "0 Author: alguém", "1 0 0 0 0 1 0 0 0 1 0 0 0 1 32524.dat", "2 24 0 0 0 1 1 1"].join("\r\n");
let ip = 0;
async function io(files: Record<string, string>, password = PASSWORD) {
  zip.configure({ useWebWorkers: false });
  const w = new zip.ZipWriter(new zip.Uint8ArrayWriter(), { password, zipCrypto: true });
  for (const [name, text] of Object.entries(files)) await w.add(name, new zip.TextReader(text));
  return w.close();
}
const send = (body: Uint8Array, address = `10.0.0.${++ip}`) => POST(new Request("http://x/api/quickbrick/abrir", { method: "POST", body: body as BodyInit, headers: { "x-forwarded-for": address, "x-real-ip": address } }));

beforeAll(applySchema);
describe("abrir .io do Studio", () => {
  it("devolve só as linhas de peças, sem o resto do arquivo", async () => {
    const res = await send(await io({ "model.ldr": MODEL }));
    expect(res.status).toBe(200);
    expect((await res.text()).split("\n")).toEqual([MODEL.split("\r\n")[0], MODEL.split("\r\n")[2]]);
  });
  it("explica quando não dá para abrir, sem contar o motivo interno", async () => {
    for (const bad of [new TextEncoder().encode("não é zip"), await io({ "model.ldr": MODEL }, "outra"), await io({ "leia.txt": "oi" })]) {
      const res = await send(bad);
      expect(res.status).toBe(422);
      const body = await res.text();
      expect(body).toContain("Studio");
      expect(body).not.toMatch(/password|senha|zip/i);
    }
    expect((await send(new Uint8Array(4 * 1024 * 1024 + 1))).status).toBe(413);
  });
  it("tem limite por endereço", async () => {
    const body = new TextEncoder().encode("x");
    const codes: number[] = [];
    for (let i = 0; i < 21; i++) codes.push((await send(body, "10.9.9.9")).status);
    expect(codes.filter((c) => c === 429)).toHaveLength(1);
  });
});
