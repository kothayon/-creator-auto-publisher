import type { Provider } from "./app-types";

interface GoogleTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
}

interface MetaTokenResponse {
  access_token?: string;
  expires_in?: number;
}

function redirect(origin: string, params: Record<string, string>) {
  const target = new URL("/setup", origin);
  for (const [key, value] of Object.entries(params)) target.searchParams.set(key, value);
  return new Response(null, { status: 302, headers: { Location: target.toString(), "Cache-Control": "no-store" } });
}

async function storeTokens(userId: string, provider: Provider, details: { externalId: string | null; externalName: string | null; scopes: string[]; accessToken: string; refreshToken: string | null; expiresIn: number | null }) {
  const encryptionSecret = process.env["TOKEN_ENCRYPTION_KEY"];
  if (!encryptionSecret) throw new Error("Token encryption is not configured");
  const { encryptToken } = await import("./crypto.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const account = await supabaseAdmin.from("connected_accounts").upsert({
    user_id: userId,
    provider,
    status: "connected",
    external_account_id: details.externalId,
    external_account_name: details.externalName,
    scopes: details.scopes,
    connected_at: new Date().toISOString(),
    token_expires_at: details.expiresIn ? new Date(Date.now() + details.expiresIn * 1000).toISOString() : null,
    last_error: null,
  }, { onConflict: "user_id,provider" }).select("id").single();
  if (account.error || !account.data) throw new Error("Could not save the connected account");
  const tokens = await supabaseAdmin.from("provider_tokens").upsert({
    connected_account_id: account.data.id,
    access_token_ciphertext: await encryptToken(details.accessToken, encryptionSecret),
    refresh_token_ciphertext: details.refreshToken ? await encryptToken(details.refreshToken, encryptionSecret) : null,
    encryption_iv: "aes-gcm-v1-envelope",
  }, { onConflict: "connected_account_id" });
  if (tokens.error) throw new Error("Could not securely store provider authorization");
  await supabaseAdmin.from("activity_logs").insert({ user_id: userId, event_type: "connection.connected", severity: "success", message: `${provider} OAuth connected; live API verification is still separate` });
}

