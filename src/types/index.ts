// ─────────────────────────────────────────────────────────────
// GEO Visibility Tool — Core Types
// Based on: geo-content-optimizer, entity-optimizer,
//           domain-authority-auditor, content-quality-auditor
// ─────────────────────────────────────────────────────────────

// ── Brand Profile ─────────────────────────────────────────────
export type Industry =
  | "technology"
  | "finance"
  | "healthcare"
  | "education"
  | "ecommerce"
  | "manufacturing"
  | "consulting"
  | "marketing"
  | "real-estate"
  | "hospitality"
  | "legal"
  | "nonprofit"
  | "media"
  | "staffing"
  | "other";

export type ContentFreshness =
  | "last-3-months"
  | "3-12-months"
  | "1-3-years"
  | "3-plus-years";

export type DomainAge = "new" | "young" | "established" | "mature";

/** Self-assessment signals filled in by the user — drives all 4 pillar scores */
export interface BrandSignals {
  // ── Entity signals (entity-optimizer — 47 signals, 4 tiers) ──
  hasOrganizationSchema: boolean;       // P1: Schema on homepage
  hasSameAsLinks: boolean;              // P1: sameAs to authoritative profiles
  hasConsistentBrandedId: boolean;      // P1: Consistent @id across pages
  hasAboutPage: boolean;                // P1: Entity-rich About page
  hasContactPage: boolean;              // P1: Verifiable contact info
  hasWikidata: boolean;                 // P1: Wikidata entry
  hasGoogleBusinessProfile: boolean;    // P1: GBP claimed & verified
  hasLinkedIn: boolean;                 // P1: LinkedIn company page
  hasCrunchbase: boolean;               // P1: CrunchBase profile
  hasBrandedSearch: boolean;            // P1: Branded search returns correct entity
  hasKnowledgePanel: boolean;           // P2: Google Knowledge Panel
  hasWikipedia: boolean;                // P2: Wikipedia article or notability path
  hasMediaMentions: boolean;            // P2: 3+ authoritative media mentions
  hasIndustryAwards: boolean;           // P2: Industry awards/recognitions
  hasAuthorCredentials: boolean;        // P2: Author pages with credentials
  hasOriginalResearch: boolean;         // P2: Original research cited by others
  hasChatGPTRecognition: boolean;       // P3: ChatGPT returns correct description
  hasPerplexityRecognition: boolean;    // P3: Perplexity returns correct description
  hasAIOverviewMention: boolean;        // P3: Google AI Overview mentions brand
  hasQuotableDefinition: boolean;       // P3: Clear 25-50 word definition on homepage
  allowsAICrawling: boolean;            // P3: Not blocking GPTBot/ClaudeBot
  hasConsistentEntityName: boolean;     // P3: Brand name identical across all platforms
  contentFreshMonths: boolean;          // P3: Key pages updated within 6 months

  // ── CITE signals (domain-authority-auditor — 40 items, 4 dimensions) ──
  hasSiteSSL: boolean;                  // C: SSL/HTTPS
  hasPrivacyPolicy: boolean;            // T: Privacy Policy
  hasTermsOfService: boolean;           // T: Terms of Service
  hasNapConsistency: boolean;           // I: NAP consistency (Name/Address/Phone)
  hasExternalBacklinks: boolean;        // E: Backlinks from authoritative domains
  hasSocialProfiles: boolean;           // I: Active social profiles linked from site
  domainAge: DomainAge;                 // C: Domain age
  hasTransparencyPage: boolean;         // T: No cloaking, clear editorial standards

  // ── GEO Content signals (geo-content-optimizer) ──
  hasDefinitionBlocks: boolean;         // Clear standalone definitions on key pages
  hasStatisticsWithSources: boolean;    // Specific stats with dates and sources
  hasQAFormat: boolean;                 // Q&A format sections / FAQ schema
  hasComparisonTables: boolean;         // Comparison tables for AI parsing
  hasStructuredHeadings: boolean;       // H2/H3 with clear logical hierarchy
  contentFreshness: ContentFreshness;   // When main content was last updated
  hasSchemaMarkupFAQ: boolean;          // FAQ or HowTo schema markup

  // ── CORE-EEAT signals (content-quality-auditor — 80 items, 8 dims) ──
  hasExpertAuthors: boolean;            // Expertise: named expert authors
  hasExperienceSignals: boolean;        // Experience: first-hand experience shown
  hasThirdPartyValidation: boolean;     // Authority: cited/referenced by others
  hasFactChecking: boolean;             // Trust: fact-checking or corrections policy
  hasContentDepth: boolean;             // Contextual Clarity: 10+ pages on target topics
  hasExternalCitations: boolean;        // Evidence: cites external authoritative sources
}

