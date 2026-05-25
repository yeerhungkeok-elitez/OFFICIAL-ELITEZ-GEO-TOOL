'use client'

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, RefreshCw, Zap, Info, FileText, Check } from "lucide-react";
import { loadProfile, clearAllData, saveProfile, saveAnalysis, loadReportSettings, saveReportSettings } from "@/lib/storage";
import type { BrandProfile, ReportSettings } from "@/types";
import { generateAnalysis } from "@/lib/scoring/overallScore";
import { DEMO_PROFILE, DEMO_HIGH_SCORE_PROFILE } from "@/lib/demoData";
import { Header } from "@/components/layout/Header";

export default function SettingsPage() {
  const router = useRouter();
  const [profile, setProfile]     = useState<BrandProfile | null>(null);
  const [mounted, setMounted]     = useState(false);
  const [cleared, setCleared]     = useState(false);
  const [reportSaved, setReportSaved] = useState(false);
  const [reportSettings, setReportSettings] = useState<ReportSettings>({
    preparedBy: "", agencyName: "", reportNote: "", includeDisclaimer: true, includeDemoWarning: true,
  });

  useEffect(() => {
    setMounted(true);
    setProfile(loadProfile());
    setReportSettings(loadReportSettings());
  }, []);

  function handleSaveReportSettings() {
    saveReportSettings(reportSettings);
    setReportSaved(true);
    setTimeout(() => setReportSaved(false), 2000);
  }

  function handleClearData() {
    if (confirm("Clear all brand data? This cannot be undone.")) {
      clearAllData();
      setProfile(null);
      setCleared(true);
    }
  }

  function handleLoadDemo(variant: "standard" | "high") {
    const p = variant === "high" ? DEMO_HIGH_SCORE_PROFILE : DEMO_PROFILE;
    const a = generateAnalysis(p);
    saveProfile(p);
    saveAnalysis(a);
    setProfile(p);
    router.push("/dashboard");
  }

  function handleRegenerate() {
    if (!profile) return;
    const a = generateAnalysis(profile);
    saveAnalysis(a);
    router.push("/dashboard");
  }

  if (!mounted) return null;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header title="Settings" subtitle="Brand data · Demo controls · Framework reference" backHref="/dashboard" />

      <main className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-2xl space-y-5">

          {/* Current brand */}
          {profile && (
            <div className="glass-card p-5">
              <p className="mb-3 text-xs font-semibold text-slate-500 uppercase tracking-widest">Current Brand Profile</p>
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div>
                  <p className="text-slate-500">Company</p>
                  <p className="text-white font-semibold mt-0.5">{profile.companyName}</p>
                </div>
                <div>
                  <p className="text-slate-500">Website</p>
                  <p className="text-white font-semibold mt-0.5 truncate">{profile.website}</p>
                </div>
                <div>
                  <p className="text-slate-500">Industry</p>
                  <p className="text-white font-semibold mt-0.5">{profile.industry}</p>
                </div>
                <div>
                  <p className="text-slate-500">Country</p>
                  <p className="text-white font-semibold mt-0.5">{profile.country || "—"}</p>
                </div>
                {profile.targetQueries.length > 0 && (
                  <div className="col-span-2">
                    <p className="text-slate-500">Target Queries</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {profile.targetQueries.map((q, i) => (
                        <span key={i} className="rounded-full bg-geo-600/10 border border-geo-500/20 px-2 py-0.5 text-[10px] text-geo-400">{q}</span>
                      ))}
                    </div>
                  </div>
                )}
                <div className="col-span-2">
                  <p className="text-slate-500">Last updated</p>
                  <p className="text-white mt-0.5">{new Date(profile.updatedAt).toLocaleString()}</p>
                </div>
              </div>
              <div className="mt-4 flex gap-2 flex-wrap">
                <button onClick={() => router.push("/")}
                  className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-400 transition-all hover:border-white/20 hover:text-white">
                  Edit Brand
                </button>
                <button onClick={handleRegenerate}
                  className="flex items-center gap-1.5 rounded-lg border border-geo-500/30 bg-geo-600/10 px-3 py-1.5 text-xs font-semibold text-geo-400 transition-all hover:bg-geo-600/20">
                  <RefreshCw size={11} /> Re-run Analysis
                </button>
              </div>
            </div>
          )}

          {/* Demo data */}
          <div className="glass-card p-5">
            <p className="mb-3 text-xs font-semibold text-slate-500 uppercase tracking-widest flex items-center gap-2">
              <Zap size={11} className="text-geo-400" /> Demo Data
            </p>
            <p className="text-xs text-slate-400 mb-4">Load a pre-configured brand profile to explore the tool without filling in a form.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button onClick={() => handleLoadDemo("standard")}
                className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-left transition-all hover:border-geo-500/30 hover:bg-geo-600/5">
                <p className="text-sm font-bold text-white mb-1">🌏 Elitez Asia</p>
                <p className="text-[11px] text-slate-500">Staffing agency, Singapore. Mid-range GEO score — realistic scenario with common gaps.</p>
                <p className="text-[10px] text-slate-600 mt-2">Expected score: ~38-45</p>
              </button>
              <button onClick={() => handleLoadDemo("high")}
                className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-left transition-all hover:border-emerald-500/30 hover:bg-emerald-600/5">
                <p className="text-sm font-bold text-white mb-1">🚀 TechLeader Corp</p>
                <p className="text-[11px] text-slate-500">Tech company, US. High GEO score — fully optimized brand for comparison.</p>
                <p className="text-[10px] text-slate-600 mt-2">Expected score: ~75-85</p>
              </button>
            </div>
          </div>

          {/* Report Settings */}
          <div className="glass-card p-5">
            <p className="mb-3 text-xs font-semibold text-slate-500 uppercase tracking-widest flex items-center gap-2">
              <FileText size={11} className="text-violet-400" /> Report Settings
            </p>
            <p className="text-xs text-slate-400 mb-4">These details appear on the cover page and briefs of the exported GEO report.</p>
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">Prepared By</label>
                  <input
                    value={reportSettings.preparedBy}
                    onChange={(e) => setReportSettings((s) => ({ ...s, preparedBy: e.target.value }))}
                    placeholder="e.g. Jane Smith"
                    className="w-full rounded-lg border border-white/10 bg-surface-800 px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-geo-500/50 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">Agency / Company</label>
                  <input
                    value={reportSettings.agencyName}
                    onChange={(e) => setReportSettings((s) => ({ ...s, agencyName: e.target.value }))}
                    placeholder="e.g. Xince Digital"
                    className="w-full rounded-lg border border-white/10 bg-surface-800 px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-geo-500/50 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">Report Note</label>
                <textarea
                  value={reportSettings.reportNote}
                  onChange={(e) => setReportSettings((s) => ({ ...s, reportNote: e.target.value }))}
                  placeholder="Optional note shown on the cover page (e.g. 'Initial audit — Q2 2026')"
                  rows={2}
                  className="w-full rounded-lg border border-white/10 bg-surface-800 px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-geo-500/50 focus:outline-none resize-none"
                />
              </div>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reportSettings.includeDisclaimer}
                    onChange={(e) => setReportSettings((s) => ({ ...s, includeDisclaimer: e.target.checked }))}
                    className="rounded"
                  />
                  <span className="text-xs text-slate-400">Include disclaimer</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reportSettings.includeDemoWarning}
                    onChange={(e) => setReportSettings((s) => ({ ...s, includeDemoWarning: e.target.checked }))}
                    className="rounded"
                  />
                  <span className="text-xs text-slate-400">Include demo warnings</span>
                </label>
              </div>
              <button
                onClick={handleSaveReportSettings}
                className="flex items-center gap-1.5 rounded-lg bg-geo-600 hover:bg-geo-500 px-4 py-2 text-xs font-bold text-white transition-colors"
              >
                {reportSaved ? <Check size={11} /> : <FileText size={11} />}
                {reportSaved ? "Saved!" : "Save Report Settings"}
              </button>
            </div>
          </div>

          {/* Skills framework reference */}
          <div className="glass-card p-5">
            <p className="mb-3 text-xs font-semibold text-slate-500 uppercase tracking-widest flex items-center gap-2">
              <Info size={11} /> Framework Reference
            </p>
            <div className="space-y-3">
              {[
                { name: "entity-optimizer", version: "9.9.9", description: "47 signals across 4 priority tiers (P1-P4). Audits, builds, and maintains entity identity across search engines and AI systems.", score: "Entity Recognition (30%)" },
                { name: "domain-authority-auditor", version: "9.9.9", description: "CITE framework — 40 items across 4 dimensions: Credibility, Identity, Trust, Evidence. Veto items: T03, T05, T09.", score: "CITE Trust (25%)" },
                { name: "geo-content-optimizer", version: "9.9.9", description: "5-step GEO analysis: Definitions, Factual Density, Structure, Freshness, Authority. Engine-specific citation pattern weights.", score: "GEO Content (25%)" },
                { name: "content-quality-auditor", version: "9.9.9", description: "CORE-EEAT framework — 80 items across 8 dimensions. GEO Score = CORE avg; SEO Score = EEAT avg. Veto items: T04, C01, R10.", score: "CORE-EEAT Quality (20%)" },
              ].map((skill) => (
                <div key={skill.name} className="rounded-lg border border-white/[0.06] p-3">
                  <div className="flex items-center justify-between mb-1">
                    <code className="text-xs text-geo-400">{skill.name}</code>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-600">v{skill.version}</span>
                      <span className="text-[10px] rounded-full bg-geo-600/10 border border-geo-500/20 px-2 py-0.5 text-geo-400">{skill.score}</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">{skill.description}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-slate-600">
              Skills library: <code className="text-slate-500">seo-geo-claude-skills</code> v9.9.9 by aaron-he-zhu · Apache-2.0
            </p>
          </div>

          {/* Overall score formula */}
          <div className="glass-card p-5">
            <p className="mb-3 text-xs font-semibold text-slate-500 uppercase tracking-widest">Score Formula</p>
            <div className="rounded-lg bg-surface-700 p-4 font-mono text-xs text-slate-300">
              <p>GEO Visibility Score =</p>
              <p className="mt-2 pl-4">Entity Recognition × <strong className="text-entity-400">0.30</strong></p>
              <p className="pl-4">+ CITE Trust × <strong className="text-trust-400">0.25</strong></p>
              <p className="pl-4">+ GEO Content × <strong className="text-content-400">0.25</strong></p>
              <p className="pl-4">+ CORE-EEAT Quality × <strong className="text-quality-400">0.20</strong></p>
            </div>
          </div>

          {/* Danger zone */}
          <div className="glass-card border border-red-500/20 p-5">
            <p className="mb-3 text-xs font-semibold text-red-400 uppercase tracking-widest">Danger Zone</p>
            {cleared && (
              <div className="mb-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-xs text-emerald-400">
                All data cleared. <a href="/" className="underline">Start fresh →</a>
              </div>
            )}
            <button onClick={handleClearData}
              className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-400 transition-all hover:bg-red-500/20">
              <Trash2 size={12} /> Clear All Brand Data
            </button>
            <p className="mt-2 text-[10px] text-slate-600">This removes your brand profile and analysis from localStorage. Cannot be undone.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
