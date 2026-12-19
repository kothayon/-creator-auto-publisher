alter table public.settings add column if not exists youtube_auto_reply_enabled boolean not null default false;
alter table public.settings add column if not exists youtube_auto_reply_text text not null default 'ধন্যবাদ! আপনার মতামতের জন্য কৃতজ্ঞ।';

create table if not exists public.video_seo (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 video_id uuid not null references public.videos(id) on delete cascade,
 title text not null,
 description text not null default '',
 tags text[] not null default '{}',
 generated_at timestamptz not null default now(),
 applied_at timestamptz,
 unique(video_id)
);
alter table public.video_seo enable row level security;
create policy "Owners manage their SEO metadata" on public.video_seo for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
grant select,insert,update,delete on public.video_seo to authenticated;
grant all on public.video_seo to service_role;

create table if not exists public.video_performance (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 video_id uuid not null references public.videos(id) on delete cascade,
 youtube_video_id text not null,
 report_date date not null,
 views bigint not null default 0,
 likes bigint not null default 0,
 comments bigint not null default 0,
 estimated_minutes_watched numeric not null default 0,
 average_view_duration_seconds numeric not null default 0,
 synced_at timestamptz not null default now(),
 unique(user_id,youtube_video_id,report_date)
);
alter table public.video_performance enable row level security;
create policy "Owners read their video performance" on public.video_performance for select to authenticated using (user_id=(select auth.uid()));
grant select on public.video_performance to authenticated;
grant all on public.video_performance to service_role;

create table if not exists public.youtube_comment_replies (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 youtube_comment_id text not null,
 youtube_video_id text not null,
 comment_text text not null default '',
 reply_text text not null,
 status text not null default 'sent' check(status in ('sent','failed','skipped')),
 error_message text,
 created_at timestamptz not null default now(),
 unique(user_id,youtube_comment_id)
);
alter table public.youtube_comment_replies enable row level security;
create policy "Owners read their YouTube replies" on public.youtube_comment_replies for select to authenticated using (user_id=(select auth.uid()));
grant select on public.youtube_comment_replies to authenticated;
grant all on public.youtube_comment_replies to service_role;