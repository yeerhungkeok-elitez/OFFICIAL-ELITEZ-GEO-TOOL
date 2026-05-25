'use client'

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Printer, Check, ClipboardList, BookOpen, Code2, Megaphone,
  AlertTriangle, ChevronRight,
} from "lucide-react";
import {
  loadProfile, loadAnalysis, loadLatestEvidenceScan, loadLatestCompetitorScan,
  loadAITests, loadFixStatuses, loadReportSettings,
} from "@/lib/storage";
import {
  computeAITestSummary, computeQueryGaps, ENGINE_META, VISIBILITY_CONFIG,
} from "@/lib/aiTestEngine";
import { generateFixPlan } from "@/lib/fixPlanEngine";
import type {
  GEOAnalysis, BrandProfile, EvidenceScan, CompetitorScan, AITest,
  FixPlanResult, FixStatus, ReportSettings,
} from "@/types";
import { Header } from "@/components/layout/Header";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Badge } from "@/components/ui/Badge";
import { pillarColor, pillarIcon, scoreLabel } from "@/lib/utils";

// ── Report mode ───────────────────────────────────────────────
type ReportMode = "internal" | "client" | "developer" | "marketing";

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

// ── Text builders (pure, no JSX) ──────────────────────────────
function buildExecSummaryText(
  profile: BrandProfile,
  analysis: GEOAnalysis,
  settings: ReportSettings
): string {
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const { overallScore, overallGrade, pillars, topBlockers, actionPlan } = analysis;

  const pillarArr = Object.entries(pillars).map(([key, p]) => ({ key, score: p.score, label: p.label }));
  const top2 = [...pillarArr].sort((a, b) => b.score - a.score).slice(0, 2);
  const weak2 = [...pillarArr].sort((a, b) => a.score - b.score).slice(0, 2);

  const lines: string[] = [
    "GEO VISIBILITY & AI SEARCH READINESS — EXECUTIVE SUMMARY",
    `${profile.companyName} | ${profile.website}`,
    `${date}${settings.preparedBy ? ` | Prepared by: ${settings.preparedBy}` : ""}${settings.agencyName ? ` | ${settings.agencyName}` : ""}`,
    "",
    `Overall GEO Score: ${Math.round(overallScore)}/100 (Grade ${overallGrade} — ${scoreLabel(overallScore)})`,
    "",
    "STRENGTHS",
    ...top2.map((p) => `• ${p.label}: ${Math.round(p.score)}/100`),
    "",
    "AREAS FOR IMPROVEMENT",
    ...weak2.map((p) => `• ${p.label}: ${Math.round(p.score)}/100`),
  ];

  if (topBlockers.length > 0) {
    lines.push("", "BIGGEST RISK", `• ${topBlockers[0].title}: ${topBlockers[0].description}`);
  }

  const allActions = [...actionPlan.week1_2, ...actionPlan.month1];
  if (allActions.length > 0) {
    lines.push("", "TOP OPPORTUNITY", `• ${allActions[0].title}: ${allActions[0].description}`);
  }

  lines.push(
    "",
    "─────────────────────────────────────────",
    "This assessment improves GEO readiness, AI understanding, trust signals, and citation potential.",
    "It does not guarantee AI citations, rankings, or traffic."
  );

  return lines.join("\n");
}

function buildDeveloperBriefText(
  profile: BrandProfile,
  fixPlan: FixPlanResult,
  settings: ReportSettings
): string {
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  const schemaFixes = fixPlan.fixes.filter(
    (f) => f.category === "Schema" || (f.category === "Entity" && f.steps.some((s) => s.toLowerCase().includes("schema")))
  );
  const techFixes = fixPlan.fixes.filter((f) => f.group === "technical");
  const entityFixes = fixPlan.fixes.filter((f) => f.category === "Entity" && f.priority !== "low");

  const pages = Array.from(new Set(fixPlan.fixes.slice(0, 15).map((f) => f.recommendedPageTarget).filter(Boolean)));

  const lines: string[] = [
    "DEVELOPER BRIEF — GEO TECHNICAL HANDOFF",
    `${profile.companyName} | ${profile.website}`,
    `${date}${settings.preparedBy ? ` | Prepared by: ${settings.preparedBy}` : ""}`,
    "",
    "PAGES TO UPDATE",
    "─────────────────",
    ...pages.slice(0, 8).map((p) => `• ${p}`),
    "",
    "SCHEMA TO ADD",
    "─────────────────",
    ...schemaFixes.slice(0, 6).flatMap((f) => {
      const out = [`• ${f.title}`];
      if (f.steps.length > 0) out.push(`  → ${f.steps[0]}`);
      return out;
    }),
  ];

  if (techFixes.length > 0) {
    lines.push("", "TECHNICAL FIXES", "─────────────────");
    techFixes.slice(0, 5).forEach((f) => lines.push(`• ${f.title}: ${f.whyMatters}`));
  }

  if (entityFixes.length > 0) {
    lines.push("", "ENTITY / IDENTITY", "─────────────────");
    entityFixes.slice(0, 5).forEach((f) => lines.push(`• ${f.title} → ${f.recommendedPageTarget}`));
  }

  lines.push(
    "",
    "VALIDATION STEPS",
    "─────────────────",
    "• Test Organization schema: https://validator.schema.org",
    "• Verify robots.txt allows GPTBot and ClaudeBot",
    "• Check Google Search Console for structured data coverage",
    "• Run website evidence scan again after implementation",
    "• Re-test brand queries in ChatGPT / Gemini 4 weeks post-launch",
    "",
    "PRIORITY ORDER",
    "─────────────────",
    ...fixPlan.fixes.filter((f) => f.priority === "critical").slice(0, 6).map((f, i) => `${i + 1}. [${f.category}] ${f.title}`)
  );

  return lines.join("\n");
}

