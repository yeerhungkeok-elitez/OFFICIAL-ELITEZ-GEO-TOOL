'use client'

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Zap, Globe, Building2, Users, Search,
  ChevronRight, CheckCircle2, Loader2, AlertTriangle,
} from "lucide-react";
import type { BrandProfile, BrandSignals, Industry, ContentFreshness, DomainAge } from "@/types";
import { generateAnalysis } from "@/lib/scoring/overallScore";
import { saveProfile, saveAnalysis, loadProfile } from "@/lib/storage";
import { DEMO_PROFILE } from "@/lib/demoData";
import { Disclaimer } from "@/components/ui/Disclaimer";

const INDUSTRIES: { value: Industry; label: string }[] = [
  { value: "technology", label: "Technology / SaaS" },
  { value: "finance", label: "Finance & Banking" },
  { value: "healthcare", label: "Healthcare" },
  { value: "education", label: "Education" },
  { value: "ecommerce", label: "E-commerce / Retail" },
  { value: "manufacturing", label: "Manufacturing" },
  { value: "consulting", label: "Consulting / Professional Services" },
  { value: "marketing", label: "Marketing & Advertising" },
  { value: "real-estate", label: "Real Estate" },
  { value: "hospitality", label: "Hospitality & Tourism" },
  { value: "legal", label: "Legal" },
  { value: "nonprofit", label: "Non-profit" },
  { value: "media", label: "Media & Publishing" },
  { value: "staffing", label: "Staffing & Recruitment" },
  { value: "other", label: "Other" },
];

const DEFAULT_SIGNALS: BrandSignals = {
  hasOrganizationSchema: false,
  hasSameAsLinks: false,
  hasConsistentBrandedId: false,
  hasAboutPage: false,
  hasContactPage: false,
  hasWikidata: false,
  hasGoogleBusinessProfile: false,
  hasLinkedIn: false,
  hasCrunchbase: false,
  hasBrandedSearch: false,
  hasKnowledgePanel: false,
  hasWikipedia: false,
  hasMediaMentions: false,
  hasIndustryAwards: false,
  hasAuthorCredentials: false,
  hasOriginalResearch: false,
  hasChatGPTRecognition: false,
  hasPerplexityRecognition: false,
  hasAIOverviewMention: false,
  hasQuotableDefinition: false,
  allowsAICrawling: true,
  hasConsistentEntityName: false,
  contentFreshMonths: false,
  hasSiteSSL: false,
  hasPrivacyPolicy: false,
  hasTermsOfService: false,
  hasNapConsistency: false,
  hasExternalBacklinks: false,
  hasSocialProfiles: false,
  domainAge: "young",
  hasTransparencyPage: false,
  hasDefinitionBlocks: false,
  hasStatisticsWithSources: false,
  hasQAFormat: false,
  hasComparisonTables: false,
  hasStructuredHeadings: false,
  contentFreshness: "3-12-months",
  hasSchemaMarkupFAQ: false,
  hasExpertAuthors: false,
  hasExperienceSignals: false,
  hasThirdPartyValidation: false,
  hasFactChecking: false,
  hasContentDepth: false,
  hasExternalCitations: false,
};

interface SignalQuestion {
  key: keyof BrandSignals;
  label: string;
  description: string;
  type: "boolean" | "select";
  options?: { value: string; label: string }[];
}

