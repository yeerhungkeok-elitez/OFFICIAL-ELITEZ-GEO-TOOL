/**
 * GEO Visibility Tool — AI Test Engine v4.1
 * Analyzes pasted AI answer text to detect brand visibility signals.
 * Manual-entry mode only — no API connections or live scraping.
 */

import type {
  AITest, AITestSentiment, AITestVisibilityStatus, EngineId,
  PromptType, CitationQuality, CompetitorMention, CitedUrl,
} from "@/types";

// ── Engine display metadata ────────────────────────────────────
export const ENGINE_META: Record<EngineId, {
  label: string;
  emoji: string;
  color: string;
  bg: string;
  border: string;
  textClass: string;
}> = {
  chatgpt:     { label: "ChatGPT",        emoji: "🤖", color: "#10a37f", bg: "bg-emerald-500/10", border: "border-emerald-500/20", textClass: "text-emerald-400" },
  gemini:      { label: "Gemini",         emoji: "✨", color: "#4285f4", bg: "bg-blue-500/10",    border: "border-blue-500/20",   textClass: "text-blue-400"    },
  perplexity:  { label: "Perplexity",     emoji: "🔍", color: "#20b2aa", bg: "bg-teal-500/10",   border: "border-teal-500/20",   textClass: "text-teal-400"    },
  copilot:     { label: "Copilot",        emoji: "🪟", color: "#0078d4", bg: "bg-sky-500/10",    border: "border-sky-500/20",    textClass: "text-sky-400"     },
  "google-ai": { label: "Google AI Mode", emoji: "🔵", color: "#ea4335", bg: "bg-rose-500/10",   border: "border-rose-500/20",   textClass: "text-rose-400"    },
};

// ── Visibility status display config ──────────────────────────
export const VISIBILITY_CONFIG: Record<AITestVisibilityStatus, {
  label: string;
  color: string;
  bg: string;
  border: string;
  icon: string;
  description: string;
}> = {
  cited:              { label: "Cited",              color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/30", icon: "✓", description: "Your website URL was directly cited in the AI answer"  },
  visible:            { label: "Visible",            color: "text-green-400",   bg: "bg-green-500/10",   border: "border-green-500/30",   icon: "✓", description: "Brand mentioned positively in the AI answer"           },
  weak:               { label: "Weak Mention",       color: "text-amber-400",   bg: "bg-amber-500/10",   border: "border-amber-500/30",   icon: "~", description: "Brand mentioned but with neutral or negative framing" },
  competitor_visible: { label: "Competitor Visible", color: "text-orange-400",  bg: "bg-orange-500/10",  border: "border-orange-500/30",  icon: "⚠", description: "Competitors appear but your brand is absent"          },
  not_visible:        { label: "Not Visible",        color: "text-red-400",     bg: "bg-red-500/10",     border: "border-red-500/30",     icon: "✗", description: "Brand not found in the AI answer"                     },
};

// ── Sentiment display config ───────────────────────────────────
export const SENTIMENT_CONFIG: Record<AITestSentiment, { label: string; color: string }> = {
  positive: { label: "Positive", color: "text-emerald-400" },
  neutral:  { label: "Neutral",  color: "text-slate-400"   },
  negative: { label: "Negative", color: "text-red-400"     },
  absent:   { label: "Absent",   color: "text-slate-600"   },
};

// ── Prompt type display config ─────────────────────────────────
export const PROMPT_TYPE_CONFIG: Record<PromptType, {
  label: string;
  color: string;
  bg: string;
  border: string;
}> = {
  commercial:    { label: "Commercial",    color: "text-amber-400",   bg: "bg-amber-500/10",   border: "border-amber-500/20"   },
  informational: { label: "Informational", color: "text-blue-400",    bg: "bg-blue-500/10",    border: "border-blue-500/20"    },
  comparison:    { label: "Comparison",    color: "text-purple-400",  bg: "bg-purple-500/10",  border: "border-purple-500/20"  },
  local:         { label: "Local",         color: "text-green-400",   bg: "bg-green-500/10",   border: "border-green-500/20"   },
  brand:         { label: "Brand",         color: "text-rose-400",    bg: "bg-rose-500/10",    border: "border-rose-500/20"    },
  service:       { label: "Service",       color: "text-teal-400",    bg: "bg-teal-500/10",    border: "border-teal-500/20"    },
};

// ── Sentiment detection word lists ─────────────────────────────
const POSITIVE_WORDS = [
  "best", "leading", "top", "excellent", "recommended", "popular", "trusted",
  "great", "outstanding", "premier", "award", "innovative", "pioneer", "expert",
  "well-known", "reputable", "highly rated", "recognised", "recognized",
  "specialise", "specialize", "notable", "established", "respected", "reliable",
  "comprehensive", "superior", "proven", "industry-leading",
];

const NEGATIVE_WORDS = [
  "avoid", "poor", "issue", "problem", "complaint", "overpriced", "expensive",
  "difficult", "lack", "fail", "bad", "worst", "weak", "behind", "limited",
  "unreliable", "unclear", "confusing", "outdated", "slow", "disappointing",
];

// ── Prompt type classification ─────────────────────────────────
const COMPARISON_SIGNALS  = ["vs", "versus", "compare", "difference between", "alternative to", "better than", "vs."];
const LOCAL_SIGNALS        = ["near me", "nearby", "local", "in singapore", "in london", "in sydney", "in new york", "in the uk", "in the us", "in australia", "in malaysia", "in india"];
const COMMERCIAL_SIGNALS   = ["best", "top", "buy", "hire", "price", "cost", "affordable", "agency", "vendor", "provider", "services near", "outsource"];
const INFORMATIONAL_SIGNALS = ["what is", "how does", "explain", "definition", "what are", "guide to", "introduction to", "overview of", "tutorial", "how to"];
const BRAND_SIGNALS        = ["review", "reviews", "reputation", "about", "trustworthy", "is it legit", "reliable", "experiences with"];

export function classifyPromptType(query: string): PromptType {
  const q = query.toLowerCase();
  if (COMPARISON_SIGNALS.some((p) => q.includes(p)))    return "comparison";
  if (LOCAL_SIGNALS.some((p) => q.includes(p)))          return "local";
  if (COMMERCIAL_SIGNALS.some((p) => q.includes(p)))     return "commercial";
  if (INFORMATIONAL_SIGNALS.some((p) => q.includes(p)))  return "informational";
  if (BRAND_SIGNALS.some((p) => q.includes(p)))          return "brand";
  return "service";
}

// ── URL domain extraction ──────────────────────────────────────
function extractUrlDomain(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0].toLowerCase().trim();
}

