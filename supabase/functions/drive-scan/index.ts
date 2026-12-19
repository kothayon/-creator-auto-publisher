import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-publish-worker-secret","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
const b64=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
const fromB64=(value:string)=>{const v=value.replaceAll("-","+").replaceAll("_","/");return Uint8Array.from(atob(v+"=".repeat((4-v.length%4)%4)),c=>c.charCodeAt(0))};
async function decrypt(value:string,secret:string){const [ivPart,cipherPart]=value.split(".");if(!ivPart||!cipherPart)throw new Error("Invalid token envelope");const raw=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret));const key=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:fromB64(ivPart)},key,fromB64(cipherPart));return new TextDecoder().decode(plain)}
async function encrypt(value:string,secret:string){const raw=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret));const key=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt"]);const iv=crypto.getRandomValues(new Uint8Array(12));const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(value));return b64(iv)+"."+b64(new Uint8Array(cipher))}
const url=Deno.env.get("SUPABASE_URL")!,admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
async function driveGet(path:string,token:string,params:Record<string,string>={}){const u=new URL("https://www.googleapis.com/drive/v3/"+path);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);const r=await fetch(u,{headers:{Authorization:"Bearer "+token}});const body=await r.json();if(!r.ok)throw new Error(body.error?.message??"Google Drive request failed");return body}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 const workerSecret=Deno.env.get("PUBLISH_WORKER_SECRET");
 const suppliedSecret=req.headers.get("x-publish-worker-secret");
 let userId:string;
 if(workerSecret&&suppliedSecret&&suppliedSecret===workerSecret){
  let payload:{user_id?:string}={};try{payload=await req.json()}catch{}
  if(!payload.user_id)return json({ok:false,message:"user_id required for scheduled scan"},400);
  userId=payload.user_id;
 }else{
  const authHeader=req.headers.get("Authorization");if(!authHeader?.startsWith("Bearer "))return json({ok:false,message:"Login required"},401);
  const userClient=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:authHeader}}});
  const {data:auth,error:authError}=await userClient.auth.getUser();if(authError||!auth.user)return json({ok:false,message:"Login required"},401);
  userId=auth.user.id;
 }
 const {data:settings,error:settingsError}=await admin.from("settings").select("*").eq("user_id",userId).single();
 if(settingsError||!settings)return json({ok:false,message:"Publishing settings not found."},400);
 if(settings.emergency_stop||settings.automation_paused)return json({ok:false,message:"Automation is paused. Resume it before scanning."});
 const {data:account}=await admin.from("connected_accounts").select("id,token_expires_at").eq("user_id",userId).eq("provider","drive").eq("status","connected").single();
 if(!account)return json({ok:false,message:"Connect Google Drive first."});
 const {data:stored}=await admin.from("provider_tokens").select("access_token_ciphertext,refresh_token_ciphertext").eq("connected_account_id",account.id).single();
 if(!stored)return json({ok:false,message:"Google Drive token is missing. Reconnect Drive."});
 const encryptionSecret=Deno.env.get("TOKEN_ENCRYPTION_KEY"),clientId=Deno.env.get("GOOGLE_OAUTH_CLIENT_ID"),clientSecret=Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET");
 if(!encryptionSecret||!clientId||!clientSecret)return json({ok:false,message:"Google OAuth and token encryption secrets are not configured."},500);
 let accessToken:string;
 try{accessToken=await decrypt(stored.access_token_ciphertext,encryptionSecret)}catch{return json({ok:false,message:"Drive token could not be decrypted. Reconnect Drive."},500)}
 if(account.token_expires_at&&new Date(account.token_expires_at).getTime()<Date.now()+60000){
  if(!stored.refresh_token_ciphertext)return json({ok:false,message:"Drive refresh token is missing. Reconnect Drive with consent."},401);
  const refresh=await decrypt(stored.refresh_token_ciphertext,encryptionSecret);
  const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refresh,grant_type:"refresh_token"})});
  const t=await r.json();if(!r.ok||!t.access_token)return json({ok:false,message:"Google token refresh failed. Reconnect Drive."},401);
  accessToken=t.access_token;
  await admin.from("provider_tokens").update({access_token_ciphertext:await encrypt(accessToken,encryptionSecret)}).eq("connected_account_id",account.id);
  await admin.from("connected_accounts").update({token_expires_at:new Date(Date.now()+Number(t.expires_in??3600)*1000).toISOString(),last_refreshed_at:new Date().toISOString()}).eq("id",account.id);
 }
 const folders=new Map<string,{id:string,name:string,path:string,parent:string|null}>();
 const files:Array<{id:string,name:string,mimeType:string,size?:string,md5Checksum?:string,modifiedTime?:string,parents?:string[]}>= [];
 const queue=[{id:settings.drive_parent_folder_id,name:"Root",path:"",parent:null as string|null,depth:0}];
 try{
  while(queue.length){const folder=queue.shift()!;if(folder.depth>4)continue;
   folders.set(folder.id,{id:folder.id,name:folder.name,path:folder.path,parent:folder.parent});
   let pageToken:string|undefined;
   do{const result=await driveGet("files",accessToken,{q:"'"+folder.id+"' in parents and trashed = false",fields:"nextPageToken,files(id,name,mimeType,size,md5Checksum,modifiedTime,parents)",pageSize:"1000",...(pageToken?{pageToken}:{})});
    for(const file of result.files??[]){if(file.mimeType==="application/vnd.google-apps.folder"){queue.push({id:file.id,name:file.name,path:folder.path?folder.path+"/"+file.name:file.name,parent:folder.id,depth:folder.depth+1})}else if(file.mimeType?.startsWith("video/"))files.push(file)}
    pageToken=result.nextPageToken;
   }while(pageToken);
  }
 }catch(e){return json({ok:false,message:"Drive scan failed: "+(e instanceof Error?e.message:"unknown error")},502)}
 for(const folder of folders.values()){
  await admin.from("source_folders").upsert({user_id:userId,drive_folder_id:folder.id,parent_drive_folder_id:folder.parent,name:folder.name,path:folder.path||folder.name,is_root:folder.parent===null,last_listed_at:new Date().toISOString()},{onConflict:"user_id,drive_folder_id"});
 }
 const folderRows=await admin.from("source_folders").select("id,drive_folder_id,name").eq("user_id",userId);
 const folderMap=new Map((folderRows.data??[]).map(f=>[f.drive_folder_id,f]));
 let newVideos=0;
 for(const file of files){
  const folderId=file.parents?.[0],folder=folderId?folderMap.get(folderId):null;
  const {data:existing}=await admin.from("videos").select("id").eq("user_id",userId).eq("drive_file_id",file.id).maybeSingle();
  const {data:video,error}=await admin.from("videos").upsert({user_id:userId,source_folder_id:folder?.id??null,drive_file_id:file.id,name:file.name,mime_type:file.mimeType,size_bytes:file.size?Number(file.size):null,md5_checksum:file.md5Checksum??null,drive_modified_time:file.modifiedTime??null},{onConflict:"user_id,drive_file_id"}).select("id").single();
  if(error||!video)continue;
  if(!existing)newVideos++;
 }
 const enabledPlatforms=[...(settings.youtube_enabled?["youtube"]:[]),...(settings.instagram_enabled?["instagram"]:[])];
 const {data:videoRows}=await admin.from("videos").select("id,name,detected_at").eq("user_id",userId).order("detected_at",{ascending:true}).limit(2000);
 const {data:existingJobs}=await admin.from("publication_jobs").select("video_id,platform").eq("user_id",userId);
 const alreadyQueued=new Set((existingJobs??[]).map(j=>j.video_id+":"+j.platform));
 const timezone=settings.timezone||"Asia/Kolkata";
 const dayKey=(date:Date)=>new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
 const today=dayKey(new Date());
 const {data:todayJobs}=await admin.from("publication_jobs").select("video_id,created_at").eq("user_id",userId).gte("created_at",new Date(Date.now()-36*60*60*1000).toISOString());
 const videosAlreadyScheduledToday=new Set((todayJobs??[]).filter(j=>dayKey(new Date(j.created_at))===today).map(j=>j.video_id));
 const dailyCap=Math.max(0,Number(settings.daily_cap??3));
 const remaining=Math.max(0,dailyCap-videosAlreadyScheduledToday.size);
 const candidates=(videoRows??[]).filter(v=>enabledPlatforms.some(platform=>!alreadyQueued.has(v.id+":"+platform))).slice(0,remaining);
 let jobsAdded=0;
 for(const [videoIndex,video] of candidates.entries())for(const platform of enabledPlatforms){
  if(alreadyQueued.has(video.id+":"+platform))continue;
  const {error}=await admin.from("publication_jobs").insert({user_id:userId,video_id:video.id,platform,status:"queued",scheduled_for:new Date(Date.now()+videoIndex*60*60*1000).toISOString()});
  if(!error){jobsAdded++;alreadyQueued.add(video.id+":"+platform);}
 }
 await admin.from("settings").update({last_polled_at:new Date().toISOString()}).eq("user_id",userId);
 await admin.from("activity_logs").insert({user_id:userId,event_type:"drive.scan_completed",severity:"success",message:"Drive scan found "+files.length+" video files; "+newVideos+" new videos and "+jobsAdded+" publication jobs queued."});
 return json({ok:true,message:"Drive scan complete: "+files.length+" video files found, "+newVideos+" new, "+jobsAdded+" jobs queued.",filesFound:files.length,newVideos,jobsAdded});
});