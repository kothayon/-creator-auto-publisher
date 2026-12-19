import { useState } from "react";
import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, LoaderCircle, Mail, ShieldCheck } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { BrandMark, GoogleMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [
    { title: "Owner sign in · Creator Help Auto Publisher" },
    { name: "description", content: "Sign in to manage private publishing settings and provider connections." },
    { property: "og:title", content: "Owner sign in · Creator Help Auto Publisher" },
    { property: "og:description", content: "Secure access to your publishing control room." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: LoginPage,
});

function LoginPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);

  if (!auth.loading && auth.user) return <Navigate to="/" />;

  const emailSubmit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true);
    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      setBusy(false);
      if (error) { toast.error(error.message); return; }
      setConfirmationSent(true); return;
    }
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: window.location.origin } });
      setBusy(false);
      if (error) { toast.error(error.message); return; }
      if (!data.session) { setConfirmationSent(true); return; }
      await navigate({ to: "/" }); return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    await navigate({ to: "/" });
  };

  const social = async (provider: "google" | "lovable") => {
    setBusy(true);
    if (provider === "google") {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) {
        setBusy(false);
        toast.error(error.message);
      }
      return;
    }
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) { setBusy(false); toast.error(result.error.message); return; }
    if (result.redirected) return;
    setBusy(false); await navigate({ to: "/" });
  };

  return <div className="min-h-screen bg-background lg:grid lg:grid-cols-[1.05fr_1fr]">
    <section className="relative hidden overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between">
      <Link to="/" className="relative flex items-center gap-3"><BrandMark /><span className="font-extrabold text-sidebar-accent-foreground">Creator Help Auto Publisher</span></Link>
      <div className="relative max-w-lg"><p className="text-xs font-bold uppercase tracking-[0.2em] text-sidebar-primary">Your content. Your rules.</p><h1 className="mt-5 text-balance text-5xl font-extrabold leading-[1.05] tracking-[-0.05em] text-sidebar-accent-foreground">A calmer way to publish everywhere.</h1><p className="mt-6 text-base leading-relaxed text-sidebar-foreground/70">Private by default, explicit on every retry, and visible at every step.</p></div>
      <div className="relative flex items-center gap-3 text-xs text-sidebar-foreground/60"><ShieldCheck className="size-5 text-sidebar-primary" />Provider credentials and tokens never appear in the browser.</div>
      <div className="absolute -bottom-40 -right-32 size-[480px] rounded-full border-[80px] border-sidebar-accent" />
    </section>
    <main className="flex min-h-screen items-center justify-center p-5 sm:p-8">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-between"><Link to="/" className="flex min-h-11 items-center gap-2 text-sm font-bold text-muted-foreground"><ArrowLeft className="size-4" />Demo dashboard</Link><BrandMark className="lg:hidden" /></div>
        {confirmationSent ? <div className="mt-12 rounded-3xl border bg-card p-7 text-center shadow-card"><div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-success text-success-foreground"><Mail className="size-6" /></div><h2 className="mt-5 text-2xl font-extrabold tracking-tight">Check your email</h2><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Follow the secure link we sent to <strong className="text-foreground">{email}</strong>. You are not signed in until that step is complete.</p><Button variant="outline" className="mt-6" onClick={() => { setConfirmationSent(false); setMode("signin"); }}>Back to sign in</Button></div> : <>
          <div className="mt-10"><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Owner workspace</p><h2 className="mt-2 text-3xl font-extrabold tracking-[-0.04em]">{mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset your password" : "Welcome back"}</h2><p className="mt-2 text-sm text-muted-foreground">{mode === "forgot" ? "We’ll email you a secure reset link." : "Manage connections and publishing with your own account."}</p></div>
          <form onSubmit={emailSubmit} className="mt-7 space-y-4">
            {mode === "signup" && <div className="space-y-2"><Label htmlFor="name">Display name <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" className="h-12 rounded-xl" /></div>}
            <div className="space-y-2"><Label htmlFor="email">Email address</Label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="h-12 rounded-xl" placeholder="you@example.com" /></div>
            {mode !== "forgot" && <div className="space-y-2"><div className="flex items-center justify-between"><Label htmlFor="password">Password</Label>{mode === "signin" && <button type="button" onClick={() => setMode("forgot")} className="text-xs font-semibold text-primary">Forgot password?</button>}</div><Input id="password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} className="h-12 rounded-xl" /></div>}
            <Button type="submit" disabled={busy} className="h-12 w-full rounded-xl">{busy && <LoaderCircle className="animate-spin" />}{mode === "signup" ? "Create owner account" : mode === "forgot" ? "Send reset link" : "Sign in"}</Button>
          </form>
          {mode !== "forgot" && <><div className="my-6 flex items-center gap-3"><span className="h-px flex-1 bg-border" /><span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">or continue with</span><span className="h-px flex-1 bg-border" /></div><div className="grid gap-3 sm:grid-cols-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => social("google")} className="h-12 rounded-xl border-google-border bg-google px-3 font-medium text-google-foreground hover:bg-google/90 hover:text-google-foreground"><GoogleMark />Continue with Google</Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => social("lovable")} className="h-12 rounded-xl px-3"><LovableMark className="size-[18px]" />Continue with Lovable</Button>
          </div></>}
          <p className="mt-6 text-center text-sm text-muted-foreground">{mode === "signup" ? "Already have an account?" : "New to this workspace?"} <button onClick={() => setMode(mode === "signup" ? "signin" : "signup")} className="font-bold text-primary">{mode === "signup" ? "Sign in" : "Create account"}</button></p>
        </>}
        <p className="mt-8 flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground"><CheckCircle2 className="mt-0.5 size-4 shrink-0" />Demo mode remains available without an account and never touches your Drive or social profiles.</p>
      </div>
    </main>
  </div>;
}