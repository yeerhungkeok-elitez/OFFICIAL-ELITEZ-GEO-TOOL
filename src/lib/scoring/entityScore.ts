/**
 * Entity Recognition Score
 * Based on: entity-optimizer skill (47 signals, 4 priority tiers)
 *
 * P1 Foundation  → max 40 pts (must-have)
 * P2 Authority   → max 30 pts (should-have)
 * P3 AI-Specific → max 20 pts (must-have for GEO)
 * P4 Advanced    → max 10 pts (nice-to-have)
 */

import type { BrandSignals, PillarScore, DimensionScore, Blocker, Recommendation, SignalItem } from "@/types";
import { toGrade, clamp } from "./helpers";

export function computeEntityScore(signals: BrandSignals): PillarScore {
  // ── P1: Foundation Signals (max 40) ───────────────────────
  const p1Items: SignalItem[] = [
    {
      id: "E-P1-01", label: "Organization schema on homepage",
      status: signals.hasOrganizationSchema ? "pass" : "fail",
      priority: "critical",
      description: "Schema.org Organization (or Person) with name, url, logo, description present.",
      fix: "Add Organization schema to your homepage <head>. Include: name, url, logo, description, sameAs.",
    },
    {
      id: "E-P1-02", label: "sameAs links to authoritative profiles",
      status: signals.hasSameAsLinks ? "pass" : "fail",
      priority: "critical",
      description: "Schema sameAs pointing to Wikipedia, Wikidata, LinkedIn, social profiles.",
      fix: "Add sameAs array in your Organization schema. Start with Wikidata URL, then Wikipedia, LinkedIn.",
    },
    {
      id: "E-P1-03", label: "Consistent @id across all pages",
      status: signals.hasConsistentBrandedId ? "pass" : "gap",
      priority: "high",
      description: "Same canonical @id on every page so search engines track one entity.",
      fix: "Set a permanent @id (e.g., https://yoursite.com/#organization) in every page's schema.",
    },
    {
      id: "E-P1-04", label: "Entity-rich About page",
      status: signals.hasAboutPage ? "pass" : "fail",
      priority: "critical",
      description: "First paragraph defines the entity; includes founding date, key people, mission.",
      fix: "Rewrite your About page opening paragraph to be a standalone entity definition AI can quote.",
    },
    {
      id: "E-P1-05", label: "Verifiable Contact page",
      status: signals.hasContactPage ? "pass" : "fail",
      priority: "high",
      description: "Physical address, phone, email matching directory listings (NAP consistency).",
      fix: "Add a Contact page with your full NAP. Ensure it matches Google Business Profile exactly.",
    },
    {
      id: "E-P1-06", label: "Wikidata entry",
      status: signals.hasWikidata ? "pass" : "fail",
      priority: "critical",
      description: "Brand/entity has a Wikidata item with label, description, key properties, references.",
      fix: "Create a Wikidata entry. Wikidata is the #1 signal AI systems use to resolve brand entities.",
    },
    {
      id: "E-P1-07", label: "Google Business Profile",
      status: signals.hasGoogleBusinessProfile ? "pass" : "gap",
      priority: "high",
      description: "GBP claimed, verified, and complete with category, description, hours.",
      fix: "Claim and complete your Google Business Profile. Ensure it matches your website NAP exactly.",
    },
    {
      id: "E-P1-08", label: "LinkedIn company page",
      status: signals.hasLinkedIn ? "pass" : "fail",
      priority: "high",
      description: "LinkedIn page with complete description matching entity name.",
      fix: "Create/complete your LinkedIn Company Page. Description should match your entity definition.",
    },
    {
      id: "E-P1-09", label: "CrunchBase / industry directory",
      status: signals.hasCrunchbase ? "pass" : "gap",
      priority: "medium",
      description: "Listed in CrunchBase or primary industry directory with correct info.",
      fix: "Create a CrunchBase profile with founding info, description, and key people.",
    },
    {
      id: "E-P1-10", label: "Branded search returns correct entity",
      status: signals.hasBrandedSearch ? "pass" : "gap",
      priority: "high",
      description: "Searching your brand name returns your website #1 with no disambiguation confusion.",
      fix: "Build branded content, press releases, and directory listings to assert entity dominance.",
    },
  ];

  const p1Score = p1Items.reduce((acc, item) => {
    const pts = item.status === "pass" ? 4 : item.status === "gap" ? 2 : 0;
    return acc + pts;
  }, 0); // max 40 (10 items × 4)

  // ── P2: Authority Signals (max 30) ─────────────────────────
  const p2Items: SignalItem[] = [
    {
      id: "E-P2-01", label: "Google Knowledge Panel",
      status: signals.hasKnowledgePanel ? "pass" : "fail",
      priority: "high",
      description: "Knowledge Panel displayed in branded search with correct info.",
      fix: "KP appears after Wikidata + schema + media mentions align. Focus P1 signals first.",
    },
    {
      id: "E-P2-02", label: "Wikipedia article or notability path",
      status: signals.hasWikipedia ? "pass" : "gap",
      priority: "medium",
      description: "Wikipedia article exists, or 3+ independent reliable sources establish notability.",
      fix: "Collect 3+ independent media citations. Once you have them, a Wikipedia article becomes possible.",
    },
    {
      id: "E-P2-03", label: "3+ authoritative media mentions",
      status: signals.hasMediaMentions ? "pass" : "fail",
      priority: "high",
      description: "Brand mentioned in recognized publications (industry press, news media).",
      fix: "Pitch to industry publications, get journalist mentions, or publish press releases on wire services.",
    },
    {
      id: "E-P2-04", label: "Industry awards / recognitions",
      status: signals.hasIndustryAwards ? "pass" : "gap",
      priority: "medium",
      description: "At least 1 verifiable industry award or recognition.",
      fix: "Apply for industry awards. Being listed in rankings (e.g., G2, Clutch) also counts.",
    },
    {
      id: "E-P2-05", label: "Author pages with credentials",
      status: signals.hasAuthorCredentials ? "pass" : "fail",
      priority: "high",
      description: "Author schema with credentials, bio, and sameAs links on content pages.",
      fix: "Create author profile pages. Add Person schema with credentials, LinkedIn, and sameAs.",
    },
    {
      id: "E-P2-06", label: "Original research cited by others",
      status: signals.hasOriginalResearch ? "pass" : "gap",
      priority: "medium",
      description: "At least 1 piece of original research or data cited by external sources.",
      fix: "Publish original research, surveys, or industry data. Promote it to earn external citations.",
    },
  ];

  const p2Score = p2Items.reduce((acc, item) => {
    const pts = item.status === "pass" ? 5 : item.status === "gap" ? 2 : 0;
    return acc + pts;
  }, 0); // max 30 (6 items × 5)

  // ── P3: AI-Specific Signals (max 20) ──────────────────────
  const p3Items: SignalItem[] = [
    {
      id: "E-P3-01", label: "ChatGPT recognizes entity",
      status: signals.hasChatGPTRecognition ? "pass" : "fail",
      priority: "critical",
      description: "ChatGPT returns a correct, accurate description of the brand.",
      fix: "Resolve P1 signals first. ChatGPT learns from web content — Wikidata + media mentions are key.",
    },
    {
      id: "E-P3-02", label: "Perplexity recognizes entity",
      status: signals.hasPerplexityRecognition ? "pass" : "fail",
      priority: "high",
      description: "Perplexity returns a correct description with source citations.",
      fix: "Perplexity is freshness-driven. Ensure recent media mentions and updated web content.",
    },
    {
      id: "E-P3-03", label: "Google AI Overview mentions entity",
      status: signals.hasAIOverviewMention ? "pass" : "fail",
      priority: "high",
      description: "Brand appears in Google AI Overviews for relevant queries.",
      fix: "Strengthen CITE trust score + add structured Q&A content matching target query formats.",
    },
    {
      id: "E-P3-04", label: "Quotable entity definition on homepage",
      status: signals.hasQuotableDefinition ? "pass" : "fail",
      priority: "critical",
      description: "Clear, factual, standalone 25-50 word definition in the first homepage paragraph.",
      fix: "Add a clear definition: '[Brand] is a [category] that [primary function], [key differentiator].'",
    },
    {
      id: "E-P3-05", label: "AI crawling allowed",
      status: signals.allowsAICrawling ? "pass" : "gap",
      priority: "high",
      description: "Not blocking GPTBot, ClaudeBot, PerplexityBot in robots.txt (unless intentional).",
      fix: "Check robots.txt. Remove disallow rules for AI crawlers unless you have a specific reason.",
    },
    {
      id: "E-P3-06", label: "Consistent entity name across platforms",
      status: signals.hasConsistentEntityName ? "pass" : "gap",
      priority: "high",
      description: "Brand name appears in identical format on all platforms (website, social, schema).",
      fix: "Audit all profiles. Standardize your brand name — same capitalization, spelling, punctuation everywhere.",
    },
    {
      id: "E-P3-07", label: "Content updated within 6 months",
      status: signals.contentFreshMonths ? "pass" : "fail",
      priority: "high",
      description: "Key pages (homepage, about, core product/service) updated within 6 months.",
      fix: "Update key pages with a fresh timestamp. Add or revise content with current facts/data.",
    },
  ];

  const p3Score = p3Items.reduce((acc, item) => {
    const pts = item.status === "pass" ? (item.priority === "critical" ? 4 : 2) : item.status === "gap" ? 1 : 0;
    return acc + pts;
  }, 0); // target max 20

  // Cap at 10 for now (nice-to-have P4 implied)
  const p4Score = clamp(
    (signals.hasSameAsLinks && signals.hasWikidata && signals.hasConsistentEntityName ? 5 : 0) +
    (signals.hasGoogleBusinessProfile && signals.hasLinkedIn ? 3 : 0) +
    (signals.hasMediaMentions && signals.hasKnowledgePanel ? 2 : 0),
    0, 10
  );

  const rawTotal = p1Score + p2Score + p3Score + p4Score;
  const score = clamp(rawTotal);

  // ── Dimensions ───────────────────────────────────────────────
  const dimensions: DimensionScore[] = [
    {
      id: "entity-p1", name: "Foundation (P1)",
      score: clamp(p1Score, 0, 40),
      maxScore: 40,
      description: "Core on-site structured data and key external profiles.",
      items: p1Items,
    },
    {
      id: "entity-p2", name: "Authority (P2)",
      score: clamp(p2Score, 0, 30),
      maxScore: 30,
      description: "Knowledge Graph depth and third-party validation.",
      items: p2Items,
    },
    {
      id: "entity-p3", name: "AI Recognition (P3)",
      score: clamp(Math.min(p3Score, 20)),
      maxScore: 20,
      description: "Direct AI engine recognition and quotability.",
      items: p3Items,
    },
    {
      id: "entity-p4", name: "Advanced (P4)",
      score: p4Score,
      maxScore: 10,
      description: "Cross-platform linking, Google KG ID, multilingual presence.",
      items: [],
    },
  ];

  // ── Blockers & Recommendations ─────────────────────────────
  const blockers: Blocker[] = [];
  const recommendations: Recommendation[] = [];

  if (!signals.hasWikidata) {
    blockers.push({
      id: "BLK-E-01", title: "No Wikidata entry",
      severity: "critical", pillar: "entity",
      description: "AI systems cannot reliably identify or cite your brand without a Wikidata entry.",
      fix: "Create a Wikidata item with label, description, founding date, and sameAs links. This is the single highest-impact entity action.",
      estimatedLift: 12, effort: "medium", timeframe: "1-2 weeks",
    });
  }
  if (!signals.hasOrganizationSchema) {
    blockers.push({
      id: "BLK-E-02", title: "Missing Organization schema markup",
      severity: "critical", pillar: "entity",
      description: "Without schema markup, search engines and AI cannot parse your brand entity from your homepage.",
      fix: "Add Organization schema with name, url, logo, description, and sameAs. Deploy in <head> as JSON-LD.",
      estimatedLift: 8, effort: "quick-win", timeframe: "1-3 days",
    });
  }
  if (!signals.hasQuotableDefinition) {
    blockers.push({
      id: "BLK-E-03", title: "No quotable entity definition on homepage",
      severity: "high", pillar: "entity",
      description: "AI systems look for a clear, standalone definition to quote. Your homepage lacks one.",
      fix: "Add a 25-50 word definition in the first paragraph: '[Brand] is a [category] that [function], [differentiator].'",
      estimatedLift: 7, effort: "quick-win", timeframe: "1 day",
    });
  }
  if (!signals.hasChatGPTRecognition && !signals.hasPerplexityRecognition) {
    blockers.push({
      id: "BLK-E-04", title: "AI engines do not recognize your brand",
      severity: "critical", pillar: "entity",
      description: "Neither ChatGPT nor Perplexity returns your brand correctly. You have zero AI citation presence.",
      fix: "Resolve Wikidata + schema + media mentions. These are the three pillars of AI entity recognition.",
      estimatedLift: 15, effort: "high", timeframe: "1-3 months",
    });
  }

  if (!signals.hasMediaMentions) {
    recommendations.push({
      id: "REC-E-01", title: "Earn authoritative media mentions",
      description: "3+ mentions in recognized publications dramatically improve Knowledge Panel and AI recognition.",
      pillar: "entity", priority: "high", effort: "high",
      timeframe: "1-3 months",
      impact: "Unlocks Wikipedia notability path + AI co-citation signals",
    });
  }
  if (!signals.hasAboutPage) {
    recommendations.push({
      id: "REC-E-02", title: "Create an entity-rich About page",
      description: "Your About page should read as a standalone entity definition: who you are, when founded, what you do.",
      pillar: "entity", priority: "high", effort: "quick-win",
      timeframe: "1-3 days",
      impact: "+5 entity score, foundation for Wikipedia notability",
    });
  }

  return {
    score,
    label: "Entity Recognition",
    description: "How well AI systems can identify, understand, and distinguish your brand from others.",
    grade: toGrade(score),
    dimensions,
    blockers,
    recommendations,
  };
}
