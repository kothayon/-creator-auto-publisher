import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Activity as ActivityIcon } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { BrandMark } from "@/components/brand";
import { useAuth } from "@/hooks/use-auth";
import { dashboardQueryOptions } from "@/lib/queries";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/activity")({ head: () => ({ meta: [{ title: "Activity · Creator Help Auto Publisher" }] }), component: ActivityPage });
function ActivityPage() {
  const auth = useAuth();
  const query = useQuery({ ...dashboardQueryOptions, enabled: Boolean(auth.user) });
  if (auth.loading || (auth.user && query.isLoading)) return <div className="flex min-h-screen items-center justify-center"><BrandMark className="size-12 animate-pulse" /></div>;
  if (!auth.user) return <Navigate to="/login" />;
  if (!query.data) return <div className="p-6 text-center">Could not load activity. <button onClick={() => query.refetch()}>Retry</button></div>;
  const data = query.data;
  return <AppShell demo={false} userEmail={auth.user.email} settings={data.settings} onEmergencyStop={() => {}} onPauseResume={() => {}} onSignOut={() => { void auth.signOut(); }}>
    <div className="mb-6"><h1 className="text-3xl font-extrabold tracking-tight">Activity</h1><p className="mt-2 text-sm text-muted-foreground">Recent scans, settings changes and publishing results.</p></div>
    <div className="space-y-3">{data.activity.length ? data.activity.map(item => <div key={item.id} className="flex gap-3 rounded-2xl border bg-card p-4"><ActivityIcon className="mt-1 size-5 shrink-0 text-primary" /><div className="min-w-0"><p className="text-sm font-semibold">{item.message}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(item.created_at)} · {item.severity}</p></div></div>) : <div className="rounded-2xl border bg-card p-10 text-center text-sm text-muted-foreground">No activity recorded yet.</div>}</div>
  </AppShell>;
}