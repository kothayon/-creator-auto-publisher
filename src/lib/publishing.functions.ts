import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ActionResult } from "./app-types";

export const scanDriveNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ActionResult> => {
    const { scanDriveForUser } = await import("./drive.server");
    return scanDriveForUser(context.userId);
  });

export const retryPublication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ jobId: z.string().uuid(), confirmation: z.literal("RETRY") }).parse(data))
  .handler(async ({ data, context }): Promise<ActionResult> => {
    const found = await context.supabase.from("publication_jobs").select("id,status,attempts,max_attempts,video_id").eq("id", data.jobId).eq("user_id", context.userId).single();
    if (found.error || !found.data) return { ok: false, message: "This publication job was not found." };
    if (found.data.status === "published") return { ok: false, message: "This video is already published on the platform. Retry is blocked." };
    if (!["failed", "paused", "cancelled"].includes(found.data.status)) return { ok: false, message: "Only failed, paused, or cancelled jobs can be retried." };
    const updated = await context.supabase.from("publication_jobs").update({
      status: "queued",
      manual_retry: true,
      last_error: null,
      next_retry_at: null,
      max_attempts: found.data.attempts + 4,
    }).eq("id", data.jobId).eq("user_id", context.userId);
    if (updated.error) return { ok: false, message: "The retry could not be queued." };
    await context.supabase.from("activity_logs").insert({ user_id: context.userId, video_id: found.data.video_id, job_id: data.jobId, event_type: "job.manual_retry", severity: "warning", message: "Owner explicitly requested a platform retry" });
    try {
      const { startRun } = await import("@lovable.dev/workflows-sdk");
      const { publicationWorkflow } = await import("./workflows/publication");
      const run = await startRun(publicationWorkflow, { jobId: data.jobId }, { idempotencyKey: `publication:${data.jobId}:${found.data.attempts}` });
      await context.supabase.from("publication_jobs").update({ workflow_run_id: run.runId }).eq("id", data.jobId).eq("user_id", context.userId);
      return { ok: true, message: "Retry queued. The job will re-check its remote result before publishing." };
    } catch {
      return { ok: false, message: "Retry was saved, but its run could not start. Publish the app or try the preview again." };
    }
  });