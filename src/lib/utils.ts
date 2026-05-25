export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(" ");
}

export function formatScore(score: number): string {
  return Math.round(score).toString();
}

export function scoreLabel(score: number): string {
  if (score >= 85) return "Excellent";
  if (score >= 70) return "Good";
  if (score >= 55) return "Needs Work";
  if (score >= 40) return "Poor";
  return "Critical";
}

export function pillarColor(pillar: string): string {
  const map: Record<string, string> = {
    entity: "#34d399",
    trust: "#fbbf24",
    content: "#38bdf8",
    quality: "#f472b6",
  };
  return map[pillar] ?? "#8b5cf6";
}

export function pillarBg(pillar: string): string {
  const map: Record<string, string> = {
    entity: "bg-entity-500/10 border-entity-500/20",
    trust: "bg-trust-500/10 border-trust-500/20",
    content: "bg-content-500/10 border-content-500/20",
    quality: "bg-quality-500/10 border-quality-500/20",
  };
  return map[pillar] ?? "bg-geo-500/10 border-geo-500/20";
}

export function pillarText(pillar: string): string {
  const map: Record<string, string> = {
    entity: "text-entity-400",
    trust: "text-trust-400",
    content: "text-content-400",
    quality: "text-quality-400",
  };
  return map[pillar] ?? "text-geo-400";
}

export function pillarIcon(pillar: string): string {
  const map: Record<string, string> = {
    entity: "🧠",
    trust: "🛡️",
    content: "📝",
    quality: "⭐",
  };
  return map[pillar] ?? "📊";
}

export function effortLabel(effort: string): string {
  const map: Record<string, string> = {
    "quick-win": "Quick Win",
    medium: "Medium Effort",
    high: "High Effort",
  };
  return map[effort] ?? effort;
}

export function statusIcon(status: string): string {
  const map: Record<string, string> = {
    pass: "✅",
    gap: "⚠️",
    fail: "🔴",
    unknown: "⬜",
  };
  return map[status] ?? "⬜";
}

export function statusColor(status: string): string {
  const map: Record<string, string> = {
    pass: "text-emerald-400",
    gap: "text-amber-400",
    fail: "text-red-400",
    unknown: "text-slate-500",
  };
  return map[status] ?? "text-slate-400";
}