// ── Citation quality classification ───────────────────────────
const DIRECTORY_DOMAINS = [
  "clutch.co", "g2.com", "trustpilot", "yelp.com", "bark.com",
  "sortlist", "goodfirms", "upcity", "capterra", "glassdoor",
  "crunchbase", "expertise.com", "designrush", "semrush.com/agencies",
];
const ARTICLE_DOMAINS = [
  "medium.com", "forbes", "techcrunch", "wired.com", "guardian",
  "bbc", "reuters", "bloomberg", "inc.com", "entrepreneur",
  "businessinsider", "hubspot", "moz.com/blog", "searchengineland",
];

function classifyCitationQuality(
  domain: string,
  isOurDomain: boolean,
  isCompetitorDomain: boolean
): CitationQuality {
  if (isOurDomain || isCompetitorDomain) return "official_site";
  if (DIRECTORY_DOMAINS.some((d) => domain.includes(d))) return "directory";
  if (ARTICLE_DOMAINS.some((d) => domain.includes(d))) return "article";
  return "unknown";
}

// ── Occurrence counting (no regex) ────────────────────────────
function countOccurrences(haystack: string, needle: string): number {
  if (!needle || needle.length < 1) return 0;
  let count = 0;
  let startIdx = 0;
  while (true) {
    const idx = haystack.indexOf(needle, startIdx);
    if (idx === -1) break;
    count++;
    startIdx = idx + 1;
  }
  return count;
}

// ── Score estimation fallback for old tests ────────────────────
function estimateScore(test: AITest): number {
  if (test.visibilityScore !== undefined) return test.visibilityScore;
  switch (test.visibilityStatus) {
    case "cited":              return 75;
    case "visible":            return 50;
    case "weak":               return 25;
    case "competitor_visible": return 10;
    case "not_visible":        return 0;
    default:                   return 0;
  }
}

