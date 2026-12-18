import { Metadata } from "next";
import { TrackVisit } from "@/features/engrena/shared/components/track-visit";

export const metadata : Metadata = {
    title: "ThinkLab",
}

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
    const { id } = await params;
    return (
        <div className="flex flex-col h-full">
            <TrackVisit kind="thinklab" id={id} />
            {children}
        </div>
    )
}
