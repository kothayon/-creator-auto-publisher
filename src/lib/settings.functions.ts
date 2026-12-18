import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ActionResult } from "./app-types";

const settingsSchema = z.object({
  drive_parent_folder_id: z.string().trim().min(10).max(160).regex(/^[a-zA-Z0-9_-]+$/),
  poll_interval_minutes: z.number().int().min(5).max(1440),
  timezone: z.literal("Asia/Kolkata"),
  daily_cap: z.number().int().min(1).max(100),
  youtube_daily_cap: z.number().int().min(1).max(100),
  instagram_daily_cap: z.number().int().min(1).max(50),
  title_template: z.string().trim().min(1).max(100),
  caption_template: z.string().trim().max(2200),
  youtube_tags: z.array(z.string().trim().min(1).max(40)).max(20),
  youtube_privacy: z.enum(["private", "unlisted", "public"]),
});

export type SettingsInput = z.infer<typeof settingsSchema>;

export const saveSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => settingsSchema.parse(data))
  .handler(async ({ data, context }): Promise<ActionResult> => {
    const result = await context.supabase.from("settings").update(data).eq("user_id", context.userId);
    if (result.error) return { ok: false, message: "Settings could not be saved. Please try again." };
    await context.supabase.from("activity_logs").insert({ user_id: context.userId, event_type: "settings.updated", severity: "info", message: "Publishing settings updated" });
    return { ok: true, message: "Settings saved" };
  });

const controlSchema = z.object({ action: z.enum(["pause", "resume", "emergency_stop", "clear_emergency", "toggle_youtube", "toggle_instagram"]) });

export const controlAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => controlSchema.parse(data))
  .handler(async ({ data, context }): Promise<ActionResult> => {
    const current = await context.supabase.from("settings").select("*").eq("user_id", context.userId).single();
    if (current.error) return { ok: false, message: "Could not read the current automation state." };
    const updates: { automation_paused?: boolean; emergency_stop?: boolean; youtube_enabled?: boolean; instagram_enabled?: boolean } = {};
    let message = "Automation updated";
    if (data.action === "pause") { updates.automation_paused = true; message = "Automation paused"; }
    if (data.action === "resume") {
      if (current.data.emergency_stop) return { ok: false, message: "Clear the emergency stop before resuming." };
      updates.automation_paused = false;
      message = "Automation resumed";
    }
    if (data.action === "emergency_stop") {
      updates.automation_paused = true;
      updates.emergency_stop = true;
      message = "Emergency stop activated. Queued work is paused.";
    }
    if (data.action === "clear_emergency") {
      updates.emergency_stop = false;
      updates.automation_paused = true;
      message = "Emergency stop cleared. Automation remains paused.";
    }
    if (data.action === "toggle_youtube" || data.action === "toggle_instagram") {
      const provider = data.action === "toggle_youtube" ? "youtube" : "instagram";
      const enabled = provider === "youtube" ? !current.data.youtube_enabled : !current.data.instagram_enabled;
      if (enabled) {
        const account = await context.supabase.from("connected_accounts").select("status").eq("user_id", context.userId).eq("provider", provider).eq("status", "connected").maybeSingle();
        if (account.error || !account.data) return { ok: false, message: `Connect ${provider === "youtube" ? "YouTube" : "Instagram"} before enabling it.` };
      }
      updates[`${provider}_enabled`] = enabled;
      message = `${provider === "youtube" ? "YouTube" : "Instagram"} ${enabled ? "enabled" : "disabled"}`;
    }
    const saved = await context.supabase.from("settings").update(updates).eq("user_id", context.userId);
    if (saved.error) return { ok: false, message: "The automation state could not be changed." };
    if (data.action === "emergency_stop") await context.supabase.from("publication_jobs").update({ status: "paused" }).eq("user_id", context.userId).in("status", ["queued", "processing"]);
    await context.supabase.from("activity_logs").insert({ user_id: context.userId, event_type: `automation.${data.action}`, severity: data.action === "emergency_stop" ? "warning" : "info", message });
    return { ok: true, message };
  });