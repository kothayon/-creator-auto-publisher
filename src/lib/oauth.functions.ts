import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Provider } from "./app-types";

interface OAuthStartResult {
  ok: boolean;
  message: string;
  authorizationUrl: string | null;
}

const providerSchema = z.object({ provider: z.enum(["drive", "youtube", "instagram"]) });

export const beginProviderOAuth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => providerSchema.parse(data))
  .handler(async ({ data, context }): Promise<OAuthStartResult> => {
    const origin = new URL(getRequest().url).origin;
    const stateSecret = process.env["OAUTH_STATE_SECRET"];
    if (!stateSecret) return { ok: false, message: "OAuth state protection is not configured.", authorizationUrl: null };
    const { createOAuthState } = await import("./crypto.server");
    const state = await createOAuthState(context.userId, data.provider, stateSecret);

    if (data.provider === "instagram") {
      const clientId = process.env["META_APP_ID"];
      const clientSecret = process.env["META_APP_SECRET"];
      if (!clientId || !clientSecret) return { ok: false, message: "Add META_APP_ID and META_APP_SECRET in Project Settings → Secrets, then retry.", authorizationUrl: null };
      const version = process.env["META_GRAPH_VERSION"] ?? "v23.0";
      const url = new URL(`https://www.facebook.com/${version}/dialog/oauth`);
      url.searchParams.set("client_id", clientId);
      url.searchParams.set("redirect_uri", `${origin}/api/public/oauth/meta/callback`);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("scope", ["instagram_basic", "instagram_content_publish", "pages_show_list", "pages_read_engagement"].join(","));
      url.searchParams.set("state", state);
      return { ok: true, message: "Opening Meta authorization", authorizationUrl: url.toString() };
    }

    const clientId = process.env["GOOGLE_OAUTH_CLIENT_ID"];
    const clientSecret = process.env["GOOGLE_OAUTH_CLIENT_SECRET"];
    if (!clientId || !clientSecret) return { ok: false, message: "Add GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET in Project Settings → Secrets, then retry.", authorizationUrl: null };
    const scope = data.provider === "drive" ? "https://www.googleapis.com/auth/drive.readonly" : "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly";
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", `${origin}/api/public/oauth/google/callback`);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent");
    url.searchParams.set("include_granted_scopes", "true");
    url.searchParams.set("scope", scope);
    url.searchParams.set("state", state);
    return { ok: true, message: "Opening Google authorization", authorizationUrl: url.toString() };
  });

export const disconnectProvider = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => providerSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const account = await supabaseAdmin.from("connected_accounts").select("id").eq("user_id", context.userId).eq("provider", data.provider).maybeSingle();
    if (account.error) return { ok: false, message: "The connection could not be changed." };
    if (account.data) {
      await supabaseAdmin.from("provider_tokens").delete().eq("connected_account_id", account.data.id);
      await supabaseAdmin.from("connected_accounts").update({ status: "disconnected", external_account_id: null, external_account_name: null, connected_at: null, token_expires_at: null, last_error: null }).eq("id", account.data.id).eq("user_id", context.userId);
    }
    await context.supabase.from("activity_logs").insert({ user_id: context.userId, event_type: "connection.disconnected", severity: "warning", message: `${data.provider} connection removed` });
    return { ok: true, message: "Connection removed. Existing publication history was kept." };
  });