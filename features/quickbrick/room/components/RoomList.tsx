"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Bot, Gamepad2, Plus, Trash2 } from "lucide-react";
import { IconButton, ToolButton, ToolEmpty, ToolInput, useToolConfirm } from "@robostage/stageui";
import { useToast } from "@/components/providers/ToastContext";
import { toolButton } from "@/components/kit";
import { createRoom, deleteRoom, type RoomTeam } from "../actions";
import { MAX_ROOMS } from "../lib/room";

export default function RoomList({ teams }: { teams: RoomTeam[] }) {
  const { confirm, dialog } = useToolConfirm();
  const { addToast } = useToast();
  const router = useRouter();
  const [busy, start] = useTransition();
  if (!teams.length) return <ToolEmpty title="Você ainda não está em uma equipe" description="As salas são de uma equipe. Crie a sua ou peça um convite ao técnico." />;
  return (
    <div className="flex flex-col gap-8">
      {dialog}
      {teams.map((t) => (
        <section key={t.id} aria-labelledby={`equipe-${t.id}`}>
          <h2 id={`equipe-${t.id}`} className="mb-2 text-lg font-bold">
            {t.name}
          </h2>
          {t.rooms.length ? (
            <ul className="divide-y divide-base-300 rounded-lg border border-base-300 bg-base-100">
              {t.rooms.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5">
                  <span className="min-w-40 flex-1">
                    <span className="block font-semibold">{r.name}</span>
                    <span className="block text-xs text-base-content/65">{`Mudou em ${new Date(r.updatedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}`}</span>
                  </span>
                  <Link className={toolButton({ size: "sm", variant: "primary" })} href={`/obr/quickbrick/criador-de-robos?sala=${r.id}`}>
                    <Bot /> Montar o robô
                  </Link>
                  <Link className={toolButton({ size: "sm" })} href={`/obr/simulador?sala=${r.id}`}>
                    <Gamepad2 /> Programar e simular
                  </Link>
                  {r.canDelete && (
                    <IconButton
                      label={`Excluir a sala ${r.name}`}
                      icon={<Trash2 />}
                      disabled={busy}
                      onClick={async () => {
                        const ok = await confirm({ title: `Excluir “${r.name}”?`, message: "O robô, o programa e a arena da sala saem para todos. Quem quiser guardar deve duplicar o robô antes.", confirmLabel: "Excluir" });
                        if (!ok) return;
                        start(async () => {
                          const done = await deleteRoom(r.id);
                          if (!done.ok) addToast(done.error, "error");
                          router.refresh();
                        });
                      }}
                    />
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-base-content/70">Nenhuma sala ainda.</p>
          )}
          {t.canCreate && t.rooms.length < MAX_ROOMS && <NewRoom team={t.id} />}
        </section>
      ))}
    </div>
  );
}

function NewRoom({ team }: { team: string }) {
  const [name, setName] = useState("");
  const [busy, start] = useTransition();
  const { addToast } = useToast();
  const router = useRouter();
  return (
    <form
      className="mt-3 flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await createRoom(team, name);
          if (!r.ok) return addToast(r.error, "error");
          setName("");
          router.refresh();
        });
      }}
    >
      <ToolInput className="w-64" aria-label="Nome da sala nova" placeholder="Robô da regional" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      <ToolButton type="submit" icon={<Plus />} disabled={busy || !name.trim()}>
        Criar sala
      </ToolButton>
    </form>
  );
}
