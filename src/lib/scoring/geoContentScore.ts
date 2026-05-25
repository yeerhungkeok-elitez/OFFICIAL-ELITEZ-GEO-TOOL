/**
 * GEO Content Readiness Score
 * Based on: geo-content-optimizer skill (5-step GEO analysis)
 *
 * GEO Score = avg of CORE dimensions (C02, C09, O03, O05, E01, O02)
 * Key elements: clear definitions, quotable statements, factual density,
 * source citations, Q&A format, authority signals, freshness, structure clarity
 */

import type { BrandSignals, PillarScore, DimensionScore, Blocker, Recommendation, SignalItem } from "@/types";
import { toGrade, clamp } from "./helpers";

function freshnessScore(freshness: BrandSignals["contentFreshness"]): number {
  const map: Record<BrandSignals["contentFreshness"], number> = {
    "last-3-months": 20,
    "3-12-months": 14,
    "1-3-years": 6,
    "3-plus-years": 0,
  };
  return map[freshness] ?? 0;
}

function freshnessStatus(freshness: BrandSignals["contentFreshness"]): SignalItem["status"] {
  if (freshness === "last-3-months") return "pass";
  if (freshness === "3-12-months") return "gap";
  return "fail";
}

export function computeGEOContentScore(signals: BrandSignals): PillarScore {
  // ── Step 1: GEO Definitions & Quotability (max 25) ────────
  const defItems: SignalItem[] = [
    {
      id: "GEO-D01", label: "Clear standalone definitions on key pages",
      status: signals.hasDefinitionBlocks ? "pass" : "fail",
      priority: "critical",
      description: "Pages contain 25-50 word standalone definitions AI can quote directly.",
      fix: "Add a definition block to each key page: '[Term] is [category] that [function], [characteristic].'",
    },
    {
      id: "GEO-D02", label: "Quotable entity definition on homepage",
      status: signals.hasQuotableDefinition ? "pass" : "fail",
      priority: "critical",
      description: "Homepage opens with a clear, factual, self-contained brand definition.",
      fix: "Rewrite homepage opening: '[Brand] is [what you are] that [what you do], [key differentiator].'",
    },
    {
      id: "GEO-D03", label: "FAQ schema markup",
      status: signals.hasSchemaMarkupFAQ ? "pass" : "gap",
      priority: "high",
      description: "FAQ or HowTo schema markup enables direct AI Overview inclusion.",
      fix: "Add FAQPage schema to your key pages. Match Q&A to your target queries.",
    },
  ];

  const defScore = defItems.reduce((acc, item) => {
    return acc + (item.status === "pass" ? 8 : item.status === "gap" ? 3 : 0);
  }, 0); // max 16+8+3 = targeting 25

  // ── Step 2: Factual Density & Sources (max 25) ────────────
  const factItems: SignalItem[] = [
    {
      id: "GEO-F01", label: "Statistics with sources and dates",
      status: signals.hasStatisticsWithSources ? "pass" : "fail",
      priority: "critical",
      description: "5+ specific statistics with source attribution and dates throughout content.",
      fix: "Add sourced statistics: 'According to [Source], [stat] as of [year].' Perplexity weights this heavily.",
    },
    {
      id: "GEO-F02", label: "External citations to authoritative sources",
      status: signals.hasExternalCitations ? "pass" : "fail",
      priority: "high",
      description: "Content cites authoritative external sources (studies, government, industry reports).",
      fix: "Link to 2-3 authoritative sources per key article. Outbound links signal factual grounding.",
    },
    {
      id: "GEO-F03", label: "Original research or data",
      status: signals.hasOriginalResearch ? "pass" : "gap",
      priority: "medium",
      description: "Original data gives AI systems a unique quotable source only available from you.",
      fix: "Publish a survey, benchmark report, or proprietary dataset. Even small original data earns citations.",
    },
  ];

  const factScore = factItems.reduce((acc, item) => {
    return acc + (item.status === "pass" ? 8 : item.status === "gap" ? 3 : 0);
  }, 0);

  // ── Step 3: Content Structure (max 20) ───────────────────
  const structItems: SignalItem[] = [
    {
      id: "GEO-S01", label: "Q&A format sections",
      status: signals.hasQAFormat ? "pass" : "fail",
      priority: "high",
      description: "Key pages use Q&A format with exact questions as H2/H3 headers.",
      fix: "Add Q&A sections targeting your exact query list. Use the query as the heading.",
    },
    {
      id: "GEO-S02", label: "Comparison tables",
      status: signals.hasComparisonTables ? "pass" : "gap",
      priority: "medium",
      description: "Comparison tables with specific values that AI systems parse and cite readily.",
      fix: "Add a comparison table to your key pages. AI systems extract and reference structured tables.",
    },
    {
      id: "GEO-S03", label: "Clear H2/H3 heading hierarchy",
      status: signals.hasStructuredHeadings ? "pass" : "fail",
      priority: "high",
      description: "Scannable structure with logical H2/H3 hierarchy matching AI query patterns.",
      fix: "Restructure content with clear H2/H3 headings that mirror how users ask questions.",
    },
  ];

  const structScore = structItems.reduce((acc, item) => {
    return acc + (item.status === "pass" ? 7 : item.status === "gap" ? 3 : 0);
  }, 0);

  // ── Step 4: Freshness (max 20) ────────────────────────────
  const freshScore = freshnessScore(signals.contentFreshness);
  const freshItems: SignalItem[] = [
    {
      id: "GEO-R01", label: "Content updated within 12 months",
      status: freshnessStatus(signals.contentFreshness),
      priority: signals.contentFreshness === "3-plus-years" ? "critical" : "high",
      description: "AI systems — especially Perplexity — strongly weight content freshness.",
      fix: "Update key pages with current facts, stats, and a visible last-updated date.",
    },
  ];

  // ── Step 5: Authority Signals (max 10) ───────────────────
  const authScore =
    (signals.hasAuthorCredentials ? 5 : 0) +
    (signals.hasMediaMentions ? 3 : 0) +
    (signals.hasThirdPartyValidation ? 2 : 0);

  const authItems: SignalItem[] = [
    {
      id: "GEO-A01", label: "Expert authors with visible credentials",
      status: signals.hasAuthorCredentials ? "pass" : "fail",
      priority: "high",
      description: "Content authors named with credentials — AI systems use author signals for citation decisions.",
      fix: "Add author bios with Person schema, credentials, and LinkedIn on every key content page.",
    },
    {
      id: "GEO-A02", label: "Co-citation signals (media mentions)",
      status: signals.hasMediaMentions ? "pass" : "gap",
      priority: "medium",
      description: "Being mentioned alongside established brands in comparisons, lists, roundups.",
      fix: "Aim to appear in industry 'best of' lists and comparison articles.",
    },
  ];

  const rawTotal = defScore + factScore + structScore + freshScore + authScore;
  const score = clamp(rawTotal);

  const dimensions: DimensionScore[] = [
    {
      id: "geo-definitions", name: "Definitions & Quotability",
      score: clamp(Math.round((defScore / 19) * 100), 0, 100),
      maxScore: 100,
      description: "Clear standalone definitions, quotable brand statement, FAQ schema.",
      items: defItems,
    },
    {
      id: "geo-factual", name: "Factual Density",
      score: clamp(Math.round((factScore / 19) * 100), 0, 100),
      maxScore: 100,
      description: "Statistics with sources, external citations, original research.",
      items: factItems,
    },
    {
      id: "geo-structure", name: "Content Structure",
      score: clamp(Math.round((structScore / 17) * 100), 0, 100),
      maxScore: 100,
      description: "Q&A format, comparison tables, H2/H3 heading hierarchy.",
      items: structItems,
    },
    {
      id: "geo-freshness", name: "Content Freshness",
      score: Math.round((freshScore / 20) * 100),
      maxScore: 100,
      description: "How recently key pages were updated.",
      items: freshItems,
    },
    {
      id: "geo-authority", name: "Authority Signals",
      score: Math.round((authScore / 10) * 100),
      maxScore: 100,
      description: "Expert authors, media co-citations, third-party validation.",
      items: authItems,
    },
  ];

  const blockers: Blocker[] = [];
  const recommendations: Recommendation[] = [];

  if (!signals.hasDefinitionBlocks && !signals.hasQuotableDefinition) {
    blockers.push({
      id: "BLK-C-01", title: "No quotable content for AI to cite",
      severity: "critical", pillar: "content",
      description: "Your content lacks standalone definitions. AI systems cannot quote content without clear, self-contained statements.",
      fix: "Add definition blocks: '[Topic] is [category] that [function], [characteristic].' on every key page.",
      estimatedLift: 12, effort: "quick-win", timeframe: "1-3 days",
    });
  }
  if (!signals.hasStatisticsWithSources) {
    blockers.push({
      id: "BLK-C-02", title: "No sourced statistics in content",
      severity: "high", pillar: "content",
      description: "Perplexity and Google AI Overviews strongly prefer content with specific, sourced statistics.",
      fix: "Add at least 5 statistics with format: 'According to [Source], [stat] as of [year].'",
      estimatedLift: 8, effort: "medium", timeframe: "1-2 weeks",
    });
  }
  if (signals.contentFreshness === "3-plus-years") {
    blockers.push({
      id: "BLK-C-03", title: "Content severely outdated (3+ years)",
      severity: "critical", pillar: "content",
      description: "Content older than 3 years is almost never cited by Perplexity or Google AI Overviews.",
      fix: "Immediately refresh your 3-5 highest-traffic pages. Update stats, add new sections, update the date.",
      estimatedLift: 10, effort: "medium", timeframe: "1-2 weeks",
    });
  }
  if (!signals.hasQAFormat) {
    recommendations.push({
      id: "REC-C-01", title: "Add Q&A content sections",
      description: "Q&A format directly matches how AI systems receive queries. Use your target queries as headings.",
      pillar: "content", priority: "high", effort: "medium",
      timeframe: "1-2 weeks",
      impact: "Directly increases AI Overview inclusion probability",
    });
  }

  return {
    score,
    label: "GEO Content Readiness",
    description: "How well your content is structured, sourced, and formatted for AI citation and inclusion.",
    grade: toGrade(score),
    dimensions,
    blockers,
    recommendations,
  };
}
