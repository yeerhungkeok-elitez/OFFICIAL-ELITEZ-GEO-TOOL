'use client'

import React, { useEffect, useState, useCallback } from "react";
import {
  CheckCircle2, XCircle, AlertTriangle, ChevronDown, ChevronUp,
  Copy, Check, Printer, Globe, Plus, Trash2, RefreshCw, Zap,
  ArrowRight, TrendingUp, TrendingDown, Minus, BarChart3,
  Shield, FileText, Code, Users, ClipboardList, type LucideIcon,
} from "lucide-react";
import { runCompetitorScan, type CompetitorScanProgress } from "@/lib/competitorEngine";
import { saveCompetitorScan, loadLatestCompetitorScan } from "@/lib/storage";
import type {
  CompetitorScan, CompetitorSiteResult, CompetitorGapItem,
  EvidenceSignalCategory, CompetitorCategoryScore,
} from "@/types";
import { Header } from "@/components/layout/Header";

// ── Config ─────────────────────────────────────────────────────
const CAT_CONFIG: Record<EvidenceSignalCategory, { label: string; icon: LucideIcon; color: string; bg: string; border: string }> = {
  technical: { label: "Technical", icon: Code,     color: "text-blue-400",    bg: "bg-blue-500/10",    border: "border-blue-500/20"    },
  schema:    { label: "Schema",    icon: Globe,     color: "text-geo-400",     bg: "bg-geo-600/10",     border: "border-geo-500/20"     },
  entity:    { label: "Entity",    icon: Users,     color: "text-entity-400",  bg: "bg-entity-600/10", border: "border-entity-500/20"  },
  content:   { label: "Content",  icon: FileText,  color: "text-content-400", bg: "bg-content-600/10",border: "border-content-500/20" },
  trust:     { label: "Trust",    icon: Shield,    color: "text-trust-400",   bg: "bg-trust-600/10",  border: "border-trust-500/20"   },
};

const SEVERITY_CONFIG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  critical: { label: "Critical Gap",   color: "text-red-400",    bg: "bg-red-500/10",    border: "border-red-500/20"    },
  high:     { label: "High Gap",       color: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/20" },
  medium:   { label: "Medium Gap",     color: "text-amber-400",  bg: "bg-amber-500/10",  border: "border-amber-500/20"  },
  low:      { label: "Low Gap",        color: "text-slate-400",  bg: "bg-slate-500/10",  border: "border-slate-500/20"  },
};

function scoreColor(s: number) {
  if (s >= 75) return "text-emerald-400";
  if (s >= 55) return "text-amber-400";
  if (s >= 35) return "text-orange-400";
  return "text-red-400";
}
function scoreLabel(s: number) {
  if (s >= 75) return "Strong";
  if (s >= 55) return "Moderate";
  if (s >= 35) return "Weak";
  return "Poor";
}

// ── Copy helper ───────────────────────────────────────────────
function useCopy() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copy = useCallback((text: string, id: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id); setTimeout(() => setCopiedId(null), 2000);
    }).catch(() => {
      const el = document.createElement("textarea");
      el.value = text; document.body.appendChild(el); el.select();
      document.execCommand("copy"); document.body.removeChild(el);
      setCopiedId(id); setTimeout(() => setCopiedId(null), 2000);
    });
  }, []);
  return { copiedId, copy };
}