// ── Analysis input / result ────────────────────────────────────
export interface AIAnswerAnalysisInput {
  aiAnswerText: string;
  brandName: string;
  brandAliasesInput?: string;    // comma-separated aliases
  websiteDomain: string;
  competitorsInput: string[];    // each entry may contain | for aliases
  engine: EngineId;
  query: string;
  // V4.1 context
  answerDate?: string;
  userLocation?: string;
  modelUsed?: string;
  searchModeUsed?: string;
  screenshotNote?: string;
  manualSourceNote?: string;
}

export interface AIAnswerAnalysisResult {
  brandMentioned: boolean;
  brandMentionPosition: number | null;
  brandMentionCount: number;
  brandInTopThree: boolean;
  brandAliases: string[];
  competitorsMentioned: string[];
  competitorDetails: CompetitorMention[];
  citedSources: string[];
  citedUrls: CitedUrl[];
  websiteCited: boolean;
  sentiment: AITestSentiment;
  visibilityStatus: AITestVisibilityStatus;
  visibilityScore: number;
  promptType: PromptType;
  recommendation: string;
  relatedFixIds: string[];
}

export function analyzeAIAnswer(input: AIAnswerAnalysisInput): AIAnswerAnalysisResult {
  const { aiAnswerText, brandName, brandAliasesInput, websiteDomain, competitorsInput, engine, query } = input;
  const text = aiAnswerText.trim();
  const textLower = text.toLowerCase();

  // ── Brand aliases ─────────────────────────────────────────────
  const brandAliases: string[] = [];
  if (brandAliasesInput) {
    const parts = brandAliasesInput.split(",");
    for (const p of parts) {
      const trimmed = p.trim();
      if (trimmed.length >= 3) brandAliases.push(trimmed);
    }
  }

  // All brand terms (primary name + aliases, min 3 chars)
  const brandLower = brandName.trim().toLowerCase();
  const allBrandTerms: string[] = [];
  if (brandLower.length >= 3) allBrandTerms.push(brandLower);
  for (const alias of brandAliases) {
    const aliasLower = alias.toLowerCase();
    if (aliasLower.length >= 3 && !allBrandTerms.includes(aliasLower)) {
      allBrandTerms.push(aliasLower);
    }
  }

  // ── Brand mention detection ───────────────────────────────────
  let brandMentioned = false;
  let firstBrandIdx = -1;
  let brandMentionCount = 0;

  for (const term of allBrandTerms) {
    const idx = textLower.indexOf(term);
    if (idx !== -1) {
      brandMentioned = true;
      brandMentionCount += countOccurrences(textLower, term);
      if (firstBrandIdx === -1 || idx < firstBrandIdx) {
        firstBrandIdx = idx;
      }
    }
  }

  // ── Brand mention position ────────────────────────────────────
  let brandMentionPosition: number | null = null;
  let brandInTopThree = false;

  const sentences = text.split(/[.!?]+\s+/).filter((s) => s.trim().length > 5);

  if (brandMentioned) {
    let foundSentence = -1;
    for (let i = 0; i < sentences.length; i++) {
      const sLower = sentences[i].toLowerCase();
      if (allBrandTerms.some((term) => sLower.includes(term))) {
        foundSentence = i;
        break;
      }
    }
    brandMentionPosition = foundSentence >= 0 ? foundSentence + 1 : 1;
    brandInTopThree = brandMentionPosition <= 3;
  }

  // ── Domain extraction ─────────────────────────────────────────
  const domainClean = websiteDomain
    .replace(/^https?:\/\/(www\.)?/, "")
    .split("/")[0]
    .toLowerCase()
    .trim();

  // ── Website citation ──────────────────────────────────────────
  const websiteCited = domainClean.length > 2 && textLower.includes(domainClean);

  // ── URL extraction ────────────────────────────────────────────
  const urlMatches = text.match(/https?:\/\/[^\s\])">,]+/g) ?? [];
  const citedSources = Array.from(new Set(urlMatches));

  // ── Competitor alias parsing ──────────────────────────────────
  interface ParsedComp {
    primary: string;
    aliases: string[];
    allTerms: string[];
  }

  const parsedCompetitors: ParsedComp[] = [];
  for (const entry of competitorsInput) {
    const parts = entry.split("|").map((p) => p.trim()).filter((p) => p.length >= 2);
    if (parts.length === 0) continue;
    const primary = parts[0];
    const aliases = parts.slice(1);
    const allTerms = Array.from(new Set([primary, ...aliases].map((p) => p.toLowerCase())));
    parsedCompetitors.push({ primary, aliases, allTerms });
  }

  // ── Competitor detection (text-position ordered) ───────────────
  interface CompWithIdx { comp: ParsedComp; firstIdx: number; mentionCount: number; firstSentence: number | null }
  const detected: CompWithIdx[] = [];
  const undetected: ParsedComp[] = [];

  for (const comp of parsedCompetitors) {
    let firstIdx = -1;
    let mentionCount = 0;

    for (const term of comp.allTerms) {
      const idx = textLower.indexOf(term);
      if (idx !== -1) {
        mentionCount += countOccurrences(textLower, term);
        if (firstIdx === -1 || idx < firstIdx) firstIdx = idx;
      }
    }

    if (firstIdx !== -1) {
      // Find first sentence
      let firstSentence: number | null = null;
      for (let i = 0; i < sentences.length; i++) {
        const sLower = sentences[i].toLowerCase();
        if (comp.allTerms.some((term) => sLower.includes(term))) {
          firstSentence = i + 1;
          break;
        }
      }
      detected.push({ comp, firstIdx, mentionCount, firstSentence });
    } else {
      undetected.push(comp);
    }
  }

  // Sort detected competitors by first text position
  detected.sort((a, b) => a.firstIdx - b.firstIdx);

  const competitorDetails: CompetitorMention[] = [];
  const competitorsMentioned: string[] = [];

  detected.forEach((item, orderIdx) => {
    const appearsBeforeBrand =
      !brandMentioned || (firstBrandIdx !== -1 && item.firstIdx < firstBrandIdx);

    competitorDetails.push({
      name: item.comp.primary,
      aliases: item.comp.aliases,
      mentioned: true,
      mentionCount: item.mentionCount,
      firstMentionPosition: item.firstSentence,
      appearsBeforeBrand,
      mentionOrder: orderIdx + 1,
    });
    competitorsMentioned.push(item.comp.primary);
  });

  for (const comp of undetected) {
    competitorDetails.push({
      name: comp.primary,
      aliases: comp.aliases,
      mentioned: false,
      mentionCount: 0,
      firstMentionPosition: null,
      appearsBeforeBrand: false,
      mentionOrder: null,
    });
  }

  // ── Cited URLs with quality ───────────────────────────────────
  const citedUrls: CitedUrl[] = [];
  for (const url of citedSources) {
    const domain = extractUrlDomain(url);
    const isOurDomain = domainClean.length > 2 && domain.includes(domainClean);

    let isCompetitorDomain = false;
    let competitorName: string | undefined;
    for (const comp of parsedCompetitors) {
      const domainTerms = comp.allTerms.filter((t) => t.includes(".") && !t.includes(" "));
      for (const dt of domainTerms) {
        if (domain.includes(dt)) {
          isCompetitorDomain = true;
          competitorName = comp.primary;
          break;
        }
      }
      if (isCompetitorDomain) break;
    }

    const citationQuality = classifyCitationQuality(domain, isOurDomain, isCompetitorDomain);
    citedUrls.push({ url, domain, isOurDomain, isCompetitorDomain, competitorName, citationQuality });
  }

  // ── Sentiment (200-char window around first brand mention) ────
  let sentiment: AITestSentiment = "absent";
  if (brandMentioned) {
    const window = textLower.slice(Math.max(0, firstBrandIdx - 200), firstBrandIdx + 200);
    const posScore = POSITIVE_WORDS.filter((w) => window.includes(w)).length;
    const negScore = NEGATIVE_WORDS.filter((w) => window.includes(w)).length;
    if (posScore > negScore && posScore >= 1) sentiment = "positive";
    else if (negScore > posScore && negScore >= 1) sentiment = "negative";
    else sentiment = "neutral";
  }

  // ── Visibility status (cascading) ─────────────────────────────
  let visibilityStatus: AITestVisibilityStatus;
  if (
    websiteCited ||
    (domainClean.length > 2 && citedSources.some((u) => u.toLowerCase().includes(domainClean)))
  ) {
    visibilityStatus = "cited";
  } else if (brandMentioned && sentiment === "positive") {
    visibilityStatus = "visible";
  } else if (brandMentioned && (sentiment === "neutral" || sentiment === "negative")) {
    visibilityStatus = "weak";
  } else if (!brandMentioned && competitorsMentioned.length > 0) {
    visibilityStatus = "competitor_visible";
  } else {
    visibilityStatus = "not_visible";
  }

  // ── Prompt type ───────────────────────────────────────────────
  const promptType = classifyPromptType(query);

  // ── Visibility score (0-100) ──────────────────────────────────
  let visibilityScore = 0;
  if (brandMentioned)                              visibilityScore += 20;
  if (brandMentioned && brandInTopThree)           visibilityScore += 15;
  if (websiteCited)                                visibilityScore += 25;
  if (sentiment === "positive")                    visibilityScore += 10;
  else if (sentiment === "neutral" && brandMentioned) visibilityScore += 5;
  // Competitor dominance
  if (competitorsMentioned.length === 0)           visibilityScore += 15;
  else if (competitorsMentioned.length <= 2)       visibilityScore += 8;
  // Citation quality bonus
  const ourCitations = citedUrls.filter((u) => u.isOurDomain);
  if (ourCitations.some((u) => u.citationQuality === "official_site")) {
    visibilityScore += 15;
  } else if (ourCitations.some((u) => u.citationQuality === "article" || u.citationQuality === "directory")) {
    visibilityScore += 7;
  }
  visibilityScore = Math.min(100, Math.max(0, visibilityScore));

  // ── Recommendation ────────────────────────────────────────────
  const recommendation = buildRecommendation({
    visibilityStatus,
    competitorsMentioned,
    engine,
    query,
    brandMentioned,
    promptType,
    visibilityScore,
  });

  // ── Related fix categories ────────────────────────────────────
  const relatedFixIds = getRelatedFixCategories(visibilityStatus);

  return {
    brandMentioned,
    brandMentionPosition,
    brandMentionCount,
    brandInTopThree,
    brandAliases,
    competitorsMentioned,
    competitorDetails,
    citedSources,
    citedUrls,
    websiteCited,
    sentiment,
    visibilityStatus,
    visibilityScore,
    promptType,
    recommendation,
    relatedFixIds,
  };
}

