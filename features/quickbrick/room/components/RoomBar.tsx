"use client";

import Link from "next/link";
import { Eye, LogOut, Pencil, Users } from "lucide-react";
import { ToolButton } from "@robostage/stageui/tool/Tool";
import { toolButton } from "@/components/kit";
import type { Room } from "../hooks/useRoom";
import { PART_LABEL, type RoomPart } from "../lib/room";

/** Quem está em cada parte da sala, com o botão de sentar e o de liberar. */
export default function RoomBar({ room, parts, other }: { room: Room; parts: RoomPart[]; other: { href: string; label: string } }) {
  const { state } = room;
  return (
    <section aria-label="Sala da equipe" className="flex flex-col gap-2 rounded-lg border border-base-300 bg-base-100 px-3 py-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Users className="size-4" aria-hidden />
          {state?.name ?? "Sala da equipe"}
        </span>
        {parts.map((p) => {
          const seat = state?.seats[p];
          return (
            <span key={p} className="flex items-center gap-2 text-sm">
              <span role="status">
                <b>{PART_LABEL[p]}: </b>
                {seat ? (seat.mine ? "com você" : `com ${seat.name}`) : "livre"}
              </span>
              {seat?.mine ? (
                <ToolButton size="xs" icon={<LogOut />} disabled={room.busy === p} onClick={() => void room.release(p)}>
                  Liberar
                </ToolButton>
              ) : (
                state?.canEdit &&
                !seat && (
                  <ToolButton size="xs" variant="primary" icon={<Pencil />} disabled={room.busy === p} onClick={() => void room.claim(p)}>
                    Editar
                  </ToolButton>
                )
              )}
            </span>
          );
        })}
        <span className="flex-1" />
        <Link href={other.href} className={toolButton({ size: "xs" })}>
          {other.label}
        </Link>
        <Link href="/dashboard/quickbrick/salas" className={toolButton({ size: "xs", variant: "ghost" })}>
          Salas
        </Link>
      </div>
      {room.error ? (
        <p role="alert" className="text-xs text-error">
          {room.error}
        </p>
      ) : (
        parts.every((p) => !room.mine(p)) && (
          <p className="flex items-center gap-1.5 text-xs text-base-content/70">
            <Eye className="size-3.5" aria-hidden />
            Você está acompanhando. O que a equipe muda aparece aqui em alguns segundos.
          </p>
        )
      )}
    </section>
  );
}
