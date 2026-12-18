export function formatDate(value: string | null) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export function formatBytes(value: number | null) {
  if (!value) return "Size unavailable";
  const mb = value / 1024 / 1024;
  return `${mb >= 100 ? mb.toFixed(0) : mb.toFixed(1)} MB`;
}

export function platformLabel(platform: string) {
  return platform === "youtube" ? "YouTube" : platform === "instagram" ? "Instagram" : "Google Drive";
}