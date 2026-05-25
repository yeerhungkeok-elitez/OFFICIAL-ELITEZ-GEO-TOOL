'use client'

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2, Circle, Clock, SkipForward,
  Copy, Check, ChevronDown, ChevronUp,
  Printer, Download, Zap, AlertTriangle,
  Target, TrendingUp, Wrench, Shield,
  FileText, Users, Search, Code,
  Calendar, ExternalLink, MapPin,
  type LucideIcon,
} from "lucide-react";
import { loadProfile, loadAnalysis, loadFixStatuses, saveFixStatuses, loadLatestEvidenceScan, loadLatestCompetitorScan, loadAITests } from "@/lib/storage";
import { generateFixPlan } from "@/lib/fixPlanEngine";
import { getEvidenceBackedFixIds } from "@/lib/evidenceEngine";
import { getCompetitorBackedFixIds } from "@/lib/competitorEngine";
import { getAITestAffectedCategories } from "@/lib/aiTestEngine";
import type {
  BrandProfile, GEOAnalysis, FixItem, EngineFix, CopyBlock,
  FixPlanResult, FixStatus, FixCategory, FixGroup,
} from "@/types";
import { Header } from "@/components/layout/Header";

// ── Local helpers ──────────────────────────────────────────────
const PRIORITY_COLOR: Record<string, string> = {
  critical: "text-red-400 bg-red-500/10 border-red-500/20",
  high: "text-orange-400 bg-orange-500/10 border-orange-500/20",
  medium: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  low: "text-slate-400 bg-slate-500/10 border-slate-500/20",
};

const IMPACT_COLOR: Record<string, string> = {
  high: "text-emerald-400",
  medium: "text-amber-400",
  low: "text-slate-400",
};

const EFFORT_COLOR: Record<string, string> = {
  easy: "text-emerald-400",
  moderate: "text-amber-400",
  hard: "text-red-400",
};

const CATEGORY_ICON: Record<FixCategory, LucideIcon> = {
  Entity: Users,
  Content: FileText,
  Trust: Shield,
  Schema: Code,
  Reputation: TrendingUp,
  Engine: Search,
};

const GROUP_LABEL: Record<FixGroup, string> = {
  "quick-win": "⚡ Quick Win",
  strategic: "🎯 Strategic",
  technical: "🔧 Technical",
  "trust-building": "🛡 Trust-Building",
  content: "✍️ Content",
  entity: "🏷 Entity",
};

const STATUS_CONFIG: Record<FixStatus, { label: string; icon: LucideIcon; color: string }> = {
  "not-started": { label: "Not Started", icon: Circle, color: "text-slate-500" },
  "in-progress": { label: "In Progress", icon: Clock, color: "text-amber-400" },
  done: { label: "Done", icon: CheckCircle2, color: "text-emerald-400" },
  skipped: { label: "Skipped", icon: SkipForward, color: "text-slate-600" },
};

const PHASE_LABEL: Record<string, string> = {
  "30": "30-Day Sprint",
  "60": "60-Day Build",
  "90": "90-Day Growth",
  ongoing: "Ongoing",
};

// ── Copy helper ────────────────────────────────────────────────
function useCopy() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copy = useCallback((text: string, id: string) => {
    try {
      navigator.clipboard.writeText(text).then(() => {
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
      });
    } catch {
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  }, []);
  return { copiedId, copy };
}

