import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-publish-worker-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, message: "POST required" }, 405);

  const expected = Deno.env.get("PUBLISH_WORKER_SECRET");
  const supplied = req.headers.get("x-publish-worker-secret");
  if (!expected || !supplied || supplied !== expected) {
    return json({ ok: false, message: "Unauthorized" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return json({ ok: false, message: "Server configuration missing" }, 500);

  const admin = createClient(supabaseUrl, serviceKey);
  const { data: rows, error } = await admin
    .from("settings")
    .select("user_id,youtube_auto_reply_enabled")
    .eq("automation_paused", false)
    .eq("emergency_stop", false)
    .limit(500);

  if (error) return json({ ok: false, message: "Could not load automation settings" }, 500);

  const results = [];
  for (const row of rows ?? []) {
    try {
      const response = await fetch(supabaseUrl + "/functions/v1/drive-scan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-publish-worker-secret": expected,
        },
        body: JSON.stringify({ user_id: row.user_id }),
      });
      const data = await response.json().catch(() => ({}));
      results.push({ ok: response.ok && data.ok === true, status: response.status });
      if (row.youtube_auto_reply_enabled) {
        const replyResponse = await fetch(supabaseUrl + "/functions/v1/youtube-tools", { method: "POST", headers: { "Content-Type": "application/json", "x-publish-worker-secret": expected }, body: JSON.stringify({ action: "reply_comments", user_id: row.user_id }) });
        const replyData = await replyResponse.json().catch(() => ({}));
        results.push({ ok: replyResponse.ok && replyData.ok === true, status: replyResponse.status, task: "youtube_auto_reply" });
      }
    } catch {
      results.push({ ok: false, status: 0 });
    }
  }

  return json({
    ok: true,
    usersProcessed: results.length,
    successfulScans: results.filter((r) => r.ok).length,
    failedScans: results.filter((r) => !r.ok).length,
  });
});