// ── Gap Item Card ─────────────────────────────────────────────
function GapCard({ item, isAdvantage = false, isOpportunity = false }: {
  item: CompetitorGapItem; isAdvantage?: boolean; isOpportunity?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const cat = CAT_CONFIG[item.category];
  const CatIcon = cat.icon;
  const sev = isAdvantage
    ? { label: "Our Advantage", color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20" }
    : isOpportunity
    ? { label: "Market Opportunity", color: "text-geo-400", bg: "bg-geo-600/10", border: "border-geo-500/20" }
    : SEVERITY_CONFIG[item.gapSeverity];

  return (
    <div className={`rounded-lg border ${expanded ? "border-white/10" : sev.border} ${sev.bg} transition-colors`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <span className="text-xs font-semibold text-white">{item.signalName}</span>
            <span className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${cat.bg} ${cat.border} ${cat.color}`}>
              <CatIcon size={7} /> {cat.label}
            </span>
            <span className={`text-[9px] font-bold rounded-full border px-1.5 py-0.5 ${sev.color} ${sev.border} ${sev.bg}`}>
              {sev.label}
            </span>
            {item.effortLevel && !isAdvantage && (
              <span className={`text-[9px] font-semibold rounded px-1 py-0.5 ${
                item.effortLevel === "quick-win" ? "bg-emerald-500/10 text-emerald-400" :
                item.effortLevel === "medium" ? "bg-amber-500/10 text-amber-400" : "bg-red-500/10 text-red-400"
              }`}>
                {item.effortLevel === "quick-win" ? "⚡ Quick Win" : item.effortLevel === "medium" ? "🔧 Medium" : "🏗️ High Effort"}
              </span>
            )}
          </div>
          {!isAdvantage && item.competitorsWithSignal.length > 0 && (
            <p className="text-[10px] text-slate-500">
              <span className={`font-semibold ${sev.color}`}>{item.competitorsWithSignal.length} competitor{item.competitorsWithSignal.length > 1 ? "s" : ""}</span>
              {" "}with this signal: {item.competitorsWithSignal.join(", ")}
            </p>
          )}
          {isAdvantage && (
            <p className="text-[10px] text-emerald-400">
              You have this — {item.competitorsWithoutSignal.length} competitor{item.competitorsWithoutSignal.length !== 1 ? "s" : ""} do not.
            </p>
          )}
          {isOpportunity && (
            <p className="text-[10px] text-geo-400">First-mover opportunity — no competitors have implemented this.</p>
          )}
        </div>
        <div className="text-slate-600 shrink-0">
          {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-white/[0.06] px-3 py-3 space-y-2.5">
          {item.whyItMatters && (
            <div className="rounded-md border border-geo-500/20 bg-geo-600/5 px-2.5 py-2">
              <p className="text-[9px] uppercase tracking-widest text-geo-400 mb-0.5 flex items-center gap-1">
                <Zap size={8} /> Why this matters for GEO
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed">{item.whyItMatters}</p>
            </div>
          )}

          {!isAdvantage && (
            <div className="rounded-md border border-amber-500/20 bg-amber-500/5 px-2.5 py-2 space-y-1">
              <p className="text-[9px] uppercase tracking-widest text-amber-400 mb-1">Recommended Fix</p>
              <p className="text-[11px] text-slate-300">{item.recommendedFix}</p>
              {item.bestPageToFix && (
                <p className="text-[10px] text-slate-400">📍 {item.bestPageToFix}</p>
              )}
            </div>
          )}

          {item.relatedFixPlanId && (
            <a
              href="/fix-plan"
              className="inline-flex items-center gap-1 text-[10px] text-geo-400 hover:text-geo-300 transition-colors"
            >
              <ArrowRight size={9} /> View in Fix Plan
            </a>
          )}
        </div>
      )}
    </div>
  );
}

// ── Competitor Card ───────────────────────────────────────────
function CompetitorCard({
  result,
  isOwn = false,
}: {
  result: CompetitorSiteResult;
  isOwn?: boolean;
}) {
  const bestCat = [...result.categoryScores].sort((a, b) => b.score - a.score)[0];
  const worstCat = [...result.categoryScores].sort((a, b) => a.score - b.score)[0];

  return (
    <div className={`rounded-xl border p-4 ${
      isOwn
        ? "border-geo-500/30 bg-geo-600/5"
        : result.error
        ? "border-red-500/20 bg-red-500/5"
        : "border-white/[0.08] bg-white/[0.02]"
    }`}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 mb-0.5">
            {isOwn && <span className="text-[9px] font-bold text-geo-400 bg-geo-600/20 rounded px-1.5 py-0.5">YOU</span>}
            <p className={`text-sm font-bold truncate ${result.error ? "text-slate-500" : "text-white"}`}>
              {result.domain}
            </p>
          </div>
          <p className="text-[10px] text-slate-600 font-mono truncate">{result.url}</p>
        </div>
        {!result.error && (
          <div className="text-right shrink-0">
            <p className={`text-2xl font-black tabular-nums ${scoreColor(result.evidenceScore)}`}>
              {result.evidenceScore}
            </p>
            <p className={`text-[9px] ${scoreColor(result.evidenceScore)}`}>{scoreLabel(result.evidenceScore)}</p>
          </div>
        )}
      </div>

      {result.error ? (
        <p className="text-[11px] text-red-400">{result.error}</p>
      ) : (
        <>
          {/* Mini category bars */}
          <div className="space-y-1.5 mb-3">
            {result.categoryScores.map((cs) => {
              const cfg = CAT_CONFIG[cs.category];
              return (
                <div key={cs.category} className="flex items-center gap-2">
                  <span className={`text-[9px] w-14 shrink-0 ${cfg.color}`}>{cfg.label}</span>
                  <div className="flex-1 h-1 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${cs.score >= 75 ? "bg-emerald-400" : cs.score >= 50 ? "bg-amber-400" : "bg-red-400"}`}
                      style={{ width: `${cs.score}%` }}
                    />
                  </div>
                  <span className="text-[9px] text-slate-500 w-7 text-right tabular-nums">{cs.score}%</span>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2 text-[9px] text-slate-600 mb-2">
            <span>✅ {result.signalsFound.length} signals found</span>
            <span>❌ {result.signalsMissing.length} missing</span>
            <span>📄 {result.pagesFetched}/{result.pagesScanned} pages</span>
            {bestCat && <span className={`${CAT_CONFIG[bestCat.category].color}`}>⬆ {CAT_CONFIG[bestCat.category].label}</span>}
          </div>

          {result.strongestSignals.length > 0 && (
            <div className="mb-1.5">
              <p className="text-[9px] text-emerald-400 mb-1">Strongest signals:</p>
              <div className="flex flex-wrap gap-1">
                {result.strongestSignals.map((s) => (
                  <span key={s.id} className="text-[9px] bg-emerald-500/10 border border-emerald-500/20 rounded px-1.5 py-0.5 text-emerald-400">
                    {s.signalName}
                  </span>
                ))}
              </div>
            </div>
          )}

          {result.weakestSignals.length > 0 && (
            <div>
              <p className="text-[9px] text-red-400 mb-1">Missing (top priority):</p>
              <div className="flex flex-wrap gap-1">
                {result.weakestSignals.map((s) => (
                  <span key={s.id} className="text-[9px] bg-red-500/10 border border-red-500/20 rounded px-1.5 py-0.5 text-red-400">
                    {s.signalName}
                  </span>
                ))}
              </div>
            </div>
          )}

          {worstCat && worstCat.score < 40 && (
            <p className="mt-2 text-[9px] text-amber-400">
              ⚠ Weakest area: {CAT_CONFIG[worstCat.category].label} ({worstCat.score}%)
            </p>
          )}
        </>
      )}
    </div>
  );
}

