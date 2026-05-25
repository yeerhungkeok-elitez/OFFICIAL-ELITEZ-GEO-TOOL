/**
 * GEO Visibility Tool — Competitor Engine
 * Orchestrates multi-site crawling and generates gap analysis
 * comparing our website against competitors on GEO readiness signals.
 *
 * Uses the existing crawler and evidenceEngine — no new parsing logic.
 */

import type {
  EvidenceSignal,
  EvidenceSignalCategory,
  EvidenceSignalStatus,
  CompetitorSiteResult,
  CompetitorCategoryScore,
  CompetitorGapItem,
  CompetitorComparisonSummary,
  CompetitorScan,
} from "@/types";
import { crawlWebsite } from "./crawler";
import { aggregateEvidenceScan } from "./evidenceEngine";

// ── Progress type ─────────────────────────────────────────────
export interface CompetitorScanProgress {
  stage: string;
  currentSite: string;
  currentSiteLabel: string;
  sitesCompleted: number;
  totalSites: number;
}

// ── Helpers ───────────────────────────────────────────────────

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
  }
}

const PRIORITY_W: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };

function computeCategoryScores(
  signalsFound: EvidenceSignal[],
  signalsMissing: EvidenceSignal[]
): CompetitorCategoryScore[] {
  const cats: EvidenceSignalCategory[] = ["technical", "schema", "entity", "content", "trust"];
  const allSignals = [...signalsFound, ...signalsMissing];
  return cats.map((cat) => {
    const catSigs = allSignals.filter((s) => s.category === cat);
    const found = catSigs.filter((s) => s.status === "found").length;
    const total = catSigs.length;
    const score = total > 0 ? Math.round((found / total) * 100) : 0;
    return { category: cat, score, found, total };
  });
}

// ── Single-site scan ──────────────────────────────────────────

async function scanSingleSite(
  url: string,
  maxPages = 8,
  onProgress?: (stage: string) => void
): Promise<CompetitorSiteResult> {
  const domain = extractDomain(url);
  try {
    onProgress?.(`Crawling ${domain}…`);
    const pages = await crawlWebsite(url, maxPages, (p) => {
      onProgress?.(`${domain}: page ${p.pagesScanned}/${p.totalPages}`);
    });

    onProgress?.(`Analysing ${domain} signals…`);
    const result = aggregateEvidenceScan(pages);

    const categoryScores = computeCategoryScores(result.signalsFound, result.signalsMissing);

    const strongestSignals = [...result.signalsFound]
      .sort((a, b) => (PRIORITY_W[b.priority] ?? 0) - (PRIORITY_W[a.priority] ?? 0))
      .slice(0, 3);

    const weakestSignals = result.signalsMissing
      .filter((s) => s.signalName !== "Robots NoIndex Detected")
      .sort((a, b) => (PRIORITY_W[b.priority] ?? 0) - (PRIORITY_W[a.priority] ?? 0))
      .slice(0, 3);

    return {
      url,
      domain,
      evidenceScore: result.overallEvidenceScore,
      categoryScores,
      pagesScanned: pages.length,
      pagesFetched: pages.filter((p) => !p.error).length,
      signalsFound: result.signalsFound,
      signalsMissing: result.signalsMissing,
      strongestSignals,
      weakestSignals,
    };
  } catch (err) {
    return {
      url,
      domain,
      evidenceScore: 0,
      categoryScores: [],
      pagesScanned: 0,
      pagesFetched: 0,
      signalsFound: [],
      signalsMissing: [],
      strongestSignals: [],
      weakestSignals: [],
      error: err instanceof Error ? err.message : "Scan failed",
    };
  }
}

// ── Gap analysis ──────────────────────────────────────────────

interface GapAnalysisResult {
  gapItems: CompetitorGapItem[];
  advantages: CompetitorGapItem[];
  marketOpportunities: CompetitorGapItem[];
  summary: CompetitorComparisonSummary;
}

