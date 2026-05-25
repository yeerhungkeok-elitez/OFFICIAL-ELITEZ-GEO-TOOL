import type { ScoreGrade } from "@/types";
import { cn } from "@/lib/utils";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "grade" | "severity" | "effort" | "status" | "pillar" | "default";
  grade?: ScoreGrade;
  severity?: "critical" | "high" | "medium" | "low";
  effort?: "quick-win" | "medium" | "high";
  status?: "pass" | "gap" | "fail" | "unknown";
  pillar?: string;
  className?: string;
}

export function Badge({ children, variant = "default", grade, severity, effort, status, pillar, className }: BadgeProps) {
  let cls = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ";

  if (variant === "grade" && grade) {
    const map: Record<ScoreGrade, string> = {
      A: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30",
      B: "bg-sky-500/20 text-sky-400 border border-sky-500/30",
      C: "bg-amber-500/20 text-amber-400 border border-amber-500/30",
      D: "bg-orange-500/20 text-orange-400 border border-orange-500/30",
      F: "bg-red-500/20 text-red-400 border border-red-500/30",
    };
    cls += map[grade];
  } else if (variant === "severity" && severity) {
    const map = {
      critical: "bg-red-500/20 text-red-400 border border-red-500/30",
      high: "bg-orange-500/20 text-orange-400 border border-orange-500/30",
      medium: "bg-amber-500/20 text-amber-400 border border-amber-500/30",
      low: "bg-slate-500/20 text-slate-400 border border-slate-500/30",
    };
    cls += map[severity];
  } else if (variant === "effort" && effort) {
    const map = {
      "quick-win": "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30",
      "medium": "bg-amber-500/20 text-amber-400 border border-amber-500/30",
      "high": "bg-red-500/20 text-red-400 border border-red-500/30",
    };
    cls += map[effort];
  } else if (variant === "status" && status) {
    const map = {
      pass: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30",
      gap: "bg-amber-500/20 text-amber-400 border border-amber-500/30",
      fail: "bg-red-500/20 text-red-400 border border-red-500/30",
      unknown: "bg-slate-500/20 text-slate-400 border border-slate-500/30",
    };
    cls += map[status];
  } else if (variant === "pillar" && pillar) {
    const map: Record<string, string> = {
      entity: "bg-entity-500/20 text-entity-400 border border-entity-500/30",
      trust: "bg-trust-500/20 text-trust-400 border border-trust-500/30",
      content: "bg-content-500/20 text-content-400 border border-content-500/30",
      quality: "bg-quality-500/20 text-quality-400 border border-quality-500/30",
    };
    cls += map[pillar] ?? "bg-geo-500/20 text-geo-400 border border-geo-500/30";
  } else {
    cls += "bg-slate-700/50 text-slate-300 border border-white/10";
  }

  return <span className={cn(cls, className)}>{children}</span>;
}
