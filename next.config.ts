import type { NextConfig } from "next";
import pkg from "./package.json";
import { FILE_ROUTES, NOT_STATIC, cloudflareNoStore, fileHeaders, securityHeaders } from "./lib/security/headers";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // `tests/security-headers.test.ts` confere que esta ligação continua aqui.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders({
          publishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
          ldrawLibraryUrl: process.env.NEXT_PUBLIC_LDRAW_LIBRARY_URL,
          dev: process.env.NODE_ENV === "development",
          preview: process.env.VERCEL_ENV === "preview",
        }),
      },
      // Depois da geral: para o mesmo cabeçalho, vale a última regra.
      ...FILE_ROUTES.map((source) => ({ source, headers: fileHeaders() })),
      { source: NOT_STATIC, headers: cloudflareNoStore() },
    ];
  },
  // Versão para o rodapé sem importar o package.json num componente: quando o
  // Footer entra num bundle de cliente, o arquivo inteiro (lista de
  // dependências) ia junto para o navegador.
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
  },
  // O Stagebook virou Engrena: links antigos continuam funcionando.
  async redirects() {
    return [
      { source: "/stagebook", destination: "/engrena", permanent: true },
      { source: "/stagebook/:path*", destination: "/engrena", permanent: true },
      // Endereços antigos ou de menus que apontavam para páginas inexistentes.
      { source: "/docs/quickdoc", destination: "/fll/docs/quickdoc", permanent: true },
      { source: "/obr/anatix", destination: "/anatix", permanent: true },
      { source: "/universe", destination: "/showlive", permanent: true },
      { source: "/universe/:path*", destination: "/showlive", permanent: true },
      // O calendário virou a seção Eventos do NECTA. Os filtros da URL passam junto.
      { source: "/eventos", destination: "/news?categoria=eventos#lista", permanent: true },
      { source: "/eventos/ics/:slug", destination: "/news/:slug/ics", permanent: true },
      { source: "/necta", destination: "/news", permanent: false },
      // Every Emotions Together virou Faz Parte.
      { source: "/every-emotions-together", destination: "/faz-parte", permanent: true },
      { source: "/every-emotions-together/:path*", destination: "/faz-parte/:path*", permanent: true },
    ];
  },
  // A base offline de cidades do QuickScout é lida com fs em tempo de execução:
  // garante que o arquivo vá junto nas funções que montam a lista de eventos.
  outputFileTracingIncludes: {
    "/api/quickscout/**": ["./features/quickscout/data/**/*"],
    "/api/torque": ["./data/torque/**/*"],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "qnbbjvocypvdnyzuhqnt.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default nextConfig;
