'use client'

import React, { useEffect, useState, useCallback } from "react";
import {
  FlaskConical, Plus, Trash2, ChevronDown, ChevronUp,
  Check, AlertTriangle, Zap, ArrowRight,
  Target, BarChart3, ClipboardList, HelpCircle,
  TrendingUp, TrendingDown, Minus, BookOpen, Settings2,
  type LucideIcon,
} from "lucide-react";
import { loadProfile, loadAITests, saveAITest, deleteAITest } from "@/lib/storage";
import {
  analyzeAIAnswer,
  computeAITestSummary,
  computeQueryGaps,
  computeVisibilityTrends,
  generateAITestBrief,
  ENGINE_META,
  VISIBILITY_CONFIG,
  SENTIMENT_CONFIG,
  PROMPT_TYPE_CONFIG,
  ALL_ENGINE_IDS,
  type AIAnswerAnalysisInput,
  type AITestSummary,
  type QueryGap,
  type VisibilityTrend,
} from "@/lib/aiTestEngine";
import type { AITest, AITestVisibilityStatus, BrandProfile, EngineId, PromptType } from "@/types";
import { Header } from "@/components/layout/Header";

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

// ── Status badge ──────────────────────────────────────────────
function StatusBadge({ status }: { status: AITestVisibilityStatus }) {
  const cfg = VISIBILITY_CONFIG[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${cfg.color} ${cfg.bg} ${cfg.border}`}>
      {cfg.icon} {cfg.label}
    </span>
  );
}

// ── Engine badge ──────────────────────────────────────────────
function EngineBadge({ engine }: { engine: EngineId }) {
  const cfg = ENGINE_META[engine];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${cfg.textClass} ${cfg.bg} ${cfg.border}`}>
      {cfg.emoji} {cfg.label}
    </span>
  );
}

// ── Prompt type badge ─────────────────────────────────────────
function PromptTypeBadge({ type }: { type: PromptType }) {
  const cfg = PROMPT_TYPE_CONFIG[type];
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-semibold ${cfg.color} ${cfg.bg} ${cfg.border}`}>
      {cfg.label}
    </span>
  );
}

// ── Score badge ───────────────────────────────────────────────
function ScoreBadge({ score }: { score: number }) {
  const color = score >= 60 ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
    : score >= 35 ? "text-amber-400 bg-amber-500/10 border-amber-500/30"
    : "text-red-400 bg-red-500/10 border-red-500/30";
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold tabular-nums ${color}`}>
      {score}/100
    </span>
  );
}