export interface BrandProfile {
  id: string;
  companyName: string;
  website: string;
  industry: Industry;
  country: string;
  targetAudience: string;
  targetQueries: string[];
  signals: BrandSignals;
  createdAt: string;
  updatedAt: string;
}

// ── Scoring ───────────────────────────────────────────────────
export interface PillarScore {
  score: number;          // 0-100
  label: string;
  description: string;
  grade: ScoreGrade;
  dimensions: DimensionScore[];
  blockers: Blocker[];
  recommendations: Recommendation[];
}

export type ScoreGrade = "A" | "B" | "C" | "D" | "F";

export interface DimensionScore {
  id: string;
  name: string;
  score: number;         // 0-100
  maxScore: number;
  description: string;
  items: SignalItem[];
}

export interface SignalItem {
  id: string;
  label: string;
  status: "pass" | "gap" | "fail" | "unknown";
  priority: "critical" | "high" | "medium" | "low";
  description: string;
  fix?: string;
}

export interface Blocker {
  id: string;
  title: string;
  severity: "critical" | "high" | "medium";
  pillar: PillarKey;
  description: string;
  fix: string;
  estimatedLift: number;   // expected score lift if fixed (0-20)
  effort: "quick-win" | "medium" | "high";
  timeframe: string;
}

export interface Recommendation {
  id: string;
  title: string;
  description: string;
  pillar: PillarKey;
  priority: "high" | "medium" | "low";
  effort: "quick-win" | "medium" | "high";
  timeframe: string;
  impact: string;
}

export type PillarKey = "entity" | "trust" | "content" | "quality";

// ── Overall GEO Analysis ─────────────────────────────────────
export interface GEOAnalysis {
  brandId: string;
  generatedAt: string;
  overallScore: number;     // Weighted: entity 30% + trust 25% + content 25% + quality 20%
  overallGrade: ScoreGrade;
  pillars: {
    entity: PillarScore;    // entity-optimizer
    trust: PillarScore;     // domain-authority-auditor (CITE)
    content: PillarScore;   // geo-content-optimizer
    quality: PillarScore;   // content-quality-auditor (CORE-EEAT)
  };
  engines: AIEngineScore[];
  topBlockers: Blocker[];
  actionPlan: ActionPlan;
}

// ── AI Engine Scores ─────────────────────────────────────────
export type EngineId =
  | "chatgpt"
  | "gemini"
  | "perplexity"
  | "copilot"
  | "google-ai";

export interface AIEngineScore {
  id: EngineId;
  name: string;
  company: string;
  score: number;            // 0-100
  grade: ScoreGrade;
  citationLikelihood: "high" | "medium" | "low";
  topFactors: EngineFactorScore[];
  primaryBlocker: string;
  recommendation: string;
  color: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  emoji: string;
}

export interface EngineFactorScore {
  factor: string;
  weight: "very high" | "high" | "medium" | "low";
  score: number;            // 0-100
  status: "strong" | "moderate" | "weak";
}

// ── Action Plan ───────────────────────────────────────────────
export interface ActionPlan {
  week1_2: ActionItem[];
  month1: ActionItem[];
  month2_3: ActionItem[];
  ongoing: ActionItem[];
}

export interface ActionItem {
  id: string;
  title: string;
  description: string;
  pillar: PillarKey;
  effort: "quick-win" | "medium" | "high";
  estimatedLift: number;
  skills: string[];         // Which skill powers this fix
}

// ── Storage ───────────────────────────────────────────────────
export interface AppState {
  profile: BrandProfile | null;
  analysis: GEOAnalysis | null;
  demoMode: boolean;
}

// ── Fix Plan ──────────────────────────────────────────────────
export type FixCategory =
  | "Entity"
  | "Content"
  | "Trust"
  | "Schema"
  | "Reputation"
  | "Engine";

export type FixStatus = "not-started" | "in-progress" | "done" | "skipped";

export type FixImpact = "high" | "medium" | "low";

export type FixEffort = "easy" | "moderate" | "hard";

export type FixGroup =
  | "quick-win"
  | "strategic"
  | "technical"
  | "trust-building"
  | "content"
  | "entity";

export type FixPhase = 30 | 60 | 90 | "ongoing";

export interface FixItem {
  id: string;
  title: string;
  category: FixCategory;
  priority: "critical" | "high" | "medium" | "low";
  impact: FixImpact;
  effort: FixEffort;
  group: FixGroup;
  phase: FixPhase;
  whyMatters: string;
  targetPage: string;
  recommendedPageTarget: string;   // Human-friendly page name e.g. "About Us — 'Who We Are' section"
  steps: string[];
  copyPaste: string;
  expectedResult: string;
  automationNote: string;
}