const SIGNAL_GROUPS: { title: string; icon: string; questions: SignalQuestion[] }[] = [
  {
    title: "Entity & Schema",
    icon: "🧠",
    questions: [
      { key: "hasOrganizationSchema", type: "boolean", label: "Organization schema markup on homepage", description: "JSON-LD schema with name, url, logo, description" },
      { key: "hasSameAsLinks", type: "boolean", label: "sameAs links (Wikidata, LinkedIn, Wikipedia)", description: "Schema includes links to authoritative profiles" },
      { key: "hasWikidata", type: "boolean", label: "Wikidata entry for your brand", description: "Entity exists in Wikidata database" },
      { key: "hasKnowledgePanel", type: "boolean", label: "Google Knowledge Panel present", description: "Brand appears in KP on branded search" },
    ],
  },
  {
    title: "Trust & Transparency",
    icon: "🛡️",
    questions: [
      { key: "hasSiteSSL", type: "boolean", label: "HTTPS / SSL certificate active", description: "Site is fully served over HTTPS" },
      { key: "hasPrivacyPolicy", type: "boolean", label: "Privacy Policy published", description: "Accessible Privacy Policy page on your site" },
      { key: "hasAboutPage", type: "boolean", label: "Entity-rich About page", description: "About page with founding date, team, mission" },
      { key: "hasContactPage", type: "boolean", label: "Verifiable Contact page", description: "Physical address, phone, email matching directory listings" },
      {
        key: "domainAge", type: "select", label: "Domain age", description: "How long your domain has been registered",
        options: [
          { value: "new", label: "New (< 1 year)" },
          { value: "young", label: "Young (1-3 years)" },
          { value: "established", label: "Established (3-7 years)" },
          { value: "mature", label: "Mature (7+ years)" },
        ],
      },
    ],
  },
  {
    title: "Content & Authority",
    icon: "📝",
    questions: [
      { key: "hasStructuredHeadings", type: "boolean", label: "Clear H2/H3 heading structure", description: "Content uses logical heading hierarchy" },
      { key: "hasQAFormat", type: "boolean", label: "Q&A format sections on key pages", description: "Target queries used as headings with direct answers" },
      { key: "hasStatisticsWithSources", type: "boolean", label: "Statistics with source attribution", description: "'According to [Source], [stat] as of [year]' format" },
      { key: "hasQuotableDefinition", type: "boolean", label: "Quotable brand definition on homepage", description: "25-50 word standalone entity definition" },
      {
        key: "contentFreshness", type: "select", label: "When was your main content last updated?", description: "Freshness is critical for AI citation likelihood",
        options: [
          { value: "last-3-months", label: "Last 3 months" },
          { value: "3-12-months", label: "3-12 months ago" },
          { value: "1-3-years", label: "1-3 years ago" },
          { value: "3-plus-years", label: "3+ years ago" },
        ],
      },
    ],
  },
  {
    title: "External Presence",
    icon: "🌐",
    questions: [
      { key: "hasLinkedIn", type: "boolean", label: "LinkedIn company page", description: "Complete LinkedIn profile matching brand name" },
      { key: "hasMediaMentions", type: "boolean", label: "3+ authoritative media mentions", description: "Coverage in recognized publications or industry press" },
      { key: "hasExternalBacklinks", type: "boolean", label: "Authoritative external backlinks", description: "Links from recognized domains (news, .edu, industry)" },
      { key: "hasAuthorCredentials", type: "boolean", label: "Expert authors with visible credentials", description: "Named author bio pages with qualifications" },
      { key: "hasOriginalResearch", type: "boolean", label: "Original research or data published", description: "Survey, benchmark, or proprietary data cited by others" },
    ],
  },
  {
    title: "AI Recognition",
    icon: "🤖",
    questions: [
      { key: "hasChatGPTRecognition", type: "boolean", label: "ChatGPT recognizes your brand correctly", description: "Returns accurate description when asked" },
      { key: "hasPerplexityRecognition", type: "boolean", label: "Perplexity recognizes your brand correctly", description: "Returns accurate description with citations" },
      { key: "allowsAICrawling", type: "boolean", label: "AI crawlers allowed in robots.txt", description: "Not blocking GPTBot, ClaudeBot, PerplexityBot" },
    ],
  },
];

