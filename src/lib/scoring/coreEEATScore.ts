/**
 * CORE-EEAT Quality Score
 * Based on: content-quality-auditor skill (80-item CORE-EEAT framework)
 *
 * 8 Dimensions (10 items each = 80 total):
 *   C — Contextual Clarity    (12.5 pts)
 *   O — Originality           (12.5 pts)
 *   R — Relevance             (12.5 pts)
 *   E — Evidence              (12.5 pts)  ← CORE
 *   Exp — Experience          (12.5 pts)  ← EEAT
 *   Ept — Expertise           (12.5 pts)  ← EEAT
 *   A  — Authoritativeness    (12.5 pts)  ← EEAT
 *   T  — Trustworthiness      (12.5 pts)  ← EEAT ← veto: T04, C01, R10
 *
 * GEO Score = avg of CORE dims (C, O, R, E)
 * SEO Score = avg of EEAT dims (Exp, Ept, A, T)
 */

import type { BrandSignals, PillarScore, DimensionScore, Blocker, Recommendation, SignalItem } from "@/types";
import { toGrade, clamp } from "./helpers";

function freshnessToScore(freshness: BrandSignals["contentFreshness"]): number {
  const map: Record<BrandSignals["contentFreshness"], number> = {
    "last-3-months": 100,
    "3-12-months": 75,
    "1-3-years": 40,
    "3-plus-years": 10,
  };
  return map[freshness] ?? 40;
}