function buildRecommendation({
  visibilityStatus,
  competitorsMentioned,
  engine,
  query,
  brandMentioned,
  promptType,
  visibilityScore,
}: {
  visibilityStatus: AITestVisibilityStatus;
  competitorsMentioned: string[];
  engine: EngineId;
  query: string;
  brandMentioned: boolean;
  promptType: PromptType;
  visibilityScore: number;
}): string {
  const eng = ENGINE_META[engine]?.label ?? engine;
  const compList = competitorsMentioned.slice(0, 2).join(", ");
  const scoreNote = visibilityScore > 0 ? ` (visibility score: ${visibilityScore}/100)` : "";

  switch (visibilityStatus) {
    case "cited":
      return `Your website is being cited directly by ${eng}${scoreNote}. Maintain your citation signals and replicate this across other AI engines. Monitor for changes — re-run this test monthly to confirm consistency.`;

    case "visible":
      if (promptType === "comparison") {
        return `${eng} recognises your brand for this comparison query${scoreNote}. To upgrade from mention to citation, publish a dedicated comparison page with structured data, and earn links from review sites like Clutch or G2.`;
      }
      if (promptType === "local") {
        return `${eng} mentions your brand for this local query${scoreNote}. Strengthen local signals: verify your Google Business Profile, ensure NAP consistency across directories, and add LocalBusiness schema to your contact page.`;
      }
      return `${eng} recognises your brand${scoreNote}. To upgrade from mention to direct citation, publish original research with verifiable statistics, ensure your About page has a clear entity definition, and build external links with anchor text matching your brand name.`;

    case "weak":
      if (!brandMentioned) {
        return `Your brand appears ambiguously in the ${eng} response${scoreNote}. Strengthen entity clarity: ensure your brand name is consistently used across all pages, social profiles, and external mentions.`;
      }
      return `${eng} mentions your brand but without strong positive framing${scoreNote}. Add third-party validation (awards, media mentions, case studies), improve your About page entity definition, and build authoritative external citations referencing this ${promptType} topic.`;

    case "competitor_visible":
      return `Competitors (${compList || "unnamed"}) appear in ${eng} for "${query}" — your brand does not${scoreNote}. Priority actions: (1) Build a dedicated FAQ page answering this ${promptType} query with FAQ schema, (2) Add a service or comparison page targeting this exact search intent, (3) Strengthen Organization schema and sameAs links, (4) Earn third-party mentions from authoritative sources referencing this topic.`;

    default:
      return `Your brand has no visibility in ${eng} for "${query}"${scoreNote}. Start with: Organization schema on your homepage, an entity-rich About page, FAQ content directly addressing this ${promptType} query, and at least 3 external authoritative mentions targeting this keyword.`;
  }
}

