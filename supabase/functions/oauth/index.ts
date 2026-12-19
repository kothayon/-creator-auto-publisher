import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"GET, POST, OPTIONS"};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
const b64=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
const fromB64=(value:string)=>{const v=value.replaceAll("-","+").replaceAll("_","/");return Uint8Array.from(atob(v+"=".repeat((4-v.length%4)%4)),c=>c.charCodeAt(0))};
async function digest(value:string){return b64(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))))}
async function encrypt(value:string,secret:string){const raw=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret));const key=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt"]);const iv=crypto.getRandomValues(new Uint8Array(12));const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(value));return b64(iv)+"."+b64(new Uint8Array(encrypted))}
const projectUrl=Deno.env.get("SUPABASE_URL")!;
const admin=createClient(projectUrl,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 const callbackUrl=projectUrl+"/functions/v1/oauth";
 if(req.method==="POST"){
  const authHeader=req.headers.get("Authorization");
  if(!authHeader?.startsWith("Bearer "))return json({ok:false,message:"Login required"},401);
  const userClient=createClient(projectUrl,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:authHeader}}});
  const {data:auth,error}=await userClient.auth.getUser();
  if(error||!auth.user)return json({ok:false,message:"Login required"},401);
  let body:{provider?:string};try{body=await req.json()}catch{return json({ok:false,message:"Invalid request"},400)}
  const provider=body.provider;
  if(provider!=="drive"&&provider!=="youtube")return json({ok:false,message:"Only Google Drive and YouTube OAuth are currently supported"},400);
  const clientId=Deno.env.get("GOOGLE_OAUTH_CLIENT_ID");
  if(!clientId||!Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET"))return json({ok:false,message:"Google OAuth credentials are not configured in Supabase Function Secrets."});
  const state=crypto.randomUUID()+"."+crypto.randomUUID();
  const {error:saveError}=await admin.from("oauth_states").insert({state_hash:await digest(state),user_id:auth.user.id,provider,expires_at:new Date(Date.now()+10*60*1000).toISOString()});
  if(saveError)return json({ok:false,message:"Could not create secure OAuth state"},500);
  const url=new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id",clientId);url.searchParams.set("redirect_uri",callbackUrl);url.searchParams.set("response_type","code");
  url.searchParams.set("access_type","offline");url.searchParams.set("prompt","consent");url.searchParams.set("include_granted_scopes","true");
  url.searchParams.set("scope",provider==="drive"?"https://www.googleapis.com/auth/drive.readonly":"https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/youtube.force-ssl https://www.googleapis.com/auth/yt-analytics.readonly");
  url.searchParams.set("state",state);
  return json({ok:true,authorizationUrl:url.toString()});
 }
 if(req.method==="GET"){
  const url=new URL(req.url),code=url.searchParams.get("code"),state=url.searchParams.get("state"),oauthError=url.searchParams.get("error");
  if(oauthError)return json({ok:false,message:"Google authorization was cancelled or denied."},400);
  if(!code||!state)return json({ok:false,message:"Missing OAuth code or state."},400);
  const stateHash=await digest(state);
  const {data:stateRow,error:stateError}=await admin.from("oauth_states").select("user_id,provider,expires_at").eq("state_hash",stateHash).single();
  if(stateError||!stateRow||new Date(stateRow.expires_at).getTime()<Date.now())return json({ok:false,message:"OAuth state expired or already used."},400);
  await admin.from("oauth_states").delete().eq("state_hash",stateHash);
  const clientId=Deno.env.get("GOOGLE_OAUTH_CLIENT_ID"),clientSecret=Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET"),encryptionSecret=Deno.env.get("TOKEN_ENCRYPTION_KEY");
  if(!clientId||!clientSecret||!encryptionSecret)return json({ok:false,message:"OAuth client or token encryption secrets are missing in Supabase."},500);
  const tokenRes=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code,client_id:clientId,client_secret:clientSecret,redirect_uri:callbackUrl,grant_type:"authorization_code"})});
  const token=await tokenRes.json();
  if(!tokenRes.ok||!token.access_token)return json({ok:false,message:"Google token exchange failed. Check the exact redirect URI in Google Cloud."},400);
  let externalId:string|null=null,externalName:string|null=null;
  if(stateRow.provider==="drive"){
   const res=await fetch("https://www.googleapis.com/drive/v3/about?fields=user",{headers:{Authorization:"Bearer "+token.access_token}});
   if(res.ok){const d=await res.json();externalId=d.user?.emailAddress??null;externalName=d.user?.displayName??externalId}
  }else{
   const res=await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",{headers:{Authorization:"Bearer "+token.access_token}});
   if(res.ok){const d=await res.json();externalId=d.items?.[0]?.id??null;externalName=d.items?.[0]?.snippet?.title??null}
  }
  const provider=stateRow.provider;
  const {data:account,error:accountError}=await admin.from("connected_accounts").upsert({user_id:stateRow.user_id,provider,status:"connected",external_account_id:externalId,external_account_name:externalName,scopes:token.scope?.split(" ")??[],connected_at:new Date().toISOString(),token_expires_at:token.expires_in?new Date(Date.now()+token.expires_in*1000).toISOString():null,last_error:null},{onConflict:"user_id,provider"}).select("id").single();
  if(accountError||!account)return json({ok:false,message:"Could not save provider account."},500);
  const accessCipher=await encrypt(token.access_token,encryptionSecret);
  const {data:previous}=await admin.from("provider_tokens").select("refresh_token_ciphertext").eq("connected_account_id",account.id).maybeSingle();
  const refreshCipher=token.refresh_token?await encrypt(token.refresh_token,encryptionSecret):previous?.refresh_token_ciphertext??null;
  const {error:tokenError}=await admin.from("provider_tokens").upsert({connected_account_id:account.id,access_token_ciphertext:accessCipher,refresh_token_ciphertext:refreshCipher,encryption_iv:"aes-gcm-v1-envelope"},{onConflict:"connected_account_id"});
  if(tokenError)return json({ok:false,message:"Connected, but secure token storage failed."},500);
  await admin.from("activity_logs").insert({user_id:stateRow.user_id,event_type:"connection.connected",severity:"success",message:provider+" OAuth connected"});
  return Response.redirect(projectUrl+"/functions/v1/app?connected="+encodeURIComponent(provider),302);
 }
 return json({ok:false,message:"Method not allowed"},405);
});