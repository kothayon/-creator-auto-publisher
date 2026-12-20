import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const fromB64 = (value: string) => {
  const v = value.replaceAll("-", "+").replaceAll("_", "/");
  return Uint8Array.from(atob(v + "=".repeat((4 - v.length % 4) % 4)), c => c.charCodeAt(0));
};
async function decrypt(value: string, secret: string) {
  const [ivPart, cipherPart] = value.split(".");
  if (!ivPart || !cipherPart) throw new Error("Invalid encrypted token");
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  const key = await crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(ivPart) }, key, fromB64(cipherPart));
  return new TextDecoder().decode(plain);
}
async function encrypt(value: string, secret: string) {
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  const key = await crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(value));
  return b64(iv) + "." + b64(new Uint8Array(cipher));
}
const projectUrl = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(projectUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const encSecret = Deno.env.get("TOKEN_ENCRYPTION_KEY")!;
const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID")!;
const clientSecret = Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET")!;

async function getAccessToken(userId: string, provider: "drive" | "youtube") {
  const { data: account, error } = await admin.from("connected_accounts").select("id,token_expires_at").eq("user_id", userId).eq("provider", provider).eq("status", "connected").single();
  if (error || !account) throw new Error(provider + " account is not connected");
  const { data: stored } = await admin.from("provider_tokens").select("access_token_ciphertext,refresh_token_ciphertext").eq("connected_account_id", account.id).single();
  if (!stored) throw new Error(provider + " token is missing; reconnect the account");
  let access = await decrypt(stored.access_token_ciphertext, encSecret);
  if (account.token_expires_at && new Date(account.token_expires_at).getTime() < Date.now() + 90000) {
    if (!stored.refresh_token_ciphertext) throw new Error(provider + " refresh token is missing; reconnect with consent");
    const refresh = await decrypt(stored.refresh_token_ciphertext, encSecret);
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refresh, grant_type: "refresh_token" }),
    });
    const token = await response.json();
    if (!response.ok || !token.access_token) throw new Error("Google " + provider + " token refresh failed");
    access = token.access_token;
    await admin.from("provider_tokens").update({ access_token_ciphertext: await encrypt(access, encSecret) }).eq("connected_account_id", account.id);
    await admin.from("connected_accounts").update({ token_expires_at: new Date(Date.now() + Number(token.expires_in ?? 3600) * 1000).toISOString(), last_refreshed_at: new Date().toISOString() }).eq("id", account.id);
  }
  return access;
}
function fill(template: string, fileName: string) {
  const clean = fileName.replace(/\.[^.]+$/, "");
  return template.replaceAll("{{file_name}}", clean).replaceAll("{{original_file_name}}", fileName).trim();
}
function makeSeo(name: string) {
  const base = name.replace(/\.[^.]+$/, "").replace(/[._-]+/g, " ").replace(/\s+/g, " ").trim();
  const clean = base.replace(/\b(?:[a-f0-9]{12,}|\d{8,})\b/gi, "").replace(/\s+/g, " ").trim();
  const words = clean.split(/\s+/).filter((x) => x.length > 2);
  const readable = words.join(" ").slice(0, 82) || "New Short Video";
  const title = (readable + " #Shorts").slice(0, 100);
  const tags = [...new Set([...words.map((x) => x.toLowerCase().replace(/[^a-z0-9]/g, "")), "shorts", "youtube shorts", "short video"])].filter(Boolean).slice(0, 20);
  const description = [readable, "", "Watch the video and share your thoughts in the comments.", "Subscribe for more Shorts.", "", "#Shorts #YouTubeShorts"].join("\n").slice(0, 4900);
  return { title, description, tags };
}
async function publishYoutube(job: any) {
  const { data: video, error: videoError } = await admin.from("videos").select("id,drive_file_id,name,mime_type,size_bytes").eq("id", job.video_id).eq("user_id", job.user_id).single();
  if (videoError || !video) throw new Error("Source video record not found");
  const { data: settings } = await admin.from("settings").select("youtube_enabled,youtube_privacy,title_template,caption_template,youtube_tags,automation_paused,emergency_stop").eq("user_id", job.user_id).single();
  if (!settings?.youtube_enabled) throw new Error("YouTube publishing is disabled");
  if (settings.automation_paused || settings.emergency_stop) throw new Error("Automation is paused or emergency-stopped");
  if (!video.size_bytes || video.size_bytes <= 0) throw new Error("Drive file size is unavailable");
  const driveToken = await getAccessToken(job.user_id, "drive");
  const youtubeToken = await getAccessToken(job.user_id, "youtube");
  const media = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(video.drive_file_id) + "?alt=media", {
    headers: { Authorization: "Bearer " + driveToken },
  });
  if (!media.ok || !media.body) {
    const detail = await media.text().catch(() => "");
    throw new Error("Could not download source video from Drive (" + media.status + "): " + detail.slice(0, 300));
  }
  let { data: seo } = await admin.from("video_seo").select("title,description,tags").eq("video_id", video.id).eq("user_id", job.user_id).maybeSingle();
  if (!seo) {
    const generated = makeSeo(video.name);
    const { data: saved, error: seoError } = await admin.from("video_seo").upsert({
      user_id: job.user_id, video_id: video.id, ...generated, generated_at: new Date().toISOString()
    }, { onConflict: "video_id" }).select("title,description,tags").single();
    if (seoError) throw new Error("Could not save generated SEO: " + seoError.message);
    seo = saved;
  }
  const title = (seo?.title || fill(settings.title_template || "{{file_name}}", video.name)).slice(0, 100) || video.name.slice(0, 100);
  const description = (seo?.description || fill(settings.caption_template || "{{file_name}}", video.name)).slice(0, 5000);
  const metadata = {
    snippet: { title, description, tags: (seo?.tags ?? settings.youtube_tags ?? []).slice(0, 500), categoryId: "22" },
    status: { privacyStatus: settings.youtube_privacy || "private", selfDeclaredMadeForKids: false },
  };
  const start = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + youtubeToken,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": video.mime_type || "application/octet-stream",
      "X-Upload-Content-Length": String(video.size_bytes),
    },
    body: JSON.stringify(metadata),
  });
  if (!start.ok) throw new Error("YouTube upload session failed (" + start.status + "): " + (await start.text()).slice(0, 500));
  const uploadUrl = start.headers.get("Location");
  if (!uploadUrl) throw new Error("YouTube did not return a resumable upload URL");
  const uploaded = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": video.mime_type || "application/octet-stream", "Content-Length": String(video.size_bytes) },
    body: media.body,
  });
  const result = await uploaded.json().catch(() => ({}));
  if (!uploaded.ok || !result.id) throw new Error("YouTube video upload failed (" + uploaded.status + "): " + JSON.stringify(result).slice(0, 700));
  return { id: result.id as string, url: "https://www.youtube.com/watch?v=" + result.id, title };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false, message: "POST required" }, 405);
  const expected = Deno.env.get("PUBLISH_WORKER_SECRET");
  const supplied = req.headers.get("x-publish-worker-secret");
  if (!expected || !supplied || supplied !== expected) return json({ ok: false, message: "Worker authentication failed" }, 401);
  if (!encSecret || !clientId || !clientSecret) return json({ ok: false, message: "Required Google or encryption secrets are missing" }, 500);

  const now = new Date().toISOString();
  const { data: jobs, error } = await admin.from("publication_jobs")
    .select("id,user_id,video_id,platform,attempts,max_attempts")
    .eq("status", "queued")
    .or("scheduled_for.is.null,scheduled_for.lte." + now)
    .or("next_retry_at.is.null,next_retry_at.lte." + now)
    .order("created_at", { ascending: true }).limit(3);
  if (error) return json({ ok: false, message: "Could not load publication queue: " + error.message }, 500);
  let published = 0, failed = 0, skipped = 0;
  const outcomes: Array<{ jobId: string; status: string; message: string }> = [];
  for (const candidate of jobs ?? []) {
    const { data: job } = await admin.from("publication_jobs").update({
      status: "processing", started_at: new Date().toISOString(), attempts: Number(candidate.attempts ?? 0) + 1, last_error: null,
    }).eq("id", candidate.id).eq("status", "queued").select("id,user_id,video_id,platform,attempts,max_attempts").maybeSingle();
    if (!job) { skipped++; continue; }
    try {
      if (job.platform !== "youtube") throw new Error("Instagram Reels worker is not implemented yet");
      const { data: prior } = await admin.from("publication_results").select("remote_post_id,remote_url").eq("job_id", job.id).eq("status", "published").maybeSingle();
      if (prior?.remote_post_id) {
        await admin.from("publication_jobs").update({ status: "published", completed_at: new Date().toISOString() }).eq("id", job.id);
        published++; outcomes.push({ jobId: job.id, status: "published", message: "Already published; duplicate upload prevented" }); continue;
      }
      const result = await publishYoutube(job);
      await admin.from("publication_results").insert({
        user_id: job.user_id, job_id: job.id, platform: "youtube", attempt_number: job.attempts,
        status: "published", remote_post_id: result.id, remote_url: result.url,
        provider_metadata: { title: result.title }, published_at: new Date().toISOString(),
      });
      await admin.from("publication_jobs").update({ status: "published", completed_at: new Date().toISOString(), last_error: null }).eq("id", job.id);
      await admin.from("activity_logs").insert({ user_id: job.user_id, video_id: job.video_id, job_id: job.id, event_type: "publication.youtube.published", severity: "success", message: "Published to YouTube: " + result.title, metadata: { url: result.url } });
      published++; outcomes.push({ jobId: job.id, status: "published", message: result.url });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unknown publishing error";
      const exhausted = Number(job.attempts) >= Number(job.max_attempts);
      const delayMinutes = Math.min(360, 5 * Math.pow(2, Math.max(0, Number(job.attempts) - 1)));
      await admin.from("publication_jobs").update({
        status: exhausted ? "failed" : "queued",
        next_retry_at: exhausted ? null : new Date(Date.now() + delayMinutes * 60000).toISOString(),
        last_error: message.slice(0, 1500), completed_at: exhausted ? new Date().toISOString() : null,
      }).eq("id", job.id);
      await admin.from("publication_results").insert({
        user_id: job.user_id, job_id: job.id, platform: job.platform, attempt_number: job.attempts,
        status: "failed", error_message: message.slice(0, 1500),
      });
      await admin.from("activity_logs").insert({ user_id: job.user_id, video_id: job.video_id, job_id: job.id, event_type: "publication.failed", severity: "error", message: message.slice(0, 1000) });
      failed++; outcomes.push({ jobId: job.id, status: exhausted ? "failed" : "retry_scheduled", message });
    }
  }
  return json({ ok: true, checked: jobs?.length ?? 0, published, failed, skipped, outcomes });
});
