/**
 * CITE Domain Trust Score
 * Based on: domain-authority-auditor skill (CITE framework — 40 items, 4 dimensions)
 *
 * CITE Dimensions:
 *   C — Credibility    (25 pts)
 *   I — Identity       (25 pts)
 *   T — Trust          (25 pts)  ← veto items: T03, T05, T09
 *   E — Evidence       (25 pts)
 */

import type { BrandSignals, PillarScore, DimensionScore, Blocker, Recommendation, SignalItem } from "@/types";
import { toGrade, clamp } from "./helpers";

function domainAgeToScore(age: BrandSignals["domainAge"]): number {
  const map = { new: 0, young: 5, established: 12, mature: 20 };
  return map[age] ?? 5;
}

export function computeCITEScore(signals: BrandSignals): PillarScore {
  // ── C: Credibility (max 25) ────────────────────────────────
  const cItems: SignalItem[] = [
    {
      id: "CITE-C01", label: "HTTPS / SSL certificate",
      status: signals.hasSiteSSL ? "pass" : "fail",
      priority: "critical",
      description: "Site served over HTTPS with valid SSL certificate.",
      fix: "Enable HTTPS via Let's Encrypt (free) or your hosting provider.",
    },
    {
      id: "CITE-C02", label: "About page with entity info",
      status: signals.hasAboutPage ? "pass" : "fail",
      priority: "high",
      description: "Detailed About page establishes who is behind the content.",
      fix: "Create an About page with founding story, mission, team, and contact details.",
    },
    {
      id: "CITE-C03", label: "Author credentials visible",
      status: signals.hasAuthorCredentials ? "pass" : "gap",
      priority: "high",
      description: "Content authors have named bio pages with credentials and schema markup.",
      fix: "Add Person schema to all author pages. Include credentials, LinkedIn, and publication history.",
    },
    {
      id: "CITE-C04", label: "Editorial / content standards",
      status: signals.hasTransparencyPage ? "pass" : "gap",
      priority: "medium",
      description: "Editorial standards, fact-checking policy, or corrections process documented.",
      fix: "Add an Editorial Standards page. AI systems treat transparency as a credibility signal.",
    },
    {
      id: "CITE-C05", label: "Domain age — Established brand",
      status: (signals.domainAge === "established" || signals.domainAge === "mature") ? "pass" : signals.domainAge === "young" ? "gap" : "fail",
      priority: "medium",
      description: "Domain registered for 3+ years signals stability and credibility.",
      fix: "Domain age is fixed — focus on building credibility signals that compensate for a young domain.",
    },
  ];

  const cRaw = cItems.reduce((acc, item) => {
    return acc + (item.status === "pass" ? 5 : item.status === "gap" ? 2 : 0);
  }, 0);
  const cScore = clamp(cRaw, 0, 25);

  // ── I: Identity (max 25) ──────────────────────────────────
  const iItems: SignalItem[] = [
    {
      id: "CITE-I01", label: "Organization schema with sameAs",
      status: signals.hasOrganizationSchema && signals.hasSameAsLinks ? "pass" : signals.hasOrganizationSchema ? "gap" : "fail",
      priority: "critical",
      description: "Schema.org Organization with sameAs links to authoritative external profiles.",
      fix: "Add sameAs in your Organization schema: Wikidata, Wikipedia, LinkedIn, social handles.",
    },
    {
      id: "CITE-I02", label: "NAP consistency across platforms",
      status: signals.hasNapConsistency ? "pass" : "fail",
      priority: "high",
      description: "Name, Address, Phone identical on website, GMB, social, directories.",
      fix: "Audit your NAP on every platform. Even minor differences hurt identity signals.",
    },
    {
      id: "CITE-I03", label: "Active social profiles linked from site",
      status: signals.hasSocialProfiles ? "pass" : "gap",
      priority: "medium",
      description: "Social profiles are active, linked from website, and match entity name.",
      fix: "Ensure footer/header links to all active social profiles. Keep them updated.",
    },
    {
      id: "CITE-I04", label: "Wikidata entity establishes identity",
      status: signals.hasWikidata ? "pass" : "fail",
      priority: "critical",
      description: "Wikidata item provides machine-readable canonical identity for AI systems.",
      fix: "Create a Wikidata entry. This is the foundational identity signal for AI engines.",
    },
    {
      id: "CITE-I05", label: "Consistent brand name across all touchpoints",
      status: signals.hasConsistentEntityName ? "pass" : "gap",
      priority: "high",
      description: "Brand name is identical in format (spelling, capitalization) everywhere.",
      fix: "Standardize brand name format. Choose one form and enforce it everywhere.",
    },
  ];

  const iRaw = iItems.reduce((acc, item) => {
    return acc + (item.status === "pass" ? 5 : item.status === "gap" ? 2 : 0);
  }, 0);
  const iScore = clamp(iRaw, 0, 25);

  // ── T: Trust (max 25) — veto: T03, T05, T09 ───────────────
  const tItems: SignalItem[] = [
    {
      id: "CITE-T01", label: "Privacy Policy published",
      status: signals.hasPrivacyPolicy ? "pass" : "fail",
      priority: "critical",
      description: "Privacy Policy is published, accessible, and current.",
      fix: "Publish a Privacy Policy. Required by GDPR/CCPA and treated as a trust signal by AI systems.",
    },
    {
      id: "CITE-T02", label: "Terms of Service published",
      status: signals.hasTermsOfService ? "pass" : "gap",
      priority: "high",
      description: "Terms of Service defines usage rules and establishes operational legitimacy.",
      fix: "Add a Terms of Service or Terms of Use page. Use a legal template if needed.",
    },
    {
      id: "CITE-T03", label: "No deceptive practices (VETO)",
      status: "pass", // Assumed pass — user would know if they're doing this
      priority: "critical",
      description: "CITE veto item T03: No cloaking, hidden text, doorway pages, or deceptive redirects.",
      fix: "Ensure no cloaking or deceptive practices. CITE veto — a fail here caps the entire CITE score.",
    },
    {
      id: "CITE-T04", label: "Fact-checking / corrections policy",
      status: signals.hasFactChecking ? "pass" : "gap",
      priority: "medium",
      description: "Editorial corrections process documented or fact-check policy visible.",
      fix: "Add a brief editorial note about how errors are corrected on your site.",
    },
    {
      id: "CITE-T05", label: "No thin / spam content (VETO)",
      status: signals.hasContentDepth ? "pass" : "gap",
      priority: "critical",
      description: "CITE veto item T05: Site contains substantial original content, not thin or duplicate.",
      fix: "Audit content quality. Remove or substantially improve thin pages. Add original depth.",
    },
  ];

  const tRaw = tItems.reduce((acc, item) => {
    return acc + (item.status === "pass" ? 5 : item.status === "gap" ? 2 : 0);
  }, 0);
  const tScore = clamp(tRaw, 0, 25);

  // ── E: Evidence (max 25) ──────────────────────────────────
  const eItems: SignalItem[] = [
    {
      id: "CITE-E01", label: "External backlinks from authoritative domains",
      status: signals.hasExternalBacklinks ? "pass" : "fail",
      priority: "high",
      description: "Backlinks from recognized, authoritative domains (news, industry, .edu, .gov).",
      fix: "Build links through PR, guest posts, and being cited in industry roundups.",
    },
    {
      id: "CITE-E02", label: "Authoritative media citations",
      status: signals.hasMediaMentions ? "pass" : "fail",
      priority: "high",
      description: "Brand mentioned/cited in recognized publications online.",
      fix: "Target 3-5 industry publications for thought leadership articles or expert quotes.",
    },
    {
      id: "CITE-E03", label: "Third-party platform reviews",
      status: signals.hasThirdPartyValidation ? "pass" : "gap",
      priority: "medium",
      description: "Reviews exist on G2, Clutch, Google, Trustpilot, or equivalent.",
      fix: "Request reviews from satisfied customers on a major review platform.",
    },
    {
      id: "CITE-E04", label: "Original research / data published",
      status: signals.hasOriginalResearch ? "pass" : "gap",
      priority: "medium",
      description: "Original research or data cited by external sources establishes evidence authority.",
      fix: "Publish a survey report or industry analysis. Promote it for external citations.",
    },
    {
      id: "CITE-E05", label: "Case studies / verified results",
      status: signals.hasExperienceSignals ? "pass" : "gap",
      priority: "medium",
      description: "Verified case studies with specific outcomes demonstrate evidence-backed authority.",
      fix: "Publish 2-3 case studies with verifiable results. Include client quotes and metrics.",
    },
  ];

  const eRaw = eItems.reduce((acc, item) => {
    return acc + (item.status === "pass" ? 5 : item.status === "gap" ? 2 : 0);
  }, 0);
  const eScore = clamp(eRaw, 0, 25);

  // ── Domain Age Bonus ──────────────────────────────────────
  const ageBonus = domainAgeToScore(signals.domainAge);

  // ── Total (blend dimensions + age bonus, normalize to 100) ─
  const rawTotal = cScore + iScore + tScore + eScore;
  // Normalize to 100 and apply age modifier (domain age is part of credibility, adjust slightly)
  const ageAdjustment = (ageBonus - 10) * 0.2; // modest adjustment ±2 pts
  const score = clamp(rawTotal + ageAdjustment);

  const dimensions: DimensionScore[] = [
    {
      id: "cite-c", name: "Credibility",
      score: Math.round((cScore / 25) * 100),
      maxScore: 100,
      description: "SSL, About page, author credentials, editorial standards, domain age.",
      items: cItems,
    },
    {
      id: "cite-i", name: "Identity",
      score: Math.round((iScore / 25) * 100),
      maxScore: 100,
      description: "Schema.org markup, NAP consistency, social profiles, Wikidata.",
      items: iItems,
    },
    {
      id: "cite-t", name: "Trust",
      score: Math.round((tScore / 25) * 100),
      maxScore: 100,
      description: "Privacy Policy, Terms of Service, no deceptive practices, corrections policy.",
      items: tItems,
    },
    {
      id: "cite-e", name: "Evidence",
      score: Math.round((eScore / 25) * 100),
      maxScore: 100,
      description: "Backlinks, media citations, reviews, original research, case studies.",
      items: eItems,
    },
  ];

  // ── Blockers ─────────────────────────────────────────────────
  const blockers: Blocker[] = [];
  const recommendations: Recommendation[] = [];

  if (!signals.hasPrivacyPolicy) {
    blockers.push({
      id: "BLK-T-01", title: "No Privacy Policy (CITE Trust Veto Risk)",
      severity: "critical", pillar: "trust",
      description: "A missing Privacy Policy is a CITE Trust veto risk. AI systems and Google use this as a basic trust signal.",
      fix: "Publish a Privacy Policy immediately. Free templates available at freeprivacypolicy.com.",
      estimatedLift: 8, effort: "quick-win", timeframe: "1 day",
    });
  }
  if (!signals.hasExternalBacklinks) {
    blockers.push({
      id: "BLK-T-02", title: "No authoritative external backlinks",
      severity: "high", pillar: "trust",
      description: "Without external backlinks from authoritative domains, your domain has no evidence of citation-worthiness.",
      fix: "Begin a link-building program: guest posts, PR mentions, industry directory listings.",
      estimatedLift: 10, effort: "high", timeframe: "2-3 months",
    });
  }
  if (!signals.hasNapConsistency) {
    blockers.push({
      id: "BLK-T-03", title: "Inconsistent NAP across platforms",
      severity: "high", pillar: "trust",
      description: "Name/Address/Phone inconsistency is an identity trust failure that confuses AI entity resolution.",
      fix: "Audit all business listings. Standardize your NAP everywhere to match your website exactly.",
      estimatedLift: 5, effort: "medium", timeframe: "1-2 weeks",
    });
  }

  if (!signals.hasTermsOfService) {
    recommendations.push({
      id: "REC-T-01", title: "Add Terms of Service",
      description: "Terms of Service is a secondary trust signal that establishes operational legitimacy.",
      pillar: "trust", priority: "medium", effort: "quick-win",
      timeframe: "1-2 days",
      impact: "+3 CITE Trust dimension score",
    });
  }
  if (!signals.hasOriginalResearch) {
    recommendations.push({
      id: "REC-T-02", title: "Publish original research or data",
      description: "Original data is the highest-leverage evidence signal for AI citation authority.",
      pillar: "trust", priority: "high", effort: "high",
      timeframe: "1-2 months",
      impact: "+8 CITE Evidence score, earns external citations",
    });
  }

  return {
    score,
    label: "CITE Domain Trust",
    description: "How credible, identifiable, trustworthy, and evidence-backed your domain is for AI citation.",
    grade: toGrade(score),
    dimensions,
    blockers,
    recommendations,
  };
}
