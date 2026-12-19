import { cn } from "@/components/stage";
import { STATUS_META, type StoryStatus } from "../lib/story-rules";

const statusTone: Record<StoryStatus, string> = {
  draft: "border-base-300 bg-base-200 text-base-content",
  pending: "border-info/40 bg-info/10 text-info",
  in_review: "border-warning/50 bg-warning/15 text-[color-mix(in_oklab,var(--color-warning)_55%,var(--color-base-content))]",
  approved: "border-secondary/40 bg-secondary/10 text-secondary",
  published: "border-success/40 bg-success/10 text-success",
  rejected: "border-primary/40 bg-primary/10 text-primary",
};

export function StatusPill({ status, className }: { status: StoryStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold", statusTone[status], className)}>
      {STATUS_META[status].label}
    </span>
  );
}
