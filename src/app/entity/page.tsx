'use client'

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertTriangle, XCircle, ArrowRight } from "lucide-react";
import { loadProfile, loadAnalysis } from "@/lib/storage";
import type { GEOAnalysis, BrandProfile, SignalItem } from "@/types";
import { Header } from "@/components/layout/Header";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Badge } from "@/components/ui/Badge";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { pillarColor } from "@/lib/utils";

const TIER_META = [
  { id: "entity-p1", tier: "P1", label: "Foundation (Must-Have)", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20" },
  { id: "entity-p2", tier: "P2", label: "Authority (Should-Have)", color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20" },
  { id: "entity-p3", tier: "P3", label: "AI Recognition (Must-Have for GEO)", color: "text-geo-400", bg: "bg-geo-500/10", border: "border-geo-500/20" },
  { id: "entity-p4", tier: "P4", label: "Advanced (Nice-to-Have)", color: "text-slate-400", bg: "bg-slate-500/10", border: "border-slate-500/20" },
];

function StatusIcon({ status }: { status: SignalItem["status"] }) {
  if (status === "pass") return <CheckCircle2 size={14} className="text-emerald-400" />;
  if (status === "gap") return <AlertTriangle size={14} className="text-amber-400" />;
  if (status === "fail") return <XCircle size={14} className="text-red-400" />;
  return <div className="h-3.5 w-3.5 rounded-full border border-slate-600" />;
}

export default function EntityPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<BrandProfile | null>(null);
  const [analysis, setAnalysis] = useState<GEOAnalysis | null>(null);
  const [mounted, setMounted] = useState(false);
  const [expandedTier, setExpandedTier] = useState<string>("entity-p1");

  useEffect(() => {
    setMounted(true);
    const p = loadProfile(); const a = loadAnalysis();
    if (!p || !a) { router.push("/"); return; }
    setProfile(p); setAnalysis(a);
  }, [router]);

  if (!mounted || !analysis || !profile) return <LoadingSkeleton />;

  const { entity } = analysis.pillars;
  const color = pillarColor("entity");

  const passCount = entity.dimensions.flatMap(d => d.items).filter(i => i.status === "pass").length;
  const gapCount = entity.dimensions.flatMap(d => d.items).filter(i => i.status === "gap").length;
  const failCount = entity.dimensions.flatMap(d => d.items).filter(i => i.status === "fail").length;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header title="Entity Recognition" subtitle={`${profile.companyName} · entity-optimizer skill`}
        score={entity.score} grade={entity.grade} backHref="/dashboard" />

      <main className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-4xl space-y-5">
          <Disclaimer compact />

          {/* Overview row */}
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="glass-card flex flex-col items-center justify-center gap-4 p-6">
              <ScoreRing score={entity.score} grade={entity.grade} size={120} color={color} />
              <div className="text-center">
                <p className="text-xs text-slate-500">Entity Recognition Score</p>
                <p className="text-[10px] text-slate-600 mt-1">Based on 47 signals across 4 priority tiers</p>
              </div>
            </div>

            <div className="glass-card p-5 lg:col-span-2 space-y-4">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Signal Summary</p>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-3 text-center">
                  <p className="text-2xl font-black text-emerald-400">{passCount}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Passing</p>
                </div>
                <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 text-center">
                  <p className="text-2xl font-black text-amber-400">{gapCount}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Gaps</p>
                </div>
                <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-3 text-center">
                  <p className="text-2xl font-black text-red-400">{failCount}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">Missing</p>
                </div>
              </div>
              <div className="space-y-2">
                {entity.dimensions.slice(0, 4).map((dim) => {
                  const pct = Math.round((dim.score / dim.maxScore) * 100);
                  return (
                    <div key={dim.id}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-slate-400">{dim.name}</span>
                        <span className="text-xs font-bold tabular-nums" style={{ color }}>{dim.score}/{dim.maxScore}</span>
                      </div>
                      <ProgressBar score={pct} color={color} height={4} />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Tier Signal Matrix */}
          {TIER_META.map((tierMeta) => {
            const dim = entity.dimensions.find(d => d.id === tierMeta.id);
            if (!dim) return null;
            const isExpanded = expandedTier === tierMeta.id;
            return (
              <div key={tierMeta.id} className={`glass-card overflow-hidden border ${tierMeta.border}`}>
                <button
                  onClick={() => setExpandedTier(isExpanded ? "" : tierMeta.id)}
                  className="flex w-full items-center justify-between p-4 text-left hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${tierMeta.bg} ${tierMeta.color}`}>{tierMeta.tier}</span>
                    <span className="text-sm font-semibold text-white">{tierMeta.label}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-500">{dim.items.filter(i => i.status === "pass").length}/{dim.items.length} passing</span>
                    <span className={`text-xs font-bold ${tierMeta.color}`}>{dim.score}/{dim.maxScore}</span>
                    <ArrowRight size={13} className={`text-slate-600 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-white/[0.06] divide-y divide-white/[0.04]">
                    {dim.items.map((item) => (
                      <div key={item.id} className="flex items-start gap-3 p-4 hover:bg-white/[0.01]">
                        <StatusIcon status={item.status} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start gap-2 flex-wrap mb-1">
                            <span className="text-xs font-semibold text-white">{item.label}</span>
                            <Badge variant="status" status={item.status}>{item.status}</Badge>
                            <Badge variant="severity" severity={item.priority as "critical" | "high" | "medium" | "low"}>{item.priority}</Badge>
                          </div>
                          <p className="text-[11px] text-slate-500 leading-relaxed">{item.description}</p>
                          {item.status !== "pass" && item.fix && (
                            <p className="mt-1.5 text-[11px] leading-relaxed text-emerald-400">
                              <strong>Fix:</strong> {item.fix}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Blockers */}
          {entity.blockers.length > 0 && (
            <div className="glass-card p-5 space-y-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Entity Blockers</p>
              {entity.blockers.map((b) => (
                <div key={b.id} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
                  <div className="flex items-start gap-2 mb-2">
                    <Badge variant="severity" severity={b.severity}>{b.severity}</Badge>
                    <span className="text-sm font-semibold text-white">{b.title}</span>
                  </div>
                  <p className="text-xs text-slate-500">{b.description}</p>
                  <p className="mt-2 text-xs text-emerald-400"><strong>Fix ({b.timeframe}):</strong> {b.fix}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <Badge variant="effort" effort={b.effort}>{b.effort}</Badge>
                    <span className="text-xs text-geo-400 font-semibold">+{b.estimatedLift} pts estimated lift</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="h-14 border-b border-white/[0.06] animate-pulse bg-surface-800" />
      <div className="flex-1 p-6 space-y-4">
        {[1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-xl bg-surface-800" />)}
      </div>
    </div>
  );
}
