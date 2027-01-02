import { ToolTag } from "@/components/kit";
import { ROLE_META, isTeamRole } from "@/features/stagebook/lib/team-permissions";

/** Selo do cargo na equipe (Técnico, Mentor, Competidor, Colaborador). */
export function RoleBadge({ role, size = "sm" }: { role: string; size?: "xs" | "sm" }) {
  const meta = isTeamRole(role) ? ROLE_META[role] : null;
  return (
    <ToolTag tone={meta?.tone ?? "paper"} className={size === "xs" ? "h-4 px-1 text-[10px]" : undefined}>
      {meta?.label ?? role}
    </ToolTag>
  );
}
