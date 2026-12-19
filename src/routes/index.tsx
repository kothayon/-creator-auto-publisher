import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { DashboardView } from "@/components/dashboard-view";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { dashboardQueryOptions } from "@/lib/queries";
import { controlAutomation } from "@/lib/settings.functions";
import { scanDriveNow } from "@/lib/publishing.functions";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Overview · Creator Help Auto Publisher" },
    { name: "description", content: "Monitor Drive discovery, publishing queues, platform results, and failures from one owner-controlled dashboard." },
    { property: "og:title", content: "Creator Help Auto Publisher Dashboard" },
    { property: "og:description", content: "Owner-controlled video publishing with clear connection and queue status." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Index,
});

function Index() {
  const auth = useAuth();
  const queryClient = useQueryClient();
  const liveQuery = useQuery({ ...dashboardQueryOptions, enabled: Boolean(auth.user), retry: 1 });
  const runControl = useServerFn(controlAutomation);
  const runScan = useServerFn(scanDriveNow);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  const control = useMutation({ mutationFn: runControl, onSuccess: (result) => { result.ok ? toast.success(result.message) : toast.error(result.message); refresh(); }, onError: () => toast.error("Automation could not be changed.") });
  const scan = useMutation({ mutationFn: runScan, onSuccess: (result) => { result.ok ? toast.success(result.message) : toast.warning(result.message); refresh(); }, onError: () => toast.error("Drive check failed before any upload was attempted.") });

  if (auth.loading) return <div className="flex min-h-screen items-center justify-center"><div className="text-center"><BrandMark className="mx-auto size-12 animate-pulse" /><p className="mt-4 text-sm font-semibold text-muted-foreground">Opening your workspace…</p></div></div>;

  if (!auth.user) return <Navigate to="/login" />;
  if (liveQuery.isLoading) return <div className="flex min-h-screen items-center justify-center"><div className="text-center"><BrandMark className="mx-auto size-12 animate-pulse" /><p className="mt-4 text-sm font-semibold text-muted-foreground">Loading live data…</p></div></div>;
  const demo = false;
  const data = liveQuery.data;
  if (!data) return <div className="flex min-h-screen items-center justify-center p-6"><div className="max-w-md rounded-2xl border bg-card p-6 text-center"><p className="font-extrabold">The live workspace could not load</p><p className="mt-2 text-sm text-muted-foreground">No publishing action was taken. Check your connection and try again.</p><Button className="mt-5" onClick={() => liveQuery.refetch()}>Try again</Button></div></div>;

  const changeControl = (action: "pause" | "resume" | "emergency_stop") => {
    control.mutate({ data: { action } });
  };

  return <AppShell demo={demo} userEmail={auth.user?.email} settings={data.settings} onEmergencyStop={() => changeControl("emergency_stop")} onPauseResume={() => changeControl(data.settings.automation_paused ? "resume" : "pause")} onSignOut={() => { void auth.signOut(); }}>
    <DashboardView data={data} demo={demo} authenticated={Boolean(auth.user)} scanning={scan.isPending} onScan={() => scan.mutate({ data: undefined })} />
  </AppShell>;
}