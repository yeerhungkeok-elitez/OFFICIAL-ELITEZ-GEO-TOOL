'use client'

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { loadProfile, loadAnalysis } from "@/lib/storage";
import type { GEOAnalysis, BrandProfile, SignalItem } from "@/types";
import { Header } from "@/components/layout/Header";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Badge } from "@/components/ui/Badge";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { pillarColor } from "@/lib/utils";

function StatusIcon({ status }: { status: SignalItem["status"] }) {
  if (status === "pass") return <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />;
  if (status === "gap") return <AlertTriangle size={14} className="text-amber-400 shrink-0" />;
  return <XCircle size={14} className="text-red-400 shrink-0" />;
}

const DIM_META: Record<string, { color: string; bg: string; border: string; icon: string }> = {
  "cite-c": { color: "text-sky-400", bg: "bg-sky-500/10", border: "border-sky-500/20", icon: "🏆" },
  "cite-i": { color: "text-entity-400", bg: "bg-entity-500/10", border: "border-entity-500/20", icon: "🪪" },
  "cite-t": { color: "text-quality-400", bg: "bg-quality-500/10", border: "border-quality-500/20", icon: "🔒" },
  "cite-e": { color: "text-trust-400", bg: "bg-trust-500/10", border: "border-trust-500/20", icon: "📋" },
};

export default function TrustPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<BrandProfile | null>(null);
  const [analysis, setAnalysis] = useState<GEOAnalysis | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const p = loadProfile(); const a = loadAnalysis();
    if (!p || !a) { router.push("/"); return; }
    setProfile(p); setAnalysis(a);
  }, [router]);

  if (!mounted || !analysis || !profile) {
    return <div className="flex flex-1 items-center justify-center"><div className="animate-spin h-8 w-8 border-2 border-trust-400 border-t-transparent rounded-full" /></div>;
  }

  const { trust } = analysis.pillars;
  const color = pillarColor("trust");

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header title="CITE Domain Trust" subtitle={`${profile.companyName} · domain-authority-auditor skill`}
        score={trust.score} grade={trust.grade} backHref="/dashboard" />

      <main className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-4xl space-y-5">
          <Disclaimer compact />

          {/* Overview */}
          <div className="grid gap-5 lg:grid-cols-4">
            <div className="glass-card flex flex-col items-center justify-center gap-3 p-5">
              <ScoreRing score={trust.score} grade={trust.grade} size={100} color={color} />
              <p className="text-[10px] text-slate-500 text-center">CITE Domain Score<br/>40-item framework</p>
            </div>
            {trust.dimensions.map((dim) => {
              const meta = DIM_META[dim.id] ?? { color: "text-slate-400", bg: "bg-slate-500/10", border: "border-slate-500/20", icon: "📊" };
              return (
                <div key={dim.id} className={`glass-card p-4 border ${meta.border}`}>
                  <div className="flex items-center gap-2 mb-3">
                    <span>{meta.icon}</span>
                    <span className={`text-xs font-semibold ${meta.color}`}>{dim.name}</span>
                  </div>
                  <div className={`text-3xl font-black tabular-nums mb-2 ${meta.color}`}>{dim.score}</div>
                  <ProgressBar score={dim.score} color={meta.color.replace("text-", "").split("-").join("-")} height={4} />
                  <p className="text-[10px] text-slate-600 mt-2">{dim.description}</p>
                </div>
              );
            })}
          </div>

          {/* Veto notice */}
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4">
            <p className="text-xs font-semibold text-red-400 mb-1">⚠️ CITE Veto Items</p>
            <p className="text-xs text-slate-400">
              CITE has 3 veto items (T03, T05, T09) that can cap your score regardless of other signals.
              <strong className="text-white"> T03:</strong> No deceptive practices.
              <strong className="text-white"> T05:</strong> No thin/spam content.
              <strong className="text-white"> T09:</strong> No manipulation signals.
              Veto failures override all other scoring — fix these first.
            </p>
          </div>

          {/* Dimension detail cards */}
          {trust.dimensions.map((dim) => {
            const meta = DIM_META[dim.id] ?? { color: "text-slate-400", bg: "bg-slate-500/10", border: "border-slate-500/20", icon: "📊" };
            return (
              <div key={dim.id} className="glass-card p-5">
                <p className={`mb-4 text-xs font-semibold uppercase tracking-widest ${meta.color}`}>{meta.icon} {dim.name} Dimension</p>
                <div className="space-y-3 divide-y divide-white/[0.04]">
                  {dim.items.map((item) => (
                    <div key={item.id} className="flex items-start gap-3 pt-3 first:pt-0">
                      <StatusIcon status={item.status} />
                      <div className="flex-1">
                        <div className="flex items-start gap-2 flex-wrap mb-1">
                          <span className="text-xs font-semibold text-white">{item.label}</span>
                          <Badge variant="status" status={item.status}>{item.status}</Badge>
                          {item.label.includes("VETO") && <Badge className="bg-red-500/20 text-red-400 border-red-500/30">VETO</Badge>}
                        </div>
                        <p className="text-[11px] text-slate-500">{item.description}</p>
                        {item.status !== "pass" && item.fix && (
                          <p className="mt-1 text-[11px] text-emerald-400"><strong>Fix:</strong> {item.fix}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Blockers */}
          {trust.blockers.length > 0 && (
            <div className="glass-card p-5 space-y-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">CITE Trust Blockers</p>
              {trust.blockers.map((b) => (
                <div key={b.id} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="severity" severity={b.severity}>{b.severity}</Badge>
                    <span className="text-sm font-semibold text-white">{b.title}</span>
                  </div>
                  <p className="text-xs text-slate-500">{b.description}</p>
                  <p className="mt-2 text-xs text-emerald-400"><strong>Fix ({b.timeframe}):</strong> {b.fix}</p>
                  <div className="mt-2 flex items-center gap-3">
                    <Badge variant="effort" effort={b.effort}>{b.effort}</Badge>
                    <span className="text-xs text-trust-400 font-semibold">+{b.estimatedLift} pts</span>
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
