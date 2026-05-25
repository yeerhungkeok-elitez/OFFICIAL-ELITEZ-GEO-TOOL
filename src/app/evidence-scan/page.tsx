'use client'

import React, { useEffect, useState, useCallback } from "react";
import {
  Search, CheckCircle2, XCircle, AlertTriangle,
  ChevronDown, ChevronUp, Copy, Check, Printer,
  Globe, Shield, FileText, Code, Users, Zap,
  RefreshCw, ExternalLink, HelpCircle, Target,
  MapPin, CheckCheck, ClipboardList, type LucideIcon,
} from "lucide-react";
import { crawlWebsite, type CrawlProgress } from "@/lib/crawler";
import { aggregateEvidenceScan } from "@/lib/evidenceEngine";
import { saveEvidenceScan, loadLatestEvidenceScan } from "@/lib/storage";
import type {
  EvidenceScan, EvidenceSignal, EvidencePageResult,
  EvidenceSignalCategory, EvidenceSignalStatus, PageType,
} from "@/types";
import { Header } from "@/components/layout/Header";

// ── Category config ───────────────────────────────────────────
const CAT_CONFIG: Record<EvidenceSignalCategory, {
  label: string; icon: LucideIcon; color: string; bg: string; border: string;
}> = {
  technical: { label: "Technical",  icon: Code,     color: "text-blue-400",    bg: "bg-blue-500/10",    border: "border-blue-500/20"    },
  schema:    { label: "Schema",     icon: Globe,     color: "text-geo-400",     bg: "bg-geo-600/10",     border: "border-geo-500/20"     },
  entity:    { label: "Entity",     icon: Users,     color: "text-entity-400",  bg: "bg-entity-600/10", border: "border-entity-500/20"  },
  content:   { label: "Content",    icon: FileText,  color: "text-content-400", bg: "bg-content-600/10",border: "border-content-500/20" },
  trust:     { label: "Trust",      icon: Shield,    color: "text-trust-400",   bg: "bg-trust-600/10",  border: "border-trust-500/20"   },
};

const STATUS_CONFIG: Record<EvidenceSignalStatus, {
  label: string; icon: LucideIcon; color: string;
}> = {
  found:           { label: "Found",           icon: CheckCircle2,  color: "text-emerald-400" },
  missing:         { label: "Missing",         icon: XCircle,       color: "text-red-400"     },
  weak:            { label: "Weak",            icon: AlertTriangle, color: "text-amber-400"   },
  needs_review:    { label: "Needs Review",    icon: HelpCircle,    color: "text-violet-400"  },
  unable_to_check: { label: "Unable to check", icon: AlertTriangle, color: "text-slate-500"   },
};

const PAGE_TYPE_LABELS: Record<PageType, string> = {
  homepage: "🏠 Homepage", about: "👥 About", service: "⚙️ Service",
  awards: "🏆 Awards", blog: "📝 Blog", contact: "📞 Contact",
  faq: "❓ FAQ", "case-study": "📊 Case Study", legal: "⚖️ Legal", unknown: "🔗 Page",
};

const CONFIDENCE_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  high:   { label: "High confidence",   color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
  medium: { label: "Medium confidence", color: "text-amber-400",   bg: "bg-amber-500/10 border-amber-500/20"   },
  low:    { label: "Low confidence",    color: "text-slate-500",   bg: "bg-slate-500/10 border-slate-500/20"   },
};

const DETECTION_LABELS: Record<string, string> = {
  schema:          "JSON-LD Schema",
  exact_text:      "Exact Text",
  keyword_pattern: "Keyword Pattern",
  link_pattern:    "Link Pattern",
  metadata:        "HTML Metadata",
  inferred:        "Inferred",
};

// Score colour scale
function scoreColor(score: number) {
  if (score >= 75) return "text-emerald-400";
  if (score >= 55) return "text-amber-400";
  if (score >= 35) return "text-orange-400";
  return "text-red-400";
}
function scoreBg(score: number) {
  if (score >= 75) return "border-emerald-500/30 bg-emerald-500/5";
  if (score >= 55) return "border-amber-500/30 bg-amber-500/5";
  if (score >= 35) return "border-orange-500/30 bg-orange-500/5";
  return "border-red-500/30 bg-red-500/5";
}
function scoreLabel(score: number) {
  if (score >= 75) return "Strong Evidence";
  if (score >= 55) return "Moderate Evidence";
  if (score >= 35) return "Weak Evidence";
  return "Insufficient Evidence";
}

// ── Copy helper ───────────────────────────────────────────────
function useCopy() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copy = useCallback((text: string, id: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }).catch(() => {
      const el = document.createElement("textarea");
      el.value = text; document.body.appendChild(el); el.select();
      document.execCommand("copy"); document.body.removeChild(el);
      setCopiedId(id); setTimeout(() => setCopiedId(null), 2000);
    });
  }, []);
  return { copiedId, copy };
}

