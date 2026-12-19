import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/app-shell";
import { BrandMark } from "@/components/brand";
import { useAuth } from "@/hooks/use-auth";
import { dashboardQueryOptions } from "@/lib/queries";

export const Route = createFileRoute("/settings")({ head: () => ({ meta: [{ title: "Settings · Creator Help Auto Publisher" }] }), component: SettingsPage });
function SettingsPage() {
  const auth = useAuth();
  const query = useQuery({ ...dashboardQueryOptions, enabled: Boolean(auth.user) });
  if (auth.loading || (auth.user && query.isLoading)) return <div className="flex min-h-screen items-center justify-center"><BrandMark className="size-12 animate-pulse" /></div>;
  if (!auth.user) return <Navigate to="/login" />;
  if (!query.data) return <div className="p-6 text-center">Could not load settings. <button onClick={() => query.refetch()}>Retry</button></div>;
  const s = query.data.settings;
  return <AppShell demo={false} userEmail={auth.user.email} settings={s} onEmergencyStop={() => {}} onPauseResume={() => {}} onSignOut={() => { void auth.signOut(); }}>
    <div className="mb-6"><h1 className="text-3xl font-extrabold tracking-tight">Settings</h1><p className="mt-2 text-sm text-muted-foreground">Current automation and publishing configuration.</p></div>
    <div className="grid gap-3 sm:grid-cols-2">{[
      ["Automation", s.emergency_stop ? "Emergency stop" : s.automation_paused ? "Paused" : "Active"],
      ["Daily video limit", String(s.daily_cap)],
      ["Timezone", s.timezone],
      ["Scan interval", s.poll_interval_minutes + " minutes"],
      ["YouTube publishing", s.youtube_enabled ? "Enabled" : "Disabled"],
      ["Instagram publishing", s.instagram_enabled ? "Enabled" : "Disabled"],
      ["YouTube visibility", s.youtube_privacy],
      ["Google Drive folder", s.drive_parent_folder_id],
    ].map(([label, value]) => <div key={label} className="rounded-2xl border bg-card p-4"><p className="text-xs font-semibold text-muted-foreground">{label}</p><p className="mt-2 break-all text-sm font-bold">{value}</p></div>)}</div>
  </AppShell>;
}