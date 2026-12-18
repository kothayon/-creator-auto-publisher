import { Link } from "@tanstack/react-router";
import { Activity, AlertCircle, ArrowRight, CheckCircle2, Cloud, FolderSearch, Instagram, ListVideo, RefreshCw, Send, Youtube } from "lucide-react";
import type { DashboardSnapshot } from "@/lib/app-types";
import { Card, CardContent } from "./ui/card";
import { Button } from "./ui/button";
import { StatusPill } from "./status-pill";
import { RightsWarning } from "./rights-warning";
import { formatDate, platformLabel } from "@/lib/format";

interface DashboardViewProps {
  data: DashboardSnapshot;
  demo: boolean;
  authenticated: boolean;
  scanning: boolean;
  onScan: () => void;
}

export function DashboardView({ data, demo, authenticated, scanning, onScan }: DashboardViewProps) {
  const drive = data.accounts.find((account) => account.provider === "drive");
  const cards = [
    { label: "Drive connection", value: drive?.status === "connected" ? "Connected" : "Not connected", icon: Cloud, note: drive?.external_account_name ?? "OAuth setup required", tone: drive?.status === "connected" ? "bg-success text-success-foreground" : "bg-muted text-muted-foreground" },
    { label: "Detected videos", value: data.counts.videos, icon: FolderSearch, note: "Across discovered folders", tone: "bg-secondary text-secondary-foreground" },
    { label: "In queue", value: data.counts.queued, icon: ListVideo, note: "Queued or processing", tone: "bg-info text-info-foreground" },
    { label: "YouTube published", value: data.counts.youtubePublished, icon: Youtube, note: "Recorded remote posts", tone: "bg-success text-success-foreground" },
    { label: "Instagram published", value: data.counts.instagramPublished, icon: Instagram, note: "Recorded remote Reels", tone: "bg-success text-success-foreground" },
    { label: "Needs attention", value: data.counts.failures, icon: AlertCircle, note: "Failed publication jobs", tone: data.counts.failures ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground" },
  ];
  return (
    <div className="space-y-6">
      {demo && <div className="flex flex-col gap-4 rounded-2xl border border-secondary bg-secondary/45 p-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1"><p className="text-sm font-extrabold text-secondary-foreground">Explore the sample workspace</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">These are mock videos and results. No provider is connected and no upload will run.</p></div>
        <Button asChild className="rounded-full"><Link to="/login">Sign in for live setup<ArrowRight /></Link></Button>
      </div>}

      <section className="relative overflow-hidden rounded-3xl bg-sidebar p-6 text-sidebar-foreground shadow-float sm:p-8">
        <div className="absolute -right-16 -top-24 size-64 rounded-full border-[40px] border-sidebar-accent opacity-70" />
        <div className="relative max-w-2xl">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-sidebar-primary"><span className="size-2 rounded-full bg-sidebar-primary" />{data.settings.emergency_stop ? "Emergency stop active" : data.settings.automation_paused ? "Automation paused safely" : "Automation is active"}</div>
          <h1 className="mt-4 text-balance text-3xl font-extrabold tracking-[-0.04em] text-sidebar-accent-foreground sm:text-4xl">Your videos, ready for their next audience.</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-sidebar-foreground/70">Discover Drive videos, control each platform, and see every result—without losing ownership of the process.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={onScan} disabled={demo || scanning} variant="secondary" className="rounded-full bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90"><RefreshCw className={scanning ? "animate-spin" : ""} />{scanning ? "Checking Drive…" : "Check Drive now"}</Button>
            <Button asChild variant="ghost" className="rounded-full text-sidebar-accent-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"><Link to="/setup">Manage connections<ArrowRight /></Link></Button>
          </div>
          {demo && <p className="mt-3 text-[11px] text-sidebar-foreground/55">Live actions unlock after owner sign-in and provider configuration.</p>}
        </div>
      </section>

      <section aria-label="Publishing summary" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {cards.map((card) => <Card key={card.label} className="shadow-card"><CardContent className="p-4 sm:p-5">
          <div className={`flex size-9 items-center justify-center rounded-xl ${card.tone}`}><card.icon className="size-[18px]" /></div>
          <p className="mt-4 truncate text-[11px] font-bold text-muted-foreground sm:text-xs">{card.label}</p>
          <p className="mt-1 truncate text-xl font-extrabold tracking-tight sm:text-2xl">{card.value}</p>
          <p className="mt-1 truncate text-[10px] text-muted-foreground">{card.note}</p>
        </CardContent></Card>)}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)]">
        <section className="rounded-2xl border bg-card shadow-card">
          <div className="flex items-center justify-between border-b p-5"><div><h2 className="text-base font-extrabold">Publishing queue</h2><p className="mt-1 text-xs text-muted-foreground">One job per video and platform</p></div><Button asChild variant="ghost" size="sm"><Link to="/library">View all<ArrowRight /></Link></Button></div>
          <div className="divide-y">
            {data.jobs.slice(0, 5).map((job) => <div key={job.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 p-4 sm:p-5">
              <div className="flex min-w-0 gap-3"><div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"><Send className="size-4" /></div><div className="min-w-0"><p className="truncate text-sm font-bold">{job.video_name}</p><p className="mt-1 text-[11px] text-muted-foreground">{platformLabel(job.platform)} · {formatDate(job.created_at)}</p>{job.last_error && <p className="mt-1 line-clamp-1 text-[11px] text-destructive">{job.last_error}</p>}</div></div>
              <StatusPill status={job.status} className="self-center" />
            </div>)}
            {data.jobs.length === 0 && <div className="p-8 text-center"><ListVideo className="mx-auto size-7 text-muted-foreground" /><p className="mt-3 text-sm font-bold">No publication jobs yet</p><p className="mt-1 text-xs text-muted-foreground">Connect Drive and check the folder to discover videos.</p></div>}
          </div>
        </section>

        <section className="rounded-2xl border bg-card shadow-card">
          <div className="flex items-center gap-3 border-b p-5"><Activity className="size-5 text-primary" /><div><h2 className="text-base font-extrabold">Recent activity</h2><p className="mt-1 text-xs text-muted-foreground">A clear audit trail</p></div></div>
          <div className="space-y-0 p-5">
            {data.activity.slice(0, 5).map((item, index) => <div key={item.id} className="relative flex gap-3 pb-5 last:pb-0">
              {index < Math.min(data.activity.length, 5) - 1 && <span className="absolute left-[5px] top-4 h-full w-px bg-border" />}
              <span className={`relative mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-card ${item.severity === "success" ? "bg-success-foreground" : item.severity === "error" ? "bg-destructive" : "bg-info-foreground"}`} />
              <div className="min-w-0"><p className="text-xs font-semibold leading-relaxed">{item.message}</p><p className="mt-1 font-mono text-[10px] text-muted-foreground">{formatDate(item.created_at)}</p></div>
            </div>)}
            {data.activity.length === 0 && <p className="py-6 text-center text-xs text-muted-foreground">Activity appears after the first real scan or settings change.</p>}
          </div>
        </section>
      </div>

      <RightsWarning />
      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success-foreground" />YouTube uploads default to private. Shorts classification is determined by YouTube and is never guaranteed by this app.</p>
      {!authenticated && <p className="sr-only">Demonstration dashboard with mock data.</p>}
    </div>
  );
}