function getRelatedFixCategories(status: AITestVisibilityStatus): string[] {
  switch (status) {
    case "not_visible":
    case "competitor_visible":
      return ["Entity", "Content", "Schema"];
    case "weak":
      return ["Entity", "Trust", "Content"];
    case "visible":
      return ["Trust", "Content"];
    case "cited":
      return [];
    default:
      return [];
  }
}

// ── Summary computation ────────────────────────────────────────
export interface AITestSummary {
  total: number;
  cited: number;
  visible: number;
  weak: number;
  competitorVisible: number;
  notVisible: number;
  visibilityRate: number;    // % of tests where brand was visible or cited
  brandMentionRate: number;  // % of tests where brand was mentioned at all
  websiteCitedCount: number;
  bestEngine: EngineId | null;
  worstEngine: EngineId | null;
  engineStats: Record<EngineId, { total: number; visible: number; rate: number }>;
}

export function computeAITestSummary(tests: AITest[]): AITestSummary {
  const total = tests.length;

  const cited             = tests.filter((t) => t.visibilityStatus === "cited").length;
  const visible           = tests.filter((t) => t.visibilityStatus === "visible").length;
  const weak              = tests.filter((t) => t.visibilityStatus === "weak").length;
  const competitorVisible = tests.filter((t) => t.visibilityStatus === "competitor_visible").length;
  const notVisible        = tests.filter((t) => t.visibilityStatus === "not_visible").length;
  const brandMentions     = tests.filter((t) => t.brandMentioned).length;
  const websiteCitedCount = tests.filter((t) => t.websiteCited).length;

  const visibilityRate   = total > 0 ? Math.round(((cited + visible) / total) * 100) : 0;
  const brandMentionRate = total > 0 ? Math.round((brandMentions / total) * 100) : 0;

  const ENGINES: EngineId[] = ["chatgpt", "gemini", "perplexity", "copilot", "google-ai"];

  const engineStats: Record<EngineId, { total: number; visible: number; rate: number }> = {
    chatgpt:     { total: 0, visible: 0, rate: -1 },
    gemini:      { total: 0, visible: 0, rate: -1 },
    perplexity:  { total: 0, visible: 0, rate: -1 },
    copilot:     { total: 0, visible: 0, rate: -1 },
    "google-ai": { total: 0, visible: 0, rate: -1 },
  };

  for (const eng of ENGINES) {
    const engTests   = tests.filter((t) => t.engine === eng);
    const engVisible = engTests.filter(
      (t) => t.visibilityStatus === "cited" || t.visibilityStatus === "visible"
    ).length;
    engineStats[eng] = {
      total:   engTests.length,
      visible: engVisible,
      rate:    engTests.length > 0 ? Math.round((engVisible / engTests.length) * 100) : -1,
    };
  }

  const withTests  = ENGINES.filter((e) => engineStats[e].total > 0);
  const bestEngine = withTests.length > 0
    ? withTests.reduce((a, b) => engineStats[a].rate >= engineStats[b].rate ? a : b)
    : null;
  const worstEngine = withTests.length > 1
    ? withTests.reduce((a, b) => engineStats[a].rate <= engineStats[b].rate ? a : b)
    : null;

  return {
    total, cited, visible, weak, competitorVisible, notVisible,
    visibilityRate, brandMentionRate, websiteCitedCount,
    bestEngine, worstEngine, engineStats,
  };
}

