import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" },
});

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anon) return json({ error: "Supabase function is not configured" }, 500);
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return json({ error: "Sign in required" }, 401);
  const client = createClient(url, anon, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) return json({ error: "Invalid session" }, 401);
  const userId = userData.user.id;

  const settingsResult = await client.from("settings").select("*").eq("user_id", userId).maybeSingle();
  if (settingsResult.error) return json({ error: "Could not load settings" }, 500);
  if (!settingsResult.data) return json({ error: "Settings are not initialized" }, 409);

  const [accounts, videosResult, foldersResult, jobsResult, resultsResult, activityResult,
    videoCount, queuedCount, youtubeCount, instagramCount, failureCount, seoCount, performanceResult, reportsResult] = await Promise.all([
    client.from("connected_accounts").select("id,provider,status,external_account_id,external_account_name,scopes,connected_at,last_error").eq("user_id", userId).order("created_at", { ascending: false }),
    client.from("videos").select("id,drive_file_id,name,mime_type,size_bytes,detected_at,source_folder_id").eq("user_id", userId).order("detected_at", { ascending: false }).limit(100),
    client.from("source_folders").select("id,name,path").eq("user_id", userId),
    client.from("publication_jobs").select("id,video_id,platform,status,attempts,max_attempts,last_error,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
    client.from("publication_results").select("job_id,remote_post_id,remote_url,status,created_at").eq("user_id", userId).order("created_at", { ascending: false }),
    client.from("activity_logs").select("id,event_type,severity,message,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
    client.from("videos").select("id", { count: "exact", head: true }).eq("user_id", userId),
    client.from("publication_jobs").select("id", { count: "exact", head: true }).eq("user_id", userId).in("status", ["queued", "processing"]),
    client.from("publication_jobs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("platform", "youtube").eq("status", "published"),
    client.from("publication_jobs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("platform", "instagram").eq("status", "published"),
    client.from("publication_jobs").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "failed"),
    client.from("video_seo").select("video_id", { count: "exact", head: true }).eq("user_id", userId),
    client.from("video_performance").select("views,likes,comments,report_date").eq("user_id", userId).order("report_date", { ascending: false }).limit(500),
    client.from("daily_automation_reports").select("report_date,videos_published,videos_failed,videos_queued,total_views,total_likes,total_comments,seo_ready,comment_reply_scope,analytics_scope,best_upload_hour,summary").eq("user_id", userId).order("report_date", { ascending: false }).limit(7),
  ]);
  const results = [accounts, videosResult, foldersResult, jobsResult, resultsResult, activityResult];
  if (results.some((r) => r.error) || seoCount.error || performanceResult.error || reportsResult.error) return json({ error: "Could not load dashboard records" }, 500);
  const folders = new Map((foldersResult.data ?? []).map((f) => [f.id, f.path || f.name]));
  const videos = (videosResult.data ?? []).map((v) => ({
    id: v.id, drive_file_id: v.drive_file_id, name: v.name, mime_type: v.mime_type,
    size_bytes: v.size_bytes, detected_at: v.detected_at,
    folder_name: v.source_folder_id ? folders.get(v.source_folder_id) ?? null : null,
  }));
  const names = new Map(videos.map((v) => [v.id, v.name]));
  const remote = new Map();
  for (const r of resultsResult.data ?? []) if (r.status === "published" && !remote.has(r.job_id)) remote.set(r.job_id, r);
  const jobs = (jobsResult.data ?? []).map((j) => ({
    id: j.id, video_id: j.video_id, video_name: names.get(j.video_id) ?? "Video no longer in library",
    platform: j.platform, status: j.status, attempts: j.attempts, max_attempts: j.max_attempts,
    last_error: j.last_error, created_at: j.created_at,
    remote_post_id: remote.get(j.id)?.remote_post_id ?? null, remote_url: remote.get(j.id)?.remote_url ?? null,
  }));
  const s = settingsResult.data;
  const youtubeAccount = (accounts.data ?? []).find((a) => a.provider === "youtube");
  const scopes = youtubeAccount?.scopes ?? [];
  const performance = performanceResult.data ?? [];
  const performanceTotals = performance.reduce((a, r) => ({ views: a.views + Number(r.views ?? 0), likes: a.likes + Number(r.likes ?? 0), comments: a.comments + Number(r.comments ?? 0) }), { views: 0, likes: 0, comments: 0 });
  return json({
    settings: {
      drive_parent_folder_id: s.drive_parent_folder_id, poll_interval_minutes: s.poll_interval_minutes,
      timezone: s.timezone, daily_cap: s.daily_cap, youtube_daily_cap: s.youtube_daily_cap,
      instagram_daily_cap: s.instagram_daily_cap, title_template: s.title_template,
      caption_template: s.caption_template, youtube_tags: s.youtube_tags, youtube_privacy: s.youtube_privacy,
      youtube_enabled: s.youtube_enabled, instagram_enabled: s.instagram_enabled,
      automation_paused: s.automation_paused, emergency_stop: s.emergency_stop, last_polled_at: s.last_polled_at,
    },
    accounts: accounts.data ?? [], videos, jobs, activity: activityResult.data ?? [],
    reports: reportsResult.data ?? [],
    capabilities: { analytics: scopes.includes("https://www.googleapis.com/auth/yt-analytics.readonly"), commentReply: scopes.includes("https://www.googleapis.com/auth/youtube.force-ssl") },
    performance: performanceTotals,
    counts: { videos: videoCount.count ?? 0, queued: queuedCount.count ?? 0,
      youtubePublished: youtubeCount.count ?? 0, instagramPublished: instagramCount.count ?? 0,
      failures: failureCount.count ?? 0, seoReady: seoCount.count ?? 0 },
  });
});