function buildMarketingBriefText(
  profile: BrandProfile,
  fixPlan: FixPlanResult,
  aiTests: AITest[],
  latestCompScan: CompetitorScan | null,
  settings: ReportSettings
): string {
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  const contentFixes = fixPlan.fixes.filter((f) => f.category === "Content");
  const trustFixes   = fixPlan.fixes.filter((f) => f.category === "Trust" || f.category === "Reputation");
  const gapQueries   = Array.from(
    new Set(
      aiTests
        .filter((t) => t.visibilityStatus === "not_visible" || t.visibilityStatus === "competitor_visible")
        .map((t) => t.query)
    )
  );

  const lines: string[] = [
    "MARKETING BRIEF — GEO CONTENT & TRUST HANDOFF",
    `${profile.companyName} | ${profile.website}`,
    `${date}${settings.preparedBy ? ` | Prepared by: ${settings.preparedBy}` : ""}`,
    "",
    "CONTENT TO CREATE",
    "─────────────────",
    ...contentFixes.slice(0, 8).flatMap((f) => {
      const out = [`• ${f.title}`, `  Page: ${f.recommendedPageTarget}`];
      if (f.steps.length > 0) out.push(`  Action: ${f.steps[0]}`);
      return out;
    }),
    "",
    "PROOF ASSETS TO GATHER",
    "─────────────────",
    ...trustFixes.slice(0, 6).map((f) => `• ${f.title}: ${f.whyMatters}`),
  ];

  if (gapQueries.length > 0) {
    lines.push(
      "",
      "AI TEST QUERIES TO MONITOR",
      "─────────────────",
      ...gapQueries.slice(0, 8).map((q) => `• "${q}"`),
      "Re-test these queries monthly after content improvements."
    );
  }

  if (latestCompScan?.comparisonSummary?.topGapSignals && latestCompScan.comparisonSummary.topGapSignals.length > 0) {
    lines.push(
      "",
      "COMPETITOR GAPS TO CLOSE",
      "─────────────────",
      ...latestCompScan.comparisonSummary.topGapSignals.slice(0, 5).map((s) => `• ${s}`),
      "Competitors show stronger GEO readiness signals that may improve AI understanding, trust, and citation potential."
    );
  }

  lines.push(
    "",
    "THIRD-PARTY TRUST SIGNALS TO BUILD",
    "─────────────────",
    "• Earn 3+ media mentions from industry publications",
    "• Build profiles on relevant directories (Clutch, G2, or industry-specific)",
    "• Request partner or client citations referencing your brand name",
    "• Submit to awards programmes in your industry and region"
  );

  return lines.join("\n");
}

function buildRoadmapText(
  profile: BrandProfile,
  fixPlan: FixPlanResult,
  settings: ReportSettings
): string {
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  const fmt = (f: { title: string; category: string; effort: string; recommendedPageTarget: string }) =>
    [`• [${f.category}] ${f.title}`, `  Page: ${f.recommendedPageTarget}`].join("\n");

  const lines: string[] = [
    "30/60/90-DAY GEO ROADMAP",
    `${profile.companyName} | ${profile.website}`,
    `${date}${settings.preparedBy ? ` | Prepared by: ${settings.preparedBy}` : ""}`,
    "",
    "30 DAYS — FOUNDATION",
    "─────────────────────────────────────────",
    ...fixPlan.roadmap.day30.map(fmt),
    "",
    "60 DAYS — PROOF & CONTENT",
    "─────────────────────────────────────────",
    ...fixPlan.roadmap.day60.map(fmt),
    "",
    "90 DAYS — AUTHORITY & MONITORING",
    "─────────────────────────────────────────",
    ...fixPlan.roadmap.day90.map(fmt),
    "",
    "ONGOING",
    "─────────────────────────────────────────",
    ...fixPlan.roadmap.ongoing.map((f) => `• ${f.title}`),
    "",
    `Total fixes: ${fixPlan.summary.total} | Critical: ${fixPlan.summary.critical} | High: ${fixPlan.summary.high} | Medium: ${fixPlan.summary.medium}`,
  ];

  return lines.join("\n");
}

