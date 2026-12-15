import type { NextConfig } from "next";
import pkg from "./package.json";

const nextConfig: NextConfig = {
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
      // LabTest: o modo "Runs" passou a se chamar "Competitivo".
      { source: "/dashboard/labtest/runs", destination: "/dashboard/labtest/competitivo", permanent: true },
      { source: "/dashboard/labtest/competitive", destination: "/dashboard/labtest/competitivo", permanent: true },
    ];
  },
  // A base offline de cidades do QuickScout é lida com fs em tempo de execução:
  // garante que o arquivo vá junto nas funções que montam a lista de eventos.
  outputFileTracingIncludes: {
    "/api/quickscout/**": ["./features/quickscout/data/**/*"],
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
