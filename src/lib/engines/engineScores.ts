/**
 * AI Engine Score Calculator
 * Based on: geo-content-optimizer/references/ai-citation-patterns.md
 *
 * Engine weights (from skills reference):
 * Factor         | Google AI | ChatGPT | Perplexity | Copilot | Gemini
 * Freshness bias | High      | Medium  | Very high  | High    | Medium
 * Authority      | Very high | High    | High       | High    | High
 * Structure      | High      | Medium  | Very high  | High    | High
 * Quotable       | High      | Medium  | Very high  | Medium  | High
 * Domain trust   | Very high | High    | Medium     | High    | High
 * Factual density| High      | High    | Very high  | High    | High
 */

import type {
  BrandSignals,
  PillarScore,
  AIEngineScore,
  EngineFactorScore,
  EngineId,
} from "@/types";
import { toGrade, clamp } from "../scoring/helpers";

type WeightLevel = "very high" | "high" | "medium" | "low";

interface EngineWeights {
  freshness: WeightLevel;
  authority: WeightLevel;
  structure: WeightLevel;
  quotable: WeightLevel;
  domainTrust: WeightLevel;
  factualDensity: WeightLevel;
}

const WEIGHT_MULTIPLIER: Record<WeightLevel, number> = {
  "very high": 1.4,
  "high": 1.0,
  "medium": 0.7,
  "low": 0.4,
};

const ENGINE_WEIGHTS: Record<EngineId, EngineWeights> = {
  "google-ai": {
    freshness: "high", authority: "very high", structure: "high",
    quotable: "high", domainTrust: "very high", factualDensity: "high",
  },
  chatgpt: {
    freshness: "medium", authority: "high", structure: "medium",
    quotable: "medium", domainTrust: "high", factualDensity: "high",
  },
  perplexity: {
    freshness: "very high", authority: "high", structure: "very high",
    quotable: "very high", domainTrust: "medium", factualDensity: "very high",
  },
  copilot: {
    freshness: "high", authority: "high", structure: "high",
    quotable: "medium", domainTrust: "high", factualDensity: "high",
  },
  gemini: {
    freshness: "medium", authority: "high", structure: "high",
    quotable: "high", domainTrust: "high", factualDensity: "high",
  },
};

const ENGINE_META: Record<EngineId, {
  name: string; company: string; emoji: string;
  color: string; bgClass: string; borderClass: string; textClass: string;
  primaryBlockerKey: keyof EngineWeights;
  recommendation: (signals: BrandSignals) => string;
}> = {
  "google-ai": {
    name: "Google AI Mode", company: "Google", emoji: "🔴",
    color: "#ea4335", bgClass: "bg-rose-500/10", borderClass: "border-rose-500/30", textClass: "text-rose-400",
    primaryBlockerKey: "domainTrust",
    recommendation: (s) => s.hasOrganizationSchema
      ? "Improve CITE domain trust score and add FAQ schema to target queries."
      : "Add Organization schema + FAQ schema. Google AI Mode is authority + structure driven.",
  },
  chatgpt: {
    name: "ChatGPT", company: "OpenAI", emoji: "🟢",
    color: "#10a37f", bgClass: "bg-emerald-500/10", borderClass: "border-emerald-500/30", textClass: "text-emerald-400",
    primaryBlockerKey: "authority",
    recommendation: (s) => s.hasWikidata
      ? "Strengthen factual density with sourced statistics. ChatGPT weights factual content highly."
      : "Create Wikidata entry + earn media mentions. ChatGPT relies heavily on Wikidata for entity resolution.",
  },
  perplexity: {
    name: "Perplexity", company: "Perplexity AI", emoji: "🟣",
    color: "#6366f1", bgClass: "bg-indigo-500/10", borderClass: "border-indigo-500/30", textClass: "text-indigo-400",
    primaryBlockerKey: "freshness",
    recommendation: (s) => s.contentFreshness === "last-3-months"
      ? "Add more sourced statistics and structured Q&A. Perplexity is structure + factual density driven."
      : "Update content immediately. Perplexity weights freshness more than any other engine.",
  },
  copilot: {
    name: "Copilot", company: "Microsoft", emoji: "🔷",
    color: "#0078d4", bgClass: "bg-sky-500/10", borderClass: "border-sky-500/30", textClass: "text-sky-400",
    primaryBlockerKey: "authority",
    recommendation: (s) => s.hasExternalBacklinks
      ? "Improve content structure with clear headings and Q&A format."
      : "Build authoritative backlinks. Copilot (Bing-powered) weights domain authority strongly.",
  },
  gemini: {
    name: "Gemini", company: "Google", emoji: "🔵",
    color: "#4285f4", bgClass: "bg-blue-500/10", borderClass: "border-blue-500/30", textClass: "text-blue-400",
    primaryBlockerKey: "quotable",
    recommendation: (s) => s.hasQuotableDefinition
      ? "Strengthen Google entity signals (schema, Wikidata) for better Gemini recognition."
      : "Add quotable definitions and improve entity signals. Gemini resolves brands via Google's Knowledge Graph.",
  },
};

