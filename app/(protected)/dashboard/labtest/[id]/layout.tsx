import type { ReactNode } from "react";
import { unavailable } from "@/features/account/components/UnavailableArea";
import { TrackVisit } from "@/features/engrena/shared/components/track-visit";

/** Confere o tipo de conta (as páginas daqui são de navegador) e registra a abertura do teste no "Continue de onde parou" do Engrena. */
export default async function LabTestItemLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const blocked = await unavailable("labtest");
  if (blocked) return blocked;
  const { id } = await params;
  return (
    <>
      <TrackVisit kind="test" id={id} />
      {children}
    </>
  );
}
