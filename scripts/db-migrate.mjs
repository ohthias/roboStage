/**
 * Aplica no banco os arquivos de `drizzle/` que ainda faltam.
 *
 *   npm run db:status    só mostra
 *   npm run db:migrate   aplica
 *
 * O `drizzle-kit migrate` não serve aqui: o registro dele (`meta/_journal.json`)
 * parou na 0002 e as seguintes foram escritas à mão. Em vez de confiar em um
 * registro, este script pergunta ao banco se o que cada arquivo cria existe.
 * Cada arquivo roda em uma transação: se falhar, nada dele fica pela metade.
 */
import { readFileSync, readdirSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** Separa os comandos, sem se confundir com ";" em texto, comentário ou função ($$). */
export function splitSql(text) {
  const out = [];
  let cur = "";
  const token = /--[^\n]*|\/\*[\s\S]*?\*\/|'(?:[^']|'')*'|"(?:[^"]|"")*"|(\$\w*\$)[\s\S]*?\1|;|[^;'"$/-]+|[\s\S]/g;
  for (const [t] of text.matchAll(token)) {
    if (t.startsWith("--") || t.startsWith("/*")) cur += "\n";
    else if (t === ";") {
      if (cur.trim()) out.push(cur.trim());
      cur = "";
    } else cur += t;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** O que o arquivo cria, como "tipo:nome". Índices e restrições só contam quando não há mais nada para conferir. */
export function creates(statements) {
  const main = new Set();
  const indexes = new Set();
  for (const s of statements) {
    let m;
    if ((m = /^create table (?:if not exists )?"(\w+)"/i.exec(s))) main.add(`tabela:${m[1]}`);
    else if ((m = /^create type (?:"public"\.)?"(\w+)"/i.exec(s))) main.add(`tipo:${m[1]}`);
    else if ((m = /^create trigger "(\w+)"/i.exec(s))) main.add(`gatilho:${m[1]}`);
    else if ((m = /^create (?:unique )?index (?:if not exists )?"(\w+)"/i.exec(s))) indexes.add(`indice:${m[1]}`);
    else if ((m = /^alter type (?:"public"\.)?"(\w+)" add value (?:if not exists )?'(\w+)'/i.exec(s))) main.add(`valor:${m[1]}.${m[2]}`);
    else if (/^insert into "users" [\s\S]*'deleted_user'/i.test(s)) main.add("registro:deleted_user");
    else if ((m = /^alter table (?:only )?"(\w+)"/i.exec(s))) for (const c of s.matchAll(/add column (?:if not exists )?"(\w+)"/gi)) main.add(`coluna:${m[1]}.${c[1]}`);
    for (const c of s.matchAll(/add constraint "(\w+)"/gi)) indexes.add(`restricao:${c[1]}`);
  }
  return [...(main.size ? main : indexes)];
}

const CATALOG = `
  select 'tabela:' || table_name as item from information_schema.tables where table_schema = 'public'
  union all select 'coluna:' || table_name || '.' || column_name from information_schema.columns where table_schema = 'public'
  union all select 'tipo:' || t.typname from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typtype = 'e'
  union all select 'valor:' || t.typname || '.' || e.enumlabel from pg_enum e join pg_type t on t.oid = e.enumtypid
  union all select 'gatilho:' || tgname from pg_trigger where not tgisinternal
  union all select 'indice:' || indexname from pg_indexes where schemaname = 'public'
  union all select 'restricao:' || conname from pg_constraint`;

export function readMigrations(dir = "drizzle") {
  return readdirSync(dir)
    .filter((f) => /^\d{4}_.+\.sql$/.test(f))
    .sort()
    .map((name) => {
      const statements = splitSql(readFileSync(`${dir}/${name}`, "utf8"));
      return { name, statements, creates: creates(statements) };
    });
}

/** `query(sql)` devolve linhas; o resultado diz o que falta de cada arquivo. */
export async function inspect(query, migrations) {
  const have = new Set((await query(CATALOG)).map((r) => r.item));
  // O autor "Desconhecido" é um dado, não estrutura: o db:push cria as tabelas sem ele.
  if (have.has("tabela:users") && (await query(`select 1 from "users" where "id" = 'deleted_user'`)).length) have.add("registro:deleted_user");
  return migrations.map((m) => ({ ...m, missing: m.creates.filter((c) => !have.has(c)) }));
}

export async function migrate({ query, transaction, migrations, apply, log = console.log }) {
  const pending = (await inspect(query, migrations)).filter((m) => m.missing.length);
  if (!pending.length) {
    log("Banco em dia: nada a aplicar.");
    return [];
  }
  log(`${pending.length === 1 ? "Falta 1 arquivo" : `Faltam ${pending.length} arquivos`}:`);
  for (const m of pending) log(`  ${m.name}  (${m.missing.slice(0, 3).join(", ")}${m.missing.length > 3 ? ` e mais ${m.missing.length - 3}` : ""})`);
  if (!apply) return pending.map((m) => m.name);
  log("");
  for (const m of pending) {
    try {
      await transaction(m.statements);
    } catch (e) {
      throw new Error(`${m.name} falhou e foi desfeito. Os anteriores ficaram aplicados.\n${e?.message ?? e}${e?.detail ? `\n${e.detail}` : ""}`);
    }
    log(`  ok  ${m.name}`);
  }
  const left = (await inspect(query, pending)).filter((m) => m.missing.length);
  if (left.length) throw new Error(`Rodou, mas ainda falta: ${left.map((m) => `${m.name} (${m.missing.join(", ")})`).join("; ")}`);
  log("\nPronto: banco em dia.");
  return pending.map((m) => m.name);
}

async function main() {
  const { config } = await import("dotenv");
  config({ path: ".env.local", quiet: true });
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não encontrada. Confira o .env.local.");
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(url);
  const { hostname, pathname } = new URL(url);
  console.log(`Banco: ${hostname}${pathname}\n`);
  await migrate({
    query: (q) => sql.query(q),
    transaction: (list) => sql.transaction(list.map((q) => sql.query(q))),
    migrations: readMigrations(),
    apply: !process.argv.includes("--status"),
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((e) => {
    console.error(`\nErro: ${e?.message ?? e}`);
    process.exit(1);
  });
