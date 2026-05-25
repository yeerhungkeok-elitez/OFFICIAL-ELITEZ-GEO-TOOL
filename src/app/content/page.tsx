'use client'

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer,
} from "recharts";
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

export default function ContentPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<BrandProfile | null>(null);
  const [analysis, setAnalysis] = useState<GEOAnalysis | null>(null);
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<"geo" | "eeat">("geo");

  useEffect(() => {
    setMounted(true);
    const p = loadProfile(); const a = loadAnalysis();
    if (!p || !a) { router.push("/"); return; }
    setProfile(p); setAnalysis(a);
  }, [router]);

  if (!mounted || !analysis || !profile) {
    return <div className="flex flex-1 items-center justify-center"><div className="animate-spin h-8 w-8 border-2 border-content-400 border-t-transparent rounded-full" /></div>;
  }

  const { content, quality } = analysis.pillars;
  const contentColor = pillarColor("content");
  const qualityColor = pillarColor("quality");

  // CORE-EEAT radar data
  const eeatRadar = quality.dimensions.map(d => ({
    subject: d.name.split(" ")[0],
    score: d.score,
    fullMark: 100,
  }));

  // Sub-scores for display
  const geoScore = (quality as unknown as Record<string, number>).geoScore ?? quality.score;
  const seoScore = (quality as unknown as Record<string, number>).seoScore ?? quality.score;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header title="Content Analysis" subtitle={`${profile.companyName} · geo-content-optimizer + content-quality-auditor`}
        backHref="/dashboard" />

      <main className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-4xl space-y-5">
          <Disclaimer compact />

          {/* Score overview row */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="glass-card flex items-center gap-5 p-5 border border-content-500/20">
              <ScoreRing score={content.score} grade={content.grade} size={90} color={contentColor} />
              <div>
                <p className="text-xs font-semibold text-content-400">GEO Content Readiness</p>
                <p className="text-2xl font-black text-white mt-1">{Math.round(content.score)}<span className="text-sm text-slate-500">/100</span></p>
                <p className="text-[10px] text-slate-500 mt-1">geo-content-optimizer skill</p>
                <p className="text-[10px] text-slate-600">Definitions · Factual density · Structure · Freshness</p>
              </div>
            </div>
            <div className="glass-card flex items-center gap-5 p-5 border border-quality-500/20">
              <ScoreRing score={quality.score} grade={quality.grade} size={90} color={qualityColor} />
              <div>
                <p className="text-xs font-semibold text-quality-400">CORE-EEAT Quality</p>
                <p className="text-2xl font-black text-white mt-1">{Math.round(quality.score)}<span className="text-sm text-slate-500">/100</span></p>
                <div className="flex gap-3 mt-1">
                  <div>
                    <p className="text-[10px] text-slate-600">GEO Score</p>
                    <p className="text-sm font-bold text-content-400">{Math.round(geoScore)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-600">SEO Score</p>
                    <p className="text-sm font-bold text-quality-400">{Math.round(seoScore)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-2">
            {[
              { key: "geo" as const, label: "📝 GEO Content Readiness" },
              { key: "eeat" as const, label: "⭐ CORE-EEAT Quality" },
            ].map((tab) => (
              <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition-all ${activeTab === tab.key ? "bg-geo-600 text-white" : "border border-white/10 text-slate-400 hover:text-slate-200"}`}>
                {tab.label}
              </button>
            ))}
          </div>

          {/* GEO Content Tab */}
          {activeTab === "geo" && (
            <div className="space-y-4">
              {content.dimensions.map((dim) => (
                <div key={dim.id} className="glass-card p-5">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-semibold text-white">{dim.name}</p>
                    <span className="text-sm font-bold tabular-nums" style={{ color: contentColor }}>{dim.score}/100</span>
                  </div>
                  <ProgressBar score={dim.score} color={contentColor} height={5} />
                  <p className="text-[11px] text-slate-500 mt-2">{dim.description}</p>
                  {dim.items.length > 0 && (
                    <div className="mt-4 space-y-3 border-t border-white/[0.05] pt-3 divide-y divide-white/[0.04]">
                      {dim.items.map((item) => (
                        <div key={item.id} className="flex items-start gap-3 pt-3 first:pt-0">
                          <StatusIcon status={item.status} />
                          <div className="flex-1">
                            <div className="flex items-start gap-2 flex-wrap mb-1">
                              <span className="text-xs font-semibold text-white">{item.label}</span>
                              <Badge variant="status" status={item.status}>{item.status}</Badge>
                            </div>
                            <p className="text-[11px] text-slate-500">{item.description}</p>
                            {item.status !== "pass" && item.fix && (
                              <p className="mt-1 text-[11px] text-emerald-400"><strong>Fix:</strong> {item.fix}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {content.blockers.length > 0 && (
                <div className="glass-card p-5 border border-red-500/20">
                  <p className="text-xs font-semibold text-red-400 uppercase tracking-widest mb-3">GEO Content Blockers</p>
                  {content.blockers.map((b) => (
                    <div key={b.id} className="rounded-lg bg-white/[0.02] p-3 mb-3 last:mb-0">
                      <div className="flex gap-2 items-center mb-1">
                        <Badge variant="severity" severity={b.severity}>{b.severity}</Badge>
                        <span className="text-xs font-semibold text-white">{b.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-500">{b.description}</p>
                      <p className="text-[11px] text-emerald-400 mt-1"><strong>Fix:</strong> {b.fix}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* CORE-EEAT Tab */}
          {activeTab === "eeat" && (
            <div className="space-y-4">
              <div className="glass-card p-5">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">8-Dimension CORE-EEAT Radar</p>
                <ResponsiveContainer width="100%" height={220}>
                  <RadarChart data={eeatRadar}>
                    <PolarGrid stroke="rgba(255,255,255,0.06)" />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: "#94a3b8" }} />
                    <Radar name="Score" dataKey="score" stroke={qualityColor} fill={qualityColor} fillOpacity={0.12} strokeWidth={2} />
                  </RadarChart>
                </ResponsiveContainer>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-lg bg-content-500/10 border border-content-500/20 p-2 text-center">
                    <p className="text-xs font-bold text-content-400">GEO Score</p>
                    <p className="text-xl font-black text-white">{Math.round(geoScore)}</p>
                    <p className="text-[10px] text-slate-600">CORE avg (C+O+R+E)</p>
                  </div>
                  <div className="rounded-lg bg-quality-500/10 border border-quality-500/20 p-2 text-center">
                    <p className="text-xs font-bold text-quality-400">SEO Score</p>
                    <p className="text-xl font-black text-white">{Math.round(seoScore)}</p>
                    <p className="text-[10px] text-slate-600">EEAT avg (Exp+Ept+A+T)</p>
                  </div>
                </div>
              </div>

              {quality.dimensions.map((dim) => (
                <div key={dim.id} className="glass-card p-5">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-semibold text-white">{dim.name}</p>
                    <span className="text-sm font-bold tabular-nums" style={{ color: qualityColor }}>{dim.score}/100</span>
                  </div>
                  <ProgressBar score={dim.score} color={qualityColor} height={4} />
                  <p className="text-[11px] text-slate-500 mt-2">{dim.description}</p>
                  {dim.items.length > 0 && (
                    <div className="mt-4 space-y-3 border-t border-white/[0.05] pt-3 divide-y divide-white/[0.04]">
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
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
