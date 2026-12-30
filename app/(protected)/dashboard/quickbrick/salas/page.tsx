import Link from "next/link";
import { toolButton } from "@/components/kit";
import { unavailable } from "@/features/account/components/UnavailableArea";
import { listRoomTeams } from "@/features/quickbrick/room/actions";
import RoomList from "@/features/quickbrick/room/components/RoomList";

export const metadata = { title: "Salas da equipe · RoboStage" };

export default async function RoomsPage() {
  const blocked = await unavailable("quickbrick");
  if (blocked) return blocked;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-black tracking-tight">Salas da equipe</h1>
        <p className="max-w-prose text-base-content/75">Um robô, um programa e uma arena para a equipe montar junto, cada pessoa no próprio aparelho. Uma pessoa edita cada parte por vez, e as outras acompanham.</p>
        <Link href="/dashboard/quickbrick" className={toolButton({ size: "sm", className: "self-start" })}>
          Voltar aos cadernos
        </Link>
      </header>
      <RoomList teams={await listRoomTeams()} />
    </div>
  );
}
