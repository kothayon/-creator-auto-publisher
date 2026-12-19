import { createFileRoute, Navigate, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Activity, ArrowLeft, Check, MessageCircle, Search, Sparkles } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { dashboardQueryOptions } from "@/lib/queries";

export const Route=createFileRoute("/youtube-studio")({head:()=>({meta:[{title:"YouTube Studio · Creator Help"}]}),component:YouTubeStudio});
function YouTubeStudio(){
 const auth=useAuth(),qc=useQueryClient();
 const dash=useQuery({...dashboardQueryOptions,enabled:Boolean(auth.user)});
 const [selected,setSelected]=useState<string|null>(null);
 const [meta,setMeta]=useState<any>(null);
 const [replyEnabled,setReplyEnabled]=useState(false);
 const [replyText,setReplyText]=useState("ধন্যবাদ! আপনার মতামতের জন্য কৃতজ্ঞ।");
 useEffect(()=>{if(!auth.user)return;void (async()=>{const {data}=await (supabase as any).from("settings").select("youtube_auto_reply_enabled,youtube_auto_reply_text").eq("user_id",auth.user!.id).single();if(data){setReplyEnabled(Boolean(data.youtube_auto_reply_enabled));setReplyText(data.youtube_auto_reply_text||"ধন্যবাদ! আপনার মতামতের জন্য কৃতজ্ঞ।")}})()},[auth.user]);
 const perf=useQuery({queryKey:["yt-performance"],enabled:Boolean(auth.user),queryFn:async()=>{const {data,error}=await (supabase as any).from("video_performance").select("video_id,report_date,views,likes,comments,estimated_minutes_watched,average_view_duration_seconds").order("report_date",{ascending:false}).limit(100);if(error)throw error;return data??[]}});
 const act=useMutation({mutationFn:async(input:{action:string;video_id?:string})=>{const {data,error}=await supabase.functions.invoke("youtube-tools",{body:input});if(error)throw error;if(!data?.ok)throw new Error(data?.message??"Action failed");return data},onSuccess:(d)=>{toast.success(d.message);if(d.metadata)setMeta(d.metadata);void perf.refetch();void qc.invalidateQueries({queryKey:["dashboard"]})},onError:(e)=>toast.error(e.message)});
 if(auth.loading|| (auth.user&&dash.isLoading))return <div className="flex min-h-screen items-center justify-center"><BrandMark className="size-12 animate-pulse"/></div>;
 if(!auth.user)return <Navigate to="/login"/>;
 if(!dash.data)return <div className="p-6">Could not load workspace. <Button onClick={()=>dash.refetch()}>Retry</Button></div>;
 const videos=dash.data.videos.filter(v=>dash.data.jobs.some(j=>j.video_id===v.id&&j.platform==="youtube"));
 const total=(key:"views"|"likes"|"comments")=>perf.data?.reduce((sum,r)=>sum+Number(r[key]??0),0)??0;
 return <AppShell demo={false} userEmail={auth.user.email} settings={dash.data.settings} onEmergencyStop={()=>{}} onPauseResume={()=>{}} onSignOut={()=>{void auth.signOut()}}>
 <div className="mb-6"><Button asChild variant="ghost" size="sm"><Link to="/"><ArrowLeft/>Overview</Link></Button><h1 className="mt-4 text-3xl font-extrabold">YouTube Studio</h1><p className="mt-2 text-sm text-muted-foreground">SEO metadata, comment replies and channel performance.</p></div>
 <div className="grid grid-cols-3 gap-3 mb-5">{[["Views",total("views")],["Likes",total("likes")],["Comments",total("comments")]].map(([label,value])=><Card key={String(label)}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-xl font-extrabold">{Number(value).toLocaleString()}</p></CardContent></Card>)}</div>
 <Card className="mb-5"><CardContent className="space-y-3 p-4"><h2 className="font-extrabold">Automatic comment replies</h2><p className="text-xs text-muted-foreground">Enable or disable replies. The reply text is sent once per new comment when you press Reply to new comments.</p><Textarea value={replyText} onChange={e=>setReplyText(e.target.value)} rows={2}/><Button variant={replyEnabled?"outline":"default"} onClick={async()=>{const {error}=await (supabase as any).from("settings").update({youtube_auto_reply_enabled:!replyEnabled,youtube_auto_reply_text:replyText}).eq("user_id",auth.user!.id);if(error)toast.error(error.message);else{setReplyEnabled(!replyEnabled);toast.success(!replyEnabled?"Auto reply enabled":"Auto reply disabled")}}}>{replyEnabled?"Disable auto reply":"Enable auto reply"}</Button></CardContent></Card>
 <div className="mb-5 flex flex-wrap gap-2"><Button onClick={()=>act.mutate({action:"sync_performance"})} disabled={act.isPending}><Activity/>Sync performance</Button><Button variant="outline" onClick={()=>act.mutate({action:"reply_comments"})} disabled={act.isPending}><MessageCircle/>Reply to new comments</Button></div>
 <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,1fr)]">
 <Card><CardContent className="p-4"><h2 className="font-extrabold">Published videos</h2><div className="mt-3 space-y-2">{videos.map(v=><button key={v.id} onClick={()=>{setSelected(v.id);setMeta(null)}} className={"w-full rounded-xl border p-3 text-left text-sm "+(selected===v.id?"border-primary bg-primary/5":"")}><span className="font-bold">{v.name}</span><span className="mt-1 block text-xs text-muted-foreground">Select to generate SEO title, tags and description</span></button>)}{videos.length===0&&<p className="py-6 text-sm text-muted-foreground">No YouTube-published videos found yet.</p>}</div></CardContent></Card>
 <Card><CardContent className="space-y-3 p-4"><h2 className="font-extrabold">Auto SEO</h2><p className="text-xs text-muted-foreground">Creates a first draft from the video filename. Review it; keyword research is not included yet.</p><Button className="w-full" disabled={!selected||act.isPending} onClick={()=>act.mutate({action:"generate_seo",video_id:selected??undefined})}><Sparkles/>Generate title, tags & description</Button>{meta&&<div className="space-y-3"><div><p className="mb-1 text-xs font-bold">Title</p><Textarea value={meta.title} onChange={e=>setMeta({...meta,title:e.target.value})}/></div><div><p className="mb-1 text-xs font-bold">Tags (comma separated)</p><Textarea value={meta.tags.join(", ")} onChange={e=>setMeta({...meta,tags:e.target.value.split(",").map((s:string)=>s.trim()).filter(Boolean)})}/></div><div><p className="mb-1 text-xs font-bold">Description</p><Textarea rows={7} value={meta.description} onChange={e=>setMeta({...meta,description:e.target.value})}/></div><Button className="w-full" disabled={!selected||act.isPending} onClick={async()=>{const {error}=await (supabase as any).from("video_seo").upsert({user_id:auth.user!.id,video_id:selected,title:meta.title,description:meta.description,tags:meta.tags,generated_at:new Date().toISOString()},{onConflict:"video_id"});if(error)toast.error(error.message);else act.mutate({action:"apply_seo",video_id:selected})}}><Check/>Save & apply to YouTube</Button></div>}</CardContent></Card>
 </div>
 <Card className="mt-5"><CardContent className="p-4"><h2 className="font-extrabold">Recent performance (28 days)</h2><div className="mt-3 overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b text-muted-foreground"><th className="p-2">Date</th><th className="p-2">Views</th><th className="p-2">Likes</th><th className="p-2">Comments</th><th className="p-2">Watch min</th></tr></thead><tbody>{(perf.data??[]).slice(0,20).map((r,i)=><tr key={i} className="border-b"><td className="p-2">{r.report_date}</td><td className="p-2">{r.views}</td><td className="p-2">{r.likes}</td><td className="p-2">{r.comments}</td><td className="p-2">{Math.round(Number(r.estimated_minutes_watched))}</td></tr>)}</tbody></table>{!perf.data?.length&&<p className="p-5 text-sm text-muted-foreground">Press Sync performance to retrieve channel analytics. Reconnect YouTube once to approve analytics and comment permissions.</p>}</div></CardContent></Card>
 </AppShell>
}