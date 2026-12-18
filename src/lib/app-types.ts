export type Provider = "drive" | "youtube" | "instagram";
export type Platform = "youtube" | "instagram";
export type JobStatus = "queued" | "processing" | "published" | "failed" | "paused" | "cancelled";

export interface SettingsDTO {
  drive_parent_folder_id: string;
  poll_interval_minutes: number;
  timezone: string;
  daily_cap: number;
  youtube_daily_cap: number;
  instagram_daily_cap: number;
  title_template: string;
  caption_template: string;
  youtube_tags: string[];
  youtube_privacy: "private" | "unlisted" | "public";
  youtube_enabled: boolean;
  instagram_enabled: boolean;
  automation_paused: boolean;
  emergency_stop: boolean;
  last_polled_at: string | null;
}

export interface ConnectedAccountDTO {
  id: string;
  provider: Provider;
  status: "pending" | "connected" | "error" | "disconnected";
  external_account_id: string | null;
  external_account_name: string | null;
  scopes: string[];
  connected_at: string | null;
  last_error: string | null;
}

export interface VideoDTO {
  id: string;
  drive_file_id: string;
  name: string;
  mime_type: string;
  size_bytes: number | null;
  detected_at: string;
  folder_name: string | null;
}

export interface PublicationJobDTO {
  id: string;
  video_id: string;
  video_name: string;
  platform: Platform;
  status: JobStatus;
  attempts: number;
  max_attempts: number;
  last_error: string | null;
  created_at: string;
  remote_post_id: string | null;
  remote_url: string | null;
}

export interface ActivityDTO {
  id: string;
  event_type: string;
  severity: "info" | "success" | "warning" | "error";
  message: string;
  created_at: string;
}

export interface DashboardSnapshot {
  settings: SettingsDTO;
  accounts: ConnectedAccountDTO[];
  videos: VideoDTO[];
  jobs: PublicationJobDTO[];
  activity: ActivityDTO[];
  counts: {
    videos: number;
    queued: number;
    youtubePublished: number;
    instagramPublished: number;
    failures: number;
  };
}

export interface ActionResult {
  ok: boolean;
  message: string;
}