// ── Fix Card ───────────────────────────────────────────────────
function FixCard({
  fix,
  status,
  onStatusChange,
  evidenceBacked = false,
  competitorBacked = false,
  aiTestBacked = false,
}: {
  fix: FixItem;
  status: FixStatus;
  onStatusChange: (id: string, s: FixStatus) => void;
  evidenceBacked?: boolean;
  competitorBacked?: boolean;
  aiTestBacked?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const { copiedId, copy } = useCopy();
  const CatIcon = CATEGORY_ICON[fix.category] ?? FileText;
  const { icon: StatusIcon, color: statusColor } = STATUS_CONFIG[status];

  return (
    <div
      className={`rounded-xl border transition-all ${
        status === "done"
          ? "border-emerald-500/20 bg-emerald-500/5 opacity-70"
          : status === "skipped"
          ? "border-white/[0.04] bg-white/[0.01] opacity-50"
          : "border-white/[0.08] bg-white/[0.02]"
      }`}
    >
      {/* Card header */}
      <div className="flex items-start gap-3 p-4">
        {/* Status icon — clickable cycle */}
        <button
          onClick={() => {
            const cycle: FixStatus[] = ["not-started", "in-progress", "done", "skipped"];
            const next = cycle[(cycle.indexOf(status) + 1) % cycle.length];
            onStatusChange(fix.id, next);
          }}
          className="mt-0.5 shrink-0"
          title={`Status: ${STATUS_CONFIG[status].label} — click to advance`}
        >
          <StatusIcon size={18} className={statusColor} />
        </button>

        {/* Main content */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            <span className="text-sm font-semibold text-white leading-snug">{fix.title}</span>
            {evidenceBacked && (
              <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-400">
                🔍 Scan evidence
              </span>
            )}
            {competitorBacked && (
              <span className="inline-flex items-center gap-0.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-rose-400">
                📊 Competitor gap
              </span>
            )}
            {aiTestBacked && (
              <span className="inline-flex items-center gap-0.5 rounded-full border border-violet-500/30 bg-violet-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-violet-400">
                🧪 AI test gap
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 mb-1.5">
            <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_COLOR[fix.priority]}`}>
              {fix.priority.toUpperCase()}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-400">
              <CatIcon size={9} /> {fix.category}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-500">
              {GROUP_LABEL[fix.group]}
            </span>
            <span className={`text-[10px] font-semibold ${IMPACT_COLOR[fix.impact]}`}>
              {fix.impact} impact
            </span>
            <span className="text-[10px] text-slate-600">·</span>
            <span className={`text-[10px] font-semibold ${EFFORT_COLOR[fix.effort]}`}>
              {fix.effort} effort
            </span>
          </div>
          {/* Recommended page target — always visible */}
          <div className="flex items-center gap-1 text-[10px] text-slate-500">
            <MapPin size={9} className="text-geo-400 shrink-0" />
            <span className="truncate">{fix.recommendedPageTarget}</span>
          </div>
        </div>

        {/* Expand / status select */}
        <div className="flex items-center gap-2 shrink-0">
          <select
            value={status}
            onChange={(e) => onStatusChange(fix.id, e.target.value as FixStatus)}
            className="rounded-lg border border-white/10 bg-surface-800 px-2 py-1 text-[10px] text-slate-400 cursor-pointer"
            onClick={(e) => e.stopPropagation()}
          >
            {(Object.keys(STATUS_CONFIG) as FixStatus[]).map((s) => (
              <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
            ))}
          </select>
          <button onClick={() => setExpanded(!expanded)} className="text-slate-600 hover:text-slate-400 transition-colors">
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-white/[0.06] px-4 py-4 space-y-4">
          {/* Why it matters */}
          <div>
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">Why This Matters for GEO</p>
            <p className="text-xs text-slate-300 leading-relaxed">{fix.whyMatters}</p>
          </div>

          {/* Target page */}
          <div>
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">Page / Asset to Update</p>
            <p className="text-xs text-slate-400 font-mono">{fix.targetPage}</p>
          </div>

          {/* Steps */}
          <div>
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-2">Step-by-Step Instructions</p>
            <ol className="space-y-1.5">
              {fix.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-slate-300">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-geo-600/20 text-geo-400 text-[9px] font-bold mt-0.5">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Copy/paste */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest">Copy / Paste Recommendation</p>
              <button
                onClick={() => copy(fix.copyPaste, fix.id)}
                className="flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[10px] text-slate-400 hover:border-geo-500/30 hover:text-geo-400 transition-colors"
              >
                {copiedId === fix.id ? <Check size={9} className="text-emerald-400" /> : <Copy size={9} />}
                {copiedId === fix.id ? "Copied!" : "Copy"}
              </button>
            </div>
            <pre className="rounded-lg bg-surface-800 border border-white/[0.06] p-3 text-[10px] text-slate-300 font-mono whitespace-pre-wrap overflow-x-auto leading-relaxed">
              {fix.copyPaste}
            </pre>
          </div>

          {/* Expected result */}
          <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
            <p className="text-[10px] font-semibold text-emerald-400 uppercase mb-1">Expected Result</p>
            <p className="text-xs text-slate-300">{fix.expectedResult}</p>
          </div>

          {/* Automation note */}
          <div className="rounded-lg border border-geo-500/20 bg-geo-600/5 p-3">
            <p className="text-[10px] font-semibold text-geo-400 uppercase mb-1 flex items-center gap-1"><Zap size={9} /> Automation Note</p>
            <p className="text-xs text-slate-400">{fix.automationNote}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Copy Block Card ────────────────────────────────────────────
function CopyBlockCard({ block }: { block: CopyBlock }) {
  const { copiedId, copy } = useCopy();
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02]">
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <p className="text-sm font-semibold text-white">{block.title}</p>
            {block.type === "json" && (
              <span className="rounded-full bg-geo-600/10 border border-geo-500/20 px-2 py-0.5 text-[9px] text-geo-400 font-mono">JSON-LD</span>
            )}
          </div>
          <p className="text-xs text-slate-500">{block.description}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => copy(block.content, block.id)}
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-surface-800 px-3 py-1.5 text-[11px] font-semibold text-slate-400 hover:border-geo-500/30 hover:text-geo-400 transition-colors"
          >
            {copiedId === block.id ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
            {copiedId === block.id ? "Copied!" : "Copy"}
          </button>
          <button onClick={() => setExpanded(!expanded)} className="text-slate-600 hover:text-slate-400 transition-colors">
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>
      </div>
      {expanded && (
        <div className="border-t border-white/[0.06] p-4 space-y-3">
          {block.copyQualityWarning && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/8 px-3 py-2.5">
              <AlertTriangle size={12} className="text-amber-400 shrink-0 mt-0.5" />
              <p className="text-[10px] text-amber-300 leading-relaxed">
                <strong className="text-amber-400">Before publishing: </strong>
                {block.copyQualityWarning}
              </p>
            </div>
          )}
          <pre className={`rounded-lg border border-white/[0.06] p-3 text-[10px] font-mono whitespace-pre-wrap overflow-x-auto leading-relaxed ${
            block.type === "json" ? "bg-surface-800 text-geo-300" : "bg-surface-800 text-slate-300"
          }`}>
            {block.content}
          </pre>
        </div>
      )}
    </div>
  );
}

// ── Engine Fix Card ────────────────────────────────────────────
function EngineFixCard({ fix }: { fix: EngineFix }) {
  const [expanded, setExpanded] = useState(false);
  const { copiedId, copy } = useCopy();

  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-start gap-3 p-4 text-left hover:bg-white/[0.02] transition-colors"
      >
        <span className="text-2xl shrink-0">{fix.engineEmoji}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-sm font-bold text-white">{fix.engineName}</span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_COLOR[fix.priority]}`}>
              {fix.priority.toUpperCase()}
            </span>
          </div>
          <p className="text-xs text-slate-500 truncate">{fix.weakness}</p>
        </div>
        <div className="text-slate-600 shrink-0">{expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</div>
      </button>

      {expanded && (
        <div className="border-t border-white/[0.06] p-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-1">What This Engine Needs</p>
              <p className="text-xs text-slate-300">{fix.needs}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-red-400 uppercase tracking-widest mb-1">Current Weakness</p>
              <p className="text-xs text-slate-300">{fix.weakness}</p>
            </div>
          </div>
          <div>
            <p className="text-[10px] font-semibold text-emerald-400 uppercase tracking-widest mb-1">Exact Fix</p>
            <p className="text-xs text-slate-300 leading-relaxed">{fix.fix}</p>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest">Example Content / Evidence to Add</p>
              <button
                onClick={() => copy(fix.exampleContent, fix.engineId)}
                className="flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[10px] text-slate-400 hover:text-geo-400 hover:border-geo-500/30 transition-colors"
              >
                {copiedId === fix.engineId ? <Check size={9} className="text-emerald-400" /> : <Copy size={9} />}
                {copiedId === fix.engineId ? "Copied!" : "Copy"}
              </button>
            </div>
            <pre className="rounded-lg bg-surface-800 border border-white/[0.06] p-3 text-[10px] font-mono whitespace-pre-wrap leading-relaxed text-slate-300">
              {fix.exampleContent}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Roadmap Phase ──────────────────────────────────────────────
function RoadmapPhase({
  label,
  icon,
  color,
  fixes,
  statuses,
  onStatusChange,
  description,
  evidenceBackedIds = new Set(),
  competitorBackedIds = new Set(),
  aiTestCategories = new Set<string>(),
}: {
  label: string;
  icon: React.ReactNode;
  color: string;
  fixes: FixItem[];
  statuses: Record<string, FixStatus>;
  onStatusChange: (id: string, s: FixStatus) => void;
  description: string;
  evidenceBackedIds?: Set<string>;
  competitorBackedIds?: Set<string>;
  aiTestCategories?: Set<string>;
}) {
  const done = fixes.filter((f) => statuses[f.id] === "done").length;
  const pct = fixes.length > 0 ? Math.round((done / fixes.length) * 100) : 0;

  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] overflow-hidden">
      <div className={`flex items-center justify-between gap-3 border-b border-white/[0.06] p-4 ${color}`}>
        <div className="flex items-center gap-2">
          {icon}
          <div>
            <p className="text-sm font-bold text-white">{label}</p>
            <p className="text-[11px] text-slate-400">{description}</p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-xs font-bold text-white">{done}/{fixes.length}</p>
          <p className="text-[10px] text-slate-500">{pct}% done</p>
        </div>
      </div>
      {fixes.length === 0 ? (
        <p className="p-4 text-xs text-slate-600">No fixes in this phase for your brand profile.</p>
      ) : (
        <div className="p-4 space-y-2">
          {fixes.map((fix) => (
            <FixCard key={fix.id} fix={fix} status={statuses[fix.id] ?? "not-started"} onStatusChange={onStatusChange} evidenceBacked={evidenceBackedIds.has(fix.id)} competitorBacked={competitorBackedIds.has(fix.id)} aiTestBacked={aiTestCategories.has(fix.category)} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── WordPress Guide ────────────────────────────────────────────
function WordPressGuide() {
  const [openSection, setOpenSection] = useState<string | null>("schema");

  const sections = [
    {
      id: "schema",
      title: "Adding Organisation Schema",
      icon: <Code size={14} />,
      steps: [
        "Install the 'WPCode – Insert Headers and Footers' plugin (free on WordPress.org)",
        "Go to WPCode → Code Snippets → Add Snippet",
        "Choose 'Header & Footer' and paste your JSON-LD schema in the Header section",
        "Alternatively: use Yoast SEO or RankMath — both have built-in schema editors",
        "After saving, view page source (Ctrl+U) and search for 'application/ld+json' to confirm it loaded",
        "Validate at search.google.com/test/rich-results",
      ],
      tip: "WPCode is the safest method — it doesn't modify your theme files directly.",
    },
    {
      id: "about",
      title: "Updating Your About Page",
      icon: <Users size={14} />,
      steps: [
        "Go to your WordPress Dashboard → Pages",
        "Find your 'About Us' or 'About' page and click Edit",
        "In the Gutenberg editor, click into the first paragraph block",
        "Replace or add the AI-friendly About section (from Copy Templates tab)",
        "Add a new section: 'Who We Are' with your entity definition as the first paragraph",
        "Click 'Update' to publish the changes",
        "Check the live page to confirm the text displays correctly",
      ],
      tip: "Make the first paragraph of your About page a self-contained entity definition — imagine a journalist reading only that one paragraph.",
    },
    {
      id: "faq",
      title: "Adding an FAQ Section",
      icon: <FileText size={14} />,
      steps: [
        "Edit the page where you want the FAQ (homepage or service page)",
        "Add a new Heading block (H2) with the text 'Frequently Asked Questions'",
        "Under it, add pairs of H3 headings (question) + Paragraph blocks (answer)",
        "For FAQ schema: install 'Schema & Structured Data for WP & AMP' plugin (free)",
        "Or use WPCode to manually add the FAQPage JSON-LD schema block from Copy Templates",
        "Click Update and validate at search.google.com/test/rich-results",
      ],
      tip: "Use your actual target queries as FAQ questions — these are what people type into ChatGPT and Perplexity.",
    },
    {
      id: "author",
      title: "Adding Author Bio to Posts",
      icon: <Users size={14} />,
      steps: [
        "Go to Users → Your Profile in WordPress Dashboard",
        "Fill in: Biographical Info (your credentials and expertise)",
        "Upload a profile photo via Gravatar or the profile photo field",
        "Link your LinkedIn URL in the website field or use a bio plugin",
        "Install 'Simple Author Box' plugin for a visible author box on every post",
        "Edit each post and assign it to the correct author",
        "Consider Yoast SEO Premium for Person schema on author pages",
      ],
      tip: "Author names and bios on articles are one of the fastest EEAT wins. Takes 15 minutes to set up.",
    },
    {
      id: "privacy",
      title: "Adding Privacy Policy & Terms Pages",
      icon: <Shield size={14} />,
      steps: [
        "Go to Pages → Add New in WordPress Dashboard",
        "Title it 'Privacy Policy' and set the URL to /privacy-policy",
        "Paste your generated Privacy Policy content (use Termly or iubenda to generate it)",
        "Publish the page",
        "Repeat for 'Terms of Service' at /terms",
        "Go to Appearance → Menus (or Customiser → Footer) and add both pages to your footer menu",
        "Confirm both links appear in your footer on every page",
      ],
      tip: "WordPress has a built-in Privacy Policy generator under Settings → Privacy. Use it as a starting point, then enhance with a proper generator.",
    },
    {
      id: "validate",
      title: "Validating Schema After Updates",
      icon: <ExternalLink size={14} />,
      steps: [
        "After any schema change, go to: search.google.com/test/rich-results",
        "Paste your page URL and click Test URL",
        "Check for zero errors (warnings are acceptable, errors are not)",
        "For Bing validation: bing.com/webmaster → submit your sitemap",
        "For JSON-LD syntax: jsonld.com/validate to check for parse errors",
        "Test your brand name on ChatGPT and Perplexity 4–6 weeks after fixes",
        "Re-run this GEO Visibility Tool analysis after 30 days to measure improvement",
      ],
      tip: "Always validate after every schema change. A syntax error in your JSON-LD can silently break your structured data.",
    },
  ];

  return (
    <div className="space-y-3">
      {sections.map((s) => (
        <div key={s.id} className="rounded-xl border border-white/[0.08] bg-white/[0.02] overflow-hidden">
          <button
            onClick={() => setOpenSection(openSection === s.id ? null : s.id)}
            className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-white/[0.02] transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className="text-geo-400">{s.icon}</span>
              <span className="text-sm font-semibold text-white">{s.title}</span>
            </div>
            {openSection === s.id ? <ChevronUp size={14} className="text-slate-600" /> : <ChevronDown size={14} className="text-slate-600" />}
          </button>
          {openSection === s.id && (
            <div className="border-t border-white/[0.06] p-4 space-y-3">
              <ol className="space-y-2">
                {s.steps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-slate-300">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-700 border border-white/10 text-[9px] font-bold text-slate-400 mt-0.5">{i + 1}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                <p className="text-[10px] font-semibold text-amber-400 mb-0.5">💡 Tip</p>
                <p className="text-xs text-slate-400">{s.tip}</p>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ── Impact vs Effort Matrix ────────────────────────────────────
function ImpactEffortMatrix({ fixes }: { fixes: FixItem[] }) {
  const quadrants = [
    { label: "Quick Wins ⭐", desc: "Do first", impact: "high", effort: "easy", color: "border-emerald-500/30 bg-emerald-500/5", titleColor: "text-emerald-400" },
    { label: "Strategic", desc: "Plan & invest", impact: "high", effort: "hard", color: "border-geo-500/30 bg-geo-600/5", titleColor: "text-geo-400" },
    { label: "Fill-ins", desc: "Quick & low-impact", impact: "low", effort: "easy", color: "border-white/10 bg-white/[0.02]", titleColor: "text-slate-400" },
    { label: "Reconsider", desc: "High effort, low return", impact: "low", effort: "hard", color: "border-slate-700/50 bg-white/[0.01]", titleColor: "text-slate-600" },
  ];

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Impact vs. Effort Matrix</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {quadrants.map((q) => {
          const items = fixes.filter(
            (f) =>
              f.impact === q.impact &&
              (q.effort === "easy"
                ? f.effort === "easy"
                : f.effort === "moderate" || f.effort === "hard")
          );
          return (
            <div key={q.label} className={`rounded-xl border p-3 ${q.color}`}>
              <div className="mb-2">
                <p className={`text-xs font-bold ${q.titleColor}`}>{q.label}</p>
                <p className="text-[10px] text-slate-600">{q.desc}</p>
              </div>
              {items.length === 0 ? (
                <p className="text-[10px] text-slate-700">No fixes in this quadrant.</p>
              ) : (
                <ul className="space-y-1">
                  {items.slice(0, 4).map((f) => (
                    <li key={f.id} className="text-[10px] text-slate-400 truncate">• {f.title}</li>
                  ))}
                  {items.length > 4 && (
                    <li className="text-[10px] text-slate-600">+{items.length - 4} more</li>
                  )}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────
export default function FixPlanPage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<BrandProfile | null>(null);
  const [analysis, setAnalysis] = useState<GEOAnalysis | null>(null);
  const [fixPlan, setFixPlan] = useState<FixPlanResult | null>(null);
  const [statuses, setStatuses] = useState<Record<string, FixStatus>>({});
  const [activeTab, setActiveTab] = useState("plan");
  const [evidenceBackedIds, setEvidenceBackedIds] = useState<Set<string>>(new Set());
  const [competitorBackedIds, setCompetitorBackedIds] = useState<Set<string>>(new Set());
  const [aiTestCategories, setAITestCategories] = useState<Set<string>>(new Set());
  const [filterPriority, setFilterPriority] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterGroup, setFilterGroup] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const { copiedId, copy } = useCopy();

  useEffect(() => {
    setMounted(true);
    const p = loadProfile();
    const a = loadAnalysis();
    if (!p || !a) { router.push("/"); return; }
    setProfile(p);
    setAnalysis(a);
    setFixPlan(generateFixPlan(p, a));
    setStatuses(loadFixStatuses());
    const latestScan = loadLatestEvidenceScan();
    if (latestScan) {
      setEvidenceBackedIds(getEvidenceBackedFixIds(latestScan.signalsFound));
    }
    const latestCompScan = loadLatestCompetitorScan();
    if (latestCompScan) {
      setCompetitorBackedIds(getCompetitorBackedFixIds(latestCompScan.gapItems));
    }
    const aiTests = loadAITests();
    if (aiTests.length > 0) {
      setAITestCategories(getAITestAffectedCategories(aiTests));
    }
  }, [router]);

  const handleStatusChange = useCallback((id: string, s: FixStatus) => {
    setStatuses((prev) => {
      const next = { ...prev, [id]: s };
      saveFixStatuses(next);
      return next;
    });
  }, []);

  if (!mounted || !fixPlan || !profile || !analysis) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="animate-spin h-8 w-8 border-2 border-geo-400 border-t-transparent rounded-full" />
      </div>
    );
  }

  const { fixes, engineFixes, copyBlocks, roadmap, summary } = fixPlan;

  // ── Filter fixes ─────────────────────────────────────────────
  const filtered = fixes.filter((f) => {
    if (filterPriority !== "all" && f.priority !== filterPriority) return false;
    if (filterCategory !== "all" && f.category !== filterCategory) return false;
    if (filterGroup !== "all" && f.group !== filterGroup) return false;
    if (filterStatus !== "all" && (statuses[f.id] ?? "not-started") !== filterStatus) return false;
    return true;
  });

  // ── Export helpers ────────────────────────────────────────────
  const exportFullPlan = () => {
    const lines: string[] = [
      `GEO FIX PLAN — ${profile.companyName}`,
      `Generated: ${new Date().toLocaleDateString()}`,
      "",
      `SUMMARY: ${summary.total} fixes | ${summary.critical} critical | ${summary.high} high | Effort: ${summary.estimatedEffort}`,
      `Expected GEO impact: ${summary.expectedLift}`,
      "",
      "─────────────────────────────",
      "30-DAY FIXES:",
      ...roadmap.day30.map((f) => `[${statuses[f.id] ?? "not-started"}] ${f.title} (${f.priority}, ${f.effort})`),
      "",
      "60-DAY FIXES:",
      ...roadmap.day60.map((f) => `[${statuses[f.id] ?? "not-started"}] ${f.title} (${f.priority}, ${f.effort})`),
      "",
      "90-DAY FIXES:",
      ...roadmap.day90.map((f) => `[${statuses[f.id] ?? "not-started"}] ${f.title} (${f.priority}, ${f.effort})`),
      "",
      "─────────────────────────────",
      `DISCLAIMER: This fix plan is based on framework-based GEO diagnostics. It does not guarantee rankings, AI citations, or inclusion in AI-generated answers. Results depend on search engine systems, content quality, third-party validation, and ongoing authority building.`,
    ];
    copy(lines.join("\n"), "export-plan");
  };

  const exportTaskList = () => {
    const lines = fixes.map(
      (f) =>
        `[${statuses[f.id] ?? "not-started"}] ${f.title} | Priority: ${f.priority} | Category: ${f.category} | Effort: ${f.effort} | Phase: ${PHASE_LABEL[String(f.phase)]}`
    );
    copy(lines.join("\n"), "export-tasks");
  };

  const TABS = [
    { id: "plan", label: "Fix Plan", icon: <Target size={13} /> },
    { id: "templates", label: "Copy Templates", icon: <Copy size={13} /> },
    { id: "roadmap", label: "Roadmap", icon: <Calendar size={13} /> },
    { id: "engines", label: "Engine Fixes", icon: <Search size={13} /> },
    { id: "wordpress", label: "WordPress Guide", icon: <Wrench size={13} /> },
  ];

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header
        title="GEO Fix Plan"
        subtitle={`${profile.companyName} · ${summary.total} fixes · ${summary.estimatedEffort} estimated`}
        backHref="/dashboard"
      />

      <main className="flex-1 overflow-y-auto">
        {/* Export action bar */}
        <div className="border-b border-white/[0.06] bg-surface-900/50 px-6 py-2">
          <div className="mx-auto max-w-5xl flex items-center gap-2 flex-wrap">
            <span className="text-[10px] text-slate-600 uppercase tracking-widest mr-1">Export:</span>
            <button
              onClick={exportFullPlan}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1 text-[11px] text-slate-400 hover:text-white hover:border-white/20 transition-colors"
            >
              {copiedId === "export-plan" ? <Check size={10} className="text-emerald-400" /> : <Copy size={10} />}
              {copiedId === "export-plan" ? "Copied!" : "Copy Full Plan"}
            </button>
            <button
              onClick={exportTaskList}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1 text-[11px] text-slate-400 hover:text-white hover:border-white/20 transition-colors"
            >
              {copiedId === "export-tasks" ? <Check size={10} className="text-emerald-400" /> : <Download size={10} />}
              {copiedId === "export-tasks" ? "Copied!" : "Export Task List"}
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1 text-[11px] text-slate-400 hover:text-white hover:border-white/20 transition-colors"
            >
              <Printer size={10} /> Print
            </button>
          </div>
        </div>

        <div className="p-6">
          <div className="mx-auto max-w-5xl space-y-5">

            {/* ── Priority Overview ──────────────────────────────── */}
            <div className="glass-card p-5">
              <p className="mb-4 text-xs font-semibold text-slate-500 uppercase tracking-widest">Fix Priority Overview</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {[
                  { label: "Total Fixes", value: summary.total, color: "text-white" },
                  { label: "Critical", value: summary.critical, color: "text-red-400" },
                  { label: "High", value: summary.high, color: "text-orange-400" },
                  { label: "Medium", value: summary.medium, color: "text-amber-400" },
                  { label: "Low", value: summary.low, color: "text-slate-400" },
                  { label: "Done", value: fixes.filter(f => statuses[f.id] === "done").length, color: "text-emerald-400" },
                  { label: "In Progress", value: fixes.filter(f => statuses[f.id] === "in-progress").length, color: "text-amber-400" },
                ].map((s) => (
                  <div key={s.label} className="rounded-lg border border-white/[0.06] bg-surface-800 p-3 text-center">
                    <p className={`text-2xl font-black tabular-nums ${s.color}`}>{s.value}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">{s.label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-white/[0.06] bg-surface-800 p-3">
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest mb-1">Estimated Total Effort</p>
                  <p className="text-sm font-bold text-white">{summary.estimatedEffort}</p>
                </div>
                <div className="rounded-lg border border-geo-500/20 bg-geo-600/5 p-3">
                  <p className="text-[10px] text-geo-400 uppercase tracking-widest mb-1">Expected GEO Impact</p>
                  <p className="text-sm font-bold text-white">{summary.expectedLift}</p>
                </div>
              </div>
            </div>

            {/* ── Tab Navigation ─────────────────────────────────── */}
            <div className="flex gap-1 overflow-x-auto border-b border-white/[0.06] pb-0">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? "border-geo-400 text-geo-400"
                      : "border-transparent text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>

            {/* ── Tab: Fix Plan ─────────────────────────────────── */}
            {activeTab === "plan" && (
              <div className="space-y-5">
                {/* Impact vs Effort Matrix */}
                <div className="glass-card p-5">
                  <ImpactEffortMatrix fixes={fixes} />
                </div>

                {/* Group summary tiles */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {(["quick-win", "strategic", "technical", "trust-building", "content", "entity"] as FixGroup[]).map((g) => {
                    const gfixes = fixes.filter(f => f.group === g);
                    const done = gfixes.filter(f => statuses[f.id] === "done").length;
                    return (
                      <button
                        key={g}
                        onClick={() => { setFilterGroup(filterGroup === g ? "all" : g); setActiveTab("plan"); }}
                        className={`rounded-xl border p-3 text-left transition-all ${filterGroup === g ? "border-geo-500/30 bg-geo-600/10" : "border-white/[0.06] bg-white/[0.01] hover:border-white/10"}`}
                      >
                        <p className="text-xs font-bold text-white mb-0.5">{GROUP_LABEL[g]}</p>
                        <p className="text-[10px] text-slate-500">{gfixes.length} fix{gfixes.length !== 1 ? "es" : ""} · {done} done</p>
                      </button>
                    );
                  })}
                </div>

                {/* Filters */}
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="text-[10px] text-slate-600 uppercase tracking-widest">Filter:</span>
                  {["all", "critical", "high", "medium", "low"].map((p) => (
                    <button key={p} onClick={() => setFilterPriority(p)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition-colors ${filterPriority === p ? "border-geo-500/50 bg-geo-600/20 text-geo-300" : "border-white/10 text-slate-500 hover:border-white/20"}`}
                    >
                      {p === "all" ? "All Priority" : p.charAt(0).toUpperCase() + p.slice(1)}
                    </button>
                  ))}
                  <span className="text-slate-700">|</span>
                  {(["all", "Entity", "Content", "Trust", "Schema", "Reputation"] as const).map((c) => (
                    <button key={c} onClick={() => setFilterCategory(c)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition-colors ${filterCategory === c ? "border-geo-500/50 bg-geo-600/20 text-geo-300" : "border-white/10 text-slate-500 hover:border-white/20"}`}
                    >
                      {c === "all" ? "All Categories" : c}
                    </button>
                  ))}
                  <span className="text-slate-700">|</span>
                  {(["all", "not-started", "in-progress", "done", "skipped"] as const).map((s) => (
                    <button key={s} onClick={() => setFilterStatus(s)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border transition-colors ${filterStatus === s ? "border-geo-500/50 bg-geo-600/20 text-geo-300" : "border-white/10 text-slate-500 hover:border-white/20"}`}
                    >
                      {s === "all" ? "All Statuses" : STATUS_CONFIG[s as FixStatus]?.label ?? s}
                    </button>
                  ))}
                  {(filterPriority !== "all" || filterCategory !== "all" || filterGroup !== "all" || filterStatus !== "all") && (
                    <button onClick={() => { setFilterPriority("all"); setFilterCategory("all"); setFilterGroup("all"); setFilterStatus("all"); }}
                      className="rounded-full px-2.5 py-0.5 text-[10px] border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      Clear filters
                    </button>
                  )}
                </div>

                {/* Fix cards */}
                <div className="space-y-2">
                  {filtered.length === 0 ? (
                    <div className="rounded-xl border border-white/[0.06] p-8 text-center">
                      <p className="text-sm text-slate-500">No fixes match the current filters.</p>
                    </div>
                  ) : (
                    filtered.map((fix) => (
                      <FixCard key={fix.id} fix={fix} status={statuses[fix.id] ?? "not-started"} onStatusChange={handleStatusChange} evidenceBacked={evidenceBackedIds.has(fix.id)} competitorBacked={competitorBackedIds.has(fix.id)} aiTestBacked={aiTestCategories.has(fix.category)} />
                    ))
                  )}
                </div>
              </div>
            )}

            {/* ── Tab: Copy Templates ─────────────────────────── */}
            {activeTab === "templates" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-geo-500/20 bg-geo-600/5 p-4">
                  <p className="text-xs font-semibold text-geo-400 mb-1 flex items-center gap-1.5"><Zap size={11} /> Automation Assistant</p>
                  <p className="text-xs text-slate-400">
                    These templates are pre-filled with your brand data from your profile. Replace all <code className="text-geo-400">[bracketed placeholders]</code> with your actual information before publishing. JSON-LD blocks should be pasted inside a <code className="text-slate-300">&lt;script type=&quot;application/ld+json&quot;&gt;</code> tag in your page <code className="text-slate-300">&lt;head&gt;</code>.
                  </p>
                </div>

                <div className="space-y-3">
                  {copyBlocks.map((block) => (
                    <CopyBlockCard key={block.id} block={block} />
                  ))}
                </div>

                <div className="flex gap-2 flex-wrap">
                  <button onClick={() => copy(copyBlocks.find(b => b.id === "copy-04")?.content ?? "", "copy-all-schema")}
                    className="flex items-center gap-1.5 rounded-lg border border-geo-500/30 bg-geo-600/10 px-3 py-1.5 text-xs font-semibold text-geo-400 hover:bg-geo-600/20 transition-colors">
                    {copiedId === "copy-all-schema" ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                    {copiedId === "copy-all-schema" ? "Copied!" : "Copy Schema"}
                  </button>
                  <button onClick={() => copy(copyBlocks.find(b => b.id === "copy-03")?.content ?? "", "copy-all-faq")}
                    className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-white hover:border-white/20 transition-colors">
                    {copiedId === "copy-all-faq" ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                    {copiedId === "copy-all-faq" ? "Copied!" : "Copy FAQ"}
                  </button>
                  <button onClick={() => copy(copyBlocks.find(b => b.id === "copy-02")?.content ?? "", "copy-all-about")}
                    className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-white hover:border-white/20 transition-colors">
                    {copiedId === "copy-all-about" ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                    {copiedId === "copy-all-about" ? "Copied!" : "Copy About Section"}
                  </button>
                </div>
              </div>
            )}

            {/* ── Tab: Roadmap ─────────────────────────────────── */}
            {activeTab === "roadmap" && (
              <div className="space-y-5">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.01] p-4">
                  <p className="text-xs font-semibold text-slate-400 mb-2">30/60/90-Day GEO Execution Plan</p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Fixes are sequenced by priority and effort. Complete 30-day fixes first — they unlock the 60-day and 90-day improvements. Click the status circle on any fix card to mark it In Progress or Done. Progress is saved automatically.
                  </p>
                </div>

                <RoadmapPhase
                  label="30-Day Sprint"
                  icon={<Zap size={16} className="text-emerald-400" />}
                  color="bg-emerald-500/5"
                  description="Quick wins and critical foundation fixes — do these first"
                  fixes={roadmap.day30}
                  statuses={statuses}
                  onStatusChange={handleStatusChange}
                  evidenceBackedIds={evidenceBackedIds}
                  competitorBackedIds={competitorBackedIds}
                  aiTestCategories={aiTestCategories}
                />
                <RoadmapPhase
                  label="60-Day Build"
                  icon={<Target size={16} className="text-geo-400" />}
                  color="bg-geo-600/5"
                  description="Strategic trust and authority building — requires prerequisites from Day 30"
                  fixes={roadmap.day60}
                  statuses={statuses}
                  onStatusChange={handleStatusChange}
                  evidenceBackedIds={evidenceBackedIds}
                  competitorBackedIds={competitorBackedIds}
                  aiTestCategories={aiTestCategories}
                />
                <RoadmapPhase
                  label="90-Day Growth"
                  icon={<TrendingUp size={16} className="text-trust-400" />}
                  color="bg-amber-500/5"
                  description="High-leverage GEO assets — original research, media coverage, AI recognition"
                  fixes={roadmap.day90}
                  statuses={statuses}
                  onStatusChange={handleStatusChange}
                  evidenceBackedIds={evidenceBackedIds}
                  competitorBackedIds={competitorBackedIds}
                  aiTestCategories={aiTestCategories}
                />

                {roadmap.ongoing.length > 0 && (
                  <RoadmapPhase
                    label="Ongoing Maintenance"
                    icon={<Calendar size={16} className="text-slate-400" />}
                    color="bg-white/[0.01]"
                    description="Recurring tasks to maintain and improve GEO readiness over time"
                    fixes={roadmap.ongoing}
                    statuses={statuses}
                    onStatusChange={handleStatusChange}
                    evidenceBackedIds={evidenceBackedIds}
                    competitorBackedIds={competitorBackedIds}
                    aiTestCategories={aiTestCategories}
                  />
                )}
              </div>
            )}

            {/* ── Tab: Engine Fixes ────────────────────────────── */}
            {activeTab === "engines" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-slate-400">
                      <strong className="text-amber-400">Framework-based estimates only.</strong> These recommendations are derived from documented signal weights for each AI engine. These fixes improve GEO readiness, entity clarity, trust signals, and AI citation potential — but actual citation behaviour depends on each engine&apos;s proprietary algorithms.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {engineFixes.map((fix) => (
                    <EngineFixCard key={fix.engineId} fix={fix} />
                  ))}
                </div>

                {/* Engine score reference */}
                <div className="glass-card p-5">
                  <p className="mb-3 text-xs font-semibold text-slate-500 uppercase tracking-widest">Current Engine Scores (from your analysis)</p>
                  <div className="grid grid-cols-5 gap-2">
                    {analysis.engines.map((e) => (
                      <div key={e.id} className="text-center rounded-lg border border-white/[0.06] p-2">
                        <p className="text-lg mb-0.5">{e.emoji}</p>
                        <p className={`text-lg font-black tabular-nums ${e.textClass}`}>{Math.round(e.score)}</p>
                        <p className="text-[9px] text-slate-600">{e.name.split(" ")[0]}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── Tab: WordPress Guide ─────────────────────────── */}
            {activeTab === "wordpress" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.01] p-4">
                  <p className="text-xs font-semibold text-slate-400 mb-2">WordPress Implementation Steps</p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Step-by-step instructions for the most common GEO fixes in WordPress. Select a task below. After making any changes, always validate using the Rich Results Test to confirm schema is loading correctly.
                  </p>
                </div>
                <WordPressGuide />
              </div>
            )}

            {/* ── Evidence Scan CTA ──────────────────────── */}
            {evidenceBackedIds.size > 0 ? (
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                <p className="text-xs font-semibold text-emerald-400 mb-1">🔍 Evidence Scan Active</p>
                <p className="text-xs text-slate-400">
                  Fixes marked <span className="text-emerald-400 font-semibold">&ldquo;Scan evidence&rdquo;</span> have confirmed signal gaps on your live website.{" "}
                  <a href="/evidence-scan" className="text-geo-400 hover:underline">View full scan →</a>
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.01] p-4">
                <p className="text-xs font-semibold text-slate-400 mb-1">🔍 Confirm gaps with a live scan</p>
                <p className="text-xs text-slate-500">
                  Run an <a href="/evidence-scan" className="text-geo-400 hover:underline">Evidence Scan</a> to detect which fixes are confirmed missing on your actual website.
                </p>
              </div>
            )}

            {/* ── Disclaimer ──────────────────────────────────── */}
            <div className="rounded-xl border border-white/[0.04] p-4">
              <p className="text-[10px] text-slate-600 leading-relaxed">
                <strong className="text-slate-500">Disclaimer:</strong> This fix plan is based on framework-based GEO diagnostics. It does not guarantee rankings, AI citations, or inclusion in AI-generated answers. Results depend on search engine systems, content quality, third-party validation, and ongoing authority building. These fixes improve GEO readiness, entity clarity, trust signals, and AI citation potential.
              </p>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}