export async function handleGoogleCallback(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const stateSecret = process.env["OAUTH_STATE_SECRET"];
  if (!code || !state || !stateSecret) return redirect(url.origin, { oauth_error: "invalid_callback" });
  const providerParam = url.searchParams.get("provider");
  const { verifyOAuthState } = await import("./crypto.server");
  let verifiedProvider: Provider = providerParam === "youtube" ? "youtube" : "drive";
  let stateData = await verifyOAuthState(state, verifiedProvider, stateSecret);
  if (!stateData && verifiedProvider === "drive") {
    verifiedProvider = "youtube";
    stateData = await verifyOAuthState(state, verifiedProvider, stateSecret);
  }
  if (!stateData) return redirect(url.origin, { oauth_error: "invalid_state" });

  const clientId = process.env["GOOGLE_OAUTH_CLIENT_ID"];
  const clientSecret = process.env["GOOGLE_OAUTH_CLIENT_SECRET"];
  if (!clientId || !clientSecret) return redirect(url.origin, { oauth_error: "credentials_missing" });
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: `${url.origin}/api/public/oauth/google/callback`,
    grant_type: "authorization_code",
  }) });
  if (!tokenResponse.ok) {
    console.error(`Google token exchange failed with status ${tokenResponse.status}`);
    return redirect(url.origin, { oauth_error: "token_exchange_failed" });
  }
  const tokens = await tokenResponse.json() as GoogleTokenResponse;
  if (!tokens.access_token) return redirect(url.origin, { oauth_error: "token_missing" });

  let externalId: string | null = null;
  let externalName: string | null = null;
  if (verifiedProvider === "drive") {
    const about = await fetch("https://www.googleapis.com/drive/v3/about?fields=user", { headers: { Authorization: `Bearer ${tokens.access_token}` } });
    if (about.ok) {
      const body = await about.json() as { user?: { emailAddress?: string; displayName?: string } };
      externalId = body.user?.emailAddress ?? null;
      externalName = body.user?.displayName ?? body.user?.emailAddress ?? "Google Drive";
    }
  } else {
    const channels = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { Authorization: `Bearer ${tokens.access_token}` } });
    if (channels.ok) {
      const body = await channels.json() as { items?: Array<{ id: string; snippet?: { title?: string } }> };
      externalId = body.items?.[0]?.id ?? null;
      externalName = body.items?.[0]?.snippet?.title ?? "YouTube channel";
    }
  }
  const existing = await (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("connected_accounts").select("id").eq("user_id", stateData.userId).eq("provider", verifiedProvider).maybeSingle();
  let refreshToken = tokens.refresh_token ?? null;
  if (!refreshToken && existing.data) {
    const previous = await (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("provider_tokens").select("refresh_token_ciphertext").eq("connected_account_id", existing.data.id).single();
    if (previous.data?.refresh_token_ciphertext && process.env["TOKEN_ENCRYPTION_KEY"]) {
      const { decryptToken } = await import("./crypto.server");
      refreshToken = await decryptToken(previous.data.refresh_token_ciphertext, process.env["TOKEN_ENCRYPTION_KEY"]);
    }
  }
  await storeTokens(stateData.userId, verifiedProvider, { externalId, externalName, scopes: tokens.scope?.split(" ") ?? [], accessToken: tokens.access_token, refreshToken, expiresIn: tokens.expires_in ?? null });
  return redirect(url.origin, { connected: verifiedProvider });
}

export async function handleMetaCallback(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const stateSecret = process.env["OAUTH_STATE_SECRET"];
  if (!code || !state || !stateSecret) return redirect(url.origin, { oauth_error: "invalid_callback" });
  const { verifyOAuthState } = await import("./crypto.server");
  const stateData = await verifyOAuthState(state, "instagram", stateSecret);
  if (!stateData) return redirect(url.origin, { oauth_error: "invalid_state" });
  const clientId = process.env["META_APP_ID"];
  const clientSecret = process.env["META_APP_SECRET"];
  if (!clientId || !clientSecret) return redirect(url.origin, { oauth_error: "credentials_missing" });
  const version = process.env["META_GRAPH_VERSION"] ?? "v23.0";
  const exchange = new URL(`https://graph.facebook.com/${version}/oauth/access_token`);
  exchange.searchParams.set("client_id", clientId);
  exchange.searchParams.set("client_secret", clientSecret);
  exchange.searchParams.set("redirect_uri", `${url.origin}/api/public/oauth/meta/callback`);
  exchange.searchParams.set("code", code);
  const shortResponse = await fetch(exchange);
  if (!shortResponse.ok) return redirect(url.origin, { oauth_error: "token_exchange_failed" });
  const shortToken = await shortResponse.json() as MetaTokenResponse;
  if (!shortToken.access_token) return redirect(url.origin, { oauth_error: "token_missing" });
  const longLived = new URL(`https://graph.facebook.com/${version}/oauth/access_token`);
  longLived.searchParams.set("grant_type", "fb_exchange_token");
  longLived.searchParams.set("client_id", clientId);
  longLived.searchParams.set("client_secret", clientSecret);
  longLived.searchParams.set("fb_exchange_token", shortToken.access_token);
  const longResponse = await fetch(longLived);
  if (!longResponse.ok) return redirect(url.origin, { oauth_error: "long_lived_token_failed" });
  const longToken = await longResponse.json() as MetaTokenResponse;
  if (!longToken.access_token) return redirect(url.origin, { oauth_error: "token_missing" });

  const pagesUrl = new URL(`https://graph.facebook.com/${version}/me/accounts`);
  pagesUrl.searchParams.set("fields", "id,name,instagram_business_account{id,username}");
  pagesUrl.searchParams.set("access_token", longToken.access_token);
  const pagesResponse = await fetch(pagesUrl);
  if (!pagesResponse.ok) return redirect(url.origin, { oauth_error: "pages_read_failed" });
  const pages = await pagesResponse.json() as { data?: Array<{ id: string; name: string; instagram_business_account?: { id: string; username?: string } }> };
  const page = pages.data?.find((item) => item.instagram_business_account);
  if (!page?.instagram_business_account) return redirect(url.origin, { oauth_error: "professional_account_not_found" });
  await storeTokens(stateData.userId, "instagram", { externalId: page.instagram_business_account.id, externalName: page.instagram_business_account.username ? `@${page.instagram_business_account.username}` : page.name, scopes: ["instagram_basic", "instagram_content_publish", "pages_show_list", "pages_read_engagement"], accessToken: longToken.access_token, refreshToken: null, expiresIn: longToken.expires_in ?? null });
  return redirect(url.origin, { connected: "instagram" });
}