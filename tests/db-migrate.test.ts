import { PGlite } from "@electric-sql/pglite";
import { is } from "drizzle-orm";
import { PgTable, getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { creates, inspect, migrate, readMigrations, splitSql } from "../scripts/db-migrate.mjs";
import { applySchema } from "./helpers/db";
import { db } from "@/db/client";
import * as schema from "@/db/schema";

type Migration = { name: string; statements: string[]; creates: string[]; missing: string[] };
const all = readMigrations() as Migration[];
const on = (pg: PGlite) => ({
  query: async (q: string) => (await pg.query(q)).rows,
  transaction: (list: string[]) => pg.transaction(async (tx) => { for (const s of list) await tx.query(s); }),
  log: () => {},
});
const upTo = async (last: string) => {
  const pg = new PGlite();
  for (const m of all.filter((x) => x.name < last)) await on(pg).transaction(m.statements);
  return pg;
};

describe("db:migrate", () => {
  it("separa comandos sem quebrar funções, textos e comentários", () => {
    expect(splitSql(`-- a; b\nselect ';' ; create function f() as $$ begin; end; $$ language x;\n--> statement-breakpoint\nselect 1 - 2`)).toHaveLength(3);
  });
  it("todo arquivo tem algo que dá para conferir no banco", () => {
    expect(all.filter((m) => !m.creates.length).map((m) => m.name)).toEqual([]);
    expect(creates([`ALTER TYPE "persona_type" ADD VALUE IF NOT EXISTS 'professor'`])).toEqual(["valor:persona_type.professor"]);
  });
  it("do zero aplica tudo e, na segunda vez, nada", async () => {
    const pg = new PGlite();
    expect(await migrate({ ...on(pg), migrations: all, apply: true })).toHaveLength(all.length);
    expect(await migrate({ ...on(pg), migrations: all, apply: true })).toEqual([]);
  });
  it("as migrações criam todas as colunas que o schema usa", async () => {
    const pg = new PGlite();
    await migrate({ ...on(pg), migrations: all, apply: true });
    const have = new Set((await pg.query<{ c: string }>(`select table_name || '.' || column_name as c from information_schema.columns where table_schema = 'public'`)).rows.map((r) => r.c));
    const want = Object.values(schema).filter((t) => is(t, PgTable)).flatMap((t) => { const { name, columns } = getTableConfig(t as PgTable); return columns.map((c) => `${name}.${c.name}`); });
    expect(want.filter((c) => !have.has(c))).toEqual([]);
  });
  it("banco que parou na 0018 recebe só o que falta, sem perder dados", async () => {
    const pg = await upTo("0019");
    await pg.exec(`insert into users (id, email, name) values ('u1', 'u1@x', 'Ana')`);
    const news = all.filter((m) => m.name >= "0019").map((m) => m.name);
    expect(await migrate({ ...on(pg), migrations: all, apply: false })).toEqual(news);
    expect((await pg.query(`select to_regclass('exams') as t`)).rows).toEqual([{ t: null }]);
    expect(await migrate({ ...on(pg), migrations: all, apply: true })).toEqual(news);
    expect((await pg.query(`select name, age_band from users where id = 'u1'`)).rows).toEqual([{ name: "Ana", age_band: null }]);
  });
  it("banco criado por db:push só precisa do que o schema não descreve", async () => {
    await applySchema();
    const query = async (q: string) => (await (db as unknown as { execute: (q: string) => Promise<{ rows: unknown[] }> }).execute(q)).rows;
    const missing = ((await inspect(query, all)) as Migration[]).filter((m) => m.missing.length);
    expect(missing.map((m) => [m.name, m.missing])).toEqual([
      ["0019_seguranca_lgpd.sql", ["registro:deleted_user"]],
      ["0020_banco_protegido.sql", ["gatilho:users_trava_idade", "gatilho:users_protege_desconhecido"]],
      ["0030_central_de_seguranca.sql", ["gatilho:trust_audit_log_trava", "gatilho:trust_audit_log_trava_tudo", "gatilho:integrity_responses_trava", "gatilho:integrity_events_trava"]],
    ]);
  });
  it("falha desfaz o arquivo inteiro e diz qual foi", async () => {
    const pg = await upTo("0019");
    const bad = { name: "9999_ruim.sql", statements: ["create table meia (id int)", "select * from nao_existe"], creates: ["tabela:meia"] };
    await expect(migrate({ ...on(pg), migrations: [bad], apply: true })).rejects.toThrow(/9999_ruim.*desfeito[\s\S]*nao_existe/);
    expect((await pg.query(`select to_regclass('meia') as t`)).rows).toEqual([{ t: null }]);
  });
});
