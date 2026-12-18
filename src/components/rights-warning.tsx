import { ShieldAlert } from "lucide-react";

export function RightsWarning() {
  return (
    <div className="flex gap-3 rounded-2xl border border-warning-foreground/20 bg-warning/65 p-4 text-warning-foreground">
      <ShieldAlert className="mt-0.5 size-5 shrink-0" />
      <div><p className="text-sm font-extrabold">Publish only what you have the rights to use</p><p className="mt-1 text-xs leading-relaxed opacity-85">You must own or have permission for every video, audio track, and visual asset before reposting. Connecting an account does not grant content rights.</p></div>
    </div>
  );
}