// ── Category Comparison Table ─────────────────────────────────
function CategoryComparison({ scan }: { scan: CompetitorScan }) {
  if (!scan.ownResult) return null;
  const cats: EvidenceSignalCategory[] = ["technical", "schema", "entity", "content", "trust"];
  const allSites = [
    { result: scan.ownResult, isOwn: true },
    ...scan.competitorResults.filter((c) => !c.error).map((r) => ({ result: r, isOwn: false })),
  ];

  const getCatScore = (result: CompetitorSiteResult, cat: EvidenceSignalCategory): CompetitorCategoryScore | undefined =>
    result.categoryScores.find((c) => c.category === cat);

  return (
    <div className="glass-card overflow-hidden">
      <p className="px-4 pt-4 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
        Category Comparison
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-[11px]">
          <thead>
            <tr className="border-b border-white/[0.06]">
              <th className="text-left px-4 py-2 text-slate-500 font-medium w-24">Category</th>
              {allSites.map(({ result, isOwn }) => (
                <th key={result.domain} className={`text-center px-3 py-2 font-medium truncate max-w-[100px] ${isOwn ? "text-geo-400" : "text-slate-400"}`}>
                  {isOwn ? "You" : result.domain}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cats.map((cat) => {
              const cfg = CAT_CONFIG[cat];
              const CatIcon = cfg.icon;
              return (
                <tr key={cat} className="border-b border-white/[0.04] hover:bg-white/[0.01]">
                  <td className="px-4 py-2">
                    <span className={`flex items-center gap-1 ${cfg.color}`}>
                      <CatIcon size={10} /> {cfg.label}
                    </span>
                  </td>
                  {allSites.map(({ result, isOwn }) => {
                    const cs = getCatScore(result, cat);
                    const score = cs?.score ?? 0;
                    const ourScore = getCatScore(scan.ownResult!, cat)?.score ?? 0;
                    const diff = !isOwn ? score - ourScore : 0;
                    return (
                      <td key={result.domain} className="text-center px-3 py-2">
                        <span className={`font-bold tabular-nums ${scoreColor(score)}`}>{score}%</span>
                        {!isOwn && diff !== 0 && (
                          <span className={`ml-1 text-[9px] ${diff > 0 ? "text-red-400" : "text-emerald-400"}`}>
                            {diff > 0 ? <TrendingUp size={8} className="inline" /> : <TrendingDown size={8} className="inline" />}
                            {Math.abs(diff)}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Score Overview ────────────────────────────────────────────
function ScoreOverview({ scan }: { scan: CompetitorScan }) {
  const summary = scan.comparisonSummary;
  if (!summary) return null;
  const scoreDiffAvg = summary.ourScore - summary.competitorAvgScore;
  const scoreDiffBest = summary.ourScore - summary.bestCompetitorScore;

  const ScorePill = ({ label, score, isOurs }: { label: string; score: number; isOurs?: boolean }) => (
    <div className={`rounded-xl border p-4 text-center flex-1 ${isOurs ? "border-geo-500/30 bg-geo-600/5" : "border-white/[0.08] bg-white/[0.02]"}`}>
      <p className="text-[10px] text-slate-500 mb-1">{label}</p>
      <p className={`text-4xl font-black tabular-nums ${scoreColor(score)}`}>{score}</p>
      <p className={`text-[10px] mt-0.5 ${scoreColor(score)}`}>{scoreLabel(score)}</p>
      <div className="mt-2 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
        <div className={`h-full rounded-full ${score >= 75 ? "bg-emerald-400" : score >= 55 ? "bg-amber-400" : score >= 35 ? "bg-orange-400" : "bg-red-400"}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  );

  return (
    <div className="glass-card p-5">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-4">GEO Score Comparison</p>
      <div className="flex gap-3 mb-4 flex-wrap">
        <ScorePill label="Your Score" score={summary.ourScore} isOurs />
        <ScorePill label="Competitor Average" score={summary.competitorAvgScore} />
        {summary.bestCompetitorDomain && (
          <ScorePill label={`Best: ${summary.bestCompetitorDomain}`} score={summary.bestCompetitorScore} />
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div className="flex items-center gap-2 rounded-lg border border-white/[0.06] px-3 py-2">
          {scoreDiffAvg > 0
            ? <TrendingUp size={14} className="text-emerald-400 shrink-0" />
            : scoreDiffAvg < 0
            ? <TrendingDown size={14} className="text-red-400 shrink-0" />
            : <Minus size={14} className="text-slate-500 shrink-0" />}
          <div>
            <p className={`text-sm font-bold ${scoreDiffAvg > 0 ? "text-emerald-400" : scoreDiffAvg < 0 ? "text-red-400" : "text-slate-400"}`}>
              {scoreDiffAvg > 0 ? "+" : ""}{scoreDiffAvg} pts
            </p>
            <p className="text-[9px] text-slate-600">vs. competitor avg</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-white/[0.06] px-3 py-2">
          {scoreDiffBest > 0
            ? <TrendingUp size={14} className="text-emerald-400 shrink-0" />
            : <TrendingDown size={14} className="text-red-400 shrink-0" />}
          <div>
            <p className={`text-sm font-bold ${scoreDiffBest > 0 ? "text-emerald-400" : "text-red-400"}`}>
              {scoreDiffBest > 0 ? "+" : ""}{scoreDiffBest} pts
            </p>
            <p className="text-[9px] text-slate-600">vs. best competitor</p>
          </div>
        </div>
        <div className="rounded-lg border border-white/[0.06] px-3 py-2">
          <p className="text-sm font-bold text-white tabular-nums">{summary.totalGaps}</p>
          <p className="text-[9px] text-slate-600">total gaps identified</p>
        </div>
        <div className="rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2">
          <p className="text-sm font-bold text-red-400 tabular-nums">{summary.criticalGaps}</p>
          <p className="text-[9px] text-slate-600">critical gaps</p>
        </div>
        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2">
          <p className="text-sm font-bold text-emerald-400 tabular-nums">{summary.ourAdvantages}</p>
          <p className="text-[9px] text-slate-600">your advantages</p>
        </div>
        <div className="rounded-lg border border-geo-500/20 bg-geo-600/5 px-3 py-2">
          <p className="text-sm font-bold text-geo-400 tabular-nums">{summary.marketOpportunities}</p>
          <p className="text-[9px] text-slate-600">market opportunities</p>
        </div>
      </div>
    </div>
  );
}

// ── Progress Card ─────────────────────────────────────────────
function ProgressCard({ progress }: { progress: CompetitorScanProgress }) {
  const pct = progress.totalSites > 0
    ? Math.round((progress.sitesCompleted / progress.totalSites) * 100)
    : 0;
  return (
    <div className="rounded-xl border border-geo-500/20 bg-geo-600/5 p-5">
      <div className="flex items-center gap-2 mb-3">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-geo-400 border-t-transparent" />
        <p className="text-sm font-semibold text-geo-400">Competitor GEO Scan in progress…</p>
      </div>
      <p className="text-xs text-slate-400 mb-1">{progress.stage}</p>
      {progress.currentSiteLabel && (
        <p className="text-[10px] text-slate-600 font-mono mb-3">→ {progress.currentSiteLabel}</p>
      )}
      <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden mb-1">
        <div className="h-full bg-geo-400 rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-[10px] text-slate-500">{progress.sitesCompleted} / {progress.totalSites} sites scanned</p>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────
export default function CompetitorsPage() {
  const [mounted, setMounted] = useState(false);
  const [ownUrl, setOwnUrl] = useState("");
  const [competitorUrls, setCompetitorUrls] = useState<string[]>([""]);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState<CompetitorScanProgress | null>(null);
  const [scan, setScan] = useState<CompetitorScan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "gaps" | "advantages" | "opportunities">("overview");
  const [gapFilter, setGapFilter] = useState<"all" | "critical" | "high" | "medium" | "low">("all");
  const { copiedId, copy } = useCopy();

  useEffect(() => {
    setMounted(true);
    const latest = loadLatestCompetitorScan();
    if (latest) {
      setScan(latest);
      setOwnUrl(latest.ownWebsiteUrl);
      setCompetitorUrls(latest.competitorUrls.length > 0 ? latest.competitorUrls : [""]);
    }
  }, []);

  const addCompetitorUrl = useCallback(() => {
    if (competitorUrls.length < 5) setCompetitorUrls((u) => [...u, ""]);
  }, [competitorUrls.length]);

  const removeCompetitorUrl = useCallback((idx: number) => {
    setCompetitorUrls((u) => u.filter((_, i) => i !== idx));
  }, []);

  const updateCompetitorUrl = useCallback((idx: number, val: string) => {
    setCompetitorUrls((u) => u.map((v, i) => (i === idx ? val : v)));
  }, []);

  const runScan = useCallback(async () => {
    const own = ownUrl.trim();
    const comps = competitorUrls.map((u) => u.trim()).filter(Boolean);
    if (!own || comps.length === 0 || scanning) return;

    setScanning(true);
    setError(null);
    setProgress(null);
    setScan(null);

    try {
      const result = await runCompetitorScan(own, comps, (p) => setProgress(p));
      setScan(result);
      saveCompetitorScan(result);
      setActiveTab("overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed. Please try again.");
    } finally {
      setScanning(false);
      setProgress(null);
    }
  }, [ownUrl, competitorUrls, scanning]);

  // Export: Gap Summary
  const exportGapSummary = useCallback(() => {
    if (!scan?.comparisonSummary) return;
    const s = scan.comparisonSummary;
    const lines = [
      `COMPETITOR GEO COMPARISON — ${scan.ownWebsiteUrl}`,
      `Date: ${new Date(scan.startedAt).toLocaleDateString()}`,
      ``,
      `SCORES`,
      `Our Score: ${s.ourScore}/100`,
      `Competitor Average: ${s.competitorAvgScore}/100`,
      `Best Competitor (${s.bestCompetitorDomain}): ${s.bestCompetitorScore}/100`,
      ``,
      `GAP SUMMARY`,
      `Total Gaps: ${s.totalGaps} | Critical: ${s.criticalGaps} | High: ${s.highGaps}`,
      `Our Advantages: ${s.ourAdvantages} | Market Opportunities: ${s.marketOpportunities}`,
      ``,
      `TOP GAPS TO FIX`,
      ...scan.gapItems.slice(0, 10).map((g) =>
        `[${g.gapSeverity.toUpperCase()}] ${g.signalName} (${g.category}) — ${g.competitorsWithSignal.length} competitor(s) have this`
      ),
      ``,
      `OUR ADVANTAGES`,
      ...scan.advantages.slice(0, 5).map((g) => `✓ ${g.signalName} (${g.category})`),
      ``,
      `Disclaimer: Competitor GEO comparison shows relative signal readiness only. It does not indicate search rankings or guaranteed AI citation differences.`,
    ];
    copy(lines.join("\n"), "export-gap-summary");
  }, [scan, copy]);

  // Export: Developer / Marketing Brief
  const exportBrief = useCallback(() => {
    if (!scan) return;
    const divider = "─".repeat(60);
    const lines = [
      `COMPETITOR GEO COMPARISON — DEVELOPER BRIEF`,
      divider,
      `Our Website:   ${scan.ownWebsiteUrl}`,
      `Competitors:   ${scan.competitorUrls.join(", ")}`,
      `Date:          ${new Date(scan.startedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`,
      ``,
      `SCORE OVERVIEW`,
      divider,
      `Our Score:     ${scan.comparisonSummary?.ourScore ?? "?"}/100`,
      `Comp Average:  ${scan.comparisonSummary?.competitorAvgScore ?? "?"}/100`,
      `Best Comp:     ${scan.comparisonSummary?.bestCompetitorScore ?? "?"}  (${scan.comparisonSummary?.bestCompetitorDomain})`,
      ``,
      `COMPETITOR DETAILS`,
      divider,
      ...scan.competitorResults.map((c) => [
        `${c.domain}: ${c.evidenceScore}/100 — ${c.pagesFetched} pages scanned`,
        `  Strongest: ${c.strongestSignals.map((s) => s.signalName).join(", ") || "none"}`,
        `  Missing:   ${c.weakestSignals.map((s) => s.signalName).join(", ") || "none"}`,
      ].join("\n")),
      ``,
      `CRITICAL & HIGH GAPS (fix these first)`,
      divider,
      ...scan.gapItems
        .filter((g) => g.gapSeverity === "critical" || g.gapSeverity === "high")
        .map((g) => [
          `[${g.gapSeverity.toUpperCase()}] ${g.signalName} (${g.category})`,
          `  Competitors with it: ${g.competitorsWithSignal.join(", ")}`,
          `  Why it matters:      ${g.whyItMatters}`,
          `  Fix:                 ${g.recommendedFix}`,
          g.bestPageToFix ? `  Target page:         ${g.bestPageToFix}` : null,
          g.effortLevel ? `  Effort:              ${g.effortLevel}` : null,
        ].filter(Boolean).join("\n")),
      ``,
      `OUR ADVANTAGES (maintain these)`,
      divider,
      ...scan.advantages.map((g) => `✓ ${g.signalName} (${g.category})`),
      ``,
      `MARKET OPPORTUNITIES (first-mover wins)`,
      divider,
      ...scan.marketOpportunities.slice(0, 5).map((g) =>
        `→ ${g.signalName}: ${g.recommendedFix}`
      ),
      ``,
      divider,
      `Disclaimer: Competitor GEO comparison shows relative signal readiness only.`,
      `It does not indicate search rankings, AI citation guarantee, or traffic differences.`,
      `Competitors showing stronger signals may have improved AI understanding and citation potential.`,
    ];
    copy(lines.join("\n"), "export-brief");
  }, [scan, copy]);

  const filteredGaps = scan
    ? gapFilter === "all" ? scan.gapItems : scan.gapItems.filter((g) => g.gapSeverity === gapFilter)
    : [];

  if (!mounted) return null;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header
        title="Competitor GEO Comparison"
        subtitle="Compare GEO signal readiness against competitors"
        backHref="/dashboard"
      />

      <main className="flex-1 overflow-y-auto">
        {/* Action bar */}
        {scan && (
          <div className="border-b border-white/[0.06] bg-surface-900/50 px-6 py-2">
            <div className="mx-auto max-w-5xl flex items-center gap-2 flex-wrap">
              <span className="text-[10px] text-slate-600 uppercase tracking-widest mr-1">Export:</span>
              <button onClick={exportGapSummary}
                className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1 text-[11px] text-slate-400 hover:text-white hover:border-white/20 transition-colors">
                {copiedId === "export-gap-summary" ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
                {copiedId === "export-gap-summary" ? "Copied!" : "Copy Gap Summary"}
              </button>
              <button onClick={exportBrief}
                className="flex items-center gap-1.5 rounded-lg border border-geo-500/30 bg-geo-600/10 px-3 py-1 text-[11px] text-geo-400 hover:bg-geo-600/20 transition-colors">
                {copiedId === "export-brief" ? <Check size={10} className="text-emerald-400" /> : <ClipboardList size={10} />}
                {copiedId === "export-brief" ? "Copied!" : "Copy Dev Brief"}
              </button>
              <button onClick={() => window.print()}
                className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1 text-[11px] text-slate-400 hover:text-white hover:border-white/20 transition-colors">
                <Printer size={10} /> Print
              </button>
            </div>
          </div>
        )}

        <div className="p-6">
          <div className="mx-auto max-w-5xl space-y-5">

            {/* ── Input Card ─────────────────────────────── */}
            <div className="glass-card p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-1">
                Competitor GEO Scan Setup
              </p>
              <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                Enter your website and up to 5 competitor websites. The tool will scan each site for GEO readiness signals and show you exactly where competitors show stronger AI understanding, trust, and citation signals — and what to fix first.
              </p>

              {/* Own URL */}
              <div className="mb-3">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest mb-1 block">
                  Your Website
                </label>
                <div className="relative">
                  <Globe size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-geo-400" />
                  <input
                    type="url"
                    value={ownUrl}
                    onChange={(e) => setOwnUrl(e.target.value)}
                    placeholder="https://www.yourwebsite.com"
                    disabled={scanning}
                    className="w-full rounded-lg border border-geo-500/30 bg-surface-800 py-2.5 pl-8 pr-3 text-sm text-white placeholder-slate-600 focus:border-geo-500/50 focus:outline-none focus:ring-1 focus:ring-geo-500/20 disabled:opacity-50"
                  />
                </div>
              </div>

              {/* Competitor URLs */}
              <div className="mb-4">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">
                    Competitor Websites ({competitorUrls.length}/5)
                  </label>
                  {competitorUrls.length < 5 && (
                    <button
                      onClick={addCompetitorUrl}
                      disabled={scanning}
                      className="flex items-center gap-1 text-[10px] text-geo-400 hover:text-geo-300 transition-colors disabled:opacity-40"
                    >
                      <Plus size={10} /> Add competitor
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  {competitorUrls.map((u, i) => (
                    <div key={i} className="flex gap-2">
                      <div className="flex-1 relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[9px] text-slate-600 font-mono">{i + 1}</span>
                        <input
                          type="url"
                          value={u}
                          onChange={(e) => updateCompetitorUrl(i, e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && runScan()}
                          placeholder={`https://www.competitor${i + 1}.com`}
                          disabled={scanning}
                          className="w-full rounded-lg border border-white/10 bg-surface-800 py-2.5 pl-7 pr-3 text-sm text-white placeholder-slate-600 focus:border-white/20 focus:outline-none disabled:opacity-50"
                        />
                      </div>
                      {competitorUrls.length > 1 && (
                        <button
                          onClick={() => removeCompetitorUrl(i)}
                          disabled={scanning}
                          className="p-2.5 rounded-lg border border-white/[0.06] text-slate-600 hover:text-red-400 hover:border-red-500/20 transition-colors disabled:opacity-40"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={runScan}
                disabled={scanning || !ownUrl.trim() || !competitorUrls.some((u) => u.trim())}
                className="flex items-center gap-2 rounded-lg bg-geo-gradient px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {scanning ? (
                  <><RefreshCw size={13} className="animate-spin" /> Scanning {progress?.sitesCompleted ?? 0}/{progress?.totalSites ?? "…"} sites…</>
                ) : (
                  <><BarChart3 size={13} /> Run Competitor GEO Scan</>
                )}
              </button>

              {scan && !scanning && (
                <p className="mt-2 text-[10px] text-slate-600">
                  Last scan: {new Date(scan.startedAt).toLocaleString()} · {scan.competitorResults.length} competitors scanned
                </p>
              )}
            </div>

            {/* ── Progress ──────────────────────────────── */}
            {scanning && progress && <ProgressCard progress={progress} />}
            {scanning && !progress && (
              <div className="rounded-xl border border-geo-500/20 bg-geo-600/5 p-5 flex items-center gap-3">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-geo-400 border-t-transparent" />
                <p className="text-sm text-geo-400">Initialising scan…</p>
              </div>
            )}

            {/* ── Error ─────────────────────────────────── */}
            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4 flex items-start gap-3">
                <XCircle size={16} className="text-red-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-400 mb-1">Scan Failed</p>
                  <p className="text-xs text-slate-400">{error}</p>
                </div>
              </div>
            )}

            {/* ── Results ───────────────────────────────── */}
            {scan && !scanning && scan.ownResult && (
              <>
                {/* Score overview */}
                <ScoreOverview scan={scan} />

                {/* Competitor cards grid */}
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-3">
                    Site-by-Site Breakdown
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <CompetitorCard result={scan.ownResult} isOwn />
                    {scan.competitorResults.map((r) => (
                      <CompetitorCard key={r.url} result={r} />
                    ))}
                  </div>
                </div>

                {/* Category comparison table */}
                <CategoryComparison scan={scan} />

                {/* Tabs */}
                <div className="flex gap-1 overflow-x-auto border-b border-white/[0.06]">
                  {([
                    { id: "overview" as const,     label: "Top Gaps",          count: Math.min(scan.gapItems.length, 8) },
                    { id: "gaps" as const,         label: "All Gaps",          count: scan.gapItems.length },
                    { id: "advantages" as const,   label: "Our Advantages",    count: scan.advantages.length },
                    { id: "opportunities" as const,label: "Market Opportunities", count: scan.marketOpportunities.length },
                  ] as const).map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                        activeTab === tab.id ? "border-geo-400 text-geo-400" : "border-transparent text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      {tab.label}
                      <span className={`rounded-full px-1.5 text-[9px] font-bold ${activeTab === tab.id ? "bg-geo-600/30 text-geo-300" : "bg-white/[0.05] text-slate-500"}`}>
                        {tab.count}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Tab: Top Gaps (overview) */}
                {activeTab === "overview" && (
                  <div className="space-y-4">
                    {scan.comparisonSummary && scan.comparisonSummary.topGapSignals.length > 0 && (
                      <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4">
                        <p className="text-xs font-semibold text-red-400 mb-2 flex items-center gap-1.5">
                          <AlertTriangle size={12} /> Priority gaps competitors show stronger readiness on
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {scan.comparisonSummary.topGapSignals.map((sig) => (
                            <span key={sig} className="text-[10px] bg-red-500/10 border border-red-500/20 rounded-full px-2.5 py-0.5 text-red-400">
                              {sig}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="space-y-2">
                      {scan.gapItems
                        .filter((g) => g.gapSeverity === "critical" || g.gapSeverity === "high")
                        .slice(0, 8)
                        .map((g) => <GapCard key={g.id} item={g} />)}
                    </div>
                    {scan.gapItems.filter((g) => g.gapSeverity === "critical" || g.gapSeverity === "high").length === 0 && (
                      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-6 text-center">
                        <CheckCircle2 size={24} className="text-emerald-400 mx-auto mb-2" />
                        <p className="text-sm text-emerald-400">No critical or high gaps found — great GEO readiness!</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab: All Gaps */}
                {activeTab === "gaps" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      <span className="text-[10px] text-slate-600 uppercase tracking-widest self-center">Filter:</span>
                      {(["all", "critical", "high", "medium", "low"] as const).map((f) => (
                        <button
                          key={f}
                          onClick={() => setGapFilter(f)}
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition-colors ${
                            gapFilter === f
                              ? "border-geo-500/50 bg-geo-600/20 text-geo-300"
                              : "border-white/10 text-slate-500 hover:border-white/20"
                          }`}
                        >
                          {f === "all" ? "All Gaps" : SEVERITY_CONFIG[f]?.label ?? f}
                          {f !== "all" && (
                            <span className="ml-1 opacity-70">
                              {scan.gapItems.filter((g) => g.gapSeverity === f).length}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                    {filteredGaps.length === 0 ? (
                      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-8 text-center">
                        <CheckCircle2 size={24} className="text-emerald-400 mx-auto mb-2" />
                        <p className="text-sm text-emerald-400">No gaps in this severity level!</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {filteredGaps.map((g) => <GapCard key={g.id} item={g} />)}
                      </div>
                    )}
                  </div>
                )}

                {/* Tab: Advantages */}
                {activeTab === "advantages" && (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                      <p className="text-xs text-emerald-400 font-semibold mb-1">
                        ✅ Your GEO Advantages ({scan.advantages.length} signals)
                      </p>
                      <p className="text-[11px] text-slate-400">
                        These signals are present on your website but not on competitors. Maintaining them gives you stronger AI readiness and citation potential.
                      </p>
                    </div>
                    {scan.advantages.length === 0 ? (
                      <p className="text-center text-sm text-slate-500 py-6">No exclusive advantages detected — competitors are matching you on all found signals.</p>
                    ) : (
                      <div className="space-y-2">
                        {scan.advantages.map((g) => <GapCard key={g.id} item={g} isAdvantage />)}
                      </div>
                    )}
                  </div>
                )}

                {/* Tab: Market Opportunities */}
                {activeTab === "opportunities" && (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-geo-500/20 bg-geo-600/5 p-4">
                      <p className="text-xs text-geo-400 font-semibold mb-1">
                        🚀 Market Opportunities ({scan.marketOpportunities.length} signals)
                      </p>
                      <p className="text-[11px] text-slate-400">
                        None of the scanned sites have these signals yet. Implementing them first gives you a first-mover GEO advantage in your market.
                      </p>
                    </div>
                    {scan.marketOpportunities.length === 0 ? (
                      <p className="text-center text-sm text-slate-500 py-6">No market opportunities identified — the field is well-covered.</p>
                    ) : (
                      <div className="space-y-2">
                        {scan.marketOpportunities.map((g) => <GapCard key={g.id} item={g} isOpportunity />)}
                      </div>
                    )}
                  </div>
                )}

                {/* Fix Plan CTA */}
                <div className="rounded-xl border border-geo-500/20 bg-geo-600/5 p-4">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <p className="text-sm font-semibold text-geo-400 flex items-center gap-1.5">
                        <Zap size={13} /> Turn competitor gaps into a fix plan
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Your Fix Plan includes competitor-backed badges for all overlapping gap signals.
                      </p>
                    </div>
                    <a
                      href="/fix-plan"
                      className="flex items-center gap-2 rounded-lg bg-geo-gradient px-4 py-2 text-sm font-semibold text-white hover:opacity-90 transition-opacity shrink-0"
                    >
                      View Fix Plan →
                    </a>
                  </div>
                </div>

                {/* Disclaimer */}
                <div className="rounded-xl border border-white/[0.04] p-4">
                  <p className="text-[10px] text-slate-600 leading-relaxed">
                    <strong className="text-slate-500">Disclaimer:</strong> Competitor GEO comparison shows relative signal readiness based on automated HTML analysis only. It does not indicate actual search engine rankings, AI citation counts, or traffic differences. Competitors showing stronger GEO readiness signals may have improved AI understanding, trust, and citation potential — but outcomes depend on many additional factors. Some pages may not be accessible due to bot restrictions or authentication requirements.
                  </p>
                </div>
              </>
            )}

            {/* Empty state */}
            {!scan && !scanning && !error && (
              <div className="rounded-xl border border-white/[0.06] p-10 text-center">
                <BarChart3 size={32} className="text-slate-700 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-500 mb-1">No competitor scan yet</p>
                <p className="text-xs text-slate-600 mb-4">Enter your website and competitor URLs above to begin the comparison.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {["Organization Schema", "FAQ Sections", "Wikidata Links", "Case Studies", "Author Bylines"].map((sig) => (
                    <span key={sig} className="text-[10px] border border-white/[0.06] rounded-full px-2.5 py-1 text-slate-600">{sig}</span>
                  ))}
                </div>
                <p className="text-[10px] text-slate-700 mt-2">…and 20+ more signals compared across all sites</p>
              </div>
            )}

          </div>
        </div>
      </main>
    </div>
  );
}
