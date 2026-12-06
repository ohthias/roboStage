import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // O Stagebook virou Engrena: links antigos continuam funcionando.
  async redirects() {
    return [
      { source: "/stagebook", destination: "/engrena", permanent: true },
      { source: "/stagebook/:path*", destination: "/engrena", permanent: true },
    ];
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