// ── Main Page ─────────────────────────────────────────────────
export default function ReportPage() {
  const router = useRouter();
  const [profile,        setProfile]        = useState<BrandProfile | null>(null);
  const [analysis,       setAnalysis]       = useState<GEOAnalysis | null>(null);
  const [latestScan,     setLatestScan]     = useState<EvidenceScan | null>(null);
  const [latestCompScan, setLatestCompScan] = useState<CompetitorScan | null>(null);
  const [aiTests,        setAITests]        = useState<AITest[]>([]);
  const [fixPlan,        setFixPlan]        = useState<FixPlanResult | null>(null);
  const [fixStatuses,    setFixStatuses]    = useState<Record<string, FixStatus>>({});
  const [reportSettings, setReportSettings] = useState<ReportSettings>({
    preparedBy: "", agencyName: "", reportNote: "", includeDisclaimer: true, includeDemoWarning: true,
  });
  const [mounted, setMounted]   = useState(false);
  const [reportMode, setReportMode] = useState<ReportMode>("internal");
  const { copiedId, copy } = useCopy();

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
    setFixStatuses(loadFixStatuses());
    setReportSettings(loadReportSettings());
    setFixPlan(generateFixPlan(p, a));
  }, [router]);

  // ── Section visibility ──────────────────────────────────────
  const show = (section: string): boolean => {
    if (reportMode === "internal") return true;
    if (reportMode === "client") {
      return ["cover", "executive", "scores", "evidence", "competitor", "ai-tests", "fix-plan", "roadmap", "disclaimer"].includes(section);
    }
    if (reportMode === "developer") {
      return ["cover", "executive", "scores", "fix-plan", "roadmap", "developer", "disclaimer"].includes(section);
    }
    if (reportMode === "marketing") {
      return ["cover", "executive", "competitor", "ai-tests", "roadmap", "marketing", "disclaimer"].includes(section);
    }
    return true;
  };

  // ── Copy callbacks ──────────────────────────────────────────
  const copyExecSummary = useCallback(() => {
    if (!analysis || !profile) return;
    copy(buildExecSummaryText(profile, analysis, reportSettings), "exec-summary");
  }, [analysis, profile, reportSettings, copy]);

  const copyDevBrief = useCallback(() => {
    if (!fixPlan || !profile) return;
    copy(buildDeveloperBriefText(profile, fixPlan, reportSettings), "dev-brief");
  }, [fixPlan, profile, reportSettings, copy]);

  const copyMarketingBrief = useCallback(() => {
    if (!fixPlan || !profile) return;
    copy(buildMarketingBriefText(profile, fixPlan, aiTests, latestCompScan, reportSettings), "marketing-brief");
  }, [fixPlan, profile, aiTests, latestCompScan, reportSettings, copy]);

  const copyRoadmap = useCallback(() => {
    if (!fixPlan || !profile) return;
    copy(buildRoadmapText(profile, fixPlan, reportSettings), "roadmap");
  }, [fixPlan, profile, reportSettings, copy]);

  if (!mounted || !analysis || !profile) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="animate-spin h-8 w-8 border-2 border-geo-400 border-t-transparent rounded-full" />
      </div>
    );
  }

  const { overallScore, overallGrade, pillars, engines, topBlockers, actionPlan } = analysis;
  const reportDate = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const totalLift  = actionPlan.week1_2.reduce((s, a) => s + a.estimatedLift, 0)
                   + actionPlan.month1.reduce((s, a) => s + a.estimatedLift, 0);

  // AI test summary
  const aiSummary   = aiTests.length > 0 ? computeAITestSummary(aiTests) : null;
  const aiGapQueries = aiTests.length > 0 ? computeQueryGaps(aiTests) : [];
  const aiAvgScore  = aiTests.length > 0 && aiTests.some((t) => t.visibilityScore !== undefined)
    ? Math.round(aiTests.filter((t) => t.visibilityScore !== undefined).reduce((s, t) => s + (t.visibilityScore ?? 0), 0) / aiTests.filter((t) => t.visibilityScore !== undefined).length)
    : null;

  // Fix plan helpers
  const criticalFixes = fixPlan ? fixPlan.fixes.filter((f) => f.priority === "critical") : [];
  const highFixes     = fixPlan ? fixPlan.fixes.filter((f) => f.priority === "high") : [];
  const quickWins     = fixPlan ? fixPlan.fixes.filter((f) => f.group === "quick-win").slice(0, 6) : [];
  const doneCount     = fixPlan ? fixPlan.fixes.filter((f) => fixStatuses[f.id] === "done").length : 0;

  // Pillar entries for display
  const pillarArr = Object.entries(pillars).map(([key, p]) => ({ key, score: p.score, label: p.label, grade: p.grade }));
  const top2Pillars  = [...pillarArr].sort((a, b) => b.score - a.score).slice(0, 2);
  const weak2Pillars = [...pillarArr].sort((a, b) => a.score - b.score).slice(0, 2);

  // Section heading style
  const SH = "mb-4 text-xs font-bold text-white uppercase tracking-widest flex items-center gap-2";
  const SN = "text-[10px] text-slate-600 font-normal normal-case tracking-normal";

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* ── Fixed header (hidden in print) ───────────────────── */}
      <div className="no-print">
        <Header
          title="GEO Visibility Report"
          subtitle={`${profile.companyName} · ${reportDate}`}
          score={overallScore} grade={overallGrade}
          backHref="/dashboard"
          action={
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-400 transition-all hover:border-white/20 hover:text-slate-200"
            >
              <Printer size={12} /> Print
            </button>
          }
        />

        {/* Mode + copy toolbar */}
        <div className="border-b border-white/[0.06] bg-surface-900/80 px-6 py-2 flex flex-wrap items-center gap-3">
          {/* Mode toggle */}
          <div className="flex gap-0.5 rounded-lg border border-white/10 p-0.5">
            {(["internal", "client", "developer", "marketing"] as ReportMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setReportMode(m)}
                className={`px-3 py-1 rounded text-[10px] font-semibold transition-colors capitalize ${
                  reportMode === m
                    ? "bg-geo-600/30 text-geo-300"
                    : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {m === "internal" ? "Full Internal" : m === "client" ? "Client View" : m === "developer" ? "Dev Brief" : "Marketing Brief"}
              </button>
            ))}
          </div>

          {/* Copy buttons */}
          <div className="flex gap-1.5 ml-auto">
            <button
              onClick={copyExecSummary}
              className="flex items-center gap-1 rounded border border-white/10 px-2.5 py-1 text-[10px] font-semibold text-slate-400 hover:text-slate-200 transition-colors"
            >
              {copiedId === "exec-summary" ? <Check size={9} className="text-emerald-400" /> : <ClipboardList size={9} />}
              Exec Summary
            </button>
            <button
              onClick={copyDevBrief}
              disabled={!fixPlan}
              className="flex items-center gap-1 rounded border border-white/10 px-2.5 py-1 text-[10px] font-semibold text-slate-400 hover:text-slate-200 transition-colors disabled:opacity-30"
            >
              {copiedId === "dev-brief" ? <Check size={9} className="text-emerald-400" /> : <Code2 size={9} />}
              Dev Brief
            </button>
            <button
              onClick={copyMarketingBrief}
              disabled={!fixPlan}
              className="flex items-center gap-1 rounded border border-white/10 px-2.5 py-1 text-[10px] font-semibold text-slate-400 hover:text-slate-200 transition-colors disabled:opacity-30"
            >
              {copiedId === "marketing-brief" ? <Check size={9} className="text-emerald-400" /> : <Megaphone size={9} />}
              Marketing Brief
            </button>
            <button
              onClick={copyRoadmap}
              disabled={!fixPlan}
              className="flex items-center gap-1 rounded border border-white/10 px-2.5 py-1 text-[10px] font-semibold text-slate-400 hover:text-slate-200 transition-colors disabled:opacity-30"
            >
              {copiedId === "roadmap" ? <Check size={9} className="text-emerald-400" /> : <BookOpen size={9} />}
              Roadmap
            </button>
          </div>
        </div>
      </div>

      {/* ── Scrollable report ─────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto p-6 report-scroll">
        <div className="mx-auto max-w-4xl space-y-6">

          {/* ════════════════════════════════════════════════════
              SECTION 1 — COVER PAGE
          ════════════════════════════════════════════════════ */}
          {show("cover") && (
            <div id="sec-cover" className="report-section glass-card p-10 text-center">
              {/* Print-only label */}
              <p className="text-[9px] text-slate-600 uppercase tracking-widest mb-6">
                GEO Visibility &amp; AI Search Readiness Report
              </p>
              <h1 className="text-3xl font-black text-white mb-1">{profile.companyName}</h1>
              <p className="text-base text-slate-400 mb-1">{profile.website}</p>
              <p className="text-xs text-slate-600 mb-8">
                {profile.industry} · {profile.country}
              </p>

              <div className="flex justify-center mb-8">
                <div className="rounded-2xl border border-geo-500/20 bg-geo-600/5 px-12 py-8 inline-block">
                  <ScoreRing score={overallScore} grade={overallGrade} size={120} strokeWidth={10} label="Overall GEO Score" />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3 max-w-md mx-auto mb-8">
                {pillarArr.map((p) => (
                  <div key={p.key} className="rounded-lg border border-white/[0.06] p-2 text-center">
                    <p className="text-[9px] text-slate-600">{pillarIcon(p.key)}</p>
                    <p className="text-base font-black tabular-nums" style={{ color: pillarColor(p.key) }}>{Math.round(p.score)}</p>
                    <p className="text-[8px] text-slate-600 capitalize">{p.key}</p>
                  </div>
                ))}
              </div>

              <div className="text-xs text-slate-600 space-y-0.5">
                <p>Report Date: <span className="text-slate-400">{reportDate}</span></p>
                {reportSettings.preparedBy && (
                  <p>Prepared by: <span className="text-slate-400">{reportSettings.preparedBy}</span></p>
                )}
                {reportSettings.agencyName && (
                  <p>Agency: <span className="text-slate-400">{reportSettings.agencyName}</span></p>
                )}
                {reportSettings.reportNote && (
                  <p className="text-slate-500 mt-2 italic">{reportSettings.reportNote}</p>
                )}
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════
              SECTION 2 — EXECUTIVE SUMMARY
          ════════════════════════════════════════════════════ */}
          {show("executive") && (
            <div id="sec-executive" className="report-section glass-card p-6">
              <h2 className={SH}>
                📋 Executive Summary
                <span className={SN}>— Framework-based assessment</span>
              </h2>

              <div className="flex items-start gap-6 mb-6">
                <ScoreRing score={overallScore} grade={overallGrade} size={90} strokeWidth={8} label="GEO Score" />
                <div className="flex-1">
                  <p className="text-sm text-slate-300 leading-relaxed mb-3">
                    <strong className="text-white">{profile.companyName}</strong> has an overall GEO Visibility Score of{" "}
                    <strong className="text-geo-400">{Math.round(overallScore)}/100</strong> (Grade {overallGrade} — {scoreLabel(overallScore)}).
                    {overallScore >= 70
                      ? " AI search engines are likely to find, understand, and recommend your brand."
                      : overallScore >= 50
                      ? " AI search engines may partially recognise your brand, with significant gaps to address."
                      : " AI search engines face barriers to understanding, trusting, and citing your brand."}
                  </p>
                  {totalLift > 0 && (
                    <div className="rounded-lg bg-geo-600/10 border border-geo-500/20 px-3 py-2">
                      <p className="text-xs text-slate-300">
                        <strong className="text-geo-400">Potential lift:</strong> Implementing Week 1–2 and Month 1 actions could improve your score by an estimated{" "}
                        <strong className="text-white">+{Math.min(totalLift, Math.round(100 - overallScore))} points</strong>.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Strengths / Weaknesses / Risk / Opportunity */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 no-break">
                  <p className="text-[10px] font-bold text-emerald-400 uppercase mb-2">✓ Main Strengths</p>
                  <ul className="space-y-1">
                    {top2Pillars.map((p) => (
                      <li key={p.key} className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">{pillarIcon(p.key)} {p.label}</span>
                        <span className="font-bold tabular-nums" style={{ color: pillarColor(p.key) }}>{Math.round(p.score)}/100</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 no-break">
                  <p className="text-[10px] font-bold text-amber-400 uppercase mb-2">⚠ Areas to Improve</p>
                  <ul className="space-y-1">
                    {weak2Pillars.map((p) => (
                      <li key={p.key} className="flex items-center justify-between text-xs">
                        <span className="text-slate-300">{pillarIcon(p.key)} {p.label}</span>
                        <span className="font-bold tabular-nums" style={{ color: pillarColor(p.key) }}>{Math.round(p.score)}/100</span>
                      </li>
                    ))}
                  </ul>
                </div>
                {topBlockers.length > 0 && (
                  <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 no-break">
                    <p className="text-[10px] font-bold text-red-400 uppercase mb-2">🚨 Biggest Risk</p>
                    <p className="text-xs font-semibold text-white mb-1">{topBlockers[0].title}</p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{topBlockers[0].description}</p>
                  </div>
                )}
                {actionPlan.week1_2.length > 0 && (
                  <div className="rounded-xl border border-geo-500/20 bg-geo-600/5 p-4 no-break">
                    <p className="text-[10px] font-bold text-geo-400 uppercase mb-2">🎯 Top Opportunity</p>
                    <p className="text-xs font-semibold text-white mb-1">{actionPlan.week1_2[0].title}</p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{actionPlan.week1_2[0].description}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════
              SECTION 3 — GEO SCORE BREAKDOWN
          ════════════════════════════════════════════════════ */}
          {show("scores") && (
            <div id="sec-scores" className="report-section glass-card p-6">
              <h2 className={SH}>📊 GEO Score Breakdown</h2>

              {/* 4 Pillars */}
              <div className="space-y-4 mb-5">
                {pillarArr.map((p) => (
                  <div key={p.key} className="no-break">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span>{pillarIcon(p.key)}</span>
                        <span className="text-sm font-semibold text-white">{p.label}</span>
                        <Badge variant="grade" grade={p.grade}>{p.grade}</Badge>
                      </div>
                      <span className="text-sm font-bold tabular-nums" style={{ color: pillarColor(p.key) }}>{Math.round(p.score)}/100</span>
                    </div>
                    <ProgressBar score={p.score} color={pillarColor(p.key)} height={6} />
                  </div>
                ))}
              </div>

              {/* Additional metrics */}
              <div className="grid gap-3 sm:grid-cols-3">
                {aiSummary && (
                  <div className="rounded-lg border border-violet-500/20 bg-violet-500/5 p-3 text-center no-break">
                    <p className="text-[9px] text-slate-600 mb-1">AI Prompt Visibility</p>
                    <p className={`text-2xl font-black tabular-nums ${aiSummary.visibilityRate >= 60 ? "text-emerald-400" : aiSummary.visibilityRate >= 30 ? "text-amber-400" : "text-red-400"}`}>
                      {aiSummary.visibilityRate}%
                    </p>
                    <p className="text-[9px] text-slate-600">{aiSummary.total} tests</p>
                  </div>
                )}
                {latestScan && (
                  <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-center no-break">
                    <p className="text-[9px] text-slate-600 mb-1">Evidence Scan Score</p>
                    <p className={`text-2xl font-black tabular-nums ${latestScan.overallEvidenceScore >= 60 ? "text-emerald-400" : latestScan.overallEvidenceScore >= 35 ? "text-amber-400" : "text-red-400"}`}>
                      {latestScan.overallEvidenceScore}
                    </p>
                    <p className="text-[9px] text-slate-600">/100</p>
                  </div>
                )}
                {latestCompScan?.comparisonSummary && (
                  <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3 text-center no-break">
                    <p className="text-[9px] text-slate-600 mb-1">Competitor Gap</p>
                    <p className="text-2xl font-black tabular-nums text-rose-400">
                      {latestCompScan.comparisonSummary.totalGaps}
                    </p>
                    <p className="text-[9px] text-slate-600">gaps identified</p>
                  </div>
                )}
              </div>

              {/* AI Engine scores */}
              <div className="mt-4">
                <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                  AI Engine Citation Likelihood
                  <span className="text-slate-700 normal-case font-normal">(framework estimates)</span>
                </p>
                <div className="grid gap-2 sm:grid-cols-5">
                  {engines.map((eng) => (
                    <div key={eng.id} className={`rounded-lg border ${eng.borderClass} ${eng.bgClass} p-2 text-center`}>
                      <p className="text-base mb-0.5">{eng.emoji}</p>
                      <p className={`text-[9px] font-semibold ${eng.textClass}`}>{eng.name}</p>
                      <p className={`text-lg font-black tabular-nums ${eng.textClass}`}>{Math.round(eng.score)}</p>
                      <p className={`text-[8px] ${eng.citationLikelihood === "high" ? "text-emerald-400" : eng.citationLikelihood === "medium" ? "text-amber-400" : "text-red-400"}`}>
                        {eng.citationLikelihood}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════
              SECTION 4 — EVIDENCE SCAN
          ════════════════════════════════════════════════════ */}
          {show("evidence") && latestScan && (
            <div id="sec-evidence" className="report-section glass-card p-6">
              <h2 className={SH}>🔍 Website Evidence Scan</h2>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-[11px] mb-4">
                <span className="text-slate-400">Score: <strong className="text-emerald-400">{latestScan.overallEvidenceScore}/100</strong></span>
                <span className="text-slate-400">Pages scanned: <strong className="text-white">{latestScan.pagesScanned.length}</strong></span>
                <span className="text-slate-400">Signals found: <strong className="text-emerald-400">{latestScan.signalsFound.length}</strong></span>
                <span className="text-slate-400">Missing/weak: <strong className="text-red-400">{latestScan.signalsMissing.length}</strong></span>
                <span className="text-slate-600">Scanned: {new Date(latestScan.startedAt).toLocaleDateString()}</span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {latestScan.signalsFound.length > 0 && (
                  <div className="no-break">
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-2">Signals Present</p>
                    <div className="flex flex-wrap gap-1">
                      {latestScan.signalsFound
                        .filter((s) => s.priority === "critical" || s.priority === "high")
                        .slice(0, 6)
                        .map((s) => (
                          <span key={s.id} className="rounded-full border border-emerald-500/20 bg-emerald-500/5 px-2 py-0.5 text-[9px] text-emerald-400">
                            ✓ {s.signalName}
                          </span>
                        ))}
                    </div>
                  </div>
                )}
                {latestScan.signalsMissing.length > 0 && (
                  <div className="no-break">
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-2">Critical Gaps</p>
                    <div className="flex flex-wrap gap-1">
                      {latestScan.signalsMissing
                        .filter((s) => s.priority === "critical" || s.priority === "high")
                        .slice(0, 6)
                        .map((s) => (
                          <span key={s.id} className="rounded-full border border-red-500/20 bg-red-500/5 px-2 py-0.5 text-[9px] text-red-400">
                            ✗ {s.signalName}
                          </span>
                        ))}
                    </div>
                  </div>
                )}
              </div>
              {latestScan.signalsMissing.length > 0 && (
                <div className="mt-4 space-y-2">
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest">Top Missing Signals — Fix Priority</p>
                  {latestScan.signalsMissing
                    .filter((s) => s.priority === "critical")
                    .slice(0, 4)
                    .map((s) => (
                      <div key={s.id} className="flex items-start gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 no-break">
                        <ChevronRight size={10} className="text-red-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-semibold text-white">{s.signalName}</p>
                          <p className="text-[10px] text-slate-500 leading-relaxed">{s.recommendedFix}</p>
                        </div>
                      </div>
                    ))}
                </div>
              )}
              <p className="mt-3 text-[10px] text-slate-600">
                <a href="/evidence-scan" className="text-geo-400 hover:underline">View full evidence scan →</a>
              </p>
            </div>
          )}

          {/* ════════════════════════════════════════════════════
              SECTION 5 — COMPETITOR GEO ANALYSIS
          ════════════════════════════════════════════════════ */}
          {show("competitor") && latestCompScan?.comparisonSummary && (
            <div id="sec-competitor" className="report-section glass-card p-6">
              <h2 className={SH}>📊 Competitor GEO Gap Analysis</h2>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-[11px] mb-4">
                <span className="text-slate-400">Our score: <strong className="text-rose-400">{latestCompScan.comparisonSummary.ourScore}/100</strong></span>
                <span className="text-slate-400">Competitor avg: <strong className="text-white">{latestCompScan.comparisonSummary.competitorAvgScore}/100</strong></span>
                <span className="text-slate-400">Best competitor: <strong className="text-white">{latestCompScan.comparisonSummary.bestCompetitorScore}/100</strong></span>
                <span className="text-slate-400">Total gaps: <strong className="text-amber-400">{latestCompScan.comparisonSummary.totalGaps}</strong></span>
                <span className="text-slate-400">Critical gaps: <strong className="text-red-400">{latestCompScan.comparisonSummary.criticalGaps}</strong></span>
                <span className="text-slate-400">Our advantages: <strong className="text-emerald-400">{latestCompScan.comparisonSummary.ourAdvantages}</strong></span>
              </div>

              {latestCompScan.comparisonSummary.topGapSignals.length > 0 && (
                <div className="mb-4 no-break">
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-2">
                    Competitor GEO Signals We Are Missing
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {latestCompScan.comparisonSummary.topGapSignals.map((sig) => (
                      <span key={sig} className="rounded-full border border-rose-500/20 bg-rose-500/5 px-2 py-0.5 text-[9px] text-rose-400">
                        {sig}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 no-break">
                <p className="text-[10px] text-amber-400 font-semibold mb-1">⚠ Important Note</p>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Competitors show stronger GEO readiness signals that may improve AI understanding, trust, and citation potential. This does not mean they rank higher because of any single factor — GEO is multi-dimensional.
                </p>
              </div>

              <p className="mt-3 text-[10px] text-slate-600">
                <a href="/competitors" className="text-rose-400 hover:underline">View full competitor comparison →</a>
              </p>
            </div>
          )}

          {/* ════════════════════════════════════════════════════
              SECTION 6 — AI PROMPT TEST SUMMARY
          ════════════════════════════════════════════════════ */}
          {show("ai-tests") && aiTests.length > 0 && aiSummary && (
            <div id="sec-ai-tests" className="report-section glass-card p-6">
              <h2 className={SH}>🧪 AI Prompt Visibility Test Summary</h2>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-[11px] mb-4">
                <span className="text-slate-400">Tests: <strong className="text-white">{aiSummary.total}</strong></span>
                <span className="text-slate-400">Visibility rate: <strong className={aiSummary.visibilityRate >= 60 ? "text-emerald-400" : aiSummary.visibilityRate >= 30 ? "text-amber-400" : "text-red-400"}>{aiSummary.visibilityRate}%</strong></span>
                <span className="text-slate-400">Brand mention rate: <strong className="text-white">{aiSummary.brandMentionRate}%</strong></span>
                <span className="text-slate-400">Website cited: <strong className="text-emerald-400">{aiSummary.websiteCitedCount}</strong></span>
                {aiAvgScore !== null && <span className="text-slate-400">Avg score: <strong className={aiAvgScore >= 50 ? "text-emerald-400" : aiAvgScore >= 25 ? "text-amber-400" : "text-red-400"}>{aiAvgScore}/100</strong></span>}
                {aiSummary.bestEngine && <span className="text-slate-400">Best engine: <strong className="text-white">{ENGINE_META[aiSummary.bestEngine].emoji} {ENGINE_META[aiSummary.bestEngine].label}</strong></span>}
                {aiSummary.worstEngine && <span className="text-slate-400">Weakest: <strong className="text-white">{ENGINE_META[aiSummary.worstEngine].emoji} {ENGINE_META[aiSummary.worstEngine].label}</strong></span>}
              </div>

              {/* Latest test results */}
              <div className="space-y-1 mb-4">
                <p className="text-[9px] text-slate-600 uppercase tracking-widest mb-1.5">Latest Test Results</p>
                {[...aiTests].reverse().slice(0, 6).map((t) => {
                  const vis = VISIBILITY_CONFIG[t.visibilityStatus];
                  const eng = ENGINE_META[t.engine];
                  return (
                    <div key={t.id} className="flex items-center gap-2 text-[10px]">
                      <span className={`font-bold shrink-0 ${vis.color}`}>{vis.icon}</span>
                      <span className="text-slate-400 shrink-0">{eng.emoji} {eng.label}</span>
                      <span className="text-slate-600 truncate">&ldquo;{t.query}&rdquo;</span>
                      <span className={`font-semibold shrink-0 ${vis.color}`}>{vis.label}</span>
                      {t.visibilityScore !== undefined && (
                        <span className="text-slate-600 shrink-0 tabular-nums">{t.visibilityScore}/100</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Gap queries */}
              {aiGapQueries.length > 0 && (
                <div className="rounded-lg border border-orange-500/20 bg-orange-500/5 p-3 no-break">
                  <p className="text-[10px] font-bold text-orange-400 mb-1.5">
                    {aiGapQueries.length} Query Gap{aiGapQueries.length !== 1 ? "s" : ""} — brand absent from AI answers
                  </p>
                  <div className="space-y-0.5">
                    {aiGapQueries.slice(0, 4).map((gap, i) => (
                      <p key={i} className="text-[10px] text-slate-400">• &ldquo;{gap.query}&rdquo; — {gap.engines.length} engine{gap.engines.length !== 1 ? "s" : ""}</p>
                    ))}
                  </div>
                </div>
              )}

              <p className="mt-3 text-[10px] text-slate-600">
                ⚠️ AI answers vary by engine, model, user location, date, account context, and browsing/search mode.
                Manual tests should be used as directional evidence, not guaranteed ranking data.{" "}
                <a href="/ai-tests" className="text-violet-400 hover:underline">View all tests →</a>
              </p>
            </div>
          )}

          {/* ════════════════════════════════════════════════════
              SECTION 7 — PRIORITY FIX PLAN
          ════════════════════════════════════════════════════ */}
          {show("fix-plan") && fixPlan && (
            <div id="sec-fix-plan" className="report-section glass-card p-6">
              <h2 className={SH}>⚡ Priority Fix Plan</h2>

              {/* Summary stats */}
              <div className="grid grid-cols-5 gap-2 mb-5">
                {[
                  { label: "Total", value: fixPlan.summary.total, color: "text-white" },
                  { label: "Critical", value: fixPlan.summary.critical, color: "text-red-400" },
                  { label: "High", value: fixPlan.summary.high, color: "text-orange-400" },
                  { label: "Medium", value: fixPlan.summary.medium, color: "text-amber-400" },
                  { label: "Done", value: doneCount, color: "text-emerald-400" },
                ].map((s) => (
                  <div key={s.label} className="rounded-lg border border-white/[0.06] p-2 text-center">
                    <p className={`text-xl font-black tabular-nums ${s.color}`}>{s.value}</p>
                    <p className="text-[9px] text-slate-600">{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Critical fixes */}
              {criticalFixes.length > 0 && (
                <div className="mb-4">
                  <p className="text-[10px] font-bold text-red-400 uppercase mb-2">🚨 Critical — Fix First</p>
                  <div className="space-y-2">
                    {criticalFixes.slice(0, 5).map((f) => (
                      <div key={f.id} className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 no-break">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <p className="text-xs font-semibold text-white">{f.title}</p>
                          <span className="text-[9px] shrink-0 text-slate-600">[{f.category}] [{f.effort}]</span>
                        </div>
                        <p className="text-[10px] text-slate-400 mb-1">{f.whyMatters}</p>
                        <p className="text-[9px] text-slate-600">→ {f.recommendedPageTarget}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick wins */}
              {quickWins.length > 0 && (
                <div className="mb-4">
                  <p className="text-[10px] font-bold text-geo-400 uppercase mb-2">⚡ Quick Wins</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {quickWins.map((f) => (
                      <div key={f.id} className="rounded-lg border border-geo-500/20 bg-geo-600/5 p-3 no-break">
                        <p className="text-xs font-semibold text-white mb-1">{f.title}</p>
                        <p className="text-[9px] text-slate-500">→ {f.recommendedPageTarget}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* High priority (non-quick-win) */}
              {highFixes.filter((f) => f.group !== "quick-win").length > 0 && (
                <div>
                  <p className="text-[10px] font-bold text-orange-400 uppercase mb-2">🔶 High Priority</p>
                  <div className="space-y-2">
                    {highFixes.filter((f) => f.group !== "quick-win").slice(0, 4).map((f) => (
                      <div key={f.id} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 no-break">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-white">{f.title}</p>
                          <span className="text-[9px] shrink-0 text-slate-600">[{f.category}]</span>
                        </div>
                        <p className="text-[9px] text-slate-500 mt-0.5">→ {f.recommendedPageTarget}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <p className="mt-3 text-[10px] text-slate-600">
                <a href="/fix-plan" className="text-geo-400 hover:underline">View full fix plan with step-by-step instructions →</a>
              </p>
            </div>
          )}

          {/* ════════════════════════════════════════════════════
              SECTION 8 — 30/60/90-DAY ROADMAP
          ════════════════════════════════════════════════════ */}
          {show("roadmap") && fixPlan && (
            <div id="sec-roadmap" className="report-section glass-card p-6">
              <h2 className={SH}>
                🗓 30/60/90-Day GEO Roadmap
                <button
                  onClick={copyRoadmap}
                  className="ml-auto no-print flex items-center gap-1 rounded border border-white/10 px-2 py-0.5 text-[9px] text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {copiedId === "roadmap" ? <Check size={8} /> : <ClipboardList size={8} />} Copy
                </button>
              </h2>

              {[
                { label: "30 Days", subtitle: "Foundation — schema, entity, quick wins", items: fixPlan.roadmap.day30, color: "text-emerald-400", border: "border-emerald-500/20", bg: "bg-emerald-500/5" },
                { label: "60 Days", subtitle: "Proof & Content — FAQs, citations, trust", items: fixPlan.roadmap.day60, color: "text-content-400", border: "border-content-500/20", bg: "bg-content-500/5" },
                { label: "90 Days", subtitle: "Authority & Monitoring — media, awards, re-test", items: fixPlan.roadmap.day90, color: "text-geo-400", border: "border-geo-500/20", bg: "bg-geo-500/5" },
                { label: "Ongoing", subtitle: "Sustain — re-test AI queries, refresh content", items: fixPlan.roadmap.ongoing, color: "text-slate-400", border: "border-slate-500/20", bg: "bg-slate-500/5" },
              ].map((phase) => (
                <div key={phase.label} className={`rounded-xl border ${phase.border} ${phase.bg} p-4 mb-3 no-break`}>
                  <div className="flex items-center gap-3 mb-3">
                    <span className={`rounded-lg px-2.5 py-0.5 text-xs font-bold border ${phase.border} ${phase.color} bg-white/5`}>
                      {phase.label}
                    </span>
                    <span className="text-[10px] text-slate-500">{phase.subtitle}</span>
                  </div>
                  <div className="space-y-1.5">
                    {phase.items.length === 0 ? (
                      <p className="text-[10px] text-slate-600 italic">No specific actions for this phase.</p>
                    ) : (
                      phase.items.slice(0, 8).map((f) => (
                        <div key={f.id} className="flex items-start gap-2 text-[11px]">
                          <span className="shrink-0 text-slate-600 mt-0.5">•</span>
                          <span className="text-slate-300">{f.title}</span>
                          <span className="text-slate-600 ml-auto shrink-0">[{f.category}]</span>
                        </div>
                      ))
                    )}
                    {phase.items.length > 8 && (
                      <p className="text-[9px] text-slate-600">+{phase.items.length - 8} more actions in fix plan</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ════════════════════════════════════════════════════
              SECTION 9 — DEVELOPER BRIEF
          ════════════════════════════════════════════════════ */}
          {show("developer") && fixPlan && (
            <div id="sec-developer" className="report-section glass-card p-6">
              <h2 className={SH}>
                <Code2 size={14} className="text-sky-400" /> Developer Brief
                <span className={SN}>— Technical GEO handoff</span>
                <button
                  onClick={copyDevBrief}
                  className="ml-auto no-print flex items-center gap-1 rounded border border-white/10 px-2 py-0.5 text-[9px] text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {copiedId === "dev-brief" ? <Check size={8} /> : <ClipboardList size={8} />} Copy
                </button>
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                {/* Pages to update */}
                <div className="no-break">
                  <p className="text-[10px] font-bold text-sky-400 uppercase mb-2">Pages to Update</p>
                  <div className="space-y-1">
                    {Array.from(new Set(fixPlan.fixes.slice(0, 12).map((f) => f.recommendedPageTarget).filter(Boolean)))
                      .slice(0, 6)
                      .map((page, i) => (
                        <p key={i} className="text-[10px] text-slate-400 flex items-start gap-1">
                          <ChevronRight size={9} className="text-sky-400 shrink-0 mt-0.5" />
                          {page}
                        </p>
                      ))}
                  </div>
                </div>

                {/* Schema to add */}
                <div className="no-break">
                  <p className="text-[10px] font-bold text-sky-400 uppercase mb-2">Schema to Add</p>
                  <div className="space-y-1">
                    {fixPlan.fixes
                      .filter((f) => f.category === "Schema" || f.title.toLowerCase().includes("schema"))
                      .slice(0, 5)
                      .map((f) => (
                        <p key={f.id} className="text-[10px] text-slate-400 flex items-start gap-1">
                          <ChevronRight size={9} className="text-sky-400 shrink-0 mt-0.5" />
                          {f.title}
                        </p>
                      ))}
                  </div>
                </div>

                {/* Validation checklist */}
                <div className="sm:col-span-2 no-break">
                  <p className="text-[10px] font-bold text-sky-400 uppercase mb-2">Validation Checklist</p>
                  <div className="grid gap-1 sm:grid-cols-2">
                    {[
                      "Test Organization schema at validator.schema.org",
                      "Verify robots.txt allows GPTBot and ClaudeBot",
                      "Check Google Search Console structured data report",
                      "Confirm sameAs links are crawlable and return 200",
                      "Run evidence scan again post-implementation",
                      "Re-test brand queries in ChatGPT / Gemini after 4 weeks",
                    ].map((step, i) => (
                      <p key={i} className="text-[10px] text-slate-400 flex items-start gap-1">
                        <span className="text-sky-400 shrink-0">□</span> {step}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════
              SECTION 10 — MARKETING BRIEF
          ════════════════════════════════════════════════════ */}
          {show("marketing") && fixPlan && (
            <div id="sec-marketing" className="report-section glass-card p-6">
              <h2 className={SH}>
                <Megaphone size={14} className="text-amber-400" /> Marketing Brief
                <span className={SN}>— Content &amp; trust handoff</span>
                <button
                  onClick={copyMarketingBrief}
                  className="ml-auto no-print flex items-center gap-1 rounded border border-white/10 px-2 py-0.5 text-[9px] text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {copiedId === "marketing-brief" ? <Check size={8} /> : <ClipboardList size={8} />} Copy
                </button>
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                {/* Content to create */}
                <div className="no-break">
                  <p className="text-[10px] font-bold text-amber-400 uppercase mb-2">Content to Create</p>
                  <div className="space-y-2">
                    {fixPlan.fixes
                      .filter((f) => f.category === "Content")
                      .slice(0, 5)
                      .map((f) => (
                        <div key={f.id}>
                          <p className="text-[10px] text-slate-300 font-semibold">{f.title}</p>
                          <p className="text-[9px] text-slate-600">→ {f.recommendedPageTarget}</p>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Proof assets */}
                <div className="no-break">
                  <p className="text-[10px] font-bold text-amber-400 uppercase mb-2">Proof Assets to Gather</p>
                  <div className="space-y-1">
                    {fixPlan.fixes
                      .filter((f) => f.category === "Trust" || f.category === "Reputation")
                      .slice(0, 5)
                      .map((f) => (
                        <p key={f.id} className="text-[10px] text-slate-400 flex items-start gap-1">
                          <ChevronRight size={9} className="text-amber-400 shrink-0 mt-0.5" />
                          {f.title}
                        </p>
                      ))}
                  </div>
                </div>

                {/* AI query monitoring */}
                {aiGapQueries.length > 0 && (
                  <div className="no-break">
                    <p className="text-[10px] font-bold text-amber-400 uppercase mb-2">AI Queries to Monitor</p>
                    <div className="space-y-0.5">
                      {aiGapQueries.slice(0, 5).map((gap, i) => (
                        <p key={i} className="text-[10px] text-slate-400">&ldquo;{gap.query}&rdquo;</p>
                      ))}
                    </div>
                    <p className="text-[9px] text-slate-600 mt-1">Re-test monthly after content improvements</p>
                  </div>
                )}

                {/* Third-party signals */}
                <div className="no-break">
                  <p className="text-[10px] font-bold text-amber-400 uppercase mb-2">Third-Party Trust Signals</p>
                  <div className="space-y-1">
                    {[
                      "Earn 3+ media mentions from industry publications",
                      "Build profiles on Clutch, G2, or relevant directories",
                      "Request partner citations referencing brand name",
                      "Submit to industry award programmes",
                    ].map((item, i) => (
                      <p key={i} className="text-[10px] text-slate-400 flex items-start gap-1">
                        <ChevronRight size={9} className="text-amber-400 shrink-0 mt-0.5" />
                        {item}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════
              SECTION 11 — DISCLAIMER
          ════════════════════════════════════════════════════ */}
          {show("disclaimer") && reportSettings.includeDisclaimer && (
            <div id="sec-disclaimer" className="rounded-xl border border-white/[0.06] p-5 text-center">
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-2">Report Disclaimer</p>
              <p className="text-[11px] text-slate-600 leading-relaxed max-w-2xl mx-auto">
                This report is based on GEO diagnostic frameworks, website evidence scans, competitor signal comparison, and manual AI prompt test records.
                It does not guarantee rankings, AI citations, traffic, or inclusion in AI-generated answers.
                AI responses vary by engine, model, date, user location, search mode, and context.
                The recommendations in this report improve GEO readiness, AI understanding, trust signals, and citation potential.
              </p>
              <p className="mt-3 text-[10px] text-slate-700">
                Generated by GEO Visibility Tool · Powered by SEO/GEO Skills Library v9.9.9 ·{" "}
                Skills: geo-content-optimizer, entity-optimizer, domain-authority-auditor, content-quality-auditor · {reportDate}
              </p>
              {reportSettings.includeDemoWarning && (
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-4 py-2 text-left max-w-2xl mx-auto">
                  <AlertTriangle size={11} className="text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-amber-300">
                    AI Engine scores are framework-based estimates, not live AI search results. Re-run after implementing fixes.
                  </p>
                </div>
              )}
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