// ── Signal Row ────────────────────────────────────────────────
function SignalRow({ signal }: { signal: EvidenceSignal }) {
  const [expanded, setExpanded] = useState(false);
  const cat = CAT_CONFIG[signal.category];
  const stat = STATUS_CONFIG[signal.status];
  const StatIcon = stat.icon;
  const CatIcon = cat.icon;
  const conf = signal.confidence ? CONFIDENCE_CONFIG[signal.confidence] : null;
  const detectionLabel = signal.detectionMethod ? DETECTION_LABELS[signal.detectionMethod] : null;

  return (
    <div className={`rounded-lg border ${expanded ? "border-white/10" : "border-white/[0.05]"} bg-white/[0.02] transition-colors`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-white/[0.02] transition-colors"
      >
        <StatIcon size={13} className={`shrink-0 ${stat.color}`} />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-white">{signal.signalName}</span>
            <span className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${cat.bg} ${cat.border} ${cat.color}`}>
              <CatIcon size={7} /> {cat.label}
            </span>
            <span className={`text-[9px] font-semibold ${stat.color}`}>{stat.label}</span>
            {conf && (
              <span className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[9px] ${conf.bg} ${conf.color}`}>
                {conf.label}
              </span>
            )}
            {detectionLabel && (
              <span className="text-[9px] text-slate-600 font-mono">{detectionLabel}</span>
            )}
            {signal.effortLevel && signal.status !== "found" && (
              <span className={`text-[9px] font-bold rounded px-1 py-0.5 ${
                signal.effortLevel === "quick-win" ? "bg-emerald-500/10 text-emerald-400" :
                signal.effortLevel === "medium" ? "bg-amber-500/10 text-amber-400" :
                "bg-red-500/10 text-red-400"
              }`}>
                {signal.effortLevel === "quick-win" ? "⚡ Quick Win" : signal.effortLevel === "medium" ? "🔧 Medium" : "🏗️ High Effort"}
              </span>
            )}
          </div>
        </div>
        <div className="shrink-0 text-slate-600">
          {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-white/[0.06] px-3 py-3 space-y-2.5">
          {/* Evidence */}
          <div>
            <p className="text-[9px] uppercase tracking-widest text-slate-600 mb-0.5">Evidence Detected</p>
            <p className="text-[11px] text-slate-300 leading-relaxed">{signal.evidence}</p>
            {signal.evidenceSnippet && (
              <p className="mt-1 text-[10px] font-mono text-slate-500 bg-white/[0.03] rounded px-2 py-1 border border-white/[0.06]">
                {signal.evidenceSnippet}
              </p>
            )}
          </div>

          {/* GEO Impact */}
          {signal.geoImpact && signal.status !== "found" && (
            <div className="rounded-md border border-geo-500/20 bg-geo-600/5 px-2.5 py-2">
              <p className="text-[9px] uppercase tracking-widest text-geo-400 mb-0.5 flex items-center gap-1">
                <Zap size={8} /> Why this matters for GEO
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed">{signal.geoImpact}</p>
            </div>
          )}

          {/* Structured recommendations */}
          {signal.status !== "found" && (
            <div className="rounded-md border border-amber-500/20 bg-amber-500/5 px-2.5 py-2 space-y-1.5">
              <p className="text-[9px] uppercase tracking-widest text-amber-400 mb-1">How to Fix</p>
              <p className="text-[11px] text-slate-300">{signal.recommendedFix}</p>

              {signal.bestPageToFix && (
                <div className="flex items-start gap-1.5">
                  <MapPin size={9} className="text-slate-500 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-slate-400"><span className="text-slate-600">Target page:</span> {signal.bestPageToFix}</p>
                </div>
              )}
              {signal.suggestedSection && (
                <div className="flex items-start gap-1.5">
                  <Target size={9} className="text-slate-500 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-slate-400"><span className="text-slate-600">Section:</span> {signal.suggestedSection}</p>
                </div>
              )}
              {signal.suggestedContent && (
                <div>
                  <p className="text-[9px] text-slate-600 mb-0.5">Suggested content/code:</p>
                  <p className="text-[10px] font-mono text-slate-400 bg-white/[0.03] rounded px-2 py-1 border border-white/[0.06] leading-relaxed break-all">
                    {signal.suggestedContent}
                  </p>
                </div>
              )}
              {signal.schemaRecommended && (
                <div className="flex items-start gap-1.5">
                  <Code size={9} className="text-geo-400 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-slate-400"><span className="text-slate-600">Schema:</span>{" "}
                    <span className="font-mono text-geo-400">{signal.schemaRecommended}</span>
                  </p>
                </div>
              )}
              {signal.validationMethod && (
                <div className="flex items-start gap-1.5">
                  <CheckCheck size={9} className="text-emerald-400 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-slate-400"><span className="text-slate-600">Validate:</span> {signal.validationMethod}</p>
                </div>
              )}
            </div>
          )}

          {signal.status === "needs_review" && (
            <div className="rounded-md border border-violet-500/20 bg-violet-500/5 px-2.5 py-1.5">
              <p className="text-[10px] text-violet-400">
                ⚠️ Automated detection found partial signals — please verify this manually before treating it as confirmed.
              </p>
            </div>
          )}

          <p className="text-[9px] text-slate-600 font-mono truncate">
            📄 {signal.pageUrl}
          </p>
        </div>
      )}
    </div>
  );
}