// ── Query gap analysis ─────────────────────────────────────────
export interface QueryGap {
  query: string;
  engines: EngineId[];
  competitorsMentioned: string[];
  recommendation: string;
}

export function computeQueryGaps(tests: AITest[]): QueryGap[] {
  const gapTests = tests.filter(
    (t) => t.visibilityStatus === "not_visible" || t.visibilityStatus === "competitor_visible"
  );

  const queryMap = new Map<string, AITest[]>();
  for (const test of gapTests) {
    const existing = queryMap.get(test.query) ?? [];
    queryMap.set(test.query, [...existing, test]);
  }

  const gaps: QueryGap[] = [];
  queryMap.forEach((queryTests, query) => {
    const engines  = Array.from(new Set(queryTests.map((t) => t.engine)));
    const allComps = Array.from(new Set(queryTests.flatMap((t) => t.competitorsMentioned)));
    const hasComps = allComps.length > 0;

    const recommendation = hasComps
      ? `Competitors (${allComps.slice(0, 3).join(", ")}) appear for this query across ${engines.length} engine${engines.length > 1 ? "s" : ""}. Recommended actions: (1) Build a dedicated FAQ or service page targeting this exact query, (2) Add FAQ schema marking up this question, (3) Create a comparison guide vs competitors, (4) Earn third-party mentions linking to this page.`
      : `Brand absent for this query across ${engines.length} engine${engines.length > 1 ? "s" : ""}. Focus on: entity clarity (Organization schema), FAQ content directly addressing this query, and external citations using your target keyword.`;

    gaps.push({ query, engines, competitorsMentioned: allComps, recommendation });
  });

  return gaps.sort((a, b) => b.engines.length - a.engines.length);
}

