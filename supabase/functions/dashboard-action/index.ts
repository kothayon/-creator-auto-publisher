import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
 if(req.method!=="POST") return json({ok:false,message:"Method not allowed"},405);
 const authHeader=req.headers.get("Authorization");
 if(!authHeader?.startsWith("Bearer ")) return json({ok:false,message:"Login required"},401);
 const url=Deno.env.get("SUPABASE_URL")!, anon=Deno.env.get("SUPABASE_ANON_KEY")!, service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const userClient=createClient(url,anon,{global:{headers:{Authorization:authHeader}}}), admin=createClient(url,service);
 const {data:auth,error:authError}=await userClient.auth.getUser();
 if(authError||!auth.user) return json({ok:false,message:"Login required"},401);
 const userId=auth.user.id;
 let body:{action?:string;data?:Record<string,unknown>}; try{body=await req.json()}catch{return json({ok:false,message:"Invalid request"},400)}
 if(body.action==="control"){
  const action=body.data?.action;
  const {data:current,error}=await admin.from("settings").select("*").eq("user_id",userId).single();
  if(error||!current) return json({ok:false,message:"Could not read settings"},400);
  const updates:Record<string,boolean>={}; let message="Automation updated";
  if(action==="pause"){updates.automation_paused=true;message="Automation paused"}
  else if(action==="resume"){if(current.emergency_stop)return json({ok:false,message:"Clear emergency stop before resuming"});updates.automation_paused=false;message="Automation resumed"}
  else if(action==="emergency_stop"){updates.automation_paused=true;updates.emergency_stop=true;await admin.from("publication_jobs").update({status:"paused"}).eq("user_id",userId).in("status",["queued","processing"]);message="Emergency stop activated"}
  else if(action==="clear_emergency"){updates.emergency_stop=false;updates.automation_paused=true;message="Emergency stop cleared; automation remains paused"}
  else if(action==="toggle_youtube"||action==="toggle_instagram"){const provider=action==="toggle_youtube"?"youtube":"instagram";const enabled=!current[provider+"_enabled"];if(enabled){const {data:account}=await admin.from("connected_accounts").select("id").eq("user_id",userId).eq("provider",provider).eq("status","connected").maybeSingle();if(!account)return json({ok:false,message:"Connect "+provider+" first"})}updates[provider+"_enabled"]=enabled;message=provider+(enabled?" enabled":" disabled")}
  else return json({ok:false,message:"Unknown control action"},400);
  const {error:saveError}=await admin.from("settings").update(updates).eq("user_id",userId);
  if(saveError)return json({ok:false,message:"Could not save automation state"},400);
  await admin.from("activity_logs").insert({user_id:userId,event_type:"automation."+action,severity:action==="emergency_stop"?"warning":"info",message});
  return json({ok:true,message});
 }
 if(body.action==="scan_drive"){
  const scan=await fetch(url+"/functions/v1/drive-scan",{method:"POST",headers:{"Authorization":authHeader,"apikey":anon,"Content-Type":"application/json"},body:"{}"});
  const result=await scan.json().catch(()=>({ok:false,message:"Drive scan returned an unreadable response."}));
  return json(result,scan.status);
 }
 if(body.action==="retry")return json({ok:false,message:"Publishing worker is not active yet. Retry was not queued and no post was sent."});
 return json({ok:false,message:"Unknown action"},400);
});