'use client'

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip,
} from "recharts";
import { Brain, Shield, FileText, Cpu, AlertTriangle, ArrowRight, Plus, ScanSearch, BarChart2, FlaskConical } from "lucide-react";
import { loadProfile, loadAnalysis, loadLatestEvidenceScan, loadLatestCompetitorScan, loadAITests } from "@/lib/storage";
import { computeAITestSummary, ENGINE_META } from "@/lib/aiTestEngine";
import type { GEOAnalysis, BrandProfile, EvidenceScan, CompetitorScan, AITest } from "@/types";
import { Header } from "@/components/layout/Header";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Badge } from "@/components/ui/Badge";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { pillarColor, pillarText, pillarIcon, scoreLabel } from "@/lib/utils";

const PILLARS = [
  { key: "entity", label: "Entity Recognition", icon: Brain, href: "/entity", weight: "30%" },
  { key: "trust", label: "CITE Domain Trust", icon: Shield, href: "/trust", weight: "25%" },
  { key: "content", label: "GEO Content", icon: FileText, href: "/content", weight: "25%" },
  { key: "quality", label: "CORE-EEAT Quality", icon: Cpu, href: "/content", weight: "20%" },
] as const;

export default function DashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<BrandProfile | null>(null);
  const [analysis, setAnalysis] = useState<GEOAnalysis | null>(null);
  const [latestScan, setLatestScan] = useState<EvidenceScan | null>(null);
  const [latestCompScan, setLatestCompScan] = useState<CompetitorScan | null>(null);
  const [aiTests, setAITests] = useState<AITest[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const p = loadProfile();
    const a = loadAnalysis();
    if (!p || !a) { router.push("/"); return; }
    setProfile(p);
    setAnalysis(a);
    setLatestScan(loadLatestEvidenceScan());
    setLatestCompScan(loadLatestCompetitorScan());
    setAITests(loadAITests());
  }, [router]);

  if (!mounted || !analysis || !profile) {
    return (
      <div className="flex flex-1 flex-col">
        <div className="h-14 border-b border-white/[0.06] animate-pulse bg-surface-800" />
        <div className="flex-1 p-6 space-y-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-xl bg-surface-800" />)}
        </div>
      </div>
    );
  }

  const { overallScore, overallGrade, pillars, engines, topBlockers } = analysis;

  const radarData = [
    { subject: "Entity", score: pillars.entity.score, fullMark: 100 },
    { subject: "Trust", score: pillars.trust.score, fullMark: 100 },
    { subject: "Content", score: pillars.content.score, fullMark: 100 },
    { subject: "Quality", score: pillars.quality.score, fullMark: 100 },
  ];

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header
        title="GEO Visibility Dashboard"
        subtitle={`${profile.companyName} · ${profile.website}`}
        score={overallScore}
        grade={overallGrade}
        action={
          <Link href="/" className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-400 transition-all hover:border-white/20 hover:text-slate-200">
            <Plus size={11} /> New Brand
          </Link>
        }
      />

      <main className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-5xl space-y-5">

          {/* Disclaimer */}
          <Disclaimer compact />

          {/* Hero row: Overall score + Radar */}
          <div className="grid gap-5 lg:grid-cols-3">
            {/* Overall Score */}
            <div className="glass-card flex flex-col items-center justify-center gap-4 p-6">
              <ScoreRing score={overallScore} grade={overallGrade} size={140} strokeWidth={10} />
              <div className="text-center">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">GEO Visibility Score</p>
                <p className="mt-1 text-lg font-bold text-white">{scoreLabel(overallScore)}</p>
                <p className="text-[10px] text-slate-600 mt-1">Entity 30% · Trust 25% · Content 25% · Quality 20%</p>
              </div>
            </div>

            {/* Radar chart */}
            <div className="glass-card p-5 lg:col-span-2">
              <p className="mb-3 text-xs font-semibold text-slate-500 uppercase tracking-widest">4-Pillar Analysis</p>
              <ResponsiveContainer width="100%" height={200}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="rgba(255,255,255,0.06)" />
                  <PolarAngleAxis
                    dataKey="subject"
                    tick={{ fontSize: 11, fill: "#94a3b8" }}
                  />
                  <Radar
                    name="Score"
                    dataKey="score"
                    stroke="#8b5cf6"
                    fill="#8b5cf6"
                    fillOpacity={0.15}
                    strokeWidth={2}
                  />
                  <Tooltip
                    contentStyle={{ background: "#111527", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, fontSize: 12 }}
                    labelStyle={{ color: "#e2e8f0" }}
                    formatter={(val) => [`${val}/100`, "Score"]}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 4 Pillar Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map(({ key, label, icon: Icon, href, weight }) => {
              const pillar = pillars[key];
              const color = pillarColor(key);
              return (
                <Link key={key} href={href} className={`pillar-card flex flex-col gap-3 border ${getBorderClass(key)} hover:shadow-lg`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${getBgClass(key)}`}>
                        <Icon size={14} style={{ color }} />
                      </div>
                      <span className="text-xs font-semibold text-slate-300">{label}</span>
                    </div>
                    <Badge variant="grade" grade={pillar.grade}>{pillar.grade}</Badge>
                  </div>
                  <div className="flex items-end gap-2">
                    <span className="text-3xl font-black tabular-nums" style={{ color }}>
                      {Math.round(pillar.score)}
                    </span>
                    <span className="mb-1 text-xs text-slate-600">/ 100</span>
                  </div>
                  <ProgressBar score={pillar.score} color={color} height={4} />
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-600">Weight: {weight}</span>
                    <span className={`text-[10px] font-semibold ${pillarText(key)}`}>{scoreLabel(pillar.score)}</span>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* AI Engine Cards */}
          <div className="glass-card p-5">
            <div className="mb-4 flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">AI Engine Likelihood Scores</p>
              <Link href="/engines" className="flex items-center gap-1 text-xs text-geo-400 hover:text-geo-300">
                View detail <ArrowRight size={11} />
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-5">
              {engines.map((eng) => (
                <div key={eng.id} className={`rounded-lg border ${eng.borderClass} ${eng.bgClass} p-3`}>
                  <div className="mb-2 flex items-center gap-1.5">
                    <span>{eng.emoji}</span>
                    <span className={`text-xs font-semibold ${eng.textClass}`}>{eng.name}</span>
                  </div>
                  <div className={`text-2xl font-black tabular-nums ${eng.textClass}`}>
                    {Math.round(eng.score)}
                  </div>
                  <ProgressBar score={eng.score} color={eng.color} height={3} />
                  <div className="mt-1.5">
                    <span className={`text-[10px] font-semibold ${
                      eng.citationLikelihood === "high" ? "text-emerald-400" :
                      eng.citationLikelihood === "medium" ? "text-amber-400" : "text-red-400"
                    }`}>
                      {eng.citationLikelihood === "high" ? "↑ Likely" :
                       eng.citationLikelihood === "medium" ? "→ Possible" : "↓ Unlikely"} citation
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Blockers */}
          {topBlockers.length > 0 && (
            <div className="glass-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                  <AlertTriangle size={12} className="text-red-400" /> Top Blockers
                </p>
              </div>
              <div className="space-y-3">
                {topBlockers.map((blocker) => (
                  <div key={blocker.id} className="flex items-start gap-3 rounded-lg border border-white/[0.05] bg-white/[0.02] p-3">
                    <div className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${
                      blocker.severity === "critical" ? "bg-red-400" :
                      blocker.severity === "high" ? "bg-orange-400" : "bg-amber-400"
                    }`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-white">{blocker.title}</span>
                        <Badge variant="severity" severity={blocker.severity}>{blocker.severity}</Badge>
                        <Badge variant="pillar" pillar={blocker.pillar}>{pillarIcon(blocker.pillar)} {blocker.pillar}</Badge>
                        <Badge variant="effort" effort={blocker.effort}>{blocker.effort === "quick-win" ? "Quick Win" : blocker.effort}</Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">{blocker.description}</p>
                      <p className="mt-1 text-[11px] text-emerald-400">
                        <strong>Fix:</strong> {blocker.fix}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="text-xs font-bold text-emerald-400">+{blocker.estimatedLift}</span>
                      <p className="text-[9px] text-slate-600">pts lift</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Evidence Scan widget */}
          <div className={`rounded-xl border p-4 ${latestScan ? "border-emerald-500/20 bg-emerald-500/5" : "border-white/[0.07] bg-white/[0.02]"}`}>
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <ScanSearch size={18} className={latestScan ? "text-emerald-400" : "text-slate-600"} />
                <div>
                  <p className={`text-xs font-bold ${latestScan ? "text-emerald-400" : "text-slate-400"}`}>
                    Website Evidence Scan
                  </p>
                  {latestScan ? (
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Score: <span className="text-emerald-400 font-bold">{latestScan.overallEvidenceScore}/100</span>
                      {" · "}{latestScan.signalsFound.length} signals found
                      {" · "}{latestScan.signalsMissing.length} missing
                      {" · "}{new Date(latestScan.startedAt).toLocaleDateString()}
                    </p>
                  ) : (
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      Crawl your live website to detect real GEO signals
                    </p>
                  )}
                </div>
              </div>
              <Link
                href="/evidence-scan"
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors shrink-0 ${
                  latestScan
                    ? "border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
                    : "border-white/10 text-slate-400 hover:border-white/20 hover:text-white"
                }`}
              >
                {latestScan ? "Re-scan" : "Run Evidence Scan"}
                <ArrowRight size={11} />
              </Link>
            </div>
          </div>

          {/* Competitor Scan widget */}
          <div className={`rounded-xl border p-4 ${latestCompScan?.comparisonSummary ? "border-rose-500/20 bg-rose-500/5" : "border-white/[0.07] bg-white/[0.02]"}`}>
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <BarChart2 size={18} className={latestCompScan?.comparisonSummary ? "text-rose-400" : "text-slate-600"} />
                <div>
                  <p className={`text-xs font-bold ${latestCompScan?.comparisonSummary ? "text-rose-400" : "text-slate-400"}`}>
                    Competitor GEO Comparison
                  </p>
                  {latestCompScan?.comparisonSummary ? (
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Your score: <span className="text-rose-400 font-bold">{latestCompScan.comparisonSummary.ourScore}/100</span>
                      {" · "}Competitor avg: <span className="font-bold text-white">{latestCompScan.comparisonSummary.competitorAvgScore}/100</span>
                      {" · "}<span className="text-amber-400 font-bold">{latestCompScan.comparisonSummary.totalGaps} gaps</span>
                      {" · "}{latestCompScan.competitorUrls.length} competitor{latestCompScan.competitorUrls.length !== 1 ? "s" : ""}
                    </p>
                  ) : (
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      Compare your GEO signals side-by-side with competitors
                    </p>
                  )}
                </div>
              </div>
              <Link
                href="/competitors"
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors shrink-0 ${
                  latestCompScan?.comparisonSummary
                    ? "border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
                    : "border-white/10 text-slate-400 hover:border-white/20 hover:text-white"
                }`}
              >
                {latestCompScan?.comparisonSummary ? "Re-scan" : "Run Comparison"}
                <ArrowRight size={11} />
              </Link>
            </div>
          </div>

          {/* AI Prompt Tests widget */}
          {(() => {
            const aiSummary = aiTests.length > 0 ? computeAITestSummary(aiTests) : null;
            return (
              <div className={`rounded-xl border p-4 ${aiSummary ? "border-violet-500/20 bg-violet-500/5" : "border-white/[0.07] bg-white/[0.02]"}`}>
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3">
                    <FlaskConical size={18} className={aiSummary ? "text-violet-400" : "text-slate-600"} />
                    <div>
                      <p className={`text-xs font-bold ${aiSummary ? "text-violet-400" : "text-slate-400"}`}>
                        AI Prompt Visibility Tests
                      </p>
                      {aiSummary ? (
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          Visibility rate:{" "}
                          <span className={`font-bold ${aiSummary.visibilityRate >= 60 ? "text-emerald-400" : aiSummary.visibilityRate >= 30 ? "text-amber-400" : "text-red-400"}`}>
                            {aiSummary.visibilityRate}%
                          </span>
                          {" · "}{aiSummary.total} test{aiSummary.total !== 1 ? "s" : ""}
                          {aiSummary.bestEngine && (
                            <>{" · "}Best: {ENGINE_META[aiSummary.bestEngine].emoji} {ENGINE_META[aiSummary.bestEngine].label}</>
                          )}
                        </p>
                      ) : (
                        <p className="text-[10px] text-slate-600 mt-0.5">
                          Track brand mentions across ChatGPT, Gemini, Perplexity &amp; more
                        </p>
                      )}
                    </div>
                  </div>
                  <Link
                    href="/ai-tests"
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors shrink-0 ${
                      aiSummary
                        ? "border-violet-500/30 text-violet-400 hover:bg-violet-500/10"
                        : "border-white/10 text-slate-400 hover:border-white/20 hover:text-white"
                    }`}
                  >
                    {aiSummary ? "View Tests" : "Start Testing"}
                    <ArrowRight size={11} />
                  </Link>
                </div>
              </div>
            );
          })()}

          {/* CTA links */}
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { href: "/entity", label: "Deep-dive Entity Analysis", icon: "🧠" },
              { href: "/trust", label: "CITE Trust Audit", icon: "🛡️" },
              { href: "/report", label: "Generate Full Report", icon: "📋" },
            ].map((cta) => (
              <Link key={cta.href} href={cta.href}
                className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-xs font-semibold text-slate-300 transition-all hover:border-geo-500/30 hover:bg-geo-600/5 hover:text-white">
                <span>{cta.icon} {cta.label}</span>
                <ArrowRight size={13} className="text-slate-600" />
              </Link>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

function getBorderClass(key: string): string {
  const map: Record<string, string> = {
    entity: "border-entity-500/20",
    trust: "border-trust-500/20",
    content: "border-content-500/20",
    quality: "border-quality-500/20",
  };
  return map[key] ?? "border-white/10";
}

function getBgClass(key: string): string {
  const map: Record<string, string> = {
    entity: "bg-entity-500/10",
    trust: "bg-trust-500/10",
    content: "bg-content-500/10",
    quality: "bg-quality-500/10",
  };
  return map[key] ?? "bg-geo-500/10";
}