export default function HomePage() {
  const router = useRouter();
  const [step, setStep] = useState<"brand" | "signals">("brand");
  const [isLoading, setIsLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [industry, setIndustry] = useState<Industry>("technology");
  const [country, setCountry] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [queriesInput, setQueriesInput] = useState("");
  const [signals, setSignals] = useState<BrandSignals>({ ...DEFAULT_SIGNALS });

  useEffect(() => {
    setMounted(true);
    const saved = loadProfile();
    if (saved) router.push("/dashboard");
  }, [router]);

  function loadDemo() {
    const p = DEMO_PROFILE;
    setCompanyName(p.companyName);
    setWebsite(p.website);
    setIndustry(p.industry);
    setCountry(p.country);
    setTargetAudience(p.targetAudience);
    setQueriesInput(p.targetQueries.join(", "));
    setSignals({ ...p.signals });
    setStep("signals");
  }

  function handleSignalChange(key: keyof BrandSignals, value: boolean | string) {
    setSignals((prev) => ({ ...prev, [key]: value }));
  }

  function handleSubmit() {
    setIsLoading(true);
    const profile: BrandProfile = {
      id: Date.now().toString(),
      companyName: companyName.trim(),
      website: website.trim(),
      industry,
      country: country.trim(),
      targetAudience: targetAudience.trim(),
      targetQueries: queriesInput.split(",").map((q) => q.trim()).filter(Boolean),
      signals,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setTimeout(() => {
      const analysis = generateAnalysis(profile);
      saveProfile(profile);
      saveAnalysis(analysis);
      router.push("/dashboard");
    }, 1200);
  }

  const brandValid = companyName.trim().length > 0 && website.trim().length > 0;

  if (!mounted) return null;

  return (
    <div className="flex flex-1 flex-col overflow-y-auto bg-surface-950">
      <div className="border-b border-white/[0.06] bg-surface-900 px-8 py-10">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-geo-500/30 bg-geo-600/10 px-3 py-1">
            <Zap size={12} className="text-geo-400" />
            <span className="text-xs font-semibold text-geo-400">GEO Visibility Tool V1</span>
          </div>
          <h1 className="mb-3 text-3xl font-black text-white">
            Can AI Search Engines <span className="text-geo-400">Find & Trust</span> Your Brand?
          </h1>
          <p className="text-sm leading-relaxed text-slate-400">
            Get a framework-based GEO Visibility Score across 4 pillars — Entity Recognition,
            CITE Domain Trust, GEO Content Readiness, and CORE-EEAT Quality — and see how
            ChatGPT, Gemini, Perplexity, Copilot, and Google AI Mode are likely to treat your brand.
          </p>
          <div className="mt-4"><Disclaimer compact /></div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-2xl px-6 py-8">
        <div className="mb-6 flex items-center gap-3">
          {(["brand", "signals"] as const).map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition-all ${step === s ? "bg-geo-600 text-white" : step === "signals" && s === "brand" ? "bg-emerald-600 text-white" : "bg-surface-600 text-slate-500"}`}>
                {step === "signals" && s === "brand" ? "✓" : i + 1}
              </div>
              <span className={`text-xs font-medium ${step === s ? "text-white" : "text-slate-500"}`}>
                {s === "brand" ? "Brand Info" : "Quick Assessment"}
              </span>
              {i < 1 && <ChevronRight size={12} className="text-slate-600" />}
            </div>
          ))}
        </div>

        {step === "brand" && (
          <div className="space-y-5">
            <div className="glass-card p-5">
              <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-white">
                <Building2 size={14} className="text-geo-400" /> Your Brand
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-400">Company Name <span className="text-red-400">*</span></label>
                  <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="e.g. Elitez Asia"
                    className="w-full rounded-lg border border-white/10 bg-surface-700 px-3 py-2 text-sm text-white placeholder-slate-600 outline-none focus:border-geo-500/50" />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-400">Website URL <span className="text-red-400">*</span></label>
                  <div className="relative">
                    <Globe size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://yoursite.com"
                      className="w-full rounded-lg border border-white/10 bg-surface-700 py-2 pl-8 pr-3 text-sm text-white placeholder-slate-600 outline-none focus:border-geo-500/50" />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-400">Industry</label>
                  <select value={industry} onChange={(e) => setIndustry(e.target.value as Industry)}
                    className="w-full rounded-lg border border-white/10 bg-surface-700 px-3 py-2 text-sm text-white outline-none focus:border-geo-500/50">
                    {INDUSTRIES.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-400">Country / Market</label>
                  <input type="text" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. Singapore"
                    className="w-full rounded-lg border border-white/10 bg-surface-700 px-3 py-2 text-sm text-white placeholder-slate-600 outline-none focus:border-geo-500/50" />
                </div>
              </div>
            </div>
            <div className="glass-card p-5">
              <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-white">
                <Users size={14} className="text-geo-400" /> Target Audience & Queries
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-400">Target Audience</label>
                  <input type="text" value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)}
                    placeholder="e.g. HR managers in Southeast Asia looking for staffing solutions"
                    className="w-full rounded-lg border border-white/10 bg-surface-700 px-3 py-2 text-sm text-white placeholder-slate-600 outline-none focus:border-geo-500/50" />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-400 flex items-center gap-1.5">
                    <Search size={11} /> Target Queries (comma-separated)
                  </label>
                  <textarea value={queriesInput} onChange={(e) => setQueriesInput(e.target.value)} rows={3}
                    placeholder="staffing agency Singapore, recruitment Southeast Asia, HR outsourcing"
                    className="w-full resize-none rounded-lg border border-white/10 bg-surface-700 px-3 py-2 text-sm text-white placeholder-slate-600 outline-none focus:border-geo-500/50" />
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <button onClick={loadDemo} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-4 py-2 text-xs font-semibold text-slate-400 transition-all hover:border-white/20 hover:text-slate-200">
                <Zap size={12} className="text-geo-400" /> Load Demo Data
              </button>
              <button onClick={() => setStep("signals")} disabled={!brandValid}
                className="flex items-center gap-2 rounded-lg bg-geo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-geo-600/20 transition-all hover:bg-geo-500 disabled:cursor-not-allowed disabled:opacity-40">
                Continue <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}

        {step === "signals" && (
          <div className="space-y-5">
            <div className="rounded-xl border border-geo-500/20 bg-geo-600/5 px-4 py-3">
              <p className="text-xs text-slate-400">
                <strong className="text-geo-400">Quick Assessment</strong> — Answer signal questions to compute your GEO Visibility Score. Be honest — overrating skews results.
              </p>
            </div>
            {SIGNAL_GROUPS.map((group) => (
              <div key={group.title} className="glass-card p-5">
                <h2 className="mb-4 text-sm font-bold text-white">{group.icon} {group.title}</h2>
                <div className="space-y-3">
                  {group.questions.map((q) => {
                    if (q.type === "select") {
                      return (
                        <div key={String(q.key)} className="flex items-start gap-3">
                          <div className="flex-1">
                            <label className="text-xs font-semibold text-slate-300">{q.label}</label>
                            <p className="text-[10px] text-slate-600 mt-0.5">{q.description}</p>
                            <select value={signals[q.key] as string}
                              onChange={(e) => handleSignalChange(q.key, e.target.value as ContentFreshness | DomainAge)}
                              className="mt-2 w-full rounded-lg border border-white/10 bg-surface-700 px-3 py-1.5 text-xs text-white outline-none focus:border-geo-500/50">
                              {q.options?.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                            </select>
                          </div>
                        </div>
                      );
                    }
                    const checked = signals[q.key] as boolean;
                    return (
                      <label key={String(q.key)} className="flex cursor-pointer items-start gap-3 rounded-lg p-2 transition-colors hover:bg-white/[0.02]">
                        <div className={`mt-0.5 h-4 w-4 shrink-0 rounded border transition-all flex items-center justify-center ${checked ? "border-geo-500 bg-geo-600" : "border-white/20 bg-surface-700"}`}
                          onClick={() => handleSignalChange(q.key, !checked)}>
                          {checked && <CheckCircle2 size={10} className="text-white" />}
                        </div>
                        <div className="flex-1" onClick={() => handleSignalChange(q.key, !checked)}>
                          <p className="text-xs font-semibold text-slate-300">{q.label}</p>
                          <p className="text-[10px] text-slate-600">{q.description}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 flex items-start gap-2">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-400" />
              <p className="text-xs text-amber-300/80">
                <strong className="text-amber-400">Honest assessment matters.</strong> If unsure, leave it unchecked — the tool will flag it as an opportunity.
              </p>
            </div>
            <div className="flex items-center justify-between">
              <button onClick={() => setStep("brand")} className="rounded-lg border border-white/10 px-4 py-2 text-xs font-semibold text-slate-400 transition-all hover:border-white/20 hover:text-slate-200">
                ← Back
              </button>
              <button onClick={handleSubmit} disabled={isLoading}
                className="flex items-center gap-2 rounded-lg bg-geo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-geo-600/20 transition-all hover:bg-geo-500 disabled:opacity-60">
                {isLoading ? <><Loader2 size={14} className="animate-spin" /> Generating Analysis…</> : <><Zap size={14} /> Generate GEO Analysis</>}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
