import { cn } from "@/lib/utils";
import type { JobStatus } from "@/lib/app-types";

const styles: Record<string, string> = {
  connected: "bg-success text-success-foreground",
  published: "bg-success text-success-foreground",
  queued: "bg-info text-info-foreground",
  processing: "bg-secondary text-secondary-foreground",
  pending: "bg-muted text-muted-foreground",
  paused: "bg-warning text-warning-foreground",
  failed: "bg-destructive/10 text-destructive",
  error: "bg-destructive/10 text-destructive",
  disconnected: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
};

export function StatusPill({ status, className }: { status: JobStatus | string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold capitalize", styles[status] ?? styles["pending"], className)}>
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {status}
    </span>
  );
}