/**
 * Overall GEO Visibility Score
 * Weighted: Entity 30% + CITE Trust 25% + GEO Content 25% + CORE-EEAT 20%
 */

import type { BrandProfile, GEOAnalysis } from "@/types";
import { toGrade, clamp } from "./helpers";
import { computeEntityScore } from "./entityScore";
import { computeCITEScore } from "./citeScore";
import { computeGEOContentScore } from "./geoContentScore";
import { computeCoreEEATScore } from "./coreEEATScore";
import { computeEngineScores } from "../engines/engineScores";
import { buildActionPlan } from "../actionPlan";

export function generateAnalysis(profile: BrandProfile): GEOAnalysis {
  const { signals } = profile;

  const entity  = computeEntityScore(signals);
  const trust   = computeCITEScore(signals);
  const content = computeGEOContentScore(signals);
  const quality = computeCoreEEATScore(signals);

  // Weighted overall score
  const overallScore = clamp(
    entity.score  * 0.30 +
    trust.score   * 0.25 +
    content.score * 0.25 +
    quality.score * 0.20
  );

  // Aggregate all blockers, sorted by severity then estimatedLift
  const allBlockers = [
    ...entity.blockers,
    ...trust.blockers,
    ...content.blockers,
    ...quality.blockers,
  ].sort((a, b) => {
    const sev = { critical: 0, high: 1, medium: 2 };
    if (sev[a.severity] !== sev[b.severity]) return sev[a.severity] - sev[b.severity];
    return b.estimatedLift - a.estimatedLift;
  });

  const engines = computeEngineScores(signals, entity, trust, content, quality);
  const actionPlan = buildActionPlan([...entity.recommendations, ...trust.recommendations, ...content.recommendations, ...quality.recommendations], allBlockers);

  return {
    brandId: profile.id,
    generatedAt: new Date().toISOString(),
    overallScore,
    overallGrade: toGrade(overallScore),
    pillars: { entity, trust, content, quality },
    engines,
    topBlockers: allBlockers.slice(0, 6),
    actionPlan,
  };
}
