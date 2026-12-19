import type { ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Activity, Clapperboard, FileVideo, LayoutDashboard, LogOut, Octagon, Pause, Play, Settings2, ShieldCheck, Youtube } from "lucide-react";
import { BrandMark } from "./brand";
import { Button } from "./ui/button";
import type { SettingsDTO } from "@/lib/app-types";
import { cn } from "@/lib/utils";

const nav = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/library", label: "Library", icon: FileVideo },\n  { to: "/youtube-studio", label: "YouTube Studio", icon: Youtube },
  { to: "/activity", label: "Activity", icon: Activity },
  { to: "/setup", label: "Connections", icon: Clapperboard },
  { to: "/settings", label: "Settings", icon: Settings2 },
] as const;

interface AppShellProps {
  children: ReactNode;
  demo: boolean;
  userEmail?: string | null;
  settings: SettingsDTO;
  onEmergencyStop: () => void;
  onPauseResume: () => void;
  onSignOut?: () => void;
}

export function AppShell({ children, demo, userEmail, settings, onEmergencyStop, onPauseResume, onSignOut }: AppShellProps) {
  const location = useLocation();
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] flex-col bg-sidebar p-5 text-sidebar-foreground lg:flex">
        <Link to="/" className="flex items-center gap-3 rounded-xl px-1 py-2">
          <BrandMark />
          <span className="min-w-0"><span className="block text-sm font-extrabold leading-tight text-sidebar-accent-foreground">Creator Help</span><span className="block text-xs text-sidebar-foreground/70">Auto Publisher</span></span>
        </Link>
        <div className="mt-8 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-sidebar-foreground/50">Workspace</div>
        <nav className="mt-3 space-y-1.5" aria-label="Main navigation">
          {nav.map((item) => {
            const active = item.to === "/" ? location.pathname === "/" : location.pathname.startsWith(item.to);
            return <Link key={item.to} to={item.to} className={cn("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors", active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground")}><item.icon className="size-[18px]" />{item.label}</Link>;
          })}
        </nav>
        <div className="mt-auto rounded-2xl border border-sidebar-border bg-sidebar-accent/50 p-4">
          <ShieldCheck className="size-5 text-sidebar-primary" />
          <p className="mt-3 text-xs font-bold text-sidebar-accent-foreground">Owner controlled</p>
          <p className="mt-1 text-[11px] leading-relaxed text-sidebar-foreground/65">Provider tokens stay encrypted on the server.</p>
        </div>
        {userEmail && <button onClick={onSignOut} className="mt-4 flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-xs font-semibold text-sidebar-foreground/70 hover:bg-sidebar-accent"><LogOut className="size-4" /><span className="min-w-0 flex-1 truncate">{userEmail}</span></button>}
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1500px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <Link to="/" className="flex items-center gap-2.5 lg:hidden"><BrandMark className="size-8" /><span className="hidden text-sm font-extrabold min-[380px]:block">Creator Help</span></Link>
            <div className="hidden lg:block"><p className="text-xs font-semibold text-muted-foreground">Creator workspace</p><p className="text-sm font-bold">Publishing control room</p></div>
            <div className="ml-auto flex items-center gap-2">
              {demo && <span className="rounded-full border border-warning-foreground/20 bg-warning px-2.5 py-1 font-mono text-[10px] font-medium tracking-wider text-warning-foreground">DEMO DATA</span>}
              {!demo && <span className="hidden items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground sm:flex"><span className="size-1.5 rounded-full bg-success-foreground" />LIVE WORKSPACE</span>}
              <Button variant={settings.automation_paused ? "default" : "outline"} size="sm" onClick={onPauseResume} disabled={demo || settings.emergency_stop} className="h-9 rounded-full px-3">
                {settings.automation_paused ? <Play /> : <Pause />}<span className="hidden sm:inline">{settings.automation_paused ? "Resume" : "Pause"}</span>
              </Button>
              <Button variant="ghost" size="icon" onClick={onEmergencyStop} disabled={demo || settings.emergency_stop} className="rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label="Emergency stop all publishing"><Octagon /></Button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1500px] px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">{children}</main>
      </div>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 px-1 pt-1.5 backdrop-blur-lg lg:hidden" aria-label="Mobile navigation">
        <div className="mx-auto grid max-w-lg grid-cols-6">
          {nav.map((item) => {
            const active = item.to === "/" ? location.pathname === "/" : location.pathname.startsWith(item.to);
            return <Link key={item.to} to={item.to} className={cn("flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl text-[9px] font-bold", active ? "text-primary" : "text-muted-foreground")}><item.icon className={cn("size-5", active && "stroke-[2.5]")} /><span>{item.label === "Connections" ? "Connect" : item.label}</span></Link>;
          })}
        </div>
      </nav>
    </div>
  );
}