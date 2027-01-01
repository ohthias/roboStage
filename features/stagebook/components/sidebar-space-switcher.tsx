"use client";

import { useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronsUpDown, LayoutGrid, Loader2, Plus, User } from "lucide-react";
import { switchStagebookScope } from "@/features/stagebook/actions/teams";
import { useToast } from "@/components/providers/ToastContext";
import { roleLabel } from "@/features/stagebook/lib/team-permissions";
import { TeamAvatar } from "@/features/stagebook/team/components/team-avatar";
import { toolButton } from "@/components/kit";
import { ShellMenu } from "@/features/stagebook/shell/components/shell-menu";

type TeamOption = { id: string; name: string; role: string; imageUrl: string | null };

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/**
 * Para onde ir depois de trocar de espaço. Uma página de item (um teste, uma
 * página do StageBook...) pertence ao espaço anterior e não abriria no novo,
 * então voltamos para a lista da ferramenta. Na área de equipes, abrimos a
 * equipe escolhida.
 */
export function pathAfterSwitch(pathname: string, teamId: string | null): string | null {
  if (pathname.startsWith("/dashboard/team")) {
    return teamId ? `/dashboard/team/${teamId}` : "/dashboard/team?view=all";
  }
  const match = pathname.match(new RegExp(`^(/dashboard/[a-z-]+)/(${UUID}|trash)(/|$)`, "i"));
  return match ? match[1] : null;
}

/**
 * Troca de espaço (pessoal ↔ equipes) no topo da barra lateral. Com a barra
 * recolhida vira só o ladrilho do espaço, e a lista abre ao lado.
 */
export function SidebarSpaceSwitcher({
  teams,
  activeTeamId,
  canCreateTeam,
  userName,
}: {
  teams: TeamOption[];
  activeTeamId: string | null;
  canCreateTeam: boolean;
  userName: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { addToast } = useToast();
  const [isPending, startTransition] = useTransition();

  const active = teams.find((t) => t.id === activeTeamId) ?? null;

  function switchTo(teamId: string | null) {
    if (teamId === (active?.id ?? null)) return;
    startTransition(async () => {
      try {
        await switchStagebookScope(teamId);
        const next = pathAfterSwitch(pathname, teamId);
        if (next) router.push(next);
        router.refresh();
        addToast(
          teamId ? `Agora em ${teams.find((t) => t.id === teamId)?.name ?? "equipe"}.` : "Agora no espaço pessoal.",
          "success",
        );
      } catch (error) {
        addToast(error instanceof Error ? error.message : "Não foi possível trocar de espaço.", "error");
      }
    });
  }

  const tile = (team: TeamOption | null, size: "xs" | "sm" = "sm") =>
    team ? (
      <TeamAvatar name={team.name} size={size} imageUrl={team.imageUrl} />
    ) : (
      <span
        className={`inline-flex shrink-0 items-center justify-center bg-base-content text-base-100 ${
          size === "xs" ? "size-7 rounded-md" : "size-9 rounded-lg"
        }`}
        aria-hidden="true"
      >
        <User size={size === "xs" ? 13 : 16} />
      </span>
    );

  const row = (team: TeamOption | null, close: () => void) => {
    const selected = (team?.id ?? null) === (active?.id ?? null);
    return (
      <li key={team?.id ?? "personal"}>
        <button
          type="button"
          onClick={() => {
            close();
            switchTo(team?.id ?? null);
          }}
          aria-current={selected || undefined}
          className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left ${selected ? "bg-base-200" : ""}`}
        >
          {tile(team, "xs")}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{team ? team.name : "Espaço pessoal"}</span>
            <span className="block truncate text-[11px] text-base-content/50">
              {team ? roleLabel(team.role) : (userName ?? "Só você")}
            </span>
          </span>
          {selected && <Check size={14} className="shrink-0 text-primary" />}
        </button>
      </li>
    );
  };

  return (
    <ShellMenu
      label={`Espaço atual: ${active ? active.name : "Espaço pessoal"}. Trocar de espaço`}
      tip={active ? active.name : "Espaço pessoal"}
      className="dropdown-bottom w-full lg:is-drawer-close:dropdown-right lg:is-drawer-close:dropdown-start"
      triggerClassName="group flex h-11 w-full items-center gap-2.5 rounded-lg px-1.5 text-left transition-colors hover:bg-base-300/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:is-drawer-close:justify-center lg:is-drawer-close:px-0"
      panelClassName="mt-1.5 w-full min-w-60 rounded-xl border border-base-300 bg-base-100 p-2 shadow-xl lg:is-drawer-close:ml-2 lg:is-drawer-close:mt-0 lg:is-drawer-close:w-64"
      trigger={
        <>
          <span className="relative">
            {tile(active)}
            {isPending && (
              <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-base-100/70">
                <Loader2 size={14} className="animate-spin" />
              </span>
            )}
          </span>
          <span className="min-w-0 flex-1 lg:is-drawer-close:hidden">
            <span className="block truncate text-sm font-semibold leading-tight">
              {active ? active.name : "Espaço pessoal"}
            </span>
            <span className="block truncate text-[11px] leading-tight text-base-content/45">
              {active ? roleLabel(active.role) : "Só você"}
            </span>
          </span>
          <ChevronsUpDown size={14} className="shrink-0 text-base-content/35 lg:is-drawer-close:hidden" />
        </>
      }
    >
      {(close) => (
        <>
          <p className="px-2 pb-1 pt-0.5 font-mono text-[10px] tracking-[0.18em] text-base-content/40">
            / TROCAR DE ESPAÇO
          </p>
          <ul className="flex max-h-72 flex-col gap-0.5 overflow-y-auto">
            {row(null, close)}
            {teams.length > 0 && <li className="my-1 border-t border-base-300" aria-hidden="true" />}
            {teams.map((t) => row(t, close))}
          </ul>
          <div className="mt-1 flex gap-1 border-t border-base-300 pt-1.5">
            <Link
              href={active ? `/dashboard/team/${active.id}` : "/dashboard/team?view=all"}
              onClick={close}
              className={toolButton({ variant: "ghost", size: "xs", className: "flex-1 justify-start gap-1.5" })}
            >
              <LayoutGrid size={12} /> {active ? "Abrir equipe" : "Equipes"}
            </Link>
            {canCreateTeam && (
              <Link
                href="/dashboard/team?view=all"
                onClick={close}
                className={toolButton({ variant: "ghost", size: "xs", className: "gap-1" })}
              >
                <Plus size={12} /> Nova equipe
              </Link>
            )}
          </div>
        </>
      )}
    </ShellMenu>
  );
}
