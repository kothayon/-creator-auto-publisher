import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FolderOpen, FileVideo } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { BrandMark } from "@/components/brand";
import { useAuth } from "@/hooks/use-auth";
import { dashboardQueryOptions } from "@/lib/queries";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/library")({ head: () => ({ meta: [{ title: "Library · Creator Help Auto Publisher" }] }), component: Library });
function Library() {
  const auth = useAuth();
  const query = useQuery({ ...dashboardQueryOptions, enabled: Boolean(auth.user) });
  if (auth.loading || (auth.user && query.isLoading)) return <div className="flex min-h-screen items-center justify-center"><BrandMark className="size-12 animate-pulse" /></div>;
  if (!auth.user) return <Navigate to="/login" />;
  if (!query.data) return <div className="p-6 text-center">Could not load library. <button onClick={() => query.refetch()}>Retry</button></div>;
  const data = query.data;
  return <AppShell demo={false} userEmail={auth.user.email} settings={data.settings} onEmergencyStop={() => {}} onPauseResume={() => {}} onSignOut={() => { void auth.signOut(); }}>
    <div className="mb-6"><h1 className="text-3xl font-extrabold tracking-tight">Video library</h1><p className="mt-2 text-sm text-muted-foreground">Videos discovered in your connected Google Drive folder.</p></div>
    <div className="mb-4 flex items-center gap-3 rounded-2xl border bg-card p-4"><FolderOpen className="size-5 text-primary" /><span className="text-sm font-semibold">{data.videos.length} recently listed videos</span></div>
    <div className="overflow-hidden rounded-2xl border bg-card">{data.videos.length ? data.videos.map(video => <div key={video.id} className="flex items-center gap-3 border-b p-4 last:border-0"><FileVideo className="size-5 shrink-0 text-muted-foreground" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{video.name}</p><p className="mt-1 text-xs text-muted-foreground">{video.folder_name || "Drive"} · {formatDate(video.detected_at)}</p></div></div>) : <div className="p-10 text-center text-sm text-muted-foreground">No videos found yet. Use “Check Drive now” from Overview.</div>}</div>
  </AppShell>;
}