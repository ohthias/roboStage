import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { PERF_BOOT_SCRIPT } from "@/components/stage/core/perf-script";
import { A11Y_BOOT_SCRIPT } from "@/components/stage/core/a11y-prefs";
import { KeyboardNav } from "@/components/stage/core/KeyboardNav";
import { SkipLink } from "@/components/stage/core/SkipLink";
import { PerfProbe } from "@/components/stage/core/Perf";
import { NavigationProgress } from "@/components/stage/core/NavigationProgress";
import { Preloader, PRELOADER_BOOT_SCRIPT } from "@/components/stage/core/Preloader";

const roboto = Roboto({
  variable: "--font-roboto",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://robostage.com.br"),
  // "./" = a própria URL de cada página. Com "/" toda página declarava a home
  // como canônica, e os buscadores tratavam o resto do site como duplicata.
  alternates: {
    canonical: "./",
  },
  title: {
    default: "RoboStage",
    template: "%s | RoboStage",
  },
  description:
    "RoboStage é uma plataforma para gestão de competições de robótica, equipes, rankings, transmissões ao vivo e eventos educacionais.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "https://robostage.com.br",
    siteName: "RoboStage",
    title: "RoboStage | Plataforma para Competições de Robótica",
    description:
      "Gerencie torneios, equipes, rankings e transmissões ao vivo em um só lugar.",
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-video-preview": -1,
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: o script abaixo põe data-perf no <html> antes
    // do React hidratar (o servidor não sabe se o aparelho é fraco).
    // Sem data-motion: vale o "reduzir movimento" do sistema. Quem quer outra
    // coisa escolhe em Configurações › Preferências (core/a11y-prefs.ts).
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* Movimento e contraste escolhidos pela pessoa (core/a11y-prefs.ts). */}
        <script dangerouslySetInnerHTML={{ __html: A11Y_BOOT_SCRIPT }} />
        {/* Modo leve da Stage UI: decide antes da 1ª pintura (core/perf-script.ts). */}
        <script dangerouslySetInnerHTML={{ __html: PERF_BOOT_SCRIPT }} />
        {/* Preloader do 1º carregamento: decide antes da 1ª pintura (core/Preloader.tsx). */}
        <script dangerouslySetInnerHTML={{ __html: PRELOADER_BOOT_SCRIPT }} />
      </head>
      <body className={`${roboto.variable} antialiased`}>
        <SkipLink />
        <KeyboardNav />
        <Preloader />
        <PerfProbe />
        <NavigationProgress />
        <AppProviders>
          <Analytics />
          <SpeedInsights />
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
