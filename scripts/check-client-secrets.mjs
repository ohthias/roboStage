/**
 * Roda depois do `next build`: procura segredos em tudo que vai para o navegador
 * (JavaScript e páginas prontas). Achou, o build falha e o deploy não sai.
 * Nunca imprime o valor encontrado.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.argv[2] ?? ".next";

/** Valores reais do ambiente que nunca podem aparecer. */
const SECRET_ENV = [
  "DATABASE_URL", "CLERK_SECRET_KEY", "CLERK_WEBHOOK_SECRET", "R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY",
  "RESEND_API_KEY", "CRON_SECRET", "NEWS_REVALIDATE_SECRET", "NEWS_SUPABASE_ANON_KEY", "QUICKSCOUT_RATE_SALT",
  "FILE_LINK_SECRET", "STUDIO_ZIP_PASSWORD",
];
/** Formatos conhecidos, mesmo que o valor não esteja no ambiente do build. */
const SHAPES = {
  "chave secreta do Clerk": /\bsk_(live|test)_[A-Za-z0-9]{20,}/,
  "segredo de webhook": /\bwhsec_[A-Za-z0-9+/=]{20,}/,
  "endereço do banco com senha": /\bpostgres(ql)?:\/\/[^\s"'`:@/]+:[^\s"'`@/]+@/,
  "chave do Resend": /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{16,}/,
  "chave da AWS": /\bAKIA[0-9A-Z]{16}\b/,
  "chave privada": /-----BEGIN [A-Z ]*PRIVATE KEY-----\s*[A-Za-z0-9+/]/,
  "chave de serviço do Supabase": /\bsb_secret_[A-Za-z0-9_-]{16,}/,
};

function* files(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* files(p);
    else yield p;
  }
}

const found = new Set();
let scanned = 0;
const values = SECRET_ENV.flatMap((name) => (process.env[name]?.length >= 8 ? [[name, process.env[name]]] : []));
const targets = [
  ...[...files(path.join(root, "static"))].filter((f) => /\.(js|css|map|json|html|txt)$/.test(f)),
  ...[...files(path.join(root, "server"))].filter((f) => /\.(html|rsc|body)$/.test(f)),
];
for (const file of targets) {
  const text = readFileSync(file, "utf8");
  scanned += 1;
  for (const [name, value] of values) if (text.includes(value)) found.add(`${name} em ${file}`);
  for (const [name, shape] of Object.entries(SHAPES)) if (shape.test(text)) found.add(`${name} em ${file}`);
}

// Nome com cara de segredo não pode ser público, mesmo sem valor.
for (const name of Object.keys(process.env)) {
  if (/^NEXT_PUBLIC_.*(SECRET|PASSWORD|TOKEN|PRIVATE|SERVICE_ROLE|DATABASE)/.test(name)) console.warn(`Aviso: ${name} é pública e tem nome de segredo. Remova-a do ambiente.`);
}

if (!scanned) {
  console.error(`Nada para conferir em ${root}. Rode depois do next build.`);
  process.exit(1);
}
if (found.size) {
  console.error("Segredo exposto no que vai para o navegador:\n" + [...found].map((f) => `  - ${f}`).join("\n"));
  process.exit(1);
}
console.log(`Nenhum segredo no que vai para o navegador (${scanned} arquivos).`);
