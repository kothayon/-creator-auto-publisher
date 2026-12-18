import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { ActivityDTO, ConnectedAccountDTO, DashboardSnapshot, PublicationJobDTO, SettingsDTO, VideoDTO } from "./app-types";

type OwnerClient = SupabaseClient<Database>;

function fail(message: string, error: { message: string } | null) {
  if (error) throw new Error(`${message}: ${error.message}`);
}

export async function loadDashboardSnapshot(supabase: OwnerClient, userId: string): Promise<DashboardSnapshot> {
  const setup = await supabase.from("settings").upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
  fail("Could not initialize settings", setup.error);
  const settingsResult = await supabase.from("settings").select("*").eq("user_id", userId).single();
  fail("Could not load settings", settingsResult.error);

  const [accountsResult, videosResult, foldersResult, jobsResult, resultsResult, activityResult, videoCount, queuedCount, youtubeCount, instagramCount, failureCount] = await Promise.all([
    supabase.from("connected_accounts").select("id,provider,status,external_account_id,external_account_name,scopes,connected_at,last_error").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("videos").select("id,drive_file_id,name,mime_type,size_bytes,detected_at,source_folder_id").eq("user_id", userId).order("detected_at", { ascending: false }).limit(100),
    supabase.from("source_folders").select("id,name,path").eq("user_id", userId),
    supabase.from("publication_jobs").select("id,video_id,platform,status,attempts,max_attempts,last_error,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
    supabase.from("publication_results").select("job_id,remote_post_id,remote_url,status,created_at").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("activity_logs").select("id,event_type,severity,message,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
    supabase.from("videos").select("id", { count: "exact", head: true }).eq("user_id", userId),
    supabase.from("publication_jobs").select("id", { count: "exact", head: true }).eq("user_id", userId).in("status", ["queued", "processing"]),
    supabase.from("publication_jobs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("platform", "youtube").eq("status", "published"),
    supabase.from("publication_jobs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("platform", "instagram").eq("status", "published"),
    supabase.from("publication_jobs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "failed"),
  ]);

  for (const [message, result] of [
    ["Could not load connections", accountsResult],
    ["Could not load videos", videosResult],
    ["Could not load folders", foldersResult],
    ["Could not load jobs", jobsResult],
    ["Could not load results", resultsResult],
    ["Could not load activity", activityResult],
  ] as const) fail(message, result.error);

  const folderNames = new Map((foldersResult.data ?? []).map((folder) => [folder.id, folder.path || folder.name]));
  const videos: VideoDTO[] = (videosResult.data ?? []).map((video) => ({
    id: video.id,
    drive_file_id: video.drive_file_id,
    name: video.name,
    mime_type: video.mime_type,
    size_bytes: video.size_bytes,
    detected_at: video.detected_at,
    folder_name: video.source_folder_id ? folderNames.get(video.source_folder_id) ?? null : null,
  }));
  const videoNames = new Map(videos.map((video) => [video.id, video.name]));
  const remoteResults = new Map<string, { remote_post_id: string | null; remote_url: string | null }>();
  for (const result of resultsResult.data ?? []) {
    if (result.status === "published" && !remoteResults.has(result.job_id)) remoteResults.set(result.job_id, result);
  }
  const jobs: PublicationJobDTO[] = (jobsResult.data ?? []).map((job) => ({
    id: job.id,
    video_id: job.video_id,
    video_name: videoNames.get(job.video_id) ?? "Video no longer in library",
    platform: job.platform as PublicationJobDTO["platform"],
    status: job.status,
    attempts: job.attempts,
    max_attempts: job.max_attempts,
    last_error: job.last_error,
    created_at: job.created_at,
    remote_post_id: remoteResults.get(job.id)?.remote_post_id ?? null,
    remote_url: remoteResults.get(job.id)?.remote_url ?? null,
  }));

  const row = settingsResult.data;
  if (!row) throw new Error("Could not load settings");
  const settings: SettingsDTO = {
    drive_parent_folder_id: row.drive_parent_folder_id,
    poll_interval_minutes: row.poll_interval_minutes,
    timezone: row.timezone,
    daily_cap: row.daily_cap,
    youtube_daily_cap: row.youtube_daily_cap,
    instagram_daily_cap: row.instagram_daily_cap,
    title_template: row.title_template,
    caption_template: row.caption_template,
    youtube_tags: row.youtube_tags,
    youtube_privacy: row.youtube_privacy as SettingsDTO["youtube_privacy"],
    youtube_enabled: row.youtube_enabled,
    instagram_enabled: row.instagram_enabled,
    automation_paused: row.automation_paused,
    emergency_stop: row.emergency_stop,
    last_polled_at: row.last_polled_at,
  };

  return {
    settings,
    accounts: (accountsResult.data ?? []) as ConnectedAccountDTO[],
    videos,
    jobs,
    activity: (activityResult.data ?? []) as ActivityDTO[],
    counts: {
      videos: videoCount.count ?? 0,
      queued: queuedCount.count ?? 0,
      youtubePublished: youtubeCount.count ?? 0,
      instagramPublished: instagramCount.count ?? 0,
      failures: failureCount.count ?? 0,
    },
  };
}