// ── Visibility trends ──────────────────────────────────────────
export interface VisibilityTrend {
  query: string;
  testCount: number;
  firstScore: number;
  latestScore: number;
  scoreDelta: number;
  improving: boolean;
  engines: EngineId[];
  firstTestDate: string;
  latestTestDate: string;
}

export function computeVisibilityTrends(tests: AITest[]): VisibilityTrend[] {
  const queryMap = new Map<string, AITest[]>();
  for (const t of tests) {
    const existing = queryMap.get(t.query) ?? [];
    queryMap.set(t.query, [...existing, t]);
  }

  const trends: VisibilityTrend[] = [];
  queryMap.forEach((queryTests, query) => {
    const sorted = [...queryTests].sort(
      (a, b) => new Date(a.testDate).getTime() - new Date(b.testDate).getTime()
    );
    const firstScore  = estimateScore(sorted[0]);
    const latestScore = estimateScore(sorted[sorted.length - 1]);
    const scoreDelta  = latestScore - firstScore;
    const engines     = Array.from(new Set(sorted.map((t) => t.engine)));

    trends.push({
      query,
      testCount:     sorted.length,
      firstScore,
      latestScore,
      scoreDelta,
      improving:     scoreDelta > 0,
      engines,
      firstTestDate: sorted[0].testDate,
      latestTestDate: sorted[sorted.length - 1].testDate,
    });
  });

  return trends.sort((a, b) => b.testCount - a.testCount || a.latestScore - b.latestScore);
}

