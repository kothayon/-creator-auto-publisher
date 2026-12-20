import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
Deno.serve(async(req)=>{
 if(req.method!=="POST") return json({ok:false,message:"POST required"},405);
 const url=Deno.env.get("SUPABASE_URL")!, key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const db=createClient(url,key);
 const expected=Deno.env.get("PUBLISH_WORKER_SECRET"), supplied=req.headers.get("x-publish-worker-secret");
 let userIds:string[]=[];
 if(expected && supplied===expected){
  const {data:settings,error}=await db.from("settings").select("user_id").eq("youtube_enabled",true).limit(500);
  if(error)return json({ok:false,message:error.message},500);
  userIds=(settings??[]).map(x=>x.user_id);
 }else{
  const auth=req.headers.get("Authorization");
  if(!auth?.startsWith("Bearer "))return json({ok:false,message:"Login required"},401);
  const user=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:auth}}});
  const {data,error}=await user.auth.getUser();
  if(error||!data.user)return json({ok:false,message:"Invalid session"},401);
  userIds=[data.user.id];
 }
 const now=new Date();
 const date=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
 const start=new Date(date+"T00:00:00+05:30").toISOString();
 const end=new Date(new Date(date+"T00:00:00+05:30").getTime()+86400000).toISOString();
 const outcomes=[];
 for(const uid of userIds){
  const [pub,failed,queued,seo,account,perf]=await Promise.all([
   db.from("publication_jobs").select("id",{count:"exact",head:true}).eq("user_id",uid).eq("platform","youtube").eq("status","published").gte("completed_at",start).lt("completed_at",end),
   db.from("publication_jobs").select("id",{count:"exact",head:true}).eq("user_id",uid).eq("platform","youtube").eq("status","failed").gte("updated_at",start).lt("updated_at",end),
   db.from("publication_jobs").select("id",{count:"exact",head:true}).eq("user_id",uid).eq("platform","youtube").in("status",["queued","processing"]),
   db.from("video_seo").select("video_id",{count:"exact",head:true}).eq("user_id",uid),
   db.from("connected_accounts").select("scopes").eq("user_id",uid).eq("provider","youtube").eq("status","connected").maybeSingle(),
   db.from("video_performance").select("views,likes,comments").eq("user_id",uid).gte("report_date",date).limit(5000)
  ]);
  const scopes=account.data?.scopes??[];
  const analytics=scopes.includes("https://www.googleapis.com/auth/yt-analytics.readonly");
  const reply=scopes.includes("https://www.googleapis.com/auth/youtube.force-ssl");
  const views=(perf.data??[]).reduce((n,r)=>n+Number(r.views??0),0);
  const likes=(perf.data??[]).reduce((n,r)=>n+Number(r.likes??0),0);
  const comments=(perf.data??[]).reduce((n,r)=>n+Number(r.comments??0),0);
  const p=pub.count??0,f=failed.count??0,q=queued.count??0;
  const summary="আজ প্রকাশিত ভিডিও: "+p+"; ব্যর্থ: "+f+"; Queue: "+q+"; SEO প্রস্তুত: "+(seo.count??0)+". "+
    (analytics?"Analytics permission আছে।":"Analytics permission নেই—ভিউ ডেটা সম্পূর্ণ নাও হতে পারে।")+" "+
    (reply?"Comment reply permission আছে।":"Auto comment reply-এর জন্য YouTube permission প্রয়োজন।");
  const {error:saveError}=await db.from("daily_automation_reports").upsert({
   user_id:uid,report_date:date,videos_published:p,videos_failed:f,videos_queued:q,
   total_views:views,total_likes:likes,total_comments:comments,seo_ready:seo.count??0,
   comment_reply_scope:reply,analytics_scope:analytics,best_upload_hour:null,summary
  },{onConflict:"user_id,report_date"});
  outcomes.push({ok:!saveError,error:saveError?.message??null});
 }
 return json({ok:outcomes.every(x=>x.ok),report_date:date,users:outcomes.length,outcomes});
});