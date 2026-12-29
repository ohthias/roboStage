/**
 * Cabeçalhos de segurança enviados em todas as respostas (next.config.ts).
 *
 * A CSP é estática de propósito: usar nonce obrigaria todas as páginas a serem
 * renderizadas a cada requisição. Por isso `script-src` aceita scripts inline
 * (os do Next e os de tema em app/layout.tsx), mas só carrega arquivos deste
 * site, do Clerk e do desafio anti-robô que o Clerk usa.
 *
 * Serviço novo que o navegador acessa? Acrescente aqui, senão ele é bloqueado.
 */

/** O domínio do Clerk vem codificado na chave pública (pk_live_<base64 de "dominio$">). */
export function clerkOrigin(publishableKey: string | undefined): string | null {
  const encoded = publishableKey?.match(/^pk_(?:live|test)_(.+)$/)?.[1];
  if (!encoded) return null;
  const host = Buffer.from(encoded, "base64").toString("utf8").replace(/\$$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(host) ? `https://${host}` : null;
}

function originOf(url: string | undefined): string[] {
  if (!url) return [];
  try {
    return [new URL(url).origin];
  } catch {
    return [];
  }
}

const CLERK_PROTECT = "https://*.protect.clerk.com";
const TURNSTILE = "https://challenges.cloudflare.com";
/** Só para enviar arquivos (URL pré-assinada, lib/r2.ts). A leitura passa pelo site. */
const R2 = "https://*.r2.cloudflarestorage.com";
/** Peças do visualizador 3D do QuickBrick (StudioViewer). */
const LDRAW = "https://raw.githubusercontent.com";

export type SecurityHeaderOptions = {
  publishableKey?: string;
  ldrawLibraryUrl?: string;
  dev?: boolean;
  /** Deploy de prévia: libera a barra de comentários da Vercel. */
  preview?: boolean;
};

export function contentSecurityPolicy({ publishableKey, ldrawLibraryUrl, dev = false, preview = false }: SecurityHeaderOptions): string {
  // Sem a chave no build não dá para saber o domínio: aceita https para o login não quebrar.
  const clerk = clerkOrigin(publishableKey) ?? "https:";
  const live = preview ? ["https://vercel.live"] : [];
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", clerk, TURNSTILE, CLERK_PROTECT, ...live, ...(dev ? ["'unsafe-eval'", "https://va.vercel-scripts.com"] : [])],
    "style-src": ["'self'", "'unsafe-inline'", ...live],
    // Capas de notícias e vídeos, avatares e imagens de documentos vêm de vários endereços https.
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "media-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'", "data:", ...live],
    "connect-src": [
      "'self'",
      "data:",
      "blob:",
      clerk,
      "https://clerk-telemetry.com",
      "https://*.clerk-telemetry.com",
      `${CLERK_PROTECT}:*`,
      R2,
      LDRAW,
      ...originOf(ldrawLibraryUrl),
      ...live,
      ...(preview ? ["wss://ws-us3.pusher.com"] : []),
      ...(dev ? ["ws:"] : []),
    ],
    "worker-src": ["'self'", "blob:"],
    // Vídeos (MediaClient), prévia de PDF do Acervo e telas do Clerk.
    "frame-src": ["'self'", "blob:", "https://www.youtube-nocookie.com", "https://player.vimeo.com", TURNSTILE, CLERK_PROTECT, ...live],
    "frame-ancestors": ["'self'"],
    "form-action": ["'self'"],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${[...new Set(values)].join(" ")}`)
    .join("; ");
}

export function securityHeaders(options: SecurityHeaderOptions) {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    { key: "Strict-Transport-Security", value: "max-age=63072000" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "SAMEORIGIN" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // `allow-popups`: o login com Google abre uma janela.
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
    // Serial, USB e Bluetooth: Anatix. Tela ligada: timers. Gamepad: QuickBrick.
    {
      key: "Permissions-Policy",
      value:
        "camera=(), microphone=(), geolocation=(), payment=(), serial=(self), usb=(self), bluetooth=(self), gamepad=(self), screen-wake-lock=(self)",
    },
  ];
}

/**
 * Rotas que entregam arquivos enviados por pessoas. A regra geral do
 * next.config.ts vale MAIS que o cabeçalho posto na rota, então elas precisam
 * de regra própria, depois da geral: com a CSP do site, um SVG aberto direto
 * rodaria script no nosso domínio. Rota nova que devolva arquivo entra aqui.
 */
export const FILE_ROUTES = ["/api/arquivos/:path*", "/api/faz-parte/cover/:path*", "/api/aula/:path*", "/api/every-emotions-together/cover/:path*"];

/** Nenhum script, nem externo nem inline. */
export const FILE_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; media-src 'self'; frame-ancestors 'self'";

export const fileHeaders = () => [
  { key: "Content-Security-Policy", value: FILE_CSP },
  { key: "Referrer-Policy", value: "no-referrer" },
];

/**
 * Tudo o que não é arquivo fixo: páginas, APIs e imagens redimensionadas. O
 * cache dessas respostas fica só com a Vercel, que o limpa a cada deploy. No
 * Cloudflare, uma regra "Cache Everything" guardaria o painel de alguém ou uma
 * página velha que pede scripts que já não existem.
 *
 * Só o Cloudflare lê este cabeçalho; a Vercel e o navegador seguem o
 * `Cache-Control` normal. Pasta nova em `public/` entra na lista.
 */
export const STATIC_FOLDERS = ["audio", "blockly", "brand", "data", "files", "fonts", "images", "models"];
export const NOT_STATIC = `/((?!_next/static/|(?:${STATIC_FOLDERS.join("|")})/).*)`;

export const cloudflareNoStore = () => [{ key: "Cloudflare-CDN-Cache-Control", value: "no-store" }];
