import { Suspense, type ReactNode } from "react";
import { NavigationLoader } from "@/features/quickscout/components/shared/NavigationLoader";

// Indicador de navegação comum a todas as páginas do QuickScout.
export default function QuickScoutLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <NavigationLoader />
      </Suspense>
      {children}
    </>
  );
}