// ── AI Test Brief generation ───────────────────────────────────
export function generateAITestBrief(tests: AITest[], brandName: string, websiteDomain: string): string {
  if (tests.length === 0) return "No AI visibility tests recorded.";

  const summary = computeAITestSummary(tests);
  const gaps    = computeQueryGaps(tests);
  const trends  = computeVisibilityTrends(tests);
  const now     = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  const lines: string[] = [
    "AI PROMPT VISIBILITY BRIEF",
    `Brand: ${brandName} | Domain: ${websiteDomain}`,
    `Generated: ${now} | Tests analysed: ${summary.total}`,
    "",
    "KEY FINDINGS",
    "─────────────────────────────────────────",
    `Overall Visibility Rate: ${summary.visibilityRate}% (cited + visible tests)`,
    `Brand Mention Rate: ${summary.brandMentionRate}%`,
    `Website Cited: ${summary.websiteCitedCount} time${summary.websiteCitedCount !== 1 ? "s" : ""}`,
    `Results: ${summary.cited} cited | ${summary.visible} visible | ${summary.weak} weak | ${summary.competitorVisible} competitor visible | ${summary.notVisible} not visible`,
    "",
    "ENGINE BREAKDOWN",
    "─────────────────────────────────────────",
  ];

  const ENGINES: EngineId[] = ["chatgpt", "gemini", "perplexity", "copilot", "google-ai"];
  for (const eng of ENGINES) {
    const stats = summary.engineStats[eng];
    if (stats.total > 0) {
      lines.push(`${ENGINE_META[eng].label}: ${stats.rate}% visibility (${stats.visible}/${stats.total} tests)`);
    }
  }

  if (summary.bestEngine) {
    lines.push(`Best engine: ${ENGINE_META[summary.bestEngine].label} (${summary.engineStats[summary.bestEngine].rate}%)`);
  }
  if (summary.worstEngine) {
    lines.push(`Weakest engine: ${ENGINE_META[summary.worstEngine].label} (${summary.engineStats[summary.worstEngine].rate}%) — priority focus`);
  }

  if (gaps.length > 0) {
    lines.push("", `QUERY GAPS (${gaps.length} quer${gaps.length !== 1 ? "ies" : "y"} where brand is absent)`, "─────────────────────────────────────────");
    for (const gap of gaps.slice(0, 5)) {
      const compStr = gap.competitorsMentioned.length > 0
        ? ` | Competitors: ${gap.competitorsMentioned.slice(0, 2).join(", ")}`
        : "";
      lines.push(`"${gap.query}" — ${gap.engines.length} engine${gap.engines.length !== 1 ? "s" : ""}${compStr}`);
    }
    if (gaps.length > 5) lines.push(`+ ${gaps.length - 5} more gap quer${gaps.length - 5 !== 1 ? "ies" : "y"}`);
  }

  const multiTestTrends = trends.filter((t) => t.testCount > 1);
  if (multiTestTrends.length > 0) {
    lines.push("", "VISIBILITY TRENDS", "─────────────────────────────────────────");
    for (const trend of multiTestTrends.slice(0, 5)) {
      const arrow    = trend.scoreDelta > 0 ? "↑" : trend.scoreDelta < 0 ? "↓" : "→";
      const deltaStr = trend.scoreDelta !== 0 ? ` (${arrow}${Math.abs(trend.scoreDelta)} pts)` : " (no change)";
      lines.push(`"${trend.query}": score ${trend.firstScore} → ${trend.latestScore}${deltaStr} over ${trend.testCount} tests`);
    }
  }

  lines.push("", "RECOMMENDED NEXT ACTIONS", "─────────────────────────────────────────");

  if (summary.visibilityRate < 30) {
    lines.push("1. Priority: Add Organization schema and an entity-rich About page");
    lines.push(`2. Create FAQ content targeting the ${gaps.length} gap quer${gaps.length !== 1 ? "ies" : "y"} listed above`);
    lines.push("3. Earn 3+ authoritative external mentions referencing your brand name");
  } else if (summary.visibilityRate < 60) {
    lines.push("1. Upgrade mentions to citations: publish original research with verifiable stats");
    lines.push("2. Add FAQ schema markup to pages targeting gap queries");
    lines.push("3. Build sameAs links: Wikidata, Crunchbase, LinkedIn Company Page");
  } else {
    lines.push("1. Maintain citation signals and replicate across other AI engines");
    lines.push("2. Monitor for changes — re-test quarterly");
    lines.push(
      `3. Focus on weaker engines: ${summary.worstEngine ? ENGINE_META[summary.worstEngine].label : "see engine report above"}`
    );
  }

  lines.push(
    "",
    "DISCLAIMER",
    "─────────────────────────────────────────",
    "AI answers vary by engine, model, user location, date, account context, and browsing/search mode. Manual tests should be used as directional evidence, not guaranteed ranking data."
  );

  return lines.join("\n");
}

// ── Fix plan integration ───────────────────────────────────────

/** Returns the FixCategory values affected by AI test gaps — used for badge matching */
export function getAITestAffectedCategories(tests: AITest[]): Set<string> {
  const cats = new Set<string>();
  for (const test of tests) {
    for (const cat of test.relatedFixIds) {
      cats.add(cat);
    }
  }
  return cats;
}

/** Ordered list of all engine IDs */
export const ALL_ENGINE_IDS: EngineId[] = [
  "chatgpt", "gemini", "perplexity", "copilot", "google-ai",
];