export interface EngineFix {
  engineId: EngineId;
  engineName: string;
  engineEmoji: string;
  needs: string;
  weakness: string;
  fix: string;
  exampleContent: string;
  priority: "critical" | "high" | "medium" | "low";
}

export interface CopyBlock {
  id: string;
  title: string;
  description: string;
  content: string;
  type: "text" | "json" | "html";
  copyQualityWarning?: string;   // Amber warning shown when placeholders still need real data
}

export interface FixPlanResult {
  fixes: FixItem[];
  engineFixes: EngineFix[];
  copyBlocks: CopyBlock[];
  roadmap: {
    day30: FixItem[];
    day60: FixItem[];
    day90: FixItem[];
    ongoing: FixItem[];
  };
  summary: {
    total: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
    estimatedEffort: string;
    expectedLift: string;
  };
}

// ── Evidence Scan ─────────────────────────────────────────────
export type EvidenceScanStatus = "idle" | "running" | "completed" | "failed";

export type EvidenceSignalCategory =
  | "entity" | "schema" | "content" | "trust" | "technical";

export type EvidenceSignalStatus =
  | "found" | "missing" | "weak" | "needs_review" | "unable_to_check";

export type PageType =
  | "homepage" | "about" | "service" | "awards" | "blog"
  | "contact" | "faq" | "case-study" | "legal" | "unknown";

export type EvidenceSignalConfidence = "high" | "medium" | "low";

export type EvidenceDetectionMethod =
  | "schema" | "exact_text" | "keyword_pattern" | "link_pattern" | "metadata" | "inferred";

export interface EvidenceSignal {
  id: string;
  category: EvidenceSignalCategory;
  signalName: string;
  status: EvidenceSignalStatus;
  evidence: string;
  evidenceSnippet?: string;         // short verbatim excerpt from the page
  pageUrl: string;
  priority: "critical" | "high" | "medium" | "low";
  confidence?: EvidenceSignalConfidence;
  detectionMethod?: EvidenceDetectionMethod;
  recommendedFix: string;
  geoImpact?: string;               // why this matters for AI engine citation
  bestPageToFix?: string;           // which page to target for the fix
  suggestedSection?: string;        // heading/section to add or edit
  suggestedContent?: string;        // brief content/code snippet to add
  schemaRecommended?: string;       // e.g. "Organization.sameAs"
  validationMethod?: string;        // how to verify the fix worked
  effortLevel?: "quick-win" | "medium" | "high";
  relatedFixPlanId?: string;        // links to a FixItem.id in the fix plan
}

export interface EvidencePageResult {
  url: string;
  pageType?: PageType;
  title: string;
  metaDescription: string;
  statusCode: number;
  wordCount: number;
  h1: string;
  headings: string[];
  detectedSchemas: string[];
  internalLinksFound: number;
  evidenceSignals: EvidenceSignal[];
  missingSignals: EvidenceSignal[];
  recommendations: string[];
  error?: string;              // set when the page could not be fetched/parsed
}

export interface EvidenceScan {
  id: string;
  websiteUrl: string;
  status: EvidenceScanStatus;
  startedAt: string;
  completedAt?: string;
  pagesScanned: EvidencePageResult[];
  signalsFound: EvidenceSignal[];
  signalsMissing: EvidenceSignal[];
  overallEvidenceScore: number;  // 0–100
}

// ── Competitor Comparison ─────────────────────────────────────
export type CompetitorScanStatus = "idle" | "running" | "completed" | "failed";

export interface CompetitorCategoryScore {
  category: EvidenceSignalCategory;
  score: number;        // 0–100
  found: number;
  total: number;
}

export interface CompetitorSiteResult {
  url: string;
  domain: string;
  evidenceScore: number;        // 0–100
  categoryScores: CompetitorCategoryScore[];
  pagesScanned: number;         // total attempted
  pagesFetched: number;         // successfully loaded
  signalsFound: EvidenceSignal[];
  signalsMissing: EvidenceSignal[];
  strongestSignals: EvidenceSignal[];   // top 3 found by priority
  weakestSignals: EvidenceSignal[];     // top 3 missing by priority
  error?: string;
}

