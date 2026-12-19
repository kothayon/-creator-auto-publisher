import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { DashboardView } from "@/components/dashboard-view";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { dashboardQueryOptions } from "@/lib/queries";
export const Route=createFileRoute("/")({head:()=>({meta:[{title:"Overview · Creator Help Auto Publisher"},{name:"description",content:"Monitor Drive discovery, publishing queues, platform results, and failures from one owner-controlled dashboard."},{property:"og:title",content:"Creator Help Auto Publisher Dashboard"},{property:"og:description",content:"Owner-controlled video publishing with clear connection and queue status."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"}]}),component:Index});
function Index(){
 const auth=useAuth(),queryClient=useQueryClient();
 const liveQuery=useQuery({...dashboardQueryOptions,enabled:Boolean(auth.user),retry:1});
 const refresh=()=>queryClient.invalidateQueries({queryKey:["dashboard"]});
 const runAction=useMutation({mutationFn:async(payload:{action:string;data?:Record<string,unknown>})=>{const {data,error}=await supabase.functions.invoke("dashboard-action",{body:payload});if(error)throw new Error(error.message||"Action failed");return data as {ok:boolean;message:string}},onSuccess:r=>{r.ok?toast.success(r.message):toast.warning(r.message);refresh()},onError:()=>toast.error("The action could not be completed.")});
 if(auth.loading)return <div className="flex min-h-screen items-center justify-center"><div className="text-center"><BrandMark className="mx-auto size-12 animate-pulse"/><p className="mt-4 text-sm font-semibold text-muted-foreground">Opening your workspace…</p></div></div>;
 if(!auth.user)return <Navigate to="/login"/>;
 if(liveQuery.isLoading)return <div className="flex min-h-screen items-center justify-center"><div className="text-center"><BrandMark className="mx-auto size-12 animate-pulse"/><p className="mt-4 text-sm font-semibold text-muted-foreground">Loading live data…</p></div></div>;
 const data=liveQuery.data,demo=false;
 if(!data)return <div className="flex min-h-screen items-center justify-center p-6"><div className="max-w-md rounded-2xl border bg-card p-6 text-center"><p className="font-extrabold">The live workspace could not load</p><p className="mt-2 text-sm text-muted-foreground">No publishing action was taken. Check your connection and try again.</p><Button className="mt-5" onClick={()=>liveQuery.refetch()}>Try again</Button></div></div>;
 const changeControl=(action:"pause"|"resume"|"emergency_stop")=>runAction.mutate({action:"control",data:{action}});
 return <AppShell demo={demo} userEmail={auth.user.email} settings={data.settings} onEmergencyStop={()=>changeControl("emergency_stop")} onPauseResume={()=>changeControl(data.settings.automation_paused?"resume":"pause")} onSignOut={()=>{void auth.signOut()}}><DashboardView data={data} demo={demo} authenticated={Boolean(auth.user)} scanning={runAction.isPending} onScan={()=>runAction.mutate({action:"scan_drive"})}/></AppShell>;
}