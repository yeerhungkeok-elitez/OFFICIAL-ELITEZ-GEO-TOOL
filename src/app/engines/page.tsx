'use client'

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { loadProfile, loadAnalysis } from "@/lib/storage";
import type { GEOAnalysis, BrandProfile, AIEngineScore } from "@/types";
import { Header } from "@/components/layout/Header";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Badge } from "@/components/ui/Badge";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { scoreLabel } from "@/lib/utils";

const WEIGHT_COLOR: Record<string, string> = {
  "very high": "#a78bfa",
  "high": "#38bdf8",
  "medium": "#fbbf24",
  "low": "#64748b",
};

function EngineDetailCard({ engine }: { engine: AIEngineScore }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`glass-card overflow-hidden border ${engine.borderClass}`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-start gap-4 p-5 text-left hover:bg-white/[0.02] transition-colors"
      >
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl ${engine.bgClass}`}>
          {engine.emoji}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-sm font-bold ${engine.textClass}`}>{engine.name}</span>
            <span className="text-xs text-slate-600">by {engine.company}</span>
            <Badge variant="grade" grade={engine.grade}>{engine.grade}</Badge>
          </div>
          <div className="flex items-center gap-3">
            <span className={`text-2xl font-black tabular-nums ${engine.textClass}`}>{Math.round(engine.score)}</span>
            <div className="flex-1">
              <ProgressBar score={engine.score} color={engine.color} height={5} />
            </div>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className={`text-xs font-semibold ${
              engine.citationLikelihood === "high" ? "text-emerald-400" :
              engine.citationLikelihood === "medium" ? "text-amber-400" : "text-red-400"
            }`}>
              {engine.citationLikelihood === "high" ? "↑ High" : engine.citationLikelihood === "medium" ? "→ Medium" : "↓ Low"} citation likelihood
            </span>
            <span className="text-[10px] text-slate-600">({scoreLabel(engine.score)})</span>
          </div>
        </div>
        <div className="text-slate-600 text-xs">{expanded ? "▲" : "▼"}</div>
      </button>

      {expanded && (
        <div className="border-t border-white/[0.06] p-5 space-y-4">
          {/* Factor scores */}
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">Signal Factor Scores</p>
            <div className="space-y-2">
              {engine.topFactors.map((f) => (
                <div key={f.factor} className="flex items-center gap-3">
                  <div className="w-28 shrink-0">
                    <span className="text-[11px] text-slate-400 truncate">{f.factor}</span>
                  </div>
                  <div className="flex-1">
                    <ProgressBar score={f.score} color={WEIGHT_COLOR[f.weight] ?? "#64748b"} height={5} />
                  </div>
                  <div className="w-12 text-right">
                    <span className="text-xs font-bold tabular-nums" style={{ color: WEIGHT_COLOR[f.weight] ?? "#64748b" }}>{f.score}</span>
                  </div>
                  <div className="w-16">
                    <span className="text-[10px] px-1.5 py-0.5 rounded" style={{
                      background: `${WEIGHT_COLOR[f.weight] ?? "#64748b"}20`,
                      color: WEIGHT_COLOR[f.weight] ?? "#64748b",
                    }}>{f.weight}</span>
                  </div>
                  <div className="w-16">
                    <span className={`text-[10px] font-semibold ${
                      f.status === "strong" ? "text-emerald-400" : f.status === "moderate" ? "text-amber-400" : "text-red-400"
                    }`}>{f.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Blocker + Recommendation */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-3">
              <p className="text-[10px] font-semibold text-red-400 uppercase mb-1">Primary Blocker</p>
              <p className="text-xs text-slate-400">{engine.primaryBlocker}</p>
            </div>
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
              <p className="text-[10px] font-semibold text-emerald-400 uppercase mb-1">Recommendation</p>
              <p className="text-xs text-slate-400">{engine.recommendation}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function EnginesPage() {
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
    return <div className="flex flex-1 items-center justify-center"><div className="animate-spin h-8 w-8 border-2 border-geo-400 border-t-transparent rounded-full" /></div>;
  }

  const { engines } = analysis;
  const chartData = engines.map(e => ({ name: e.name.split(" ")[0], score: Math.round(e.score), color: e.color }));

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header title="AI Engine Analysis" subtitle={`${profile.companyName} · Citation likelihood by engine`} backHref="/dashboard" />

      <main className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-4xl space-y-5">
          <Disclaimer />

          {/* Score overview bar chart */}
          <div className="glass-card p-5">
            <p className="mb-4 text-xs font-semibold text-slate-500 uppercase tracking-widest">Engine Score Comparison</p>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} width={30} />
                <Tooltip
                  contentStyle={{ background: "#111527", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }}
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  formatter={(val) => [`${val}/100`, "Score"]}
                />
                <Bar dataKey="score" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} fillOpacity={0.8} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Score rings row */}
          <div className="glass-card p-5">
            <div className="grid grid-cols-5 gap-3">
              {engines.map((eng) => (
                <div key={eng.id} className="flex flex-col items-center gap-2">
                  <ScoreRing score={eng.score} grade={eng.grade} size={72} strokeWidth={6} color={eng.color} />
                  <div className="text-center">
                    <p className={`text-[10px] font-semibold ${eng.textClass}`}>{eng.name.split(" ")[0]}</p>
                    <p className={`text-[9px] ${
                      eng.citationLikelihood === "high" ? "text-emerald-400" :
                      eng.citationLikelihood === "medium" ? "text-amber-400" : "text-red-400"
                    }`}>{eng.citationLikelihood}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Per-engine detail cards */}
          <div className="space-y-3">
            {engines.map((eng) => (
              <EngineDetailCard key={eng.id} engine={eng} />
            ))}
          </div>

          {/* Engine weights reference */}
          <div className="glass-card p-5">
            <p className="mb-3 text-xs font-semibold text-slate-500 uppercase tracking-widest">Engine Signal Weight Reference</p>
            <p className="text-[11px] text-slate-500 mb-3">Based on geo-content-optimizer skill: <code className="text-geo-400">references/ai-citation-patterns.md</code></p>
            <div className="overflow-x-auto">
              <table className="w-full text-[11px]">
                <thead>
                  <tr className="border-b border-white/[0.06]">
                    <th className="pb-2 text-left text-slate-500 font-semibold">Factor</th>
                    {engines.map(e => <th key={e.id} className={`pb-2 text-center ${e.textClass} font-semibold`}>{e.emoji}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {["Freshness Bias", "Authority Weight", "Structure Importance", "Quotable Content", "Domain Trust", "Factual Density"].map((factor) => (
                    <tr key={factor}>
                      <td className="py-2 text-slate-400 pr-4">{factor}</td>
                      {engines.map(e => {
                        const f = e.topFactors.find(tf => tf.factor === factor);
                        return (
                          <td key={e.id} className="py-2 text-center">
                            <span className="text-[10px] px-1.5 py-0.5 rounded" style={{
                              background: `${WEIGHT_COLOR[f?.weight ?? "medium"]}20`,
                              color: WEIGHT_COLOR[f?.weight ?? "medium"],
                            }}>{f?.weight ?? "—"}</span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