function generateGapAnalysis(
  ownResult: CompetitorSiteResult,
  competitorResults: CompetitorSiteResult[]
): GapAnalysisResult {
  const activeComps = competitorResults.filter((c) => !c.error);

  // Build a universal signal map across all sites
  // key = "category::signalName"
  type SignalEntry = {
    signal: EvidenceSignal;        // best metadata source (from our scan)
    ourStatus: EvidenceSignalStatus;
    compFound: Map<string, boolean>; // domain → has signal
  };
  const signalMap = new Map<string, SignalEntry>();

  const registerSignal = (sig: EvidenceSignal) => {
    const key = `${sig.category}::${sig.signalName}`;
    if (!signalMap.has(key)) {
      signalMap.set(key, {
        signal: sig,
        ourStatus: "missing",
        compFound: new Map(),
      });
    }
  };

  // Register all signals seen on any site
  for (const site of [ownResult, ...activeComps]) {
    for (const s of [...site.signalsFound, ...site.signalsMissing]) {
      registerSignal(s);
    }
  }

  // Fill in our status and prefer our signal metadata for fixes
  for (const sig of [...ownResult.signalsFound, ...ownResult.signalsMissing]) {
    const key = `${sig.category}::${sig.signalName}`;
    const entry = signalMap.get(key);
    if (entry) {
      entry.ourStatus = sig.status;
      // Use our own signal as the metadata source (has our page-specific fixes)
      entry.signal = sig;
    }
  }

  // Fill in competitor statuses
  for (const comp of activeComps) {
    const compAllSignals = [...comp.signalsFound, ...comp.signalsMissing];
    for (const sig of compAllSignals) {
      const key = `${sig.category}::${sig.signalName}`;
      const entry = signalMap.get(key);
      if (entry) {
        entry.compFound.set(comp.domain, sig.status === "found");
      }
    }
  }

  const gapItems: CompetitorGapItem[] = [];
  const advantages: CompetitorGapItem[] = [];
  const marketOpportunities: CompetitorGapItem[] = [];
  let counter = 0;

  signalMap.forEach((entry) => {
    const { signal, ourStatus, compFound } = entry;
    if (signal.signalName === "Robots NoIndex Detected") return;

    const ourFound = ourStatus === "found";
    const compsWithIt = activeComps.filter((c) => compFound.get(c.domain) === true);
    const compsWithout = activeComps.filter((c) => compFound.get(c.domain) !== true);

    if (!ourFound && compsWithIt.length > 0) {
      // GAP — competitor(s) have it, we don't
      const sigP = signal.priority;
      let severity: CompetitorGapItem["gapSeverity"];
      if (compsWithIt.length >= 2) {
        severity = sigP === "critical" ? "critical" : sigP === "high" ? "high" : "medium";
      } else {
        severity = sigP === "critical" ? "high" : sigP === "high" ? "medium" : "low";
      }
      const sevW: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };

      gapItems.push({
        id: `gap-${++counter}`,
        category: signal.category,
        signalName: signal.signalName,
        ourStatus,
        competitorsBestStatus: "found",
        competitorsWithSignal: compsWithIt.map((c) => c.domain),
        competitorsWithoutSignal: compsWithout.map((c) => c.domain),
        gapSeverity: severity,
        whyItMatters:
          signal.geoImpact ??
          "Competitors showing stronger GEO readiness signals in this area may have improved AI understanding, trust, and citation potential.",
        recommendedFix: signal.recommendedFix,
        bestPageToFix: signal.bestPageToFix,
        effortLevel: signal.effortLevel,
        priority: (sevW[severity] ?? 1) * 10 + (PRIORITY_W[sigP] ?? 1),
        relatedFixPlanId: signal.relatedFixPlanId,
      });
    } else if (ourFound && compsWithIt.length === 0 && activeComps.length > 0) {
      // ADVANTAGE — we have it, no competitor does
      advantages.push({
        id: `adv-${++counter}`,
        category: signal.category,
        signalName: signal.signalName,
        ourStatus,
        competitorsBestStatus: "missing",
        competitorsWithSignal: [],
        competitorsWithoutSignal: compsWithout.map((c) => c.domain),
        gapSeverity: "low",
        whyItMatters:
          signal.geoImpact ??
          "You have a GEO readiness advantage here that competitors currently lack.",
        recommendedFix: "Maintain this signal — you hold an AI readiness advantage here.",
        bestPageToFix: signal.bestPageToFix,
        effortLevel: undefined,
        priority: PRIORITY_W[signal.priority] ?? 1,
        relatedFixPlanId: signal.relatedFixPlanId,
      });
    } else if (!ourFound && compsWithIt.length === 0 && activeComps.length > 0) {
      // MARKET OPPORTUNITY — nobody has it yet
      marketOpportunities.push({
        id: `opp-${++counter}`,
        category: signal.category,
        signalName: signal.signalName,
        ourStatus,
        competitorsBestStatus: "missing",
        competitorsWithSignal: [],
        competitorsWithoutSignal: compsWithout.map((c) => c.domain),
        gapSeverity: "medium",
        whyItMatters:
          "No competitor has implemented this signal yet. Being first gives you a first-mover GEO advantage.",
        recommendedFix: signal.recommendedFix,
        bestPageToFix: signal.bestPageToFix,
        effortLevel: signal.effortLevel,
        priority: PRIORITY_W[signal.priority] ?? 1,
        relatedFixPlanId: signal.relatedFixPlanId,
      });
    }
  });

  // Sort by computed priority (highest first)
  gapItems.sort((a, b) => b.priority - a.priority);
  advantages.sort((a, b) => b.priority - a.priority);
  marketOpportunities.sort((a, b) => b.priority - a.priority);

  // Summary stats
  const compScores = activeComps.map((c) => c.evidenceScore);
  const competitorAvgScore =
    compScores.length > 0
      ? Math.round(compScores.reduce((a, b) => a + b, 0) / compScores.length)
      : 0;
  const bestComp = [...activeComps].sort((a, b) => b.evidenceScore - a.evidenceScore)[0];

  const summary: CompetitorComparisonSummary = {
    ourScore: ownResult.evidenceScore,
    competitorAvgScore,
    bestCompetitorScore: bestComp?.evidenceScore ?? 0,
    bestCompetitorDomain: bestComp?.domain ?? "",
    totalGaps: gapItems.length,
    criticalGaps: gapItems.filter((g) => g.gapSeverity === "critical").length,
    highGaps: gapItems.filter((g) => g.gapSeverity === "high").length,
    ourAdvantages: advantages.length,
    marketOpportunities: marketOpportunities.length,
    topGapSignals: gapItems.slice(0, 5).map((g) => g.signalName),
  };

  return { gapItems, advantages, marketOpportunities, summary };
}

