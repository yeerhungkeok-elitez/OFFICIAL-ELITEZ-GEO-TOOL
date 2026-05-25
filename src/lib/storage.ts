import type { BrandProfile, GEOAnalysis, AppState, FixStatus, EvidenceScan, CompetitorScan, AITest, ReportSettings } from "@/types";

const KEYS = {
  PROFILE: "geo_tool_profile",
  ANALYSIS: "geo_tool_analysis",
  DEMO_MODE: "geo_tool_demo",
  FIX_STATUSES: "geo_tool_fix_statuses",
  EVIDENCE_SCANS: "geo_tool_evidence_scans",
  COMPETITOR_SCANS: "geo_tool_competitor_scans",
  AI_TESTS: "geo_tool_ai_tests",
  REPORT_SETTINGS: "geo_tool_report_settings",
} as const;

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

// ── Profile ───────────────────────────────────────────────────
export function saveProfile(profile: BrandProfile): void {
  safe(() => {
    localStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
  }, undefined);
}

export function loadProfile(): BrandProfile | null {
  return safe(() => {
    const raw = localStorage.getItem(KEYS.PROFILE);
    return raw ? (JSON.parse(raw) as BrandProfile) : null;
  }, null);
}

export function clearProfile(): void {
  safe(() => localStorage.removeItem(KEYS.PROFILE), undefined);
}

// ── Analysis ──────────────────────────────────────────────────
export function saveAnalysis(analysis: GEOAnalysis): void {
  safe(() => {
    localStorage.setItem(KEYS.ANALYSIS, JSON.stringify(analysis));
  }, undefined);
}

export function loadAnalysis(): GEOAnalysis | null {
  return safe(() => {
    const raw = localStorage.getItem(KEYS.ANALYSIS);
    return raw ? (JSON.parse(raw) as GEOAnalysis) : null;
  }, null);
}

export function clearAnalysis(): void {
  safe(() => localStorage.removeItem(KEYS.ANALYSIS), undefined);
}

// ── App State ─────────────────────────────────────────────────
export function loadAppState(): AppState {
  return {
    profile: loadProfile(),
    analysis: loadAnalysis(),
    demoMode: safe(
      () => localStorage.getItem(KEYS.DEMO_MODE) === "true",
      false
    ),
  };
}

export function saveDemoMode(val: boolean): void {
  safe(() => localStorage.setItem(KEYS.DEMO_MODE, String(val)), undefined);
}

export function clearAllData(): void {
  safe(() => {
    localStorage.removeItem(KEYS.PROFILE);
    localStorage.removeItem(KEYS.ANALYSIS);
    localStorage.removeItem(KEYS.DEMO_MODE);
    localStorage.removeItem(KEYS.FIX_STATUSES);
    localStorage.removeItem(KEYS.EVIDENCE_SCANS);
    localStorage.removeItem(KEYS.COMPETITOR_SCANS);
    localStorage.removeItem(KEYS.AI_TESTS);
    localStorage.removeItem(KEYS.REPORT_SETTINGS);
  }, undefined);
}

// ── Fix Statuses ──────────────────────────────────────────────
export function loadFixStatuses(): Record<string, FixStatus> {
  return safe(() => {
    const raw = localStorage.getItem(KEYS.FIX_STATUSES);
    return raw ? (JSON.parse(raw) as Record<string, FixStatus>) : {};
  }, {} as Record<string, FixStatus>);
}

export function saveFixStatuses(statuses: Record<string, FixStatus>): void {
  safe(() => {
    localStorage.setItem(KEYS.FIX_STATUSES, JSON.stringify(statuses));
  }, undefined);
}

export function clearFixStatuses(): void {
  safe(() => localStorage.removeItem(KEYS.FIX_STATUSES), undefined);
}

// ── Evidence Scans ────────────────────────────────────────────
const MAX_STORED_SCANS = 5;

export function loadEvidenceScans(): EvidenceScan[] {
  return safe(() => {
    const raw = localStorage.getItem(KEYS.EVIDENCE_SCANS);
    return raw ? (JSON.parse(raw) as EvidenceScan[]) : [];
  }, [] as EvidenceScan[]);
}