export interface CompetitorGapItem {
  id: string;
  category: EvidenceSignalCategory;
  signalName: string;
  ourStatus: EvidenceSignalStatus;
  competitorsBestStatus: EvidenceSignalStatus;
  competitorsWithSignal: string[];      // domains that have it
  competitorsWithoutSignal: string[];   // domains that don't
  gapSeverity: "critical" | "high" | "medium" | "low";
  whyItMatters: string;
  recommendedFix: string;
  bestPageToFix?: string;
  effortLevel?: "quick-win" | "medium" | "high";
  priority: number;                     // computed sort weight
  relatedFixPlanId?: string;            // links to FixItem.id
}

export interface CompetitorComparisonSummary {
  ourScore: number;
  competitorAvgScore: number;
  bestCompetitorScore: number;
  bestCompetitorDomain: string;
  totalGaps: number;
  criticalGaps: number;
  highGaps: number;
  ourAdvantages: number;
  marketOpportunities: number;
  topGapSignals: string[];
}

export interface CompetitorScan {
  id: string;
  ownWebsiteUrl: string;
  competitorUrls: string[];
  status: CompetitorScanStatus;
  startedAt: string;
  completedAt?: string;
  ownResult?: CompetitorSiteResult;
  competitorResults: CompetitorSiteResult[];
  comparisonSummary?: CompetitorComparisonSummary;
  gapItems: CompetitorGapItem[];            // competitor has it, we don't
  advantages: CompetitorGapItem[];          // we have it, competitor doesn't
  marketOpportunities: CompetitorGapItem[]; // nobody has it — first-mover chance
}

// ── AI Prompt Tests ────────────────────────────────────────────
export type AITestSentiment = "positive" | "neutral" | "negative" | "absent";

export type AITestVisibilityStatus =
  | "visible"             // brand mentioned with positive sentiment
  | "not_visible"         // brand not mentioned, no competitor either
  | "competitor_visible"  // competitors mentioned but brand absent
  | "cited"               // brand website directly cited/linked
  | "weak";               // brand mentioned with neutral or negative framing

export type PromptType =
  | "commercial"
  | "informational"
  | "comparison"
  | "local"
  | "brand"
  | "service";

export type CitationQuality = "official_site" | "directory" | "article" | "unknown";

export interface CompetitorMention {
  name: string;                        // primary competitor name
  aliases: string[];                   // alternate names/domains (parsed from | separator)
  mentioned: boolean;
  mentionCount: number;                // total occurrences in answer
  firstMentionPosition: number | null; // 1-based sentence number, null if not found
  appearsBeforeBrand: boolean;         // true if competitor appears before brand in text
  mentionOrder: number | null;         // 1 = first competitor mentioned in text order
}

export interface CitedUrl {
  url: string;
  domain: string;
  isOurDomain: boolean;
  isCompetitorDomain: boolean;
  competitorName?: string;
  citationQuality: CitationQuality;
}

export interface AITest {
  id: string;
  query: string;
  engine: EngineId;
  testDate: string;                    // ISO string — when the test was logged
  aiAnswerText: string;
  brandName: string;                   // stored per-test for standalone reference
  websiteDomain: string;
  brandMentioned: boolean;
  brandMentionPosition: number | null; // 1-based sentence number, null if not found
  competitorsInput: string[];          // names user asked us to check (may include aliases via |)
  competitorsMentioned: string[];      // which ones actually appeared in the answer
  citedSources: string[];              // URLs detected in the AI answer
  websiteCited: boolean;
  sentiment: AITestSentiment;
  visibilityStatus: AITestVisibilityStatus;
  recommendation: string;
  relatedFixIds: string[];             // FixCategory values for badge matching in fix plan
  notes?: string;
  // V4.1 optional fields — all optional for backward compatibility
  answerDate?: string;                 // date AI answer was retrieved (user-provided)
  userLocation?: string;               // location context when test was run
  modelUsed?: string;                  // specific model (e.g. "GPT-4o", "Gemini 1.5 Pro")
  searchModeUsed?: string;             // e.g. "Web search on", "Default mode"
  promptType?: PromptType;             // auto-detected or manually set
  screenshotNote?: string;             // note about screenshot evidence
  manualSourceNote?: string;           // any manual observation
  brandAliases?: string[];             // other names the brand goes by
  brandMentionCount?: number;          // total occurrences across all brand aliases in answer
  brandInTopThree?: boolean;           // appeared in first 3 sentences
  competitorDetails?: CompetitorMention[];
  citedUrls?: CitedUrl[];              // enriched URL list with quality classification
  visibilityScore?: number;            // 0-100 computed score
}

// ── Report Settings ───────────────────────────────────────────
export interface ReportSettings {
  preparedBy: string;
  agencyName: string;
  reportNote: string;
  includeDisclaimer: boolean;
  includeDemoWarning: boolean;
}
