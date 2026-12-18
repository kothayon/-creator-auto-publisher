CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their profile" ON public.profiles FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners insert their profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners update their profile" ON public.profiles FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  drive_parent_folder_id text NOT NULL DEFAULT '1C8A3QCVSblSK_Bj4KTGNkmF83avIcGIL',
  poll_interval_minutes integer NOT NULL DEFAULT 60 CHECK (poll_interval_minutes BETWEEN 5 AND 1440),
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  daily_cap integer NOT NULL DEFAULT 10 CHECK (daily_cap BETWEEN 1 AND 100),
  youtube_daily_cap integer NOT NULL DEFAULT 5 CHECK (youtube_daily_cap BETWEEN 1 AND 100),
  instagram_daily_cap integer NOT NULL DEFAULT 5 CHECK (instagram_daily_cap BETWEEN 1 AND 100),
  title_template text NOT NULL DEFAULT '{{file_name}}',
  caption_template text NOT NULL DEFAULT '{{file_name}}',
  youtube_tags text[] NOT NULL DEFAULT '{}',
  youtube_privacy text NOT NULL DEFAULT 'private' CHECK (youtube_privacy IN ('private','unlisted','public')),
  youtube_enabled boolean NOT NULL DEFAULT false,
  instagram_enabled boolean NOT NULL DEFAULT false,
  automation_paused boolean NOT NULL DEFAULT true,
  emergency_stop boolean NOT NULL DEFAULT false,
  last_polled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.settings TO authenticated;
GRANT ALL ON public.settings TO service_role;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their settings" ON public.settings FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners insert their settings" ON public.settings FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners update their settings" ON public.settings FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX settings_user_id_idx ON public.settings (user_id);

CREATE TABLE public.connected_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  provider text NOT NULL CHECK (provider IN ('drive','youtube','instagram')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','connected','error','disconnected')),
  external_account_id text,
  external_account_name text,
  scopes text[] NOT NULL DEFAULT '{}',
  token_expires_at timestamptz,
  last_refreshed_at timestamptz,
  last_error text,
  connected_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider)
);
GRANT SELECT ON public.connected_accounts TO authenticated;
GRANT ALL ON public.connected_accounts TO service_role;
ALTER TABLE public.connected_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read connection status" ON public.connected_accounts FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX connected_accounts_user_id_idx ON public.connected_accounts (user_id, provider);

CREATE TABLE public.provider_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connected_account_id uuid NOT NULL UNIQUE REFERENCES public.connected_accounts(id) ON DELETE CASCADE,
  access_token_ciphertext text NOT NULL,
  refresh_token_ciphertext text,
  encryption_iv text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.provider_tokens FROM anon, authenticated;
GRANT ALL ON public.provider_tokens TO service_role;
ALTER TABLE public.provider_tokens ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.source_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  drive_folder_id text NOT NULL,
  parent_drive_folder_id text,
  name text NOT NULL,
  path text NOT NULL,
  is_root boolean NOT NULL DEFAULT false,
  last_listed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, drive_folder_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.source_folders TO authenticated;
GRANT ALL ON public.source_folders TO service_role;
ALTER TABLE public.source_folders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage source folders" ON public.source_folders FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX source_folders_user_id_idx ON public.source_folders (user_id, created_at DESC);
CREATE INDEX source_folders_parent_idx ON public.source_folders (parent_drive_folder_id);

CREATE TABLE public.videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  source_folder_id uuid REFERENCES public.source_folders(id) ON DELETE SET NULL,
  drive_file_id text NOT NULL,
  name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint,
  md5_checksum text,
  drive_modified_time timestamptz,
  thumbnail_url text,
  detected_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, drive_file_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.videos TO authenticated;
GRANT ALL ON public.videos TO service_role;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage videos" ON public.videos FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX videos_user_id_idx ON public.videos (user_id, detected_at DESC);
CREATE INDEX videos_source_folder_idx ON public.videos (source_folder_id);

CREATE TABLE public.publication_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('youtube','instagram')),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','processing','published','failed','paused','cancelled')),
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 4 CHECK (max_attempts BETWEEN 1 AND 8),
  next_retry_at timestamptz,
  scheduled_for timestamptz,
  manual_retry boolean NOT NULL DEFAULT false,
  last_error text,
  workflow_run_id text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (video_id, platform)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.publication_jobs TO authenticated;
GRANT ALL ON public.publication_jobs TO service_role;
ALTER TABLE public.publication_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage publication jobs" ON public.publication_jobs FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX publication_jobs_user_id_idx ON public.publication_jobs (user_id, created_at DESC);
CREATE INDEX publication_jobs_video_idx ON public.publication_jobs (video_id);
CREATE INDEX publication_jobs_status_idx ON public.publication_jobs (user_id, status, next_retry_at);

CREATE TABLE public.publication_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  job_id uuid NOT NULL REFERENCES public.publication_jobs(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('youtube','instagram')),
  attempt_number integer NOT NULL,
  status text NOT NULL CHECK (status IN ('published','failed')),
  remote_post_id text,
  remote_url text,
  error_code text,
  error_message text,
  provider_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (job_id, attempt_number)
);
GRANT SELECT, INSERT ON public.publication_results TO authenticated;
GRANT ALL ON public.publication_results TO service_role;
ALTER TABLE public.publication_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read publication results" ON public.publication_results FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners insert publication results" ON public.publication_results FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE UNIQUE INDEX publication_results_one_success_per_job ON public.publication_results (job_id) WHERE status = 'published';
CREATE INDEX publication_results_user_id_idx ON public.publication_results (user_id, created_at DESC);

CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  video_id uuid REFERENCES public.videos(id) ON DELETE SET NULL,
  job_id uuid REFERENCES public.publication_jobs(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  severity text NOT NULL DEFAULT 'info' CHECK (severity IN ('info','success','warning','error')),
  message text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.activity_logs TO authenticated;
GRANT ALL ON public.activity_logs TO service_role;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read activity" ON public.activity_logs FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners insert activity" ON public.activity_logs FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX activity_logs_user_id_idx ON public.activity_logs (user_id, created_at DESC);
CREATE INDEX activity_logs_video_idx ON public.activity_logs (video_id);
CREATE INDEX activity_logs_job_idx ON public.activity_logs (job_id);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER settings_updated_at BEFORE UPDATE ON public.settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER connected_accounts_updated_at BEFORE UPDATE ON public.connected_accounts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER provider_tokens_updated_at BEFORE UPDATE ON public.provider_tokens FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER source_folders_updated_at BEFORE UPDATE ON public.source_folders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER videos_updated_at BEFORE UPDATE ON public.videos FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER publication_jobs_updated_at BEFORE UPDATE ON public.publication_jobs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name, avatar_url)
  VALUES (NEW.id, NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''), NULLIF(NEW.raw_user_meta_data ->> 'avatar_url', ''))
  ON CONFLICT (user_id) DO NOTHING;
  INSERT INTO public.settings (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE POLICY "Owners read their staged videos" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'reel-staging' AND (storage.foldername(name))[1] = (select auth.uid())::text);