// ── Test Card ─────────────────────────────────────────────────
function TestCard({ test, onDelete }: { test: AITest; onDelete: (id: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const vis  = VISIBILITY_CONFIG[test.visibilityStatus];
  const sent = SENTIMENT_CONFIG[test.sentiment];

  return (
    <div className={`rounded-xl border ${vis.border} ${vis.bg} transition-all`}>
      {/* Header row */}
      <div className="flex items-start gap-3 p-4">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <StatusBadge status={test.visibilityStatus} />
            <EngineBadge engine={test.engine} />
            {test.visibilityScore !== undefined && <ScoreBadge score={test.visibilityScore} />}
            {test.promptType && <PromptTypeBadge type={test.promptType} />}
            <span className="text-[10px] text-slate-600">
              {new Date(test.testDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </span>
            {test.userLocation && (
              <span className="text-[9px] text-slate-600">📍 {test.userLocation}</span>
            )}
            {test.modelUsed && (
              <span className="text-[9px] text-slate-600">🔧 {test.modelUsed}</span>
            )}
          </div>
          <p className="text-sm font-semibold text-white leading-snug mb-2">&ldquo;{test.query}&rdquo;</p>
          <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px]">
            <span className={test.brandMentioned ? "text-emerald-400" : "text-red-400"}>
              {test.brandMentioned ? "✓" : "✗"} Brand mentioned
              {test.brandMentioned && test.brandMentionPosition ? ` (sentence ${test.brandMentionPosition})` : ""}
              {test.brandMentionCount !== undefined && test.brandMentionCount > 1 ? ` ×${test.brandMentionCount}` : ""}
              {test.brandInTopThree ? " · top 3" : ""}
            </span>
            <span className={test.websiteCited ? "text-emerald-400" : "text-slate-600"}>
              {test.websiteCited ? "✓" : "○"} Website cited
            </span>
            {test.competitorsMentioned.length > 0 && (
              <span className="text-orange-400">
                ⚠ {test.competitorsMentioned.join(", ")}
              </span>
            )}
            <span className={sent.color}>Sentiment: {sent.label}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onDelete(test.id)}
            className="text-slate-700 hover:text-red-400 transition-colors"
            title="Delete this test"
          >
            <Trash2 size={13} />
          </button>
          <button
            onClick={() => setExpanded(!expanded)}
            className="text-slate-600 hover:text-slate-400 transition-colors"
          >
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-white/[0.06] px-4 py-4 space-y-4">
          {/* Recommendation */}
          <div className="rounded-lg border border-geo-500/20 bg-geo-600/5 p-3">
            <p className="text-[10px] font-semibold text-geo-400 uppercase mb-1.5 flex items-center gap-1">
              <Zap size={9} /> GEO Recommendation
            </p>
            <p className="text-xs text-slate-300 leading-relaxed">{test.recommendation}</p>
          </div>

          {/* Competitor details (V4.1) */}
          {test.competitorDetails && test.competitorDetails.some((c) => c.mentioned) && (
            <div>
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5">
                Competitor Appearance Detail
              </p>
              <div className="space-y-1">
                {test.competitorDetails
                  .filter((c) => c.mentioned)
                  .map((c, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2 text-[10px]">
                      <span className="font-semibold text-orange-400">⚠ {c.name}</span>
                      {c.mentionOrder && (
                        <span className="text-slate-600">#{c.mentionOrder} in answer</span>
                      )}
                      {c.mentionCount > 1 && (
                        <span className="text-slate-600">×{c.mentionCount}</span>
                      )}
                      {c.firstMentionPosition && (
                        <span className="text-slate-600">sentence {c.firstMentionPosition}</span>
                      )}
                      {c.appearsBeforeBrand && (
                        <span className="text-amber-400 font-semibold">appears before brand</span>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Cited URLs with quality (V4.1) */}
          {test.citedUrls && test.citedUrls.length > 0 ? (
            <div>
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5">
                Sources in AI Answer
              </p>
              <div className="space-y-1">
                {test.citedUrls.slice(0, 8).map((cu, i) => {
                  const qualityColor = cu.citationQuality === "official_site"
                    ? "text-emerald-400"
                    : cu.citationQuality === "directory"
                    ? "text-blue-400"
                    : cu.citationQuality === "article"
                    ? "text-purple-400"
                    : "text-slate-500";
                  return (
                    <div key={i} className="flex items-center gap-2 text-[10px]">
                      <span className={`font-semibold ${qualityColor}`}>
                        {cu.citationQuality === "official_site" ? "🏠" : cu.citationQuality === "directory" ? "📋" : cu.citationQuality === "article" ? "📰" : "🔗"}
                      </span>
                      <span className="text-slate-400 font-mono truncate max-w-xs">{cu.domain}</span>
                      <span className={`text-[9px] ${qualityColor}`}>{cu.citationQuality.replace("_", " ")}</span>
                      {cu.isOurDomain && <span className="text-emerald-400 font-bold text-[9px]">← ours</span>}
                      {cu.isCompetitorDomain && <span className="text-orange-400 font-bold text-[9px]">← competitor</span>}
                    </div>
                  );
                })}
                {test.citedUrls.length > 8 && (
                  <p className="text-[9px] text-slate-600">+{test.citedUrls.length - 8} more sources</p>
                )}
              </div>
            </div>
          ) : test.citedSources.length > 0 ? (
            <div>
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1.5">
                Sources detected in AI answer
              </p>
              <div className="flex flex-wrap gap-1.5">
                {test.citedSources.slice(0, 6).map((src, i) => (
                  <span
                    key={i}
                    className="rounded bg-surface-800 border border-white/[0.06] px-2 py-0.5 text-[9px] text-geo-400 font-mono truncate max-w-xs"
                    title={src}
                  >
                    {src.length > 60 ? src.slice(0, 60) + "…" : src}
                  </span>
                ))}
                {test.citedSources.length > 6 && (
                  <span className="text-[9px] text-slate-600">+{test.citedSources.length - 6} more</span>
                )}
              </div>
            </div>
          ) : null}

          {/* Competitors checked (simple, no V4.1 details) */}
          {!test.competitorDetails && test.competitorsInput.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">Competitors Checked</p>
              <div className="flex flex-wrap gap-1">
                {test.competitorsInput.map((c, i) => {
                  const found = test.competitorsMentioned.includes(c);
                  return (
                    <span
                      key={i}
                      className={`rounded-full border px-2 py-0.5 text-[9px] font-semibold ${
                        found
                          ? "border-orange-500/30 bg-orange-500/10 text-orange-400"
                          : "border-white/10 text-slate-600"
                      }`}
                    >
                      {found ? "⚠ " : "○ "}{c}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Context metadata (V4.1) */}
          {(test.answerDate || test.searchModeUsed || test.screenshotNote || test.manualSourceNote) && (
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.01] p-3 space-y-1">
              <p className="text-[9px] font-semibold text-slate-600 uppercase tracking-widest mb-1.5">Test Context</p>
              {test.answerDate && <p className="text-[10px] text-slate-500">Answer date: <span className="text-slate-300">{test.answerDate}</span></p>}
              {test.searchModeUsed && <p className="text-[10px] text-slate-500">Search mode: <span className="text-slate-300">{test.searchModeUsed}</span></p>}
              {test.screenshotNote && <p className="text-[10px] text-slate-500">Screenshot: <span className="text-slate-300">{test.screenshotNote}</span></p>}
              {test.manualSourceNote && <p className="text-[10px] text-slate-500">Note: <span className="text-slate-300">{test.manualSourceNote}</span></p>}
            </div>
          )}

          {/* AI answer preview */}
          <div>
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">
              AI Answer Preview (first 500 chars)
            </p>
            <p className="text-[11px] text-slate-400 leading-relaxed font-mono bg-surface-800 rounded-lg border border-white/[0.06] p-3">
              {test.aiAnswerText.slice(0, 500)}
              {test.aiAnswerText.length > 500 ? "…" : ""}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── New Test Form ─────────────────────────────────────────────
function NewTestForm({
  profile,
  onSaved,
}: {
  profile: BrandProfile | null;
  onSaved: (test: AITest) => void;
}) {
  const [brandName, setBrandName]           = useState(profile?.companyName ?? "");
  const [brandAliases, setBrandAliases]     = useState("");
  const [websiteDomain, setWebsiteDomain]   = useState(profile?.website ?? "");
  const [query, setQuery]                   = useState("");
  const [engine, setEngine]                 = useState<EngineId>("chatgpt");
  const [answerText, setAnswerText]         = useState("");
  const [competitors, setCompetitors]       = useState("");
  const [error, setError]                   = useState("");
  const [isAnalyzing, setIsAnalyzing]       = useState(false);
  const [showContext, setShowContext]        = useState(false);
  // Context fields
  const [answerDate, setAnswerDate]           = useState("");
  const [userLocation, setUserLocation]       = useState("");
  const [modelUsed, setModelUsed]             = useState("");
  const [searchModeUsed, setSearchModeUsed]   = useState("");
  const [manualPromptType, setManualPromptType] = useState<PromptType | "">("");
  const [screenshotNote, setScreenshotNote]   = useState("");
  const [manualSourceNote, setManualSourceNote] = useState("");

  // Sync from profile if fields are still empty
  useEffect(() => {
    if (profile?.companyName) setBrandName((prev) => prev || profile.companyName);
    if (profile?.website)     setWebsiteDomain((prev) => prev || profile.website);
  }, [profile]);

  const handleSubmit = useCallback(async () => {
    if (!query.trim())      { setError("Please enter the query you tested."); return; }
    if (!answerText.trim()) { setError("Please paste the AI answer text."); return; }
    if (!brandName.trim())  { setError("Please enter your brand name."); return; }

    setError("");
    setIsAnalyzing(true);
    await new Promise<void>((r) => setTimeout(r, 350));

    const competitorsInput = competitors
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);

    const analysisInput: AIAnswerAnalysisInput = {
      aiAnswerText:      answerText,
      brandName:         brandName.trim(),
      brandAliasesInput: brandAliases.trim() || undefined,
      websiteDomain:     websiteDomain.trim(),
      competitorsInput,
      engine,
      query:             query.trim(),
      answerDate:        answerDate.trim()        || undefined,
      userLocation:      userLocation.trim()      || undefined,
      modelUsed:         modelUsed.trim()         || undefined,
      searchModeUsed:    searchModeUsed.trim()    || undefined,
      screenshotNote:    screenshotNote.trim()    || undefined,
      manualSourceNote:  manualSourceNote.trim()  || undefined,
    };

    const result = analyzeAIAnswer(analysisInput);
    const finalPromptType = manualPromptType || result.promptType;

    const test: AITest = {
      id:           `ait-${Date.now()}`,
      query:        query.trim(),
      engine,
      testDate:     new Date().toISOString(),
      aiAnswerText: answerText.trim(),
      brandName:    brandName.trim(),
      websiteDomain: websiteDomain.trim(),
      brandMentioned:        result.brandMentioned,
      brandMentionPosition:  result.brandMentionPosition,
      competitorsInput,
      competitorsMentioned:  result.competitorsMentioned,
      citedSources:          result.citedSources,
      websiteCited:          result.websiteCited,
      sentiment:             result.sentiment,
      visibilityStatus:      result.visibilityStatus,
      recommendation:        result.recommendation,
      relatedFixIds:         result.relatedFixIds,
      // V4.1
      answerDate:       answerDate.trim()        || undefined,
      userLocation:     userLocation.trim()      || undefined,
      modelUsed:        modelUsed.trim()         || undefined,
      searchModeUsed:   searchModeUsed.trim()    || undefined,
      promptType:       finalPromptType,
      screenshotNote:   screenshotNote.trim()    || undefined,
      manualSourceNote: manualSourceNote.trim()  || undefined,
      brandAliases:     result.brandAliases.length > 0 ? result.brandAliases : undefined,
      brandMentionCount: result.brandMentionCount,
      brandInTopThree:   result.brandInTopThree,
      competitorDetails: result.competitorDetails.length > 0 ? result.competitorDetails : undefined,
      citedUrls:         result.citedUrls.length > 0 ? result.citedUrls : undefined,
      visibilityScore:   result.visibilityScore,
    };

    saveAITest(test);
    onSaved(test);

    // Reset query-specific fields, keep brand context
    setQuery(""); setAnswerText(""); setCompetitors("");
    setAnswerDate(""); setUserLocation(""); setModelUsed("");
    setSearchModeUsed(""); setManualPromptType(""); setScreenshotNote("");
    setManualSourceNote("");
    setIsAnalyzing(false);
  }, [
    query, answerText, brandName, brandAliases, websiteDomain,
    competitors, engine, onSaved,
    answerDate, userLocation, modelUsed, searchModeUsed,
    manualPromptType, screenshotNote, manualSourceNote,
  ]);

  const PROMPT_TYPES: PromptType[] = ["commercial", "informational", "comparison", "local", "brand", "service"];

  return (
    <div className="glass-card p-5 space-y-4">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest flex items-center gap-2">
        <FlaskConical size={12} className="text-violet-400" /> New AI Visibility Test
      </p>

      {/* Brand context */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">
            Brand / Company Name
          </label>
          <input
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="Your Company Name"
            className="w-full rounded-lg border border-white/10 bg-surface-800 px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-geo-500/50 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">
            Brand Aliases{" "}
            <span className="text-slate-700 normal-case font-normal">— optional, comma-separated</span>
          </label>
          <input
            value={brandAliases}
            onChange={(e) => setBrandAliases(e.target.value)}
            placeholder="e.g. Company Ltd, CompanyHQ"
            className="w-full rounded-lg border border-white/10 bg-surface-800 px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-geo-500/50 focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">
          Website Domain
        </label>
        <input
          value={websiteDomain}
          onChange={(e) => setWebsiteDomain(e.target.value)}
          placeholder="https://example.com"
          className="w-full rounded-lg border border-white/10 bg-surface-800 px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-geo-500/50 focus:outline-none"
        />
      </div>

      {/* Query + Engine */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">
            Query You Tested
          </label>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. best recruitment agency Singapore"
            className="w-full rounded-lg border border-white/10 bg-surface-800 px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-geo-500/50 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">
            AI Engine
          </label>
          <select
            value={engine}
            onChange={(e) => setEngine(e.target.value as EngineId)}
            className="w-full rounded-lg border border-white/10 bg-surface-800 px-3 py-2 text-xs text-white cursor-pointer focus:border-geo-500/50 focus:outline-none"
          >
            {ALL_ENGINE_IDS.map((eng) => (
              <option key={eng} value={eng}>
                {ENGINE_META[eng].emoji} {ENGINE_META[eng].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* AI Answer textarea */}
      <div>
        <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">
          Paste AI Answer{" "}
          <span className="text-slate-700 normal-case font-normal">
            — copy the full response from the AI engine
          </span>
        </label>
        <textarea
          value={answerText}
          onChange={(e) => setAnswerText(e.target.value)}
          rows={7}
          placeholder={`Open ${ENGINE_META[engine].label}, type your query, then paste the full response here…`}
          className="w-full rounded-lg border border-white/10 bg-surface-800 px-3 py-2 text-xs text-slate-300 placeholder-slate-600 focus:border-geo-500/50 focus:outline-none resize-y font-mono leading-relaxed"
        />
        <p className="text-[9px] text-slate-600 mt-0.5">{answerText.length} characters pasted</p>
      </div>

      {/* Competitors */}
      <div>
        <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">
          Competitors to Detect{" "}
          <span className="text-slate-700 normal-case font-normal">
            — comma-separated; use | for aliases: Rival Corp|rival.com
          </span>
        </label>
        <input
          value={competitors}
          onChange={(e) => setCompetitors(e.target.value)}
          placeholder="Competitor A|competitora.com, Competitor B"
          className="w-full rounded-lg border border-white/10 bg-surface-800 px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-geo-500/50 focus:outline-none"
        />
      </div>

      {/* Collapsible context section */}
      <div className="rounded-lg border border-white/[0.06] overflow-hidden">
        <button
          onClick={() => setShowContext(!showContext)}
          className="flex w-full items-center justify-between px-4 py-2.5 text-left hover:bg-white/[0.02] transition-colors"
        >
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest flex items-center gap-2">
            <Settings2 size={10} className="text-slate-600" /> Test Context (optional)
          </span>
          {showContext ? <ChevronUp size={12} className="text-slate-600" /> : <ChevronDown size={12} className="text-slate-600" />}
        </button>
        {showContext && (
          <div className="px-4 pb-4 space-y-3 border-t border-white/[0.06]">
            <p className="text-[9px] text-slate-600 pt-2">
              Context helps track when and where answers were captured — useful for comparing results over time.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[10px] text-slate-600 mb-1">Answer Date</label>
                <input
                  value={answerDate}
                  onChange={(e) => setAnswerDate(e.target.value)}
                  placeholder="e.g. 25 May 2026"
                  className="w-full rounded border border-white/10 bg-surface-800 px-2.5 py-1.5 text-xs text-white placeholder-slate-700 focus:border-geo-500/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-600 mb-1">User Location</label>
                <input
                  value={userLocation}
                  onChange={(e) => setUserLocation(e.target.value)}
                  placeholder="e.g. Singapore, UK"
                  className="w-full rounded border border-white/10 bg-surface-800 px-2.5 py-1.5 text-xs text-white placeholder-slate-700 focus:border-geo-500/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-600 mb-1">Model Used</label>
                <input
                  value={modelUsed}
                  onChange={(e) => setModelUsed(e.target.value)}
                  placeholder="e.g. GPT-4o, Gemini 1.5 Pro"
                  className="w-full rounded border border-white/10 bg-surface-800 px-2.5 py-1.5 text-xs text-white placeholder-slate-700 focus:border-geo-500/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-600 mb-1">Search Mode</label>
                <input
                  value={searchModeUsed}
                  onChange={(e) => setSearchModeUsed(e.target.value)}
                  placeholder="e.g. Web search on, Default"
                  className="w-full rounded border border-white/10 bg-surface-800 px-2.5 py-1.5 text-xs text-white placeholder-slate-700 focus:border-geo-500/50 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-slate-600 mb-1">
                Prompt Type Override{" "}
                <span className="text-slate-700">(leave blank for auto-detect)</span>
              </label>
              <select
                value={manualPromptType}
                onChange={(e) => setManualPromptType(e.target.value as PromptType | "")}
                className="w-full rounded border border-white/10 bg-surface-800 px-2.5 py-1.5 text-xs text-white cursor-pointer focus:border-geo-500/50 focus:outline-none"
              >
                <option value="">Auto-detect from query</option>
                {PROMPT_TYPES.map((pt) => (
                  <option key={pt} value={pt}>{PROMPT_TYPE_CONFIG[pt].label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-600 mb-1">Screenshot / Evidence Note</label>
              <input
                value={screenshotNote}
                onChange={(e) => setScreenshotNote(e.target.value)}
                placeholder="e.g. Screenshot saved in /evidence/2026-05"
                className="w-full rounded border border-white/10 bg-surface-800 px-2.5 py-1.5 text-xs text-white placeholder-slate-700 focus:border-geo-500/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-600 mb-1">Manual Observation Note</label>
              <input
                value={manualSourceNote}
                onChange={(e) => setManualSourceNote(e.target.value)}
                placeholder="e.g. Tested after adding FAQ schema — brand now in sentence 2"
                className="w-full rounded border border-white/10 bg-surface-800 px-2.5 py-1.5 text-xs text-white placeholder-slate-700 focus:border-geo-500/50 focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs text-red-400 flex items-center gap-1.5">
          <AlertTriangle size={11} /> {error}
        </p>
      )}

      <button
        onClick={handleSubmit}
        disabled={isAnalyzing}
        className="flex items-center gap-2 rounded-lg bg-geo-600 hover:bg-geo-500 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-xs font-bold text-white transition-colors"
      >
        {isAnalyzing ? (
          <>
            <div className="h-3 w-3 border border-white border-t-transparent rounded-full animate-spin" />
            Analysing answer…
          </>
        ) : (
          <>
            <Plus size={12} /> Save &amp; Analyse
          </>
        )}
      </button>
    </div>
  );
}

// ── Summary Stats ─────────────────────────────────────────────
function SummaryStats({ summary }: { summary: AITestSummary }) {
  const stats = [
    { label: "Total Tests",        value: summary.total,            color: "text-white"       },
    { label: "Visibility Rate",    value: `${summary.visibilityRate}%`,
      color: summary.visibilityRate >= 60 ? "text-emerald-400" : summary.visibilityRate >= 30 ? "text-amber-400" : "text-red-400" },
    { label: "Brand Mention Rate", value: `${summary.brandMentionRate}%`, color: "text-geo-400" },
    { label: "Cited",              value: summary.cited,            color: "text-emerald-400" },
    { label: "Competitor Seen",    value: summary.competitorVisible, color: "text-orange-400" },
    { label: "Not Visible",        value: summary.notVisible,       color: "text-red-400"     },
  ];

  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
      {stats.map((s) => (
        <div key={s.label} className="glass-card p-3 text-center">
          <p className={`text-xl font-black tabular-nums ${s.color}`}>{s.value}</p>
          <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">{s.label}</p>
        </div>
      ))}
    </div>
  );
}

// ── Engine Report ─────────────────────────────────────────────
function EngineReport({ summary }: { summary: AITestSummary }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ALL_ENGINE_IDS.map((eng) => {
          const stats   = summary.engineStats[eng];
          const meta    = ENGINE_META[eng];
          const isBest  = summary.bestEngine  === eng;
          const isWorst = summary.worstEngine === eng && stats.total > 0;

          if (stats.total === 0) {
            return (
              <div key={eng} className="glass-card p-4 opacity-40">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-lg">{meta.emoji}</span>
                  <span className={`text-xs font-bold ${meta.textClass}`}>{meta.label}</span>
                </div>
                <p className="text-[10px] text-slate-600">No tests recorded</p>
              </div>
            );
          }

          const rate = stats.rate;
          return (
            <div key={eng} className={`rounded-xl border p-4 ${meta.border} ${meta.bg}`}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{meta.emoji}</span>
                  <span className={`text-xs font-bold ${meta.textClass}`}>{meta.label}</span>
                </div>
                <div className="flex gap-1">
                  {isBest  && <span className="text-[9px] rounded-full bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 font-bold">Best</span>}
                  {isWorst && <span className="text-[9px] rounded-full bg-red-500/10 text-red-400 px-1.5 py-0.5 font-bold">Weakest</span>}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Visibility rate</span>
                  <span className={`font-bold ${rate >= 60 ? "text-emerald-400" : rate >= 30 ? "text-amber-400" : "text-red-400"}`}>
                    {rate}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-geo-500 transition-all"
                    style={{ width: `${Math.max(0, rate)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>{stats.total} test{stats.total !== 1 ? "s" : ""}</span>
                  <span>{stats.visible} visible / cited</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {(summary.bestEngine || summary.worstEngine) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {summary.bestEngine && (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
              <p className="text-[10px] text-emerald-400 font-semibold uppercase mb-1">Best Performing Engine</p>
              <p className="text-sm font-bold text-white">
                {ENGINE_META[summary.bestEngine].emoji} {ENGINE_META[summary.bestEngine].label}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {summary.engineStats[summary.bestEngine].rate}% visibility rate
                ({summary.engineStats[summary.bestEngine].visible}/{summary.engineStats[summary.bestEngine].total} tests)
              </p>
            </div>
          )}
          {summary.worstEngine && (
            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4">
              <p className="text-[10px] text-red-400 font-semibold uppercase mb-1">Weakest Engine — Focus Here</p>
              <p className="text-sm font-bold text-white">
                {ENGINE_META[summary.worstEngine].emoji} {ENGINE_META[summary.worstEngine].label}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {summary.engineStats[summary.worstEngine].rate}% visibility rate
                ({summary.engineStats[summary.worstEngine].visible}/{summary.engineStats[summary.worstEngine].total} tests)
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Query Gap Analysis ────────────────────────────────────────
function QueryGapAnalysis({ tests }: { tests: AITest[] }) {
  const gaps: QueryGap[] = computeQueryGaps(tests);

  if (gaps.length === 0) {
    return (
      <div className="glass-card p-10 text-center">
        <p className="text-emerald-400 text-2xl mb-2">✓</p>
        <p className="text-sm font-semibold text-white mb-1">No query gaps detected</p>
        <p className="text-xs text-slate-500">
          Your brand appears in all tested queries, or no gap-producing tests have been recorded yet.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 p-4">
        <p className="text-xs font-bold text-orange-400 mb-1 flex items-center gap-1.5">
          <AlertTriangle size={11} /> {gaps.length} query gap{gaps.length !== 1 ? "s" : ""} detected
        </p>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          These queries show competitors in AI answers while your brand is absent — each represents a GEO content opportunity. Highest-priority gaps (seen across most engines) appear first.
        </p>
      </div>

      {gaps.map((gap, i) => (
        <div key={i} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
          <div className="flex flex-wrap items-start gap-3 mb-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white mb-1.5">
                &ldquo;{gap.query}&rdquo;
              </p>
              <div className="flex flex-wrap gap-1.5">
                {gap.engines.map((eng) => (
                  <EngineBadge key={eng} engine={eng} />
                ))}
              </div>
            </div>
            {gap.competitorsMentioned.length > 0 && (
              <div className="shrink-0 text-right">
                <p className="text-[9px] text-slate-600 uppercase mb-1">Competitors seen</p>
                <div className="flex flex-wrap gap-1 justify-end">
                  {gap.competitorsMentioned.slice(0, 3).map((c, ci) => (
                    <span
                      key={ci}
                      className="rounded-full border border-orange-500/20 bg-orange-500/5 px-2 py-0.5 text-[9px] text-orange-400"
                    >
                      {c}
                    </span>
                  ))}
                  {gap.competitorsMentioned.length > 3 && (
                    <span className="text-[9px] text-slate-600">+{gap.competitorsMentioned.length - 3}</span>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="rounded-lg border border-geo-500/20 bg-geo-600/5 p-3">
            <p className="text-[10px] font-semibold text-geo-400 uppercase mb-1 flex items-center gap-1">
              <Target size={9} /> Recommended Action Plan
            </p>
            <p className="text-xs text-slate-300 leading-relaxed">{gap.recommendation}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Visibility Trends ─────────────────────────────────────────
function TrendsTab({ tests }: { tests: AITest[] }) {
  const trends: VisibilityTrend[] = computeVisibilityTrends(tests);

  if (trends.length === 0) {
    return (
      <div className="glass-card p-10 text-center">
        <TrendingUp size={36} className="text-slate-700 mx-auto mb-3" />
        <p className="text-sm font-semibold text-slate-400 mb-1">No trend data yet</p>
        <p className="text-xs text-slate-600">
          Run at least 2 tests on the same query to track visibility trends over time.
        </p>
      </div>
    );
  }

  const multiTest  = trends.filter((t) => t.testCount > 1);
  const singleTest = trends.filter((t) => t.testCount === 1);

  const improving = multiTest.filter((t) => t.scoreDelta > 0).length;
  const declining = multiTest.filter((t) => t.scoreDelta < 0).length;
  const stable    = multiTest.filter((t) => t.scoreDelta === 0).length;

  return (
    <div className="space-y-4">
      {/* Overview banner */}
      {multiTest.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="glass-card p-3 text-center">
            <p className="text-lg font-black text-emerald-400">{improving}</p>
            <p className="text-[10px] text-slate-500">Improving</p>
          </div>
          <div className="glass-card p-3 text-center">
            <p className="text-lg font-black text-slate-400">{stable}</p>
            <p className="text-[10px] text-slate-500">Stable</p>
          </div>
          <div className="glass-card p-3 text-center">
            <p className="text-lg font-black text-red-400">{declining}</p>
            <p className="text-[10px] text-slate-500">Declining</p>
          </div>
        </div>
      )}

      {/* Tracked queries */}
      {multiTest.length > 0 && (
        <div className="space-y-3">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest">
            Tracked Queries ({multiTest.length})
          </p>
          {multiTest.map((trend, i) => {
            const arrow = trend.scoreDelta > 0
              ? <TrendingUp size={13} className="text-emerald-400" />
              : trend.scoreDelta < 0
              ? <TrendingDown size={13} className="text-red-400" />
              : <Minus size={13} className="text-slate-500" />;
            const deltaColor = trend.scoreDelta > 0 ? "text-emerald-400" : trend.scoreDelta < 0 ? "text-red-400" : "text-slate-500";

            return (
              <div key={i} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <div className="flex items-start gap-3">
                  <div className="shrink-0 mt-0.5">{arrow}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white mb-2">&ldquo;{trend.query}&rdquo;</p>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px]">
                      <span className="text-slate-400">
                        First: <strong className="text-white tabular-nums">{trend.firstScore}/100</strong>
                        <span className="text-slate-600 ml-1 text-[9px]">
                          {new Date(trend.firstTestDate).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                        </span>
                      </span>
                      <span className="text-slate-600">→</span>
                      <span className="text-slate-400">
                        Latest: <strong className="text-white tabular-nums">{trend.latestScore}/100</strong>
                        <span className="text-slate-600 ml-1 text-[9px]">
                          {new Date(trend.latestTestDate).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                        </span>
                      </span>
                      <span className={`font-bold tabular-nums ${deltaColor}`}>
                        {trend.scoreDelta > 0 ? "+" : ""}{trend.scoreDelta} pts
                      </span>
                      <span className="text-slate-600">{trend.testCount} tests</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {trend.engines.map((eng) => <EngineBadge key={eng} engine={eng} />)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Baseline queries (single test) */}
      {singleTest.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest">
            Baseline (single test — re-run to track trend)
          </p>
          {singleTest.map((trend, i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg border border-white/[0.06] bg-white/[0.01] px-4 py-2.5">
              <Minus size={12} className="text-slate-600 shrink-0" />
              <p className="flex-1 text-xs text-slate-400 truncate">&ldquo;{trend.query}&rdquo;</p>
              <span className="text-[10px] font-bold text-white tabular-nums shrink-0">{trend.latestScore}/100</span>
              <div className="flex gap-1">
                {trend.engines.map((eng) => <EngineBadge key={eng} engine={eng} />)}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-lg border border-white/[0.06] p-3">
        <p className="text-[10px] text-slate-600 leading-relaxed">
          <strong className="text-slate-500">About trend scores:</strong> Scores are computed per-test using the visibility scoring formula (brand mention, position, citation, sentiment, competitor dominance). Re-run the same query after making GEO improvements to measure progress.
        </p>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────
export default function AITestsPage() {
  const [profile, setProfile]   = useState<BrandProfile | null>(null);
  const [tests, setTests]       = useState<AITest[]>([]);
  const [mounted, setMounted]   = useState(false);
  const [activeTab, setActiveTab] = useState<"new" | "results" | "engines" | "gaps" | "trends">("new");
  const [filterEngine, setFilterEngine] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const { copiedId, copy } = useCopy();

  useEffect(() => {
    setMounted(true);
    setProfile(loadProfile());
    const saved = loadAITests();
    setTests(saved);
    if (saved.length > 0) setActiveTab("results");
  }, []);

  const handleTestSaved = useCallback((test: AITest) => {
    setTests((prev) => [...prev, test]);
    setActiveTab("results");
  }, []);

  const handleDelete = useCallback((id: string) => {
    deleteAITest(id);
    setTests((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Filtered results (newest first)
  const filteredTests = [...tests]
    .reverse()
    .filter((t) => {
      if (filterEngine !== "all" && t.engine !== filterEngine) return false;
      if (filterStatus !== "all" && t.visibilityStatus !== filterStatus) return false;
      return true;
    });

  const summary = mounted ? computeAITestSummary(tests) : null;

  // Export summary
  const exportSummary = useCallback(() => {
    if (!summary) return;
    const lines = [
      `AI PROMPT VISIBILITY TESTS — ${new Date().toLocaleDateString()}`,
      `Brand: ${tests[0]?.brandName ?? "Unknown"} | Website: ${tests[0]?.websiteDomain ?? "Unknown"}`,
      `Total Tests: ${summary.total} | Visibility Rate: ${summary.visibilityRate}% | Brand Mention Rate: ${summary.brandMentionRate}%`,
      `Cited: ${summary.cited} | Visible: ${summary.visible} | Weak: ${summary.weak} | Competitor Seen: ${summary.competitorVisible} | Not Visible: ${summary.notVisible}`,
      `Best Engine: ${summary.bestEngine ? ENGINE_META[summary.bestEngine].label : "N/A"}`,
      `Website Citations: ${summary.websiteCitedCount}`,
      "",
      "═══════════════════════════════════════════════════════",
      ...tests.map((t) =>
        [
          `Query: "${t.query}"`,
          `Engine: ${ENGINE_META[t.engine].label} | Date: ${new Date(t.testDate).toLocaleDateString()}`,
          `Status: ${VISIBILITY_CONFIG[t.visibilityStatus].label}`,
          t.visibilityScore !== undefined ? `Score: ${t.visibilityScore}/100` : "",
          `Brand Mentioned: ${t.brandMentioned ? `Yes (sentence ${t.brandMentionPosition ?? "?"})` : "No"} | Website Cited: ${t.websiteCited ? "Yes" : "No"}`,
          `Sentiment: ${t.sentiment}`,
          `Competitors Mentioned: ${t.competitorsMentioned.join(", ") || "None detected"}`,
          `Recommendation: ${t.recommendation}`,
          "───────────────────────────────────────────────────────",
        ].filter(Boolean).join("\n")
      ),
      "",
      "DISCLAIMER: AI answers vary by engine, model, user location, date, account context, and browsing/search mode. Manual tests should be used as directional evidence, not guaranteed ranking data.",
    ];
    copy(lines.join("\n"), "export-summary");
  }, [summary, tests, copy]);

  // Copy AI Test Brief
  const copyBrief = useCallback(() => {
    const brandName    = tests[0]?.brandName    ?? "Unknown Brand";
    const websiteDomain = tests[0]?.websiteDomain ?? "";
    const brief = generateAITestBrief(tests, brandName, websiteDomain);
    copy(brief, "ai-brief");
  }, [tests, copy]);

  if (!mounted) {
    return (
      <div className="flex flex-1 flex-col">
        <div className="h-14 border-b border-white/[0.06] animate-pulse bg-surface-800" />
        <div className="flex-1 p-6 space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-surface-800" />
          ))}
        </div>
      </div>
    );
  }

  const TABS: { id: "new" | "results" | "engines" | "gaps" | "trends"; label: string; icon: LucideIcon; count?: number }[] = [
    { id: "new",     label: "New Test",      icon: Plus                                                                   },
    { id: "results", label: "Results",       icon: ClipboardList, count: tests.length > 0 ? tests.length : undefined     },
    { id: "engines", label: "Engine Report", icon: BarChart3                                                              },
    { id: "gaps",    label: "Query Gaps",    icon: HelpCircle,
      count: summary && (summary.competitorVisible + summary.notVisible) > 0
        ? summary.competitorVisible + summary.notVisible
        : undefined },
    { id: "trends",  label: "Trends",        icon: TrendingUp                                                             },
  ];

  const ALL_STATUSES: AITestVisibilityStatus[] = [
    "cited", "visible", "weak", "competitor_visible", "not_visible",
  ];

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header
        title="AI Prompt Visibility Tests"
        subtitle="Track brand mentions and competitor visibility across AI engines — manual entry"
        action={
          <div className="flex gap-2">
            <button
              onClick={copyBrief}
              disabled={tests.length === 0}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-400 transition-all hover:border-white/20 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {copiedId === "ai-brief" ? (
                <Check size={11} className="text-emerald-400" />
              ) : (
                <BookOpen size={11} />
              )}
              {copiedId === "ai-brief" ? "Copied!" : "Copy Brief"}
            </button>
            <button
              onClick={exportSummary}
              disabled={tests.length === 0}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-400 transition-all hover:border-white/20 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {copiedId === "export-summary" ? (
                <Check size={11} className="text-emerald-400" />
              ) : (
                <ClipboardList size={11} />
              )}
              {copiedId === "export-summary" ? "Copied!" : "Export Summary"}
            </button>
          </div>
        }
      />

      <main className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-5xl space-y-5">

          {/* Disclaimer */}
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3">
            <AlertTriangle size={13} className="text-amber-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-amber-300 leading-relaxed">
              <strong className="text-amber-400">Manual testing disclaimer:</strong>{" "}
              AI answers vary by engine, model, user location, date, account context, and browsing/search mode.
              Manual tests should be used as directional evidence, not guaranteed ranking data.
            </p>
          </div>

          {/* Summary stats */}
          {tests.length > 0 && summary && <SummaryStats summary={summary} />}

          {/* Tab navigation */}
          <div className="flex gap-0.5 border-b border-white/[0.06] pb-0 overflow-x-auto">
            {TABS.map((tab) => {
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? "border-violet-400 text-violet-400"
                      : "border-transparent text-slate-500 hover:text-slate-300"
                  }`}
                >
                  <TabIcon size={12} />
                  {tab.label}
                  {tab.count !== undefined && tab.count > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                        activeTab === tab.id
                          ? "bg-violet-600/30 text-violet-300"
                          : "bg-white/5 text-slate-600"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* ── Tab: New Test ─────────────────────────────────── */}
          {activeTab === "new" && (
            <NewTestForm profile={profile} onSaved={handleTestSaved} />
          )}

          {/* ── Tab: Results ──────────────────────────────────── */}
          {activeTab === "results" && (
            <div className="space-y-4">
              {tests.length === 0 ? (
                <div className="glass-card p-10 text-center">
                  <FlaskConical size={36} className="text-slate-700 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-slate-400 mb-1">No tests recorded yet</p>
                  <p className="text-xs text-slate-600 mb-4">
                    Add your first AI visibility test to start tracking brand mentions.
                  </p>
                  <button
                    onClick={() => setActiveTab("new")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-geo-600 hover:bg-geo-500 px-4 py-2 text-xs font-bold text-white transition-colors"
                  >
                    <Plus size={12} /> Add First Test
                  </button>
                </div>
              ) : (
                <>
                  {/* Filters */}
                  <div className="flex flex-wrap gap-2 items-center">
                    <span className="text-[10px] text-slate-600 uppercase tracking-widest">Engine:</span>
                    <button
                      onClick={() => setFilterEngine("all")}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition-colors ${filterEngine === "all" ? "border-violet-500/50 bg-violet-600/20 text-violet-300" : "border-white/10 text-slate-500 hover:border-white/20"}`}
                    >
                      All
                    </button>
                    {ALL_ENGINE_IDS.map((eng) => (
                      <button
                        key={eng}
                        onClick={() => setFilterEngine(eng)}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition-colors ${filterEngine === eng ? "border-violet-500/50 bg-violet-600/20 text-violet-300" : "border-white/10 text-slate-500 hover:border-white/20"}`}
                      >
                        {ENGINE_META[eng].emoji} {ENGINE_META[eng].label}
                      </button>
                    ))}
                    <span className="text-slate-700">|</span>
                    <span className="text-[10px] text-slate-600 uppercase tracking-widest">Status:</span>
                    <button
                      onClick={() => setFilterStatus("all")}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition-colors ${filterStatus === "all" ? "border-violet-500/50 bg-violet-600/20 text-violet-300" : "border-white/10 text-slate-500 hover:border-white/20"}`}
                    >
                      All
                    </button>
                    {ALL_STATUSES.map((s) => (
                      <button
                        key={s}
                        onClick={() => setFilterStatus(s)}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition-colors ${filterStatus === s ? "border-violet-500/50 bg-violet-600/20 text-violet-300" : "border-white/10 text-slate-500 hover:border-white/20"}`}
                      >
                        {VISIBILITY_CONFIG[s].label}
                      </button>
                    ))}
                    {(filterEngine !== "all" || filterStatus !== "all") && (
                      <button
                        onClick={() => { setFilterEngine("all"); setFilterStatus("all"); }}
                        className="rounded-full px-2.5 py-0.5 text-[10px] border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-colors"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>

                  {/* Test cards */}
                  <div className="space-y-2">
                    {filteredTests.length === 0 ? (
                      <div className="rounded-xl border border-white/[0.06] p-6 text-center">
                        <p className="text-sm text-slate-500">No tests match the current filters.</p>
                      </div>
                    ) : (
                      filteredTests.map((test) => (
                        <TestCard key={test.id} test={test} onDelete={handleDelete} />
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ── Tab: Engine Report ────────────────────────────── */}
          {activeTab === "engines" && (
            tests.length === 0 ? (
              <div className="glass-card p-8 text-center">
                <BarChart3 size={32} className="text-slate-700 mx-auto mb-3" />
                <p className="text-sm text-slate-500">No tests recorded. Add tests to see engine breakdown.</p>
              </div>
            ) : summary ? (
              <EngineReport summary={summary} />
            ) : null
          )}

          {/* ── Tab: Query Gaps ───────────────────────────────── */}
          {activeTab === "gaps" && (
            <QueryGapAnalysis tests={tests} />
          )}

          {/* ── Tab: Trends ───────────────────────────────────── */}
          {activeTab === "trends" && (
            <TrendsTab tests={tests} />
          )}

          {/* Add another test prompt when viewing results */}
          {activeTab === "results" && tests.length > 0 && (
            <button
              onClick={() => setActiveTab("new")}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 py-3 text-xs font-semibold text-slate-500 hover:border-violet-500/30 hover:text-violet-400 transition-colors"
            >
              <Plus size={12} /> Add Another Test
              <ArrowRight size={11} />
            </button>
          )}

          {/* How to use guide */}
          {activeTab === "new" && (
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.01] p-4 space-y-3">
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest">How to run an AI visibility test</p>
              <ol className="space-y-2">
                {[
                  "Open ChatGPT, Gemini, Perplexity, Copilot, or Google AI Mode in your browser.",
                  "Type the query you want to test (e.g. a service query your customers use).",
                  "Copy the full AI-generated response.",
                  "Paste it into the answer box above and click Save & Analyse.",
                  "The tool detects whether your brand or competitors appear, assigns a visibility score, and recommends actions.",
                  "Re-run the same query after making GEO improvements to track your score trend over time.",
                ].map((step, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-slate-400">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-surface-700 border border-white/10 text-[9px] font-bold text-slate-500 mt-0.5">
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
