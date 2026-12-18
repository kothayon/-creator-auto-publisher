import type { DashboardSnapshot } from "./app-types";

export const demoSnapshot: DashboardSnapshot = {
  settings: {
    drive_parent_folder_id: "1C8A3QCVSblSK_Bj4KTGNkmF83avIcGIL",
    poll_interval_minutes: 30,
    timezone: "Asia/Kolkata",
    daily_cap: 10,
    youtube_daily_cap: 5,
    instagram_daily_cap: 5,
    title_template: "{{file_name}}",
    caption_template: "{{file_name}}\n\nCreated with care. #shorts #reels",
    youtube_tags: ["shorts", "creator"],
    youtube_privacy: "private",
    youtube_enabled: true,
    instagram_enabled: true,
    automation_paused: false,
    emergency_stop: false,
    last_polled_at: "2026-12-18T11:40:00.000Z",
  },
  accounts: [
    { id: "demo-drive", provider: "drive", status: "connected", external_account_id: "demo", external_account_name: "Demo Drive", scopes: ["drive.readonly"], connected_at: "2026-12-18T09:00:00.000Z", last_error: null },
    { id: "demo-youtube", provider: "youtube", status: "connected", external_account_id: "demo", external_account_name: "Demo Creator Studio", scopes: ["youtube.upload"], connected_at: "2026-12-18T09:04:00.000Z", last_error: null },
    { id: "demo-instagram", provider: "instagram", status: "pending", external_account_id: null, external_account_name: null, scopes: [], connected_at: null, last_error: null },
  ],
  videos: [
    { id: "demo-v1", drive_file_id: "demo-drive-v1", name: "Three lighting tricks for creators.mp4", mime_type: "video/mp4", size_bytes: 24800000, detected_at: "2026-12-18T11:32:00.000Z", folder_name: "Demo / Tutorials" },
    { id: "demo-v2", drive_file_id: "demo-drive-v2", name: "My desk setup reset.mp4", mime_type: "video/mp4", size_bytes: 18300000, detected_at: "2026-12-18T10:18:00.000Z", folder_name: "Demo / Behind the scenes" },
    { id: "demo-v3", drive_file_id: "demo-drive-v3", name: "One take productivity challenge.mp4", mime_type: "video/mp4", size_bytes: 32100000, detected_at: "2026-12-18T09:54:00.000Z", folder_name: "Demo / Tutorials" },
    { id: "demo-v4", drive_file_id: "demo-drive-v4", name: "Sunday editing session.mp4", mime_type: "video/mp4", size_bytes: 21500000, detected_at: "2026-12-17T16:20:00.000Z", folder_name: "Demo / Behind the scenes" },
  ],
  jobs: [
    { id: "demo-j1", video_id: "demo-v1", video_name: "Three lighting tricks for creators.mp4", platform: "youtube", status: "published", attempts: 1, max_attempts: 4, last_error: null, created_at: "2026-12-18T11:35:00.000Z", remote_post_id: "demo-yt-1", remote_url: null },
    { id: "demo-j2", video_id: "demo-v1", video_name: "Three lighting tricks for creators.mp4", platform: "instagram", status: "queued", attempts: 0, max_attempts: 4, last_error: null, created_at: "2026-12-18T11:35:00.000Z", remote_post_id: null, remote_url: null },
    { id: "demo-j3", video_id: "demo-v2", video_name: "My desk setup reset.mp4", platform: "youtube", status: "processing", attempts: 1, max_attempts: 4, last_error: null, created_at: "2026-12-18T10:20:00.000Z", remote_post_id: null, remote_url: null },
    { id: "demo-j4", video_id: "demo-v3", video_name: "One take productivity challenge.mp4", platform: "instagram", status: "failed", attempts: 4, max_attempts: 4, last_error: "Demo provider timeout — no real request was made.", created_at: "2026-12-18T10:01:00.000Z", remote_post_id: null, remote_url: null },
    { id: "demo-j5", video_id: "demo-v4", video_name: "Sunday editing session.mp4", platform: "youtube", status: "published", attempts: 1, max_attempts: 4, last_error: null, created_at: "2026-12-17T16:24:00.000Z", remote_post_id: "demo-yt-2", remote_url: null },
  ],
  activity: [
    { id: "demo-a1", event_type: "publish.completed", severity: "success", message: "Demo: YouTube publication recorded", created_at: "2026-12-18T11:36:00.000Z" },
    { id: "demo-a2", event_type: "drive.scan.completed", severity: "info", message: "Demo: 2 sample videos detected", created_at: "2026-12-18T11:32:00.000Z" },
    { id: "demo-a3", event_type: "publish.failed", severity: "error", message: "Demo: Instagram request timed out", created_at: "2026-12-18T10:04:00.000Z" },
    { id: "demo-a4", event_type: "job.queued", severity: "info", message: "Demo: Instagram job added to queue", created_at: "2026-12-18T09:56:00.000Z" },
  ],
  counts: { videos: 12, queued: 3, youtubePublished: 7, instagramPublished: 5, failures: 1 },
};