export function saveEvidenceScans(scans: EvidenceScan[]): void {
  safe(() => {
    localStorage.setItem(KEYS.EVIDENCE_SCANS, JSON.stringify(scans));
  }, undefined);
}

/** Append a scan, keeping at most MAX_STORED_SCANS entries (oldest first). */
export function saveEvidenceScan(scan: EvidenceScan): void {
  safe(() => {
    const existing = loadEvidenceScans();
    const updated = [...existing, scan].slice(-MAX_STORED_SCANS);
    saveEvidenceScans(updated);
  }, undefined);
}

export function loadLatestEvidenceScan(): EvidenceScan | null {
  const scans = loadEvidenceScans();
  return scans.length > 0 ? scans[scans.length - 1] : null;
}

export function clearEvidenceScans(): void {
  safe(() => localStorage.removeItem(KEYS.EVIDENCE_SCANS), undefined);
}

// ── Competitor Scans ──────────────────────────────────────────
const MAX_COMPETITOR_SCANS = 3;

export function loadCompetitorScans(): CompetitorScan[] {
  return safe(() => {
    const raw = localStorage.getItem(KEYS.COMPETITOR_SCANS);
    return raw ? (JSON.parse(raw) as CompetitorScan[]) : [];
  }, [] as CompetitorScan[]);
}

export function saveCompetitorScan(scan: CompetitorScan): void {
  safe(() => {
    const existing = loadCompetitorScans();
    const updated = [...existing, scan].slice(-MAX_COMPETITOR_SCANS);
    localStorage.setItem(KEYS.COMPETITOR_SCANS, JSON.stringify(updated));
  }, undefined);
}

export function loadLatestCompetitorScan(): CompetitorScan | null {
  const scans = loadCompetitorScans();
  return scans.length > 0 ? scans[scans.length - 1] : null;
}

export function clearCompetitorScans(): void {
  safe(() => localStorage.removeItem(KEYS.COMPETITOR_SCANS), undefined);
}

// ── AI Tests ──────────────────────────────────────────────────
const MAX_AI_TESTS = 50;

export function loadAITests(): AITest[] {
  return safe(() => {
    const raw = localStorage.getItem(KEYS.AI_TESTS);
    return raw ? (JSON.parse(raw) as AITest[]) : [];
  }, [] as AITest[]);
}

export function saveAITest(test: AITest): void {
  safe(() => {
    const existing = loadAITests();
    const updated = [...existing, test].slice(-MAX_AI_TESTS);
    localStorage.setItem(KEYS.AI_TESTS, JSON.stringify(updated));
  }, undefined);
}

export function deleteAITest(id: string): void {
  safe(() => {
    const existing = loadAITests();
    const updated = existing.filter((t) => t.id !== id);
    localStorage.setItem(KEYS.AI_TESTS, JSON.stringify(updated));
  }, undefined);
}

export function clearAITests(): void {
  safe(() => localStorage.removeItem(KEYS.AI_TESTS), undefined);
}

export function loadLatestAITest(): AITest | null {
  const tests = loadAITests();
  return tests.length > 0 ? tests[tests.length - 1] : null;
}

// ── Report Settings ───────────────────────────────────────────
const DEFAULT_REPORT_SETTINGS: ReportSettings = {
  preparedBy: "",
  agencyName: "",
  reportNote: "",
  includeDisclaimer: true,
  includeDemoWarning: true,
};

export function loadReportSettings(): ReportSettings {
  return safe(() => {
    const raw = localStorage.getItem(KEYS.REPORT_SETTINGS);
    if (!raw) return { ...DEFAULT_REPORT_SETTINGS };
    return { ...DEFAULT_REPORT_SETTINGS, ...(JSON.parse(raw) as Partial<ReportSettings>) };
  }, { ...DEFAULT_REPORT_SETTINGS });
}

export function saveReportSettings(settings: ReportSettings): void {
  safe(() => localStorage.setItem(KEYS.REPORT_SETTINGS, JSON.stringify(settings)), undefined);
}

// ── Helpers ───────────────────────────────────────────────────
export function isStorageAvailable(): boolean {
  return safe(() => {
    localStorage.setItem("_test", "1");
    localStorage.removeItem("_test");
    return true;
  }, false);
}
