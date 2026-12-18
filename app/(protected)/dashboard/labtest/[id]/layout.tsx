import type { ReactNode } from "react";
import { TrackVisit } from "@/features/engrena/shared/components/track-visit";

/** Só registra a abertura do teste no "Continue de onde parou" do Engrena. */
export default async function LabTestItemLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <TrackVisit kind="test" id={id} />
      {children}
    </>
  );
}