function freshnessSignalScore(signals: BrandSignals): number {
  const map: Record<BrandSignals["contentFreshness"], number> = {
    "last-3-months": 95,
    "3-12-months": 70,
    "1-3-years": 35,
    "3-plus-years": 10,
  };
  return map[signals.contentFreshness] ?? 35;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function computeRawFactors(signals: BrandSignals, entityScore: PillarScore, trustScore: PillarScore, contentScore: PillarScore, qualityScore: PillarScore) {
  void contentScore; void qualityScore; // reserved for future engine-specific quality weighting
  return {
    freshness: freshnessSignalScore(signals),
    authority: clamp((entityScore.score * 0.5 + trustScore.score * 0.5)),
    structure: clamp(
      (signals.hasStructuredHeadings ? 30 : 0) +
      (signals.hasQAFormat ? 30 : 0) +
      (signals.hasComparisonTables ? 20 : 0) +
      (signals.hasDefinitionBlocks ? 20 : 0)
    ),
    quotable: clamp(
      (signals.hasQuotableDefinition ? 40 : 0) +
      (signals.hasDefinitionBlocks ? 30 : 0) +
      (signals.hasStatisticsWithSources ? 30 : 0)
    ),
    domainTrust: trustScore.score,
    factualDensity: clamp(
      (signals.hasStatisticsWithSources ? 40 : 0) +
      (signals.hasExternalCitations ? 35 : 0) +
      (signals.hasOriginalResearch ? 25 : 0)
    ),
  };
}

export function computeEngineScores(
  signals: BrandSignals,
  entity: PillarScore,
  trust: PillarScore,
  content: PillarScore,
  quality: PillarScore
): AIEngineScore[] {
  const rawFactors = computeRawFactors(signals, entity, trust, content, quality);

  return (Object.keys(ENGINE_WEIGHTS) as EngineId[]).map((id) => {
    const weights = ENGINE_WEIGHTS[id];
    const meta = ENGINE_META[id];

    // Weighted score calculation
    let total = 0;
    let totalWeight = 0;

    const factors: Array<{ key: keyof typeof rawFactors; label: string }> = [
      { key: "freshness", label: "Freshness Bias" },
      { key: "authority", label: "Authority Weight" },
      { key: "structure", label: "Structure Importance" },
      { key: "quotable", label: "Quotable Content" },
      { key: "domainTrust", label: "Domain Trust" },
      { key: "factualDensity", label: "Factual Density" },
    ];

    const topFactors: EngineFactorScore[] = factors.map(({ key, label }) => {
      const w = WEIGHT_MULTIPLIER[weights[key as keyof EngineWeights]];
      const rawScore = rawFactors[key];
      total += rawScore * w;
      totalWeight += w;
      return {
        factor: label,
        weight: weights[key as keyof EngineWeights],
        score: rawScore,
        status: rawScore >= 70 ? "strong" : rawScore >= 40 ? "moderate" : "weak",
      };
    });

    const rawEngineScore = totalWeight > 0 ? total / totalWeight : 0;
    const score = clamp(rawEngineScore);

    const weakestFactor = topFactors
      .filter(f => weights[f.factor.toLowerCase().replace(/ /g, "") as keyof EngineWeights] !== undefined)
      .sort((a, b) => {
        const wa = WEIGHT_MULTIPLIER[weights[a.factor.toLowerCase().replace(/ .*/,'').toLowerCase() as keyof EngineWeights] ?? "medium"];
        const wb = WEIGHT_MULTIPLIER[weights[b.factor.toLowerCase().replace(/ .*/,'').toLowerCase() as keyof EngineWeights] ?? "medium"];
        return (wb * (100 - b.score)) - (wa * (100 - a.score));
      })[0];

    const primaryBlocker = weakestFactor
      ? `${weakestFactor.factor} score is ${weakestFactor.status} (${weakestFactor.score}/100) — ${weights[meta.primaryBlockerKey as keyof EngineWeights]} weight for ${meta.name}`
      : "Improve overall GEO signals";

    const citationLikelihood: AIEngineScore["citationLikelihood"] =
      score >= 70 ? "high" : score >= 45 ? "medium" : "low";

    return {
      id,
      name: meta.name,
      company: meta.company,
      score,
      grade: toGrade(score),
      citationLikelihood,
      topFactors,
      primaryBlocker,
      recommendation: meta.recommendation(signals),
      color: meta.color,
      bgClass: meta.bgClass,
      borderClass: meta.borderClass,
      textClass: meta.textClass,
      emoji: meta.emoji,
    };
  });
}