export function computeCoreEEATScore(signals: BrandSignals): PillarScore {
  const freshScore = freshnessToScore(signals.contentFreshness);

  // ── C: Contextual Clarity (0-100) ─────────────────────────
  const cScore = clamp(
    (signals.hasStructuredHeadings ? 35 : 0) +
    (signals.hasQAFormat ? 25 : 0) +
    (signals.hasDefinitionBlocks ? 25 : 0) +
    (signals.hasComparisonTables ? 15 : 0)
  );
  const cItems: SignalItem[] = [
    {
      id: "EEAT-C01", label: "Clear structural headings (VETO if absent)",
      status: signals.hasStructuredHeadings ? "pass" : "fail",
      priority: "critical",
      description: "CORE veto C01: Content must have logical H2/H3 structure for AI to parse sections.",
      fix: "Add clear H2/H3 headings. Each section should answer a distinct question.",
    },
    {
      id: "EEAT-C02", label: "Q&A format with exact query headings",
      status: signals.hasQAFormat ? "pass" : "gap",
      priority: "high",
      description: "Questions used as headings directly match AI query resolution patterns.",
      fix: "Use your target queries as H2/H3 headings. Answer immediately below in 40-60 words.",
    },
    {
      id: "EEAT-C03", label: "Standalone definition blocks",
      status: signals.hasDefinitionBlocks ? "pass" : "fail",
      priority: "high",
      description: "Self-contained definitions AI can extract without surrounding context.",
      fix: "Add definition blocks using format: '[Term] is [category] that [function].'",
    },
  ];

  // ── O: Originality (0-100) ────────────────────────────────
  const oScore = clamp(
    (signals.hasOriginalResearch ? 50 : 0) +
    (signals.hasExperienceSignals ? 30 : 0) +
    (signals.hasContentDepth ? 20 : 0)
  );
  const oItems: SignalItem[] = [
    {
      id: "EEAT-O01", label: "Original research or proprietary data",
      status: signals.hasOriginalResearch ? "pass" : "gap",
      priority: "high",
      description: "Unique data that can only be cited from your source — highest-value originality signal.",
      fix: "Conduct and publish a survey, benchmark, or original analysis. Even small datasets have high impact.",
    },
    {
      id: "EEAT-O02", label: "First-hand experience demonstrated",
      status: signals.hasExperienceSignals ? "pass" : "gap",
      priority: "high",
      description: "Content shows first-hand experience (case studies, process descriptions, real results).",
      fix: "Add case studies, 'how we did it' content, or behind-the-scenes process documentation.",
    },
  ];

  // ── R: Relevance (0-100) ──────────────────────────────────
  const rScore = clamp(
    (signals.hasStructuredHeadings ? 30 : 0) +
    (signals.hasQAFormat ? 30 : 0) +
    (signals.hasContentDepth ? 25 : 0) +
    (Math.round(freshScore * 0.15))
  );
  const rItems: SignalItem[] = [
    {
      id: "EEAT-R01", label: "Content depth covers target topics (VETO)",
      status: signals.hasContentDepth ? "pass" : "fail",
      priority: "critical",
      description: "CORE veto R10: 10+ pages covering target topics. Thin coverage is a quality veto.",
      fix: "Map all target queries. Ensure each has a dedicated page or clear section.",
    },
    {
      id: "EEAT-R02", label: "Content matches query intent",
      status: signals.hasQAFormat ? "pass" : "gap",
      priority: "high",
      description: "Content structure matches how target queries are asked (informational, how-to, comparison).",
      fix: "Audit each page against its target query type. Restructure to match user intent.",
    },
  ];

  // ── E: Evidence (CORE) (0-100) ────────────────────────────
  const eScore = clamp(
    (signals.hasStatisticsWithSources ? 35 : 0) +
    (signals.hasExternalCitations ? 30 : 0) +
    (signals.hasOriginalResearch ? 20 : 0) +
    (signals.hasThirdPartyValidation ? 15 : 0)
  );
  const eItems: SignalItem[] = [
    {
      id: "EEAT-E01", label: "Statistics with source attribution",
      status: signals.hasStatisticsWithSources ? "pass" : "fail",
      priority: "critical",
      description: "GEO-critical: Sourced statistics are the primary signal for AI factual citation.",
      fix: "Add 'According to [Source], [stat] as of [date].' Minimum 5 per key page.",
    },
    {
      id: "EEAT-E02", label: "External citations to authoritative sources",
      status: signals.hasExternalCitations ? "pass" : "fail",
      priority: "high",
      description: "Outbound links to authoritative sources signal factual grounding.",
      fix: "Link to 2-3 authoritative external sources per page (government, research institutions, established media).",
    },
    {
      id: "EEAT-E03", label: "Third-party validation present",
      status: signals.hasThirdPartyValidation ? "pass" : "gap",
      priority: "medium",
      description: "Reviews, awards, or endorsements from independent third parties.",
      fix: "Add review platform badges. Reference any awards or certifications with links.",
    },
  ];

  // ── Exp: Experience (EEAT) (0-100) ───────────────────────
  const expScore = clamp(
    (signals.hasExperienceSignals ? 55 : 0) +
    (signals.hasAuthorCredentials ? 30 : 0) +
    (signals.hasOriginalResearch ? 15 : 0)
  );
  const expItems: SignalItem[] = [
    {
      id: "EEAT-Exp01", label: "First-hand experience in content",
      status: signals.hasExperienceSignals ? "pass" : "fail",
      priority: "high",
      description: "Content demonstrably shows direct experience — case studies, real results, firsthand process.",
      fix: "Add 'we did this' content: case studies with real numbers, process walkthroughs, before/after.",
    },
    {
      id: "EEAT-Exp02", label: "Named authors with track record",
      status: signals.hasAuthorCredentials ? "pass" : "gap",
      priority: "high",
      description: "Named authors with verifiable history demonstrate genuine experience.",
      fix: "Create author pages with their publication history, LinkedIn, and verifiable credentials.",
    },
  ];

  // ── Ept: Expertise (EEAT) (0-100) ────────────────────────
  const eptScore = clamp(
    (signals.hasAuthorCredentials ? 50 : 0) +
    (signals.hasOriginalResearch ? 30 : 0) +
    (signals.hasIndustryAwards ? 20 : 0)
  );
  const eptItems: SignalItem[] = [
    {
      id: "EEAT-Ept01", label: "Author credentials and qualifications",
      status: signals.hasAuthorCredentials ? "pass" : "fail",
      priority: "critical",
      description: "Content authors have documented expertise (degrees, certifications, experience).",
      fix: "Add credential details to all author bios. Include relevant qualifications and years of experience.",
    },
    {
      id: "EEAT-Ept02", label: "Content shows deep domain knowledge",
      status: signals.hasContentDepth ? "pass" : "gap",
      priority: "high",
      description: "Content depth signals genuine expertise, not surface-level coverage.",
      fix: "Expand thin pages with expert-level depth. Include nuance, edge cases, and professional insights.",
    },
  ];

  // ── A: Authoritativeness (EEAT) (0-100) ──────────────────
  const aScore = clamp(
    (signals.hasMediaMentions ? 40 : 0) +
    (signals.hasExternalBacklinks ? 30 : 0) +
    (signals.hasIndustryAwards ? 15 : 0) +
    (signals.hasKnowledgePanel ? 15 : 0)
  );
  const aItems: SignalItem[] = [
    {
      id: "EEAT-A01", label: "Authoritative media mentions",
      status: signals.hasMediaMentions ? "pass" : "fail",
      priority: "high",
      description: "Being cited in recognized media is the strongest authoritativeness signal.",
      fix: "Pitch to 3+ industry publications. Even one high-quality mention significantly lifts authority.",
    },
    {
      id: "EEAT-A02", label: "External backlinks from authority domains",
      status: signals.hasExternalBacklinks ? "pass" : "fail",
      priority: "high",
      description: "Links from authoritative domains are the second-strongest authoritativeness signal.",
      fix: "Build links through thought leadership content, PR, and industry partnerships.",
    },
  ];

  // ── T: Trustworthiness (EEAT) (0-100) — veto: T04 ───────
  const tScore = clamp(
    (signals.hasPrivacyPolicy ? 30 : 0) +
    (signals.hasAboutPage ? 20 : 0) +
    (signals.hasFactChecking ? 20 : 0) +
    (signals.hasNapConsistency ? 15 : 0) +
    (signals.hasTermsOfService ? 15 : 0)
  );
  const tItems: SignalItem[] = [
    {
      id: "EEAT-T01", label: "Privacy Policy published (VETO T04 risk)",
      status: signals.hasPrivacyPolicy ? "pass" : "fail",
      priority: "critical",
      description: "EEAT veto T04: Missing Privacy Policy is a trust veto that can cap scores.",
      fix: "Publish Privacy Policy immediately. It's required by law and critical for trust scoring.",
    },
    {
      id: "EEAT-T02", label: "About page with transparency",
      status: signals.hasAboutPage ? "pass" : "fail",
      priority: "high",
      description: "About page transparently describes who operates the site and their qualifications.",
      fix: "Expand About page to include team, founding story, mission, and contact information.",
    },
    {
      id: "EEAT-T03", label: "Fact-checking / corrections policy",
      status: signals.hasFactChecking ? "pass" : "gap",
      priority: "medium",
      description: "Editorial standards or corrections policy demonstrates commitment to accuracy.",
      fix: "Add an editorial note about how errors are reported and corrected.",
    },
  ];

  // ── Weighted Overall CORE-EEAT (all dims equal) ──────────
  const dimScores = [cScore, oScore, rScore, eScore, expScore, eptScore, aScore, tScore];
  const avgScore = dimScores.reduce((a, b) => a + b, 0) / dimScores.length;
  const score = clamp(avgScore);

  // Sub-scores for display
  const geoScore = clamp((cScore + oScore + rScore + eScore) / 4); // CORE avg
  const seoScore = clamp((expScore + eptScore + aScore + tScore) / 4); // EEAT avg

  const dimensions: DimensionScore[] = [
    { id: "eeat-c", name: "Contextual Clarity (C)", score: cScore, maxScore: 100, description: "How clear, structured, and scannable your content is.", items: cItems },
    { id: "eeat-o", name: "Originality (O)", score: oScore, maxScore: 100, description: "Original research, first-hand experience, unique insights.", items: oItems },
    { id: "eeat-r", name: "Relevance (R)", score: rScore, maxScore: 100, description: "Content depth, query intent match, topical coverage.", items: rItems },
    { id: "eeat-e", name: "Evidence (E)", score: eScore, maxScore: 100, description: "Sourced statistics, external citations, third-party validation.", items: eItems },
    { id: "eeat-exp", name: "Experience (Exp)", score: expScore, maxScore: 100, description: "Demonstrable first-hand experience in content.", items: expItems },
    { id: "eeat-ept", name: "Expertise (Ept)", score: eptScore, maxScore: 100, description: "Author credentials, domain knowledge depth.", items: eptItems },
    { id: "eeat-a", name: "Authoritativeness (A)", score: aScore, maxScore: 100, description: "Media mentions, backlinks, awards, Knowledge Panel.", items: aItems },
    { id: "eeat-t", name: "Trustworthiness (T)", score: tScore, maxScore: 100, description: "Privacy Policy, About page, transparency, corrections policy.", items: tItems },
  ];

  // Attach sub-scores to the pillar for display
  const blockers: Blocker[] = [];
  const recommendations: Recommendation[] = [];

  if (!signals.hasAuthorCredentials) {
    blockers.push({
      id: "BLK-Q-01", title: "No named expert authors",
      severity: "high", pillar: "quality",
      description: "Content without identified expert authors fails EEAT Expertise and Experience checks.",
      fix: "Add named author bios with credentials, Person schema, and LinkedIn to all content pages.",
      estimatedLift: 8, effort: "medium", timeframe: "1-2 weeks",
    });
  }
  if (!signals.hasPrivacyPolicy) {
    blockers.push({
      id: "BLK-Q-02", title: "Missing Privacy Policy (EEAT Trust Veto T04)",
      severity: "critical", pillar: "quality",
      description: "Privacy Policy absence is an EEAT T04 veto that caps Trustworthiness dimension.",
      fix: "Publish a Privacy Policy. Use a free generator if needed — this takes 1 hour to fix.",
      estimatedLift: 10, effort: "quick-win", timeframe: "1 day",
    });
  }
  if (!signals.hasStatisticsWithSources) {
    blockers.push({
      id: "BLK-Q-03", title: "No sourced statistics in content",
      severity: "high", pillar: "quality",
      description: "CORE Evidence dimension scores near zero without specific sourced statistics.",
      fix: "Add 5+ statistics with format: 'According to [Source], [stat] as of [year].'",
      estimatedLift: 7, effort: "medium", timeframe: "1-2 weeks",
    });
  }

  if (!signals.hasOriginalResearch) {
    recommendations.push({
      id: "REC-Q-01", title: "Publish original research or data",
      description: "Original data uniquely boosts Originality AND Evidence dimensions simultaneously.",
      pillar: "quality", priority: "high", effort: "high",
      timeframe: "1-2 months",
      impact: "+15 CORE-EEAT Originality + Evidence scores",
    });
  }
  if (!signals.hasExperienceSignals) {
    recommendations.push({
      id: "REC-Q-02", title: "Add first-hand experience content",
      description: "Case studies and process documentation are the fastest way to improve Experience dimension.",
      pillar: "quality", priority: "medium", effort: "medium",
      timeframe: "2-4 weeks",
      impact: "+20 EEAT Experience score",
    });
  }

  // Attach geo/seo sub-scores via a custom property
  const result: PillarScore & { geoScore?: number; seoScore?: number } = {
    score,
    label: "CORE-EEAT Quality",
    description: "Content quality across 8 CORE-EEAT dimensions: clarity, originality, relevance, evidence, experience, expertise, authority, trust.",
    grade: toGrade(score),
    dimensions,
    blockers,
    recommendations,
  };
  result.geoScore = geoScore;
  result.seoScore = seoScore;
  return result;
}
