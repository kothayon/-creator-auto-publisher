import { createFileRoute, Navigate, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Cloud, Instagram, Youtube, ArrowLeft, ExternalLink } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { dashboardQueryOptions } from "@/lib/queries";
import { AppShell } from "@/components/app-shell";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Provider } from "@/lib/app-types";

export const Route=createFileRoute("/setup")({head:()=>({meta:[{title:"Connections · Creator Help Auto Publisher"}]}),component:Setup});
function Setup(){
 const auth=useAuth();
 const query=useQuery({...dashboardQueryOptions,enabled:Boolean(auth.user)});
 const toggle=useMutation({mutationFn:async(provider:Provider)=>{const {data,error}=await supabase.functions.invoke("dashboard-action",{body:{action:"control",data:{action:provider==="youtube"?"toggle_youtube":"toggle_instagram"}}});if(error)throw new Error(error.message);if(!data?.ok)throw new Error(data?.message??"Could not change publishing state");return data.message},onSuccess:message=>{toast.success(message);void query.refetch()},onError:e=>toast.error(e.message)});
 const connect=useMutation({mutationFn:async(provider:Provider)=>{const {data,error}=await supabase.functions.invoke("oauth",{body:{provider}});if(error)throw new Error(error.message);if(!data?.ok||!data.authorizationUrl)throw new Error(data?.message??"OAuth could not start");return data.authorizationUrl},onSuccess:url=>window.location.assign(url),onError:e=>toast.error(e.message)});
 if(auth.loading)return <div className="flex min-h-screen items-center justify-center"><BrandMark className="size-12 animate-pulse"/></div>;
 if(!auth.user)return <Navigate to="/login"/>;
 if(query.isLoading)return <div className="flex min-h-screen items-center justify-center"><BrandMark className="size-12 animate-pulse"/></div>;
 if(!query.data)return <div className="p-8 text-center">Could not load connection status. <Button onClick={()=>query.refetch()}>Retry</Button></div>;
 const data=query.data;
 const cards=[{provider:"drive" as const,title:"Google Drive",description:"Read the source folders and discover new video files.",icon:Cloud,account:data.accounts.find(a=>a.provider==="drive")},{provider:"youtube" as const,title:"YouTube",description:"Upload videos and publish Shorts to your channel.",icon:Youtube,account:data.accounts.find(a=>a.provider==="youtube")},{provider:"instagram" as const,title:"Instagram Creator / Business",description:"Connect the professional Instagram account linked to your Facebook Page. Meta app permissions and publishing setup are required.",icon:Instagram,account:data.accounts.find(a=>a.provider==="instagram")}];
 return <AppShell demo={false} userEmail={auth.user.email} settings={data.settings} onEmergencyStop={()=>toast.warning("Use Emergency Stop from the dashboard.")} onPauseResume={()=>toast.warning("Use Pause or Resume from the dashboard.")} onSignOut={()=>{void auth.signOut()}}>
  <div className="mb-6"><Button asChild variant="ghost" size="sm"><Link to="/"><ArrowLeft/>Back to overview</Link></Button><h1 className="mt-4 text-3xl font-extrabold tracking-tight">Connect your platforms</h1><p className="mt-2 max-w-2xl text-sm text-muted-foreground">Connections use secure OAuth. Tokens are stored encrypted in Supabase and are never sent to the browser.</p></div>
  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
   {cards.map(card=><Card key={card.provider}><CardContent className="p-5"><div className="flex items-center justify-between"><div className="flex size-11 items-center justify-center rounded-xl bg-muted"><card.icon className="size-6"/></div><span className={card.account?.status==="connected"?"rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800":"rounded-full bg-muted px-3 py-1 text-xs font-bold text-muted-foreground"}>{card.account?.status==="connected"?"Connected":"Not connected"}</span></div><h2 className="mt-5 text-lg font-extrabold">{card.title}</h2><p className="mt-2 min-h-10 text-sm text-muted-foreground">{card.description}</p>{card.account?.external_account_name&&<p className="mt-3 text-xs font-semibold">{card.account.external_account_name}</p>}
    <Button className="mt-5 w-full" disabled={connect.isPending} onClick={()=>connect.mutate(card.provider)}>{connect.isPending?"Opening secure sign-in…":card.account?.status==="connected"?"Reconnect":"Connect"} <ExternalLink/></Button>
    {card.account?.status==="connected"&&<Button variant="outline" className="mt-2 w-full" disabled={toggle.isPending} onClick={()=>toggle.mutate(card.provider)}>{card.provider==="youtube"?(data.settings.youtube_enabled?"Disable YouTube publishing":"Enable YouTube publishing"):(data.settings.instagram_enabled?"Disable Instagram publishing":"Enable Instagram publishing")}</Button>}
   </CardContent></Card>)}
  </div>
  <p className="mt-6 rounded-xl border bg-muted/40 p-4 text-xs leading-relaxed text-muted-foreground">Instagram requires a Meta app with Instagram professional-account permissions. Add META_APP_ID and META_APP_SECRET to Supabase Function Secrets and configure this exact redirect URI in Meta: <span className="break-all font-mono">https://ybrrixebqkehdtlcsgux.supabase.co/functions/v1/oauth</span>. Connecting the account does not by itself activate Reels publishing; the Instagram publishing worker must also be configured and tested.</p>
 </AppShell>;
}