// ── Main orchestrator ─────────────────────────────────────────

export async function runCompetitorScan(
  ownUrl: string,
  competitorUrls: string[],
  onProgress?: (p: CompetitorScanProgress) => void
): Promise<CompetitorScan> {
  const urls = competitorUrls.filter((u) => u.trim()).slice(0, 5);
  const totalSites = 1 + urls.length;
  let sitesCompleted = 0;

  const mkProgress = (stage: string, currentSite: string, label: string): CompetitorScanProgress => ({
    stage,
    currentSite,
    currentSiteLabel: label,
    sitesCompleted,
    totalSites,
  });

  // Scan own site
  onProgress?.(mkProgress("Scanning your website…", ownUrl, "Your website"));
  const ownResult = await scanSingleSite(ownUrl, 8, (stage) => {
    onProgress?.(mkProgress(stage, ownUrl, "Your website"));
  });
  sitesCompleted++;

  // Scan competitors sequentially
  const competitorResults: CompetitorSiteResult[] = [];
  for (let i = 0; i < urls.length; i++) {
    const compUrl = urls[i];
    const domain = extractDomain(compUrl);
    const label = `Competitor ${i + 1}: ${domain}`;
    onProgress?.(mkProgress(`Scanning ${domain}…`, compUrl, label));
    const result = await scanSingleSite(compUrl, 8, (stage) => {
      onProgress?.(mkProgress(stage, compUrl, label));
    });
    competitorResults.push(result);
    sitesCompleted++;
  }

  // Generate gap analysis
  onProgress?.(mkProgress("Generating gap analysis…", "", "Analysis complete"));
  const { gapItems, advantages, marketOpportunities, summary } = generateGapAnalysis(
    ownResult,
    competitorResults
  );

  return {
    id: `comp-${Date.now()}`,
    ownWebsiteUrl: ownUrl,
    competitorUrls: urls,
    status: "completed",
    startedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    ownResult,
    competitorResults,
    comparisonSummary: summary,
    gapItems,
    advantages,
    marketOpportunities,
  };
}

/** Get fix plan IDs that are competitor-backed gaps */
export function getCompetitorBackedFixIds(
  gapItems: CompetitorGapItem[]
): Set<string> {
  const ids = new Set<string>();
  for (const g of gapItems) {
    if (g.relatedFixPlanId) ids.add(g.relatedFixPlanId);
  }
  return ids;
}