// ── Page Result Card ──────────────────────────────────────────
function PageResultCard({ page }: { page: EvidencePageResult }) {
  const [expanded, setExpanded] = useState(false);
  const found = page.evidenceSignals.length;
  const missing = page.missingSignals.length;
  const total = found + missing;
  const pct = total > 0 ? Math.round((found / total) * 100) : 0;
  const pageTypeLabel = page.pageType ? PAGE_TYPE_LABELS[page.pageType] : null;

  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-start gap-3 p-4 text-left hover:bg-white/[0.02] transition-colors"
      >
        <div className="mt-0.5 shrink-0">
          {page.error ? (
            <XCircle size={16} className="text-red-400" />
          ) : page.statusCode >= 200 && page.statusCode < 300 ? (
            <CheckCircle2 size={16} className="text-emerald-400" />
          ) : (
            <AlertTriangle size={16} className="text-amber-400" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-sm font-semibold text-white truncate max-w-xs">
              {page.title || "Untitled page"}
            </span>
            {page.statusCode > 0 && (
              <span className={`text-[10px] font-mono rounded px-1 py-0.5 ${page.statusCode < 300 ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
                {page.statusCode}
              </span>
            )}
            {pageTypeLabel && (
              <span className="text-[10px] text-slate-500 rounded-full border border-white/[0.06] px-2 py-0.5">
                {pageTypeLabel}
              </span>
            )}
          </div>
          <p className="text-[10px] text-slate-500 font-mono truncate mb-1.5">{page.url}</p>
          {!page.error && (
            <div className="flex flex-wrap gap-3 text-[10px] text-slate-500">
              <span className="text-emerald-400 font-semibold">{found} signals found</span>
              <span className="text-red-400 font-semibold">{missing} missing</span>
              <span>{pct}% coverage</span>
              {page.wordCount > 0 && <span>{page.wordCount.toLocaleString()} words</span>}
              {page.detectedSchemas.length > 0 && (
                <span className="text-geo-400">Schema: {page.detectedSchemas.join(", ")}</span>
              )}
            </div>
          )}
          {page.error && <p className="text-[11px] text-red-400">{page.error}</p>}
        </div>

        <div className="text-slate-600 shrink-0">
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </div>
      </button>

      {expanded && !page.error && (
        <div className="border-t border-white/[0.06] p-4 space-y-4">
          <div className="grid gap-2 sm:grid-cols-2 text-[11px]">
            {page.h1 && (
              <div>
                <p className="text-[9px] text-slate-600 uppercase tracking-widest mb-0.5">H1</p>
                <p className="text-slate-300 truncate">{page.h1}</p>
              </div>
            )}
            {page.metaDescription && (
              <div>
                <p className="text-[9px] text-slate-600 uppercase tracking-widest mb-0.5">Meta Description</p>
                <p className="text-slate-400 line-clamp-2">{page.metaDescription}</p>
              </div>
            )}
          </div>

          {page.headings.length > 0 && (
            <div>
              <p className="text-[9px] text-slate-600 uppercase tracking-widest mb-1.5">H2–H4 Headings ({page.headings.length})</p>
              <div className="flex flex-wrap gap-1.5">
                {page.headings.slice(0, 8).map((h, i) => (
                  <span key={i} className="rounded-md border border-white/[0.06] bg-white/[0.02] px-2 py-0.5 text-[10px] text-slate-400 truncate max-w-[200px]">
                    {h}
                  </span>
                ))}
                {page.headings.length > 8 && (
                  <span className="text-[10px] text-slate-600">+{page.headings.length - 8} more</span>
                )}
              </div>
            </div>
          )}

          {page.evidenceSignals.length > 0 && (
            <div>
              <p className="text-[9px] text-emerald-400 uppercase tracking-widest mb-1.5">Signals Found ({page.evidenceSignals.length})</p>
              <div className="space-y-1">
                {page.evidenceSignals.map((s) => (
                  <SignalRow key={s.id} signal={s} />
                ))}
              </div>
            </div>
          )}

          {page.recommendations.length > 0 && (
            <div>
              <p className="text-[9px] text-red-400 uppercase tracking-widest mb-1.5">Top Fixes for This Page</p>
              <ol className="space-y-1.5">
                {page.recommendations.slice(0, 4).map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-[11px] text-slate-400">
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-red-500/10 text-red-400 text-[9px] font-bold mt-0.5">{i + 1}</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <a
            href={page.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[10px] text-geo-400 hover:text-geo-300 transition-colors"
          >
            <ExternalLink size={10} /> Open page
          </a>
        </div>
      )}
    </div>
  );
}

// ── Category Summary Card ─────────────────────────────────────
function CategoryCard({
  category,
  signals,
}: {
  category: EvidenceSignalCategory;
  signals: EvidenceSignal[];
}) {
  const cfg = CAT_CONFIG[category];
  const Icon = cfg.icon;
  const found = signals.filter((s) => s.status === "found").length;
  const total = signals.length;
  const pct = total > 0 ? Math.round((found / total) * 100) : 0;

  return (
    <div className={`rounded-xl border p-4 ${cfg.border} ${cfg.bg}`}>
      <div className="flex items-center gap-2 mb-3">
        <Icon size={14} className={cfg.color} />
        <span className={`text-xs font-bold ${cfg.color}`}>{cfg.label}</span>
      </div>
      <div className="flex items-baseline gap-1 mb-1">
        <span className={`text-2xl font-black tabular-nums ${scoreColor(pct)}`}>{found}</span>
        <span className="text-xs text-slate-600">/ {total}</span>
      </div>
      <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden mb-1">
        <div
          className={`h-full rounded-full transition-all ${pct >= 75 ? "bg-emerald-400" : pct >= 50 ? "bg-amber-400" : "bg-red-400"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-[9px] text-slate-500">{pct}% signals detected</p>
    </div>
  );
}

// ── Progress Card ─────────────────────────────────────────────
function ProgressCard({ progress }: { progress: CrawlProgress }) {
  const pct =
    progress.totalPages > 0
      ? Math.round((progress.pagesScanned / progress.totalPages) * 100)
      : 0;

  return (
    <div className="rounded-xl border border-geo-500/20 bg-geo-600/5 p-5">
      <div className="flex items-center gap-2 mb-3">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-geo-400 border-t-transparent" />
        <p className="text-sm font-semibold text-geo-400">Scanning in progress…</p>
      </div>
      <p className="text-xs text-slate-400 mb-3">{progress.stage}</p>
      {progress.currentUrl && (
        <p className="text-[10px] text-slate-600 font-mono truncate mb-3">
          → {progress.currentUrl}
        </p>
      )}
      <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden mb-1">
        <div
          className="h-full bg-geo-400 rounded-full transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-[10px] text-slate-500">
        {progress.pagesScanned} / {progress.totalPages} pages scanned
      </p>
    </div>
  );
}

// ── Scan Intelligence Card ────────────────────────────────────
function ScanIntelligenceCard({ scan }: { scan: EvidenceScan }) {
  const allSignals = [...scan.signalsFound, ...scan.signalsMissing];
  const cats = Object.keys(CAT_CONFIG) as EvidenceSignalCategory[];

  const catStats = cats
    .map((cat) => {
      const catSigs = allSignals.filter((s) => s.category === cat);
      const foundN = catSigs.filter((s) => s.status === "found").length;
      const pct = catSigs.length > 0 ? Math.round((foundN / catSigs.length) * 100) : 0;
      return { cat, pct, label: CAT_CONFIG[cat].label };
    })
    .filter((s) => allSignals.filter((sg) => sg.category === s.cat).length > 0)
    .sort((a, b) => b.pct - a.pct);

  const strongest = catStats[0];
  const weakest = catStats[catStats.length - 1];
  const criticalMissing = scan.signalsMissing.filter((s) => s.priority === "critical").length;
  const quickWins = scan.signalsMissing.filter((s) => s.effortLevel === "quick-win").length;
  const needsReview = scan.signalsMissing.filter((s) => s.status === "needs_review").length;
  const fixPlanLinked = new Set(
    scan.signalsFound.filter((s) => s.relatedFixPlanId).map((s) => s.relatedFixPlanId)
  ).size;

  return (
    <div className="glass-card p-4">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-3 flex items-center gap-1.5">
        <ClipboardList size={11} /> Scan Intelligence
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
        {strongest && (
          <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2">
            <p className="text-[9px] text-slate-600 uppercase tracking-widest mb-0.5">Strongest Area</p>
            <p className="text-xs font-bold text-emerald-400">{strongest.label}</p>
            <p className="text-[10px] text-slate-500">{strongest.pct}% signals present</p>
          </div>
        )}
        {weakest && weakest.cat !== strongest?.cat && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/5 px-3 py-2">
            <p className="text-[9px] text-slate-600 uppercase tracking-widest mb-0.5">Weakest Area</p>
            <p className="text-xs font-bold text-red-400">{weakest.label}</p>
            <p className="text-[10px] text-slate-500">{weakest.pct}% signals present</p>
          </div>
        )}
        <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2">
          <p className="text-[9px] text-slate-600 uppercase tracking-widest mb-0.5">Critical Missing</p>
          <p className="text-xl font-black text-amber-400 tabular-nums">{criticalMissing}</p>
          <p className="text-[10px] text-slate-500">signals to prioritise</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 text-center">
          <p className="text-lg font-black text-emerald-400 tabular-nums">{quickWins}</p>
          <p className="text-[9px] text-slate-500">⚡ Quick Wins</p>
          <p className="text-[8px] text-slate-600">fix today</p>
        </div>
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 text-center">
          <p className="text-lg font-black text-violet-400 tabular-nums">{needsReview}</p>
          <p className="text-[9px] text-slate-500">🔍 Needs Review</p>
          <p className="text-[8px] text-slate-600">human check needed</p>
        </div>
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 text-center">
          <p className="text-lg font-black text-geo-400 tabular-nums">{fixPlanLinked}</p>
          <p className="text-[9px] text-slate-500">📋 Fix Plan</p>
          <p className="text-[8px] text-slate-600">actions backed</p>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────
export default function EvidenceScanPage() {
  const [mounted, setMounted] = useState(false);
  const [url, setUrl] = useState("");
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState<CrawlProgress | null>(null);
  const [scan, setScan] = useState<EvidenceScan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "found" | "missing" | "pages">("overview");
  const [filterCat, setFilterCat] = useState<EvidenceSignalCategory | "all">("all");
  const { copiedId, copy } = useCopy();

  useEffect(() => {
    setMounted(true);
    const latest = loadLatestEvidenceScan();
    if (latest) {
      setScan(latest);
      setUrl(latest.websiteUrl);
    }
  }, []);

  const runScan = useCallback(async () => {
    const trimmed = url.trim();
    if (!trimmed || scanning) return;
    setScanning(true);
    setError(null);
    setProgress(null);
    setScan(null);

    try {
      const pages = await crawlWebsite(trimmed, 12, (p) => setProgress(p));
      const result = aggregateEvidenceScan(pages);

      const newScan: EvidenceScan = {
        id: `scan-${Date.now()}`,
        websiteUrl: trimmed,
        status: "completed",
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        pagesScanned: result.pagesScanned,
        signalsFound: result.signalsFound,
        signalsMissing: result.signalsMissing,
        overallEvidenceScore: result.overallEvidenceScore,
      };

      setScan(newScan);
      saveEvidenceScan(newScan);
      setActiveTab("overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed. Please try again.");
    } finally {
      setScanning(false);
      setProgress(null);
    }
  }, [url, scanning]);

  // Export: Evidence Summary (text)
  const exportSummary = useCallback(() => {
    if (!scan) return;
    const lines = [
      `GEO EVIDENCE SCAN — ${scan.websiteUrl}`,
      `Date: ${new Date(scan.startedAt).toLocaleDateString()}`,
      `Overall Evidence Score: ${scan.overallEvidenceScore}/100`,
      `Pages Scanned: ${scan.pagesScanned.length}`,
      "",
      "SIGNALS FOUND:",
      ...scan.signalsFound.map((s) => `✅ [${s.category}] ${s.signalName} — ${s.evidence.slice(0, 80)}`),
      "",
      "SIGNALS MISSING / WEAK:",
      ...scan.signalsMissing.map((s) => `❌ [${s.category}] ${s.signalName} — ${s.recommendedFix}`),
      "",
      "Disclaimer: Evidence scan checks whether your website contains signals that can improve GEO readiness, AI understanding, and citation potential. It does not guarantee rankings, AI citations, or inclusion in AI-generated answers.",
    ];
    copy(lines.join("\n"), "export-summary");
  }, [scan, copy]);

  // Export: Developer Brief (structured)
  const exportDeveloperBrief = useCallback(() => {
    if (!scan) return;
    const divider = "─".repeat(60);
    const PRIORITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
    const sortedMissing = [...scan.signalsMissing].sort(
      (a, b) => (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9)
    );
    const criticals = sortedMissing.filter((s) => s.priority === "critical");
    const highs = sortedMissing.filter((s) => s.priority === "high");
    const quickWins = sortedMissing.filter((s) => s.effortLevel === "quick-win");
    const needsReview = scan.signalsMissing.filter((s) => s.status === "needs_review");

    const formatSignal = (s: EvidenceSignal) => [
      `Signal:     ${s.signalName}`,
      `Category:   ${s.category} | Detection: ${DETECTION_LABELS[s.detectionMethod ?? ""] ?? s.detectionMethod ?? "—"} | Confidence: ${s.confidence ?? "—"}`,
      s.geoImpact ? `GEO Impact: ${s.geoImpact}` : null,
      s.bestPageToFix ? `Target:     ${s.bestPageToFix}` : null,
      s.suggestedSection ? `Section:    ${s.suggestedSection}` : null,
      s.suggestedContent ? `Content:    ${s.suggestedContent}` : null,
      s.schemaRecommended ? `Schema:     ${s.schemaRecommended}` : null,
      s.validationMethod ? `Validate:   ${s.validationMethod}` : null,
      s.effortLevel ? `Effort:     ${s.effortLevel}` : null,
      `Fix:        ${s.recommendedFix}`,
    ].filter(Boolean).join("\n");

    const lines = [
      "GEO EVIDENCE SCAN — DEVELOPER BRIEF",
      divider,
      `Website:    ${scan.websiteUrl}`,
      `Date:       ${new Date(scan.startedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`,
      `Score:      ${scan.overallEvidenceScore}/100 (${scoreLabel(scan.overallEvidenceScore)})`,
      `Pages:      ${scan.pagesScanned.filter((p) => !p.error).length} loaded / ${scan.pagesScanned.length} scanned`,
      `Signals:    ${scan.signalsFound.length} found · ${scan.signalsMissing.length} missing/weak`,
      "",
      "HOW TO USE THIS BRIEF",
      divider,
      "1. Fix Critical signals first — they block AI engine indexing.",
      "2. Pick up Quick Wins next — high impact, low effort.",
      "3. Verify Needs Review signals manually before marking as done.",
      "4. Use the Validate method for each signal to confirm the fix worked.",
      "",
    ];

    if (criticals.length > 0) {
      lines.push("🚨 CRITICAL SIGNALS MISSING (fix immediately)");
      lines.push(divider);
      criticals.forEach((s, i) => {
        lines.push(`\n[${i + 1}]`);
        lines.push(formatSignal(s));
      });
      lines.push("");
    }

    if (highs.length > 0) {
      lines.push("⚠️  HIGH PRIORITY MISSING");
      lines.push(divider);
      highs.forEach((s, i) => {
        lines.push(`\n[${i + 1}]`);
        lines.push(formatSignal(s));
      });
      lines.push("");
    }

    if (quickWins.length > 0) {
      lines.push("⚡ QUICK WINS (implement first — low effort)");
      lines.push(divider);
      quickWins.forEach((s, i) => {
        lines.push(`[${i + 1}] ${s.signalName} — ${s.recommendedFix}`);
        if (s.suggestedSection) lines.push(`    Where: ${s.suggestedSection}`);
        if (s.validationMethod) lines.push(`    Check: ${s.validationMethod}`);
      });
      lines.push("");
    }

    if (needsReview.length > 0) {
      lines.push("🔍 NEEDS HUMAN REVIEW (automated detection partial)");
      lines.push(divider);
      needsReview.forEach((s) => {
        lines.push(`• ${s.signalName}: ${s.evidence}`);
        lines.push(`  → If missing: ${s.recommendedFix}`);
      });
      lines.push("");
    }

    lines.push("✅ SIGNALS CONFIRMED FOUND");
    lines.push(divider);
    scan.signalsFound.forEach((s) => {
      lines.push(`✓ [${s.category}] ${s.signalName}`);
      if (s.evidence) lines.push(`  Evidence: ${s.evidence}`);
    });

    lines.push("");
    lines.push(divider);
    lines.push("Disclaimer: Evidence scan uses automated HTML analysis to detect GEO readiness signals.");
    lines.push("It does not guarantee rankings, AI citations, or inclusion in AI-generated answers.");
    lines.push("Some signals (marked 'needs_review') require human verification to confirm.");

    copy(lines.join("\n"), "export-brief");
  }, [scan, copy]);

  const allSignals = scan ? [...scan.signalsFound, ...scan.signalsMissing] : [];
  const filteredFound = scan
    ? (filterCat === "all" ? scan.signalsFound : scan.signalsFound.filter((s) => s.category === filterCat))
    : [];
  const filteredMissing = scan
    ? (filterCat === "all" ? scan.signalsMissing : scan.signalsMissing.filter((s) => s.category === filterCat))
    : [];

  if (!mounted) return null;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header
        title="Website Evidence Scan"
        subtitle="Detect real GEO signals on your live website"
        backHref="/dashboard"
      />

      <main className="flex-1 overflow-y-auto">
        {/* Action bar */}
        {scan && (
          <div className="border-b border-white/[0.06] bg-surface-900/50 px-6 py-2">
            <div className="mx-auto max-w-5xl flex items-center gap-2 flex-wrap">
              <span className="text-[10px] text-slate-600 uppercase tracking-widest mr-1">Export:</span>
              <button
                onClick={exportSummary}
                className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1 text-[11px] text-slate-400 hover:text-white hover:border-white/20 transition-colors"
              >
                {copiedId === "export-summary" ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
                {copiedId === "export-summary" ? "Copied!" : "Copy Summary"}
              </button>
              <button
                onClick={exportDeveloperBrief}
                className="flex items-center gap-1.5 rounded-lg border border-geo-500/30 bg-geo-600/10 px-3 py-1 text-[11px] text-geo-400 hover:bg-geo-600/20 transition-colors"
              >
                {copiedId === "export-brief" ? <Check size={10} className="text-emerald-400" /> : <ClipboardList size={10} />}
                {copiedId === "export-brief" ? "Copied!" : "Copy Developer Brief"}
              </button>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1 text-[11px] text-slate-400 hover:text-white hover:border-white/20 transition-colors"
              >
                <Printer size={10} /> Print
              </button>
            </div>
          </div>
        )}

        <div className="p-6">
          <div className="mx-auto max-w-5xl space-y-5">

            {/* ── Scan Input Card ──────────────────────────── */}
            <div className="glass-card p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">
                Run Website Evidence Scan
              </p>
              <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                Crawls up to 12 pages of your live website to detect GEO readiness signals — schema markup, entity signals, content quality, and trust indicators. Results include confidence levels, detection methods, and structured fix recommendations.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="flex-1 relative">
                  <Globe size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && runScan()}
                    placeholder="https://www.example.com"
                    disabled={scanning}
                    className="w-full rounded-lg border border-white/10 bg-surface-800 py-2.5 pl-8 pr-3 text-sm text-white placeholder-slate-600 focus:border-geo-500/50 focus:outline-none focus:ring-1 focus:ring-geo-500/20 disabled:opacity-50"
                  />
                </div>
                <button
                  onClick={runScan}
                  disabled={scanning || !url.trim()}
                  className="flex items-center gap-2 rounded-lg bg-geo-gradient px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                >
                  {scanning ? (
                    <><RefreshCw size={13} className="animate-spin" /> Scanning…</>
                  ) : (
                    <><Search size={13} /> Run Evidence Scan</>
                  )}
                </button>
              </div>
              {scan && !scanning && (
                <p className="mt-2 text-[10px] text-slate-600">
                  Last scan: {new Date(scan.startedAt).toLocaleString()} · {scan.pagesScanned.length} pages · Score: {scan.overallEvidenceScore}/100
                </p>
              )}
            </div>

            {/* ── Progress ──────────────────────────────────── */}
            {scanning && progress && <ProgressCard progress={progress} />}
            {scanning && !progress && (
              <div className="rounded-xl border border-geo-500/20 bg-geo-600/5 p-5 flex items-center gap-3">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-geo-400 border-t-transparent" />
                <p className="text-sm text-geo-400">Connecting…</p>
              </div>
            )}

            {/* ── Error ────────────────────────────────────── */}
            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4 flex items-start gap-3">
                <XCircle size={16} className="text-red-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-400 mb-1">Scan Failed</p>
                  <p className="text-xs text-slate-400">{error}</p>
                  <p className="text-xs text-slate-600 mt-1">
                    Common causes: CORS restrictions, website blocks bots, SSL errors, or the site took too long to respond.
                  </p>
                </div>
              </div>
            )}

            {/* ── Results ──────────────────────────────────── */}
            {scan && !scanning && (
              <>
                {/* Evidence Score */}
                <div className={`rounded-xl border p-5 ${scoreBg(scan.overallEvidenceScore)}`}>
                  <div className="flex items-center justify-between flex-wrap gap-4">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 mb-1">
                        Overall Evidence Score
                      </p>
                      <div className="flex items-baseline gap-2">
                        <span className={`text-5xl font-black tabular-nums ${scoreColor(scan.overallEvidenceScore)}`}>
                          {scan.overallEvidenceScore}
                        </span>
                        <span className="text-slate-600 text-lg">/100</span>
                      </div>
                      <p className={`text-sm font-semibold mt-0.5 ${scoreColor(scan.overallEvidenceScore)}`}>
                        {scoreLabel(scan.overallEvidenceScore)}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-center">
                      <div className="rounded-lg border border-white/[0.06] bg-surface-800 px-4 py-3">
                        <p className="text-2xl font-black text-emerald-400 tabular-nums">{scan.signalsFound.length}</p>
                        <p className="text-[10px] text-slate-500">Signals Found</p>
                      </div>
                      <div className="rounded-lg border border-white/[0.06] bg-surface-800 px-4 py-3">
                        <p className="text-2xl font-black text-red-400 tabular-nums">{scan.signalsMissing.length}</p>
                        <p className="text-[10px] text-slate-500">Missing/Weak</p>
                      </div>
                      <div className="rounded-lg border border-white/[0.06] bg-surface-800 px-4 py-3">
                        <p className="text-2xl font-black text-white tabular-nums">{scan.pagesScanned.length}</p>
                        <p className="text-[10px] text-slate-500">Pages Scanned</p>
                      </div>
                      <div className="rounded-lg border border-white/[0.06] bg-surface-800 px-4 py-3">
                        <p className="text-2xl font-black text-violet-400 tabular-nums">
                          {scan.signalsMissing.filter((s) => s.status === "needs_review").length}
                        </p>
                        <p className="text-[10px] text-slate-500">Needs Review</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Category breakdown */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {(Object.keys(CAT_CONFIG) as EvidenceSignalCategory[]).map((cat) => {
                    const catSignals = allSignals.filter((s) => s.category === cat);
                    return <CategoryCard key={cat} category={cat} signals={catSignals} />;
                  })}
                </div>

                {/* Tab navigation */}
                <div className="flex gap-1 overflow-x-auto border-b border-white/[0.06]">
                  {([
                    { id: "overview" as const, label: "Overview",       count: null },
                    { id: "found"    as const, label: "Signals Found",  count: scan.signalsFound.length },
                    { id: "missing"  as const, label: "Missing / Weak", count: scan.signalsMissing.length },
                    { id: "pages"    as const, label: "Page Details",   count: scan.pagesScanned.length },
                  ] as const).map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                        activeTab === tab.id
                          ? "border-geo-400 text-geo-400"
                          : "border-transparent text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      {tab.label}
                      {tab.count !== null && (
                        <span className={`rounded-full px-1.5 text-[9px] font-bold ${activeTab === tab.id ? "bg-geo-600/30 text-geo-300" : "bg-white/[0.05] text-slate-500"}`}>
                          {tab.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {/* ── Tab: Overview ────────────────────────── */}
                {activeTab === "overview" && (
                  <div className="space-y-4">

                    {/* Scan Intelligence Card */}
                    <ScanIntelligenceCard scan={scan} />

                    {/* Pages scanned table */}
                    <div className="glass-card overflow-hidden">
                      <p className="px-4 pt-4 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                        Pages Scanned
                      </p>
                      <div className="divide-y divide-white/[0.04]">
                        {scan.pagesScanned.map((page) => {
                          const f = page.evidenceSignals.length;
                          const m = page.missingSignals.length;
                          const typeLabel = page.pageType ? PAGE_TYPE_LABELS[page.pageType] : null;
                          return (
                            <div key={page.url} className="flex items-center gap-3 px-4 py-2.5">
                              {page.error ? (
                                <XCircle size={12} className="text-red-400 shrink-0" />
                              ) : page.statusCode < 300 ? (
                                <CheckCircle2 size={12} className="text-emerald-400 shrink-0" />
                              ) : (
                                <AlertTriangle size={12} className="text-amber-400 shrink-0" />
                              )}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="text-[11px] text-white font-medium truncate">
                                    {page.title || page.url}
                                  </p>
                                  {typeLabel && (
                                    <span className="text-[9px] text-slate-600 shrink-0">{typeLabel}</span>
                                  )}
                                </div>
                                <p className="text-[10px] text-slate-600 font-mono truncate">{page.url}</p>
                              </div>
                              {!page.error && (
                                <div className="text-right shrink-0">
                                  <p className="text-[10px]">
                                    <span className="text-emerald-400 font-semibold">{f}✓</span>
                                    <span className="text-slate-600 mx-1">/</span>
                                    <span className="text-red-400 font-semibold">{m}✗</span>
                                  </p>
                                  <p className="text-[9px] text-slate-600">{page.statusCode}</p>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Top missing signals */}
                    <div className="glass-card p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-red-400 mb-3">
                        Top Missing Signals (by Priority)
                      </p>
                      <div className="space-y-2">
                        {scan.signalsMissing
                          .filter(s => s.signalName !== "Robots NoIndex Detected")
                          .sort((a, b) => {
                            const p = { critical: 0, high: 1, medium: 2, low: 3 };
                            return p[a.priority] - p[b.priority];
                          })
                          .slice(0, 8)
                          .map((s) => (
                            <SignalRow key={s.id} signal={s} />
                          ))}
                      </div>
                    </div>

                    {/* Disclaimer */}
                    <div className="rounded-xl border border-white/[0.04] p-4">
                      <p className="text-[10px] text-slate-600 leading-relaxed">
                        <strong className="text-slate-500">Disclaimer:</strong> Evidence scan checks whether your website contains signals that can improve GEO readiness, AI understanding, and citation potential. It does not guarantee rankings, AI citations, or inclusion in AI-generated answers. Results depend on search engine systems, content quality, third-party validation, and ongoing authority building. Signals marked <span className="text-violet-400">&ldquo;Needs Review&rdquo;</span> require human verification — automated detection may produce false positives for those signals.
                      </p>
                    </div>
                  </div>
                )}

                {/* ── Tab: Signals Found ────────────────────── */}
                {activeTab === "found" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      <span className="text-[10px] text-slate-600 uppercase tracking-widest self-center">Filter:</span>
                      {(["all", ...Object.keys(CAT_CONFIG)] as (EvidenceSignalCategory | "all")[]).map((c) => (
                        <button
                          key={c}
                          onClick={() => setFilterCat(c)}
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition-colors ${
                            filterCat === c
                              ? "border-geo-500/50 bg-geo-600/20 text-geo-300"
                              : "border-white/10 text-slate-500 hover:border-white/20"
                          }`}
                        >
                          {c === "all" ? "All Categories" : CAT_CONFIG[c as EvidenceSignalCategory].label}
                        </button>
                      ))}
                    </div>
                    {filteredFound.length === 0 ? (
                      <div className="rounded-xl border border-white/[0.06] p-8 text-center">
                        <p className="text-sm text-slate-500">No signals found in this category.</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {filteredFound.map((s) => <SignalRow key={s.id} signal={s} />)}
                      </div>
                    )}
                  </div>
                )}

                {/* ── Tab: Missing Signals ─────────────────── */}
                {activeTab === "missing" && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                      <div className="flex items-start gap-2">
                        <AlertTriangle size={13} className="text-amber-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-slate-400">
                          <strong className="text-amber-400">Missing or weak signals</strong> indicate GEO readiness gaps.
                          Signals marked <span className="text-violet-400 font-semibold">Needs Review</span> require human verification.
                          Each fix links to your <a href="/fix-plan" className="text-geo-400 hover:underline">Fix Plan</a>.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="text-[10px] text-slate-600 uppercase tracking-widest self-center">Filter:</span>
                      {(["all", ...Object.keys(CAT_CONFIG)] as (EvidenceSignalCategory | "all")[]).map((c) => (
                        <button
                          key={c}
                          onClick={() => setFilterCat(c)}
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition-colors ${
                            filterCat === c
                              ? "border-geo-500/50 bg-geo-600/20 text-geo-300"
                              : "border-white/10 text-slate-500 hover:border-white/20"
                          }`}
                        >
                          {c === "all" ? "All Categories" : CAT_CONFIG[c as EvidenceSignalCategory].label}
                        </button>
                      ))}
                    </div>
                    {filteredMissing.length === 0 ? (
                      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-8 text-center">
                        <CheckCircle2 size={24} className="text-emerald-400 mx-auto mb-2" />
                        <p className="text-sm text-emerald-400">All signals detected in this category!</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {filteredMissing
                          .sort((a, b) => {
                            const p = { critical: 0, high: 1, medium: 2, low: 3 };
                            return p[a.priority] - p[b.priority];
                          })
                          .map((s) => <SignalRow key={s.id} signal={s} />)}
                      </div>
                    )}
                  </div>
                )}

                {/* ── Tab: Page Details ─────────────────────── */}
                {activeTab === "pages" && (
                  <div className="space-y-3">
                    {scan.pagesScanned.map((page) => (
                      <PageResultCard key={page.url} page={page} />
                    ))}
                  </div>
                )}

                {/* ── Create Fix Plan button ────────────────── */}
                <div className="rounded-xl border border-geo-500/20 bg-geo-600/5 p-4">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <p className="text-sm font-semibold text-geo-400 flex items-center gap-1.5">
                        <Zap size={13} /> Ready to fix these gaps?
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Your Fix Plan shows step-by-step instructions for every missing signal, with industry-specific copy templates.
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
              </>
            )}

            {/* ── Empty state ───────────────────────────────── */}
            {!scan && !scanning && !error && (
              <div className="rounded-xl border border-white/[0.06] p-10 text-center">
                <Search size={32} className="text-slate-700 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-500 mb-1">No scan results yet</p>
                <p className="text-xs text-slate-600">Enter your website URL above and click &ldquo;Run Evidence Scan&rdquo; to begin.</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {["Organization Schema", "FAQ Section", "Wikidata Link", "Author Byline", "sameAs Links"].map((sig) => (
                    <span key={sig} className="rounded-full border border-white/[0.06] px-2.5 py-1 text-[10px] text-slate-600">
                      {sig}
                    </span>
                  ))}
                </div>
                <p className="text-[10px] text-slate-700 mt-2">…and 20+ more GEO signals checked across all pages</p>
              </div>
            )}

          </div>
        </div>
      </main>
    </div>
  );
}
