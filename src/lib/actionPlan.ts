import type { ActionPlan, ActionItem, Recommendation, Blocker, PillarKey } from "@/types";

const PILLAR_SKILLS: Record<string, string[]> = {
  entity: ["entity-optimizer"],
  trust: ["domain-authority-auditor"],
  content: ["geo-content-optimizer"],
  quality: ["content-quality-auditor"],
};

export function buildActionPlan(
  recommendations: Recommendation[],
  blockers: Blocker[]
): ActionPlan {
  // Convert blockers to action items
  const blockerItems: ActionItem[] = blockers.map((b) => ({
    id: `act-${b.id}`,
    title: b.fix.split(".")[0] + ".",
    description: b.description,
    pillar: b.pillar,
    effort: b.effort,
    estimatedLift: b.estimatedLift,
    skills: PILLAR_SKILLS[b.pillar] ?? [],
  }));

  const recItems: ActionItem[] = recommendations.map((r) => ({
    id: `act-${r.id}`,
    title: r.title,
    description: r.description,
    pillar: r.pillar,
    effort: r.effort,
    estimatedLift: 5,
    skills: PILLAR_SKILLS[r.pillar] ?? [],
  }));

  const all = [...blockerItems, ...recItems];

  const quickWins = all.filter((a) => a.effort === "quick-win");
  const medium = all.filter((a) => a.effort === "medium");
  const high = all.filter((a) => a.effort === "high");

  // Week 1-2: Quick wins
  const week1_2: ActionItem[] = [
    ...quickWins,
    // Add always-present foundation actions
    {
      id: "act-always-01",
      title: "Add Organization schema to homepage",
      description: "Deploy JSON-LD Organization schema with name, url, logo, description, and sameAs links.",
      pillar: "entity" as PillarKey,
      effort: "quick-win" as const,
      estimatedLift: 8,
      skills: ["entity-optimizer"],
    },
    {
      id: "act-always-02",
      title: "Write a quotable brand definition",
      description: "Craft a 25-50 word self-contained definition for your homepage: '[Brand] is [category] that [function], [differentiator].'",
      pillar: "content" as PillarKey,
      effort: "quick-win" as const,
      estimatedLift: 7,
      skills: ["geo-content-optimizer"],
    },
  ].filter((item, idx, arr) => arr.findIndex((a) => a.id === item.id) === idx).slice(0, 5);

  // Month 1: Medium effort
  const month1: ActionItem[] = [
    ...medium,
    {
      id: "act-month1-01",
      title: "Create Wikidata entry for your brand",
      description: "Add a Wikidata item with label, description, founding date, key people, and sameAs links. This is the #1 AI entity signal.",
      pillar: "entity" as PillarKey,
      effort: "medium" as const,
      estimatedLift: 12,
      skills: ["entity-optimizer"],
    },
    {
      id: "act-month1-02",
      title: "Add Q&A content sections to key pages",
      description: "Use your target queries as H2/H3 headings. Answer each in 40-60 words. Add FAQPage schema.",
      pillar: "content" as PillarKey,
      effort: "medium" as const,
      estimatedLift: 8,
      skills: ["geo-content-optimizer", "content-quality-auditor"],
    },
    {
      id: "act-month1-03",
      title: "Publish sourced statistics throughout content",
      description: "Add 5+ statistics per key page: 'According to [Source], [stat] as of [year].' Target Perplexity and AI Overviews.",
      pillar: "content" as PillarKey,
      effort: "medium" as const,
      estimatedLift: 8,
      skills: ["geo-content-optimizer"],
    },
  ].filter((item, idx, arr) => arr.findIndex((a) => a.id === item.id) === idx).slice(0, 5);

  // Month 2-3: High effort
  const month2_3: ActionItem[] = [
    ...high,
    {
      id: "act-m23-01",
      title: "Earn 3+ authoritative media mentions",
      description: "Pitch to industry publications, submit press releases, or provide expert quotes to journalists.",
      pillar: "entity" as PillarKey,
      effort: "high" as const,
      estimatedLift: 15,
      skills: ["entity-optimizer", "domain-authority-auditor"],
    },
    {
      id: "act-m23-02",
      title: "Publish original research or industry data",
      description: "Conduct a survey, benchmark report, or analysis. Promote for external citations — highest-leverage GEO content.",
      pillar: "content" as PillarKey,
      effort: "high" as const,
      estimatedLift: 12,
      skills: ["geo-content-optimizer", "content-quality-auditor"],
    },
  ].filter((item, idx, arr) => arr.findIndex((a) => a.id === item.id) === idx).slice(0, 5);

  // Ongoing
  const ongoing: ActionItem[] = [
    {
      id: "act-ongoing-01",
      title: "Quarterly AI recognition testing",
      description: "Test ChatGPT, Perplexity, Gemini, and Copilot quarterly with brand and product queries. Track changes.",
      pillar: "entity" as PillarKey,
      effort: "medium" as const,
      estimatedLift: 0,
      skills: ["entity-optimizer", "geo-content-optimizer"],
    },
    {
      id: "act-ongoing-02",
      title: "Content freshness updates",
      description: "Update key pages every 6 months with current statistics, new developments, and fresh examples.",
      pillar: "content" as PillarKey,
      effort: "medium" as const,
      estimatedLift: 5,
      skills: ["geo-content-optimizer", "content-quality-auditor"],
    },
    {
      id: "act-ongoing-03",
      title: "Monitor CITE domain trust signals",
      description: "Check backlink profile, NAP consistency, and media mentions quarterly. Run domain-authority-auditor.",
      pillar: "trust" as PillarKey,
      effort: "medium" as const,
      estimatedLift: 3,
      skills: ["domain-authority-auditor", "backlink-analyzer"],
    },
    {
      id: "act-ongoing-04",
      title: "Build entity signal consistency",
      description: "Ensure brand name, description, and sameAs links remain consistent across all platforms as you grow.",
      pillar: "entity" as PillarKey,
      effort: "quick-win" as const,
      estimatedLift: 2,
      skills: ["entity-optimizer"],
    },
  ];

  return { week1_2, month1, month2_3, ongoing };
}
