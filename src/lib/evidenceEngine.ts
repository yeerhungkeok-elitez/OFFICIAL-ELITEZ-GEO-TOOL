/**
 * GEO Visibility Tool — Evidence Engine v2
 * Analyses raw HTML from crawled pages to detect GEO readiness signals.
 * Uses regex-based parsing only — no external HTML libraries.
 *
 * v2 improvements:
 *  - Page type classification (homepage / about / service / etc.)
 *  - Confidence levels (high / medium / low) per signal
 *  - Detection method metadata (schema / exact_text / keyword_pattern / …)
 *  - Evidence snippets (verbatim excerpt from the page)
 *  - Tightened multi-clue detection to avoid false positives
 *  - needs_review status for ambiguous single-keyword matches
 *  - GEO impact strings explaining AI engine relevance
 *  - Best page, suggested section/content, schema hint, validation method
 */

import type {
  EvidencePageResult,
  EvidenceSignal,
  EvidenceSignalCategory,
  EvidenceSignalStatus,
  EvidenceSignalConfidence,
  EvidenceDetectionMethod,
  PageType,
} from "@/types";
import type { PageFetchResult } from "./crawler";

// ── ID generator ─────────────────────────────────────────────
let _sigCounter = 0;
function nextSigId(category: string, name: string): string {
  const slug = name.toLowerCase().replace(/\W+/g, "_").slice(0, 20);
  return `${category}_${slug}_${++_sigCounter}`;
}

// ── HTML parsing helpers ──────────────────────────────────────

function extractTitle(html: string): string {
  return (
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
      ?.replace(/<[^>]+>/g, "")
      .trim() ?? ""
  );
}

function extractMeta(html: string, nameOrProp: string): string {
  const patterns = [
    new RegExp(
      `<meta[^>]*(?:name|property)=["']${nameOrProp}["'][^>]*content=["']([^"']*)["']`,
      "i"
    ),
    new RegExp(
      `<meta[^>]*content=["']([^"']*)["'][^>]*(?:name|property)=["']${nameOrProp}["']`,
      "i"
    ),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m) return m[1];
  }
  return "";
}

function extractH1(html: string): string {
  return (
    html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
      ?.replace(/<[^>]+>/g, "")
      .trim() ?? ""
  );
}

function extractHeadings(html: string): string[] {
  const results: string[] = [];
  const re = /<h([2-4])[^>]*>([\s\S]*?)<\/h\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const text = m[2].replace(/<[^>]+>/g, "").trim();
    if (text && text.length > 2) results.push(text);
    if (results.length >= 40) break;
  }
  return results;
}

function extractJsonLd(html: string): Record<string, unknown>[] {
  const results: Record<string, unknown>[] = [];
  const re =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    try {
      const parsed: unknown = JSON.parse(m[1].trim());
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item === "object")
            results.push(item as Record<string, unknown>);
        }
      } else if (parsed && typeof parsed === "object") {
        results.push(parsed as Record<string, unknown>);
      }
    } catch {
      /* skip malformed */
    }
  }
  return results;
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function countInternalLinks(html: string, baseUrl: string): number {
  let count = 0;
  try {
    const base = new URL(baseUrl);
    const re = /href=["']([^"']+)["']/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) !== null) {
      try {
        const u = new URL(m[1], baseUrl);
        if (u.hostname.replace(/^www\./, "") === base.hostname.replace(/^www\./, ""))
          count++;
      } catch {
        /* skip */
      }
    }
  } catch {
    /* skip */
  }
  return count;
}

/** Extract a short verbatim snippet around the first regex match in plain text */
function snippet(text: string, re: RegExp, maxLen = 100): string {
  const m = text.match(re);
  if (!m || m.index === undefined) return "";
  const start = Math.max(0, m.index - 15);
  const raw = text.slice(start, start + maxLen).replace(/\s+/g, " ").trim();
  return `"…${raw}…"`;
}

// ── Schema helpers ────────────────────────────────────────────

function schemaTypes(schemas: Record<string, unknown>[]): string[] {
  const types: string[] = [];
  for (const s of schemas) {
    const t = s["@type"];
    if (typeof t === "string") types.push(t);
    else if (Array.isArray(t)) {
      for (const v of t) {
        if (typeof v === "string") types.push(v);
      }
    }
  }
  return types;
}

function hasSchemaType(
  schemas: Record<string, unknown>[],
  ...names: string[]
): boolean {
  const found = schemaTypes(schemas).map((t) => t.toLowerCase());
  return names.some((n) => found.some((f) => f.includes(n.toLowerCase())));
}

function hasSchemaField(
  schemas: Record<string, unknown>[],
  field: string
): boolean {
  return schemas.some((s) => field in s);
}

function hasNestedSchemaField(
  schemas: Record<string, unknown>[],
  field: string
): boolean {
  for (const s of schemas) {
    if (field in s) return true;
    for (const v of Object.values(s)) {
      if (v && typeof v === "object" && !Array.isArray(v)) {
        if (field in (v as Record<string, unknown>)) return true;
      }
    }
  }
  return false;
}

// ── Page type classifier ──────────────────────────────────────

function classifyPageType(url: string, titleText: string, h1Text: string): PageType {
  const path = (() => {
    try { return new URL(url).pathname.toLowerCase(); } catch { return url.toLowerCase(); }
  })();
  const combined = (titleText + " " + h1Text).toLowerCase();

  if (path === "/" || path === "" || path === "/index" || path === "/home" || path === "/index.html") return "homepage";
  if (/\/(about|who-we-are|our-story|about-us|company|our-company)\b/i.test(path)) return "about";
  if (/\/(contact|get-in-touch|reach-us|contact-us|enquir)\b/i.test(path)) return "contact";
  if (/\/(faq|faqs|frequently-asked|questions|q-and-a)\b/i.test(path)) return "faq";
  if (/\/(award|certification|accreditat|recogni|honour|honor|credential)\b/i.test(path)) return "awards";
  if (/\/(case-stud|success-stor|client-result|portfolio|project)\b/i.test(path)) return "case-study";
  if (/\/(blog|insight|article|news|post|resource|thought-leadership|whitepapers?)\b/i.test(path)) return "blog";
  if (/\/(service|solution|recruit|staffing|payroll|product|offering|what-we-do|capabilities)\b/i.test(path)) return "service";
  if (/\/(privacy|terms|legal|cookie|disclaimer|gdpr|data-protection)\b/i.test(path)) return "legal";

  // Fallback: check title/h1 keywords
  if (/about us|who we are|our story|about [a-z]/.test(combined)) return "about";
  if (/contact|get in touch|reach us/.test(combined)) return "contact";
  if (/faq|frequently asked questions/.test(combined)) return "faq";
  if (/blog|insight|article|news|resources/.test(combined)) return "blog";
  if (/our services|what we do|solutions|our offerings/.test(combined)) return "service";

  return "unknown";
}

// ── Signal builder ────────────────────────────────────────────

interface SigOptions {
  category: EvidenceSignalCategory;
  signalName: string;
  status: EvidenceSignalStatus;
  evidence: string;
  evidenceSnippet?: string;
  pageUrl: string;
  priority: EvidenceSignal["priority"];
  confidence: EvidenceSignalConfidence;
  detectionMethod: EvidenceDetectionMethod;
  recommendedFix: string;
  geoImpact?: string;
  bestPageToFix?: string;
  suggestedSection?: string;
  suggestedContent?: string;
  schemaRecommended?: string;
  validationMethod?: string;
  effortLevel?: EvidenceSignal["effortLevel"];
  relatedFixPlanId?: string;
}

function buildSig(opts: SigOptions): EvidenceSignal {
  return {
    id: nextSigId(opts.category, opts.signalName),
    category: opts.category,
    signalName: opts.signalName,
    status: opts.status,
    evidence: opts.evidence,
    evidenceSnippet: opts.evidenceSnippet,
    pageUrl: opts.pageUrl,
    priority: opts.priority,
    confidence: opts.confidence,
    detectionMethod: opts.detectionMethod,
    recommendedFix: opts.recommendedFix,
    geoImpact: opts.geoImpact,
    bestPageToFix: opts.bestPageToFix,
    suggestedSection: opts.suggestedSection,
    suggestedContent: opts.suggestedContent,
    schemaRecommended: opts.schemaRecommended,
    validationMethod: opts.validationMethod,
    effortLevel: opts.effortLevel,
    relatedFixPlanId: opts.relatedFixPlanId,
  };
}

// ── Per-page signal analysis ──────────────────────────────────

function analyzePageSignals(
  html: string,
  url: string,
  pageType: PageType
): EvidenceSignal[] {
  const signals: EvidenceSignal[] = [];
  const schemas = extractJsonLd(html);
  const types = schemaTypes(schemas);
  const text = stripHtml(html);
  const lowerText = text.toLowerCase();
  const lowerHtml = html.toLowerCase();
  const headings = extractHeadings(html);
  const title = extractTitle(html);
  const h1 = extractH1(html);
  const metaDesc = extractMeta(html, "description");
  const ogTitle = extractMeta(html, "og:title");
  const canonical = /<link[^>]*rel=["']canonical["']/i.test(html);
  const noindex =
    /<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html) ||
    /<meta[^>]*content=["'][^"']*noindex[^"']*["'][^>]*name=["']robots["']/i.test(html);

  // ── TECHNICAL ────────────────────────────────────────────

  signals.push(buildSig({
    category: "technical", signalName: "Page Title",
    status: title ? "found" : "missing",
    evidence: title ? `Title: "${title.slice(0, 80)}"` : "No <title> tag found.",
    evidenceSnippet: title ? `"${title.slice(0, 60)}"` : undefined,
    pageUrl: url, priority: "high", confidence: "high", detectionMethod: "metadata",
    recommendedFix: "Add a descriptive title tag including your brand name and primary topic.",
    geoImpact: "AI engines use the page title as a primary signal for page topic and entity relevance.",
    bestPageToFix: "All pages — <head> section",
    suggestedSection: "<head> — <title> tag",
    suggestedContent: "[Brand Name] — [Primary Service or Topic] | [Location or Differentiator]",
    validationMethod: "View page source and check for <title> tag, or use Google Search Console.",
    effortLevel: "quick-win",
  }));

  signals.push(buildSig({
    category: "technical", signalName: "Meta Description",
    status: metaDesc ? "found" : "missing",
    evidence: metaDesc ? `Meta description: "${metaDesc.slice(0, 100)}"` : "No meta description found.",
    evidenceSnippet: metaDesc ? `"${metaDesc.slice(0, 80)}"` : undefined,
    pageUrl: url, priority: "medium", confidence: "high", detectionMethod: "metadata",
    recommendedFix: "Add a meta description (140–160 chars) summarising the page content.",
    geoImpact: "AI search engines use meta descriptions for page summary and snippet generation.",
    bestPageToFix: "Homepage, service pages, about page",
    suggestedSection: "<head> — <meta name='description'>",
    suggestedContent: "[Brand] provides [service] for [audience]. [Key differentiator]. [Location/scope].",
    validationMethod: "Check with browser DevTools or validator.w3.org.",
    effortLevel: "quick-win",
  }));

  signals.push(buildSig({
    category: "technical", signalName: "H1 Heading",
    status: h1 ? "found" : "missing",
    evidence: h1 ? `H1: "${h1.slice(0, 80)}"` : "No H1 tag found.",
    evidenceSnippet: h1 ? `"${h1.slice(0, 60)}"` : undefined,
    pageUrl: url, priority: "high", confidence: "high", detectionMethod: "exact_text",
    recommendedFix: "Add exactly one H1 heading per page describing the page topic.",
    geoImpact: "H1 is the strongest on-page signal for AI understanding of what a page covers.",
    bestPageToFix: "All pages — first visible content",
    suggestedSection: "Page hero or first content section",
    suggestedContent: "[Primary Service/Topic] — [Differentiator or Audience]",
    validationMethod: "View page source and verify exactly one <h1> tag exists.",
    effortLevel: "quick-win",
  }));

  signals.push(buildSig({
    category: "technical", signalName: "Canonical Tag",
    status: canonical ? "found" : "missing",
    evidence: canonical ? "Canonical link element detected." : "No canonical tag found.",
    pageUrl: url, priority: "low", confidence: canonical ? "high" : "medium", detectionMethod: "metadata",
    recommendedFix: "Add a canonical link element to prevent duplicate content issues.",
    geoImpact: "Canonical tags prevent AI from indexing duplicate content versions, consolidating authority on one URL.",
    bestPageToFix: "All pages — <head>",
    suggestedSection: "<head> — <link rel='canonical'>",
    validationMethod: "Check page source for <link rel='canonical' href='...' />.",
    effortLevel: "quick-win",
  }));

  signals.push(buildSig({
    category: "technical", signalName: "Open Graph Tags",
    status: ogTitle ? "found" : "weak",
    evidence: ogTitle ? `OG Title: "${ogTitle.slice(0, 80)}"` : "Open Graph title not found.",
    evidenceSnippet: ogTitle ? `og:title="${ogTitle.slice(0, 60)}"` : undefined,
    pageUrl: url, priority: "low", confidence: ogTitle ? "high" : "medium", detectionMethod: "metadata",
    recommendedFix: "Add og:title, og:description, og:image for better social and AI sharing.",
    geoImpact: "OG tags help AI tools correctly summarise your page when cited or shared in AI chat.",
    bestPageToFix: "Homepage and key landing pages",
    suggestedSection: "<head> — Open Graph meta tags",
    validationMethod: "Use Facebook Sharing Debugger or LinkedIn Post Inspector to preview OG tags.",
    effortLevel: "quick-win",
  }));

  if (noindex) {
    signals.push(buildSig({
      category: "technical", signalName: "Robots NoIndex Detected",
      status: "found",
      evidence: "noindex directive found — AI crawlers may skip this page.",
      pageUrl: url, priority: "critical", confidence: "high", detectionMethod: "metadata",
      recommendedFix: "Remove noindex unless this page is intentionally hidden (e.g. thank-you pages).",
      geoImpact: "noindex pages are excluded from AI search indexes — invisible to Perplexity, Gemini, and Google AI Mode.",
      validationMethod: "Check meta robots tag or robots.txt via Google Search Console.",
      effortLevel: "quick-win",
    }));
  }

  // ── SCHEMA ────────────────────────────────────────────────

  const ORG_TYPES = ["organization","localbusiness","professionalservice","corporation",
    "financialservice","legalservice","medicalorganization","educationalorganization","ngo"];
  const hasOrgSchema = hasSchemaType(schemas,
    "Organization","LocalBusiness","ProfessionalService","Corporation",
    "FinancialService","LegalService","MedicalOrganization","EducationalOrganization","NGO"
  );
  const orgTypeLabel = types.find(t => ORG_TYPES.some(n => t.toLowerCase().includes(n))) ?? types[0];

  signals.push(buildSig({
    category: "schema", signalName: "Organization Schema",
    status: hasOrgSchema ? "found" : "missing",
    evidence: hasOrgSchema
      ? `Schema @type detected: ${orgTypeLabel || "Organization-type"}`
      : "No Organization or service-type schema found.",
    evidenceSnippet: hasOrgSchema ? `@type: "${orgTypeLabel}"` : undefined,
    pageUrl: url, priority: "critical",
    confidence: hasOrgSchema ? "high" : "high",
    detectionMethod: "schema",
    recommendedFix: "Add Organization JSON-LD schema to your homepage <head>.",
    geoImpact: "Organization schema is the #1 signal AI engines use to identify and classify your brand. Without it, AI tools cannot reliably describe or cite your business.",
    bestPageToFix: "Homepage — <head> section",
    suggestedSection: "<head> — <script type='application/ld+json'>",
    suggestedContent: `{"@context":"https://schema.org","@type":"Organization","name":"[Brand]","url":"[Site URL]","logo":"[Logo URL]","sameAs":["[LinkedIn URL]","[Twitter URL]"]}`,
    schemaRecommended: "Organization",
    validationMethod: "Test with Google Rich Results Test at search.google.com/test/rich-results",
    effortLevel: "quick-win",
    relatedFixPlanId: "fix-entity-01",
  }));

  const hasFAQSchema = hasSchemaType(schemas, "FAQPage");
  signals.push(buildSig({
    category: "schema", signalName: "FAQPage Schema",
    status: hasFAQSchema ? "found" : "missing",
    evidence: hasFAQSchema ? "FAQPage JSON-LD schema detected." : "No FAQPage schema found.",
    pageUrl: url, priority: "high",
    confidence: hasFAQSchema ? "high" : "medium",
    detectionMethod: "schema",
    recommendedFix: "Add FAQPage JSON-LD schema around any FAQ section on this page.",
    geoImpact: "FAQPage schema makes your Q&A directly extractable by AI engines for featured snippets and AI Overview citations.",
    bestPageToFix: "FAQ page, service pages with Q&A sections",
    suggestedSection: "<head> — <script type='application/ld+json'>",
    schemaRecommended: "FAQPage",
    validationMethod: "Test with Google Rich Results Test.",
    effortLevel: "medium",
    relatedFixPlanId: "fix-schema-01",
  }));

  const hasSameAs = hasSchemaField(schemas, "sameAs");
  signals.push(buildSig({
    category: "schema", signalName: "sameAs Links in Schema",
    status: hasSameAs ? "found" : "missing",
    evidence: hasSameAs ? "sameAs array found in schema markup." : "No sameAs field in schema.",
    pageUrl: url, priority: "high", confidence: hasSameAs ? "high" : "high", detectionMethod: "schema",
    recommendedFix: "Add sameAs URLs to your schema pointing to LinkedIn, Wikidata, and other profiles.",
    geoImpact: "sameAs links connect your schema entity to authoritative external records, helping AI engines verify brand identity across platforms.",
    bestPageToFix: "Homepage — Organization schema block",
    suggestedSection: "Organization schema — sameAs array",
    schemaRecommended: "Organization.sameAs",
    validationMethod: "Check JSON-LD in page source; verify each URL is publicly accessible.",
    effortLevel: "quick-win",
    relatedFixPlanId: "fix-entity-05",
  }));

  const hasAreaServed = hasNestedSchemaField(schemas, "areaServed");
  signals.push(buildSig({
    category: "schema", signalName: "areaServed in Schema",
    status: hasAreaServed ? "found" : "missing",
    evidence: hasAreaServed ? "areaServed field found in schema." : "No areaServed in schema.",
    pageUrl: url, priority: "medium", confidence: hasAreaServed ? "high" : "medium", detectionMethod: "schema",
    recommendedFix: "Add areaServed to your Organization schema to define geographic coverage.",
    geoImpact: "areaServed tells AI engines which markets you serve, improving citation relevance for location-specific queries.",
    bestPageToFix: "Homepage — Organization schema",
    schemaRecommended: "Organization.areaServed",
    validationMethod: "Inspect JSON-LD in page source for the areaServed property.",
    effortLevel: "quick-win",
  }));

  const hasContactPoint = hasNestedSchemaField(schemas, "contactPoint");
  signals.push(buildSig({
    category: "schema", signalName: "ContactPoint in Schema",
    status: hasContactPoint ? "found" : "missing",
    evidence: hasContactPoint ? "contactPoint detected in schema." : "No contactPoint in schema.",
    pageUrl: url, priority: "medium", confidence: hasContactPoint ? "high" : "medium", detectionMethod: "schema",
    recommendedFix: "Add a contactPoint object inside your Organization schema with email and URL.",
    geoImpact: "ContactPoint schema signals verifiability and trustworthiness to AI engines, improving entity credibility.",
    bestPageToFix: "Homepage — Organization schema",
    schemaRecommended: "Organization.contactPoint",
    validationMethod: "Inspect JSON-LD in page source for contactPoint property.",
    effortLevel: "quick-win",
  }));

  // Article schema — only for blog/content pages
  const isContentPage = /\/(blog|insight|article|news|post|resource)\b/i.test(url) || pageType === "blog";
  if (isContentPage) {
    const hasArticle = hasSchemaType(schemas, "Article", "BlogPosting", "NewsArticle");
    signals.push(buildSig({
      category: "schema", signalName: "Article Schema",
      status: hasArticle ? "found" : "missing",
      evidence: hasArticle ? "Article/BlogPosting schema detected." : "No Article schema on content page.",
      pageUrl: url, priority: "medium", confidence: hasArticle ? "high" : "high", detectionMethod: "schema",
      recommendedFix: "Add Article or BlogPosting JSON-LD schema to blog/insights pages.",
      geoImpact: "Article schema enables AI engines to extract author, date, and topic metadata for more reliable content citations.",
      bestPageToFix: "Blog and insights pages",
      schemaRecommended: "Article or BlogPosting",
      validationMethod: "Test with Google Rich Results Test.",
      effortLevel: "medium",
    }));
  }

  // ── ENTITY ────────────────────────────────────────────────

  // Social profile links — LinkedIn is the strongest signal; require it or 2+ others
  const hasLinkedIn = /linkedin\.com\/company\/[^"'\s>]+/i.test(html);
  const hasTwitter = /(?:twitter|x)\.com\/[^"'\s>/]{2,40}/i.test(html);
  const hasFacebook = /facebook\.com\/[^"'\s>/]{2,50}/i.test(html);
  const hasSocialLinks = hasLinkedIn || (hasTwitter && hasFacebook);
  const socialSnip = hasLinkedIn
    ? snippet(html, /linkedin\.com\/company\/[^"'\s>]+/i, 60)
    : "";

  signals.push(buildSig({
    category: "entity", signalName: "Social Profile Links",
    status: hasLinkedIn ? "found" : hasSocialLinks ? "found" : "missing",
    evidence: hasLinkedIn
      ? `LinkedIn company page link detected. ${socialSnip}`.trim()
      : hasSocialLinks
      ? "Social media profile links detected (Twitter/X + Facebook)."
      : "No LinkedIn company page or verified social profile links found.",
    evidenceSnippet: socialSnip || undefined,
    pageUrl: url, priority: "high",
    confidence: hasLinkedIn ? "high" : hasSocialLinks ? "medium" : "high",
    detectionMethod: "link_pattern",
    recommendedFix: "Add links to LinkedIn company page, Twitter/X, and other verified social profiles in your footer.",
    geoImpact: "Social profile links are used by AI engines to verify brand identity and cross-reference entity information across platforms.",
    bestPageToFix: "Homepage — footer or header navigation",
    suggestedSection: "Footer — Social profile links",
    suggestedContent: "Add icon links to: LinkedIn (company page), Twitter/X, YouTube (if applicable). Use full company page URLs, not personal profiles.",
    validationMethod: "Click each link and verify it opens the correct company/brand page.",
    effortLevel: "quick-win",
    relatedFixPlanId: "fix-entity-05",
  }));

  // About page link — look for path-based links
  const hasAboutLink =
    /href=["'][^"']*\/(?:about|who-we-are|our-story|about-us|company)[^"']*["']/i.test(html);
  signals.push(buildSig({
    category: "entity", signalName: "About Page Link",
    status: hasAboutLink ? "found" : "missing",
    evidence: hasAboutLink
      ? "Link to an About page detected in navigation or body."
      : "No About page link found in navigation or body.",
    pageUrl: url, priority: "high",
    confidence: hasAboutLink ? "high" : "medium",
    detectionMethod: "link_pattern",
    recommendedFix: "Create a dedicated About page and link it from your main navigation.",
    geoImpact: "An About page provides AI engines with entity background — founding story, mission, team — enabling richer and more accurate citations.",
    bestPageToFix: "Main navigation — link to /about",
    suggestedSection: "Top navigation menu",
    validationMethod: "Check that the About link appears in the navigation on all pages.",
    effortLevel: "quick-win",
    relatedFixPlanId: "fix-entity-04",
  }));

  // Quotable brand definition — must match near the top of the page
  const shortText = text.slice(0, 3000);
  const definitionMatch = shortText.match(
    /[A-Z][^.]{20,90}(?:is a|is an|provides|offers|delivers|specialises in|specializes in|was founded)[^.]{10,120}\./
  );
  const hasDefinition = !!definitionMatch;

  signals.push(buildSig({
    category: "entity", signalName: "Quotable Brand Definition",
    status: hasDefinition ? "found" : "missing",
    evidence: hasDefinition
      ? "A clear entity definition sentence found near the top of the page."
      : "No quotable brand definition in the first 3,000 characters.",
    evidenceSnippet: definitionMatch ? `"${definitionMatch[0].slice(0, 100)}"` : undefined,
    pageUrl: url, priority: "high",
    confidence: hasDefinition ? "medium" : "high",
    detectionMethod: "keyword_pattern",
    recommendedFix: "Add a 25–50 word definition: '[Brand] is a [category] that [function] for [audience].'",
    geoImpact: "A clear entity definition sentence is the most commonly cited element in AI-generated brand summaries. Without it, AI tools must infer your description — often inaccurately.",
    bestPageToFix: "Homepage — hero section or first paragraph",
    suggestedSection: "Hero section or first content paragraph below the fold",
    suggestedContent: "[Company] is a [industry] company that [primary service] for [target audience]. [Key differentiator or founding year].",
    validationMethod: "Paste page text into ChatGPT and ask 'Who is [Brand]?' — verify your definition is echoed.",
    effortLevel: "quick-win",
    relatedFixPlanId: "fix-entity-03",
  }));

  // Leadership / team — needs 2+ distinct clue types to avoid false positives
  const teamClues = [
    /\b(?:our team|meet the team|leadership team|management team|our leadership)\b/i.test(lowerText),
    /\b(?:chief executive|managing director|ceo|cfo|cto|co-founder|founded by|executive director)\b/i.test(lowerText),
    /\b(?:director|partner|principal|head of [a-z])\b/i.test(lowerText),
  ].filter(Boolean).length;
  const teamStatus: EvidenceSignalStatus =
    teamClues >= 2 ? "found" : teamClues === 1 ? "needs_review" : "missing";

  signals.push(buildSig({
    category: "entity", signalName: "Leadership / Team Section",
    status: teamStatus,
    evidence: teamClues >= 2
      ? "Leadership or team section with multiple signals detected."
      : teamClues === 1
      ? "Single leadership keyword found — may need human verification of a real team section."
      : "No leadership or team content found.",
    pageUrl: url, priority: "high",
    confidence: teamClues >= 2 ? "medium" : teamClues === 1 ? "low" : "medium",
    detectionMethod: "keyword_pattern",
    recommendedFix: "Add a named leadership section with job titles and credentials to your About page.",
    geoImpact: "Named leadership with credentials is a top EEAT signal. AI engines are significantly more likely to cite brands with identifiable human experts.",
    bestPageToFix: "About page — 'Our Team' or 'Leadership' section",
    suggestedSection: "About page — 'Meet Our Leadership' heading",
    suggestedContent: "For each leader: Full Name, Job Title, 2–3 sentence bio, LinkedIn profile link, professional photo.",
    validationMethod: "Verify named individuals with titles appear in clearly labelled sections on the About page.",
    effortLevel: "medium",
    relatedFixPlanId: "fix-rep-02",
  }));

  // Wikidata reference — exact pattern
  const hasWikidata = /wikidata\.org\/wiki\/Q\d+/i.test(html);
  signals.push(buildSig({
    category: "entity", signalName: "Wikidata Link",
    status: hasWikidata ? "found" : "missing",
    evidence: hasWikidata ? "Wikidata entity link found on this page." : "No Wikidata link detected.",
    evidenceSnippet: hasWikidata ? snippet(html, /wikidata\.org\/wiki\/Q\d+/i, 50) : undefined,
    pageUrl: url, priority: "critical", confidence: hasWikidata ? "high" : "high", detectionMethod: "link_pattern",
    recommendedFix: "Create a Wikidata entry for your organisation and add it to your schema sameAs array.",
    geoImpact: "Wikidata is the primary structured knowledge source for ChatGPT, Gemini, and Perplexity. Brands with Wikidata entries are significantly more likely to appear in AI-generated answers.",
    bestPageToFix: "Homepage — Organization schema sameAs array",
    suggestedSection: "Organization schema — sameAs property",
    schemaRecommended: "Organization.sameAs with Wikidata Q-ID URL",
    validationMethod: "Search your brand on wikidata.org and verify the entry exists.",
    effortLevel: "high",
    relatedFixPlanId: "fix-entity-02",
  }));

  // ── CONTENT ───────────────────────────────────────────────

  // FAQ section — needs BOTH heading pattern AND FAQ text for full "found"
  const hasFaqHeadings = headings.some((h) => h.trim().endsWith("?") && h.length > 10);
  const hasFaqText = /frequently asked questions?|common questions?\b|faq section/i.test(lowerText.slice(0, 8000));
  const faqStatus: EvidenceSignalStatus =
    hasFaqHeadings && hasFaqText ? "found" :
    hasFaqHeadings || hasFaqText ? "weak" : "missing";

  signals.push(buildSig({
    category: "content", signalName: "FAQ Section",
    status: faqStatus,
    evidence: hasFaqHeadings && hasFaqText
      ? "FAQ headings (ending with '?') and FAQ label section both detected."
      : hasFaqHeadings
      ? "Question headings found but no explicit FAQ section label."
      : hasFaqText
      ? "'Frequently Asked Questions' text found but no question-format headings."
      : "No FAQ section or question headings found.",
    pageUrl: url, priority: "high",
    confidence: (hasFaqHeadings && hasFaqText) ? "high" : hasFaqText || hasFaqHeadings ? "medium" : "high",
    detectionMethod: "keyword_pattern",
    recommendedFix: "Add a FAQ section with H2/H3 question headings and factual answers. Add FAQPage JSON-LD schema.",
    geoImpact: "FAQ sections are the #1 source for AI-generated direct answers. Pages with structured Q&A are cited significantly more often in AI search results.",
    bestPageToFix: "Service pages, about page, and a dedicated /faq page",
    suggestedSection: "FAQ section — 'Frequently Asked Questions' heading",
    suggestedContent: "8–12 questions your prospects commonly ask. H3 question headings + 50–100 word answers. Add FAQPage JSON-LD schema.",
    validationMethod: "Ask the FAQ questions in ChatGPT or Perplexity and check if your site is cited in the answer.",
    effortLevel: "medium",
    relatedFixPlanId: "fix-content-02",
  }));

  // Statistics — needs BOTH a % figure AND a source attribution keyword
  const hasStatNumber = /\d[\d,]*\s*(?:%|percent)/.test(text);
  const hasStatSource = /according to|source:|data from|reported by|(?:survey|research|study) (?:shows?|finds?|reveals?|by )/i.test(lowerText);
  const statsStatus: EvidenceSignalStatus =
    hasStatNumber && hasStatSource ? "found" :
    hasStatNumber ? "needs_review" : "missing";

  signals.push(buildSig({
    category: "content", signalName: "Statistics with Sources",
    status: statsStatus,
    evidence: hasStatNumber && hasStatSource
      ? "Statistics with source attributions detected."
      : hasStatNumber
      ? "Percentage figures found but no clear source attribution — needs human verification."
      : "No sourced statistics found.",
    evidenceSnippet: (hasStatNumber && hasStatSource)
      ? snippet(text, /\d[\d,]*\s*%[^.]{0,80}/i) : undefined,
    pageUrl: url, priority: "medium",
    confidence: hasStatNumber && hasStatSource ? "medium" : hasStatNumber ? "low" : "high",
    detectionMethod: "keyword_pattern",
    recommendedFix: "Add specific data points with sources: 'According to [Source] ([Year]), [X]% of [audience] [finding].'",
    geoImpact: "Sourced statistics significantly increase AI citation probability. AI engines prefer factual, verifiable content with proper attribution.",
    bestPageToFix: "Homepage, service pages, blog/insights pages",
    suggestedSection: "Key stats section or within service descriptions",
    suggestedContent: "According to [Industry Report] (2025), [X]% of [audience] [relevant finding]. — Source: [Full citation with link].",
    validationMethod: "Verify each statistic links to or cites an accessible, authoritative source.",
    effortLevel: "medium",
    relatedFixPlanId: "fix-content-03",
  }));

  // Author / byline — needs a full name (FirstName LastName) pattern
  const authorMatch = text.match(
    /\b(?:written by|author:|authored by|reviewed by|by)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})\b/
  );
  const hasAuthor = !!authorMatch;

  signals.push(buildSig({
    category: "content", signalName: "Author / Byline",
    status: hasAuthor ? "found" : "missing",
    evidence: hasAuthor
      ? "Named author attribution detected."
      : "No named author attribution found.",
    evidenceSnippet: authorMatch ? `"${authorMatch[0].slice(0, 60)}"` : undefined,
    pageUrl: url, priority: "high",
    confidence: hasAuthor ? "medium" : "medium",
    detectionMethod: "keyword_pattern",
    recommendedFix: "Add named author attribution with job title and credentials to all content pages.",
    geoImpact: "Named authorship is a core EEAT signal. AI engines treat content from identified experts as significantly more credible and citable.",
    bestPageToFix: "Blog/insights pages, service pages with thought-leadership content",
    suggestedSection: "Article header — below the title",
    suggestedContent: "Written by [Full Name], [Job Title] at [Company]. [One-sentence credential]. Last updated: [Month Year].",
    validationMethod: "Verify author name appears in HTML text (not just an image) and links to an author bio page.",
    effortLevel: "quick-win",
    relatedFixPlanId: "fix-rep-02",
  }));

  // Content freshness — "found" only when BOTH current year AND last-updated marker present
  const now = new Date().getFullYear();
  const hasFreshYear = new RegExp(`\\b(${now}|${now - 1})\\b`).test(text.slice(0, 15000));
  const hasLastUpdated = /last updated|updated:|published:|date published|modified:/i.test(lowerText);
  const freshStatus: EvidenceSignalStatus =
    hasFreshYear && hasLastUpdated ? "found" :
    hasFreshYear || hasLastUpdated ? "weak" : "missing";

  signals.push(buildSig({
    category: "content", signalName: "Content Freshness",
    status: freshStatus,
    evidence: hasFreshYear && hasLastUpdated
      ? `Current year (${now}/${now - 1}) reference AND 'Last Updated' marker both found.`
      : hasFreshYear
      ? `Year ${now}/${now - 1} referenced but no explicit 'Last Updated' marker.`
      : hasLastUpdated
      ? "'Last Updated' marker found but no current-year date reference."
      : `No reference to ${now} or ${now - 1}. Content may be outdated.`,
    pageUrl: url, priority: "medium",
    confidence: (hasFreshYear && hasLastUpdated) ? "high" : "medium",
    detectionMethod: "keyword_pattern",
    recommendedFix: "Add 'Last Updated: [Month Year]' to key pages and include the current year in statistics.",
    geoImpact: "AI engines deprioritise outdated content. Fresh, dated content signals ongoing expertise and improves citation recency scores.",
    bestPageToFix: "Homepage, service pages, blog articles",
    suggestedSection: "Article header or page footer",
    suggestedContent: "Last Updated: May 2025 — or include year in statistics: 'In 2025, [statistic].'",
    validationMethod: "Search for the page in Google and check the date shown in search results.",
    effortLevel: "quick-win",
  }));

  // Structured headings
  const headingStatus: EvidenceSignalStatus =
    headings.length >= 5 ? "found" : headings.length >= 2 ? "weak" : "missing";
  signals.push(buildSig({
    category: "content", signalName: "Structured Headings (H2/H3)",
    status: headingStatus,
    evidence: headings.length > 0
      ? `${headings.length} H2–H4 headings found. Sample: "${headings.slice(0, 2).join(" | ")}"`
      : "No H2 or H3 headings found.",
    evidenceSnippet: headings.length > 0 ? `"${headings.slice(0, 2).join('" | "')}"` : undefined,
    pageUrl: url, priority: "medium", confidence: "high", detectionMethod: "exact_text",
    recommendedFix: "Add at least 5 descriptive H2/H3 headings per major page to improve AI content parsing.",
    geoImpact: "AI engines use heading structure to parse and extract key information. Clear H2/H3 hierarchy improves citation accuracy and AI snippet generation.",
    bestPageToFix: "Homepage, service pages, about page",
    suggestedSection: "Main content body — H2/H3 headings",
    suggestedContent: "Use descriptive headings: 'What is [Service]?', 'How [Service] Works', 'Why Choose [Brand]', 'Industries We Serve'.",
    validationMethod: "Check content structure using browser DevTools or a heading extractor tool.",
    effortLevel: "quick-win",
    relatedFixPlanId: "fix-content-04",
  }));

  // Definition blocks on service pages
  const isServicePage =
    /\/(service|solution|recruit|staffing|payroll|product|offering)\b/i.test(url) || pageType === "service";
  if (isServicePage) {
    const hasDefBlock = /^[A-Z][^.]{15,60} is (?:a|an|the) /m.test(text.slice(0, 5000));
    signals.push(buildSig({
      category: "content", signalName: "Service Definition Block",
      status: hasDefBlock ? "found" : "missing",
      evidence: hasDefBlock ? "Service definition sentence detected on this service page." : "No service definition block found on service page.",
      evidenceSnippet: hasDefBlock ? snippet(text, /[A-Z][^.]{15,60} is (?:a|an|the) /m) : undefined,
      pageUrl: url, priority: "high",
      confidence: hasDefBlock ? "medium" : "high",
      detectionMethod: "keyword_pattern",
      recommendedFix: "Add a 2–3 sentence definition at the top of each service page: '[Service] is [definition]. It helps [audience] [benefit].'",
      geoImpact: "Service definition blocks are the primary content AI engines extract to answer 'What is [service]?' queries and cite your brand as a provider.",
      bestPageToFix: "This service page — first paragraph below the hero",
      suggestedSection: "Service intro — first content block",
      suggestedContent: "[Service Name] is a [category] that [what it does] for [target audience]. It [key benefit]. [Brand] has provided this service [since year / to X clients].",
      validationMethod: "Ask ChatGPT 'What is [service] and who provides it?' and check if your definition appears.",
      effortLevel: "medium",
      relatedFixPlanId: "fix-content-01",
    }));
  }

  // ── TRUST ─────────────────────────────────────────────────

  // Awards / certifications — needs 2+ distinct clue types
  const awardClues = [
    /\b(?:award|winner|won|winning|award-winning)\b/i.test(lowerText),
    /\b(?:certified|certification|accredited|accreditation)\b/i.test(lowerText),
    /\b(?:iso \d|recognised|recognized|fellowship|endorsed by)\b/i.test(lowerText),
    /\b(?:licence|license|registered member|chartered|credential)\b/i.test(lowerText),
  ].filter(Boolean).length;
  const awardsStatus: EvidenceSignalStatus =
    awardClues >= 2 ? "found" : awardClues === 1 ? "needs_review" : "missing";

  signals.push(buildSig({
    category: "trust", signalName: "Awards / Certifications",
    status: awardsStatus,
    evidence: awardClues >= 2
      ? "Multiple award, certification, or accreditation signals detected."
      : awardClues === 1
      ? "Single award/certification keyword found — may be incidental. Needs human review."
      : "No awards or certification mentions found.",
    pageUrl: url, priority: "medium",
    confidence: awardClues >= 2 ? "medium" : awardClues === 1 ? "low" : "high",
    detectionMethod: "keyword_pattern",
    recommendedFix: "Add a dedicated awards section listing specific names, years, and issuing bodies.",
    geoImpact: "Awards and certifications are strong trust signals that increase AI citation confidence, particularly for YMYL (health, finance, legal) queries.",
    bestPageToFix: "About page or homepage — 'Awards & Recognition' section",
    suggestedSection: "'Awards & Certifications' or 'Our Credentials' section",
    suggestedContent: "List each award: [Award Name], [Issuing Organisation], [Year]. Link to the issuing body for authenticity.",
    validationMethod: "Verify each award links to the issuing body's website.",
    effortLevel: "medium",
  }));

  // Testimonials / reviews — needs 2+ distinct signals
  const testimonialClues = [
    /\b(?:testimonial|what our clients say|client says|what clients say)\b/i.test(lowerText),
    /\b(?:google review|trustpilot|g2|capterra|clutch|star rating|rated \d)\b/i.test(lowerText),
    /<blockquote[^>]*>/i.test(html),
    /\b(?:five.star|5.star|5\/5|4\.5\/5|five stars?)\b/i.test(lowerText),
    // Quoted attribution pattern: "text" — Full Name
    /["'][^"']{20,200}["']\s*[-—]\s*[A-Z][a-z]/.test(text),
  ].filter(Boolean).length;
  const testimonialStatus: EvidenceSignalStatus =
    testimonialClues >= 2 ? "found" : testimonialClues === 1 ? "needs_review" : "missing";

  signals.push(buildSig({
    category: "trust", signalName: "Testimonials / Reviews",
    status: testimonialStatus,
    evidence: testimonialClues >= 2
      ? "Multiple testimonial/review signals detected (quotes, blockquotes, or ratings)."
      : testimonialClues === 1
      ? "Single testimonial signal found — needs human verification."
      : "No testimonials or client quotes found.",
    pageUrl: url, priority: "medium",
    confidence: testimonialClues >= 2 ? "medium" : testimonialClues === 1 ? "low" : "high",
    detectionMethod: "keyword_pattern",
    recommendedFix: "Add at least 3 attributed client testimonials (full name + job title + company).",
    geoImpact: "Client testimonials increase brand credibility and are used by AI engines to assess the Experience dimension of EEAT, making citations more trustworthy.",
    bestPageToFix: "Homepage and service pages — 'What Our Clients Say' section",
    suggestedSection: "'Client Testimonials' or 'What Our Clients Say' section",
    suggestedContent: "[Quote — 2–3 sentences]. — [Full Name], [Job Title], [Company Name]",
    validationMethod: "Verify each testimonial has a specific attribution (not 'Anonymous' or just a first name).",
    effortLevel: "medium",
  }));

  // Contact details — phone + email = found; either alone = weak
  const hasPhone = /\+?\d[\d\s\-().]{6,16}\d/.test(text) || /tel:/i.test(lowerHtml);
  const hasEmail = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/.test(text);
  const contactStatus: EvidenceSignalStatus =
    hasPhone && hasEmail ? "found" : (hasPhone || hasEmail) ? "weak" : "missing";

  signals.push(buildSig({
    category: "trust", signalName: "Contact Details",
    status: contactStatus,
    evidence: hasPhone && hasEmail
      ? "Phone number and email address both detected in page text."
      : hasPhone ? "Phone number detected, but no email found."
      : hasEmail ? "Email address detected, but no phone found."
      : "No phone or email contact details found.",
    pageUrl: url, priority: "high",
    confidence: (hasPhone && hasEmail) ? "high" : "medium",
    detectionMethod: "keyword_pattern",
    recommendedFix: "Add verifiable contact details (phone + email + physical address) in plain text on your contact page and footer.",
    geoImpact: "Verifiable contact details are a core NAP (Name, Address, Phone) signal used by AI engines to confirm a business entity is legitimate and citable.",
    bestPageToFix: "Contact page and site footer on all pages",
    suggestedSection: "Footer — Contact details",
    suggestedContent: "Phone: [+Country Code Number] | Email: [info@domain.com] | Address: [Street, City, Country]",
    validationMethod: "Verify phone and email are in plain text (not images), functional, and match your Google Business Profile.",
    effortLevel: "quick-win",
  }));

  // Privacy policy link
  const hasPrivacy = /href=["'][^"']*privacy[^"']*["']/i.test(html);
  signals.push(buildSig({
    category: "trust", signalName: "Privacy Policy Link",
    status: hasPrivacy ? "found" : "missing",
    evidence: hasPrivacy ? "Privacy policy link detected." : "No privacy policy link found.",
    pageUrl: url, priority: "critical", confidence: hasPrivacy ? "high" : "high", detectionMethod: "link_pattern",
    recommendedFix: "Add a Privacy Policy page and link it from every page footer.",
    geoImpact: "Privacy Policy is a baseline trust signal. Sites without one are treated as lower-trust entities by AI engines and may be excluded from citations involving personal data.",
    bestPageToFix: "All pages — footer",
    suggestedSection: "Footer — Legal links",
    validationMethod: "Check that all pages have a working Privacy Policy link in the footer.",
    effortLevel: "quick-win",
    relatedFixPlanId: "fix-trust-01",
  }));

  // Terms of service link
  const hasTerms = /href=["'][^"']*terms[^"']*["']/i.test(html);
  signals.push(buildSig({
    category: "trust", signalName: "Terms of Service Link",
    status: hasTerms ? "found" : "missing",
    evidence: hasTerms ? "Terms of service link detected." : "No terms of service link found.",
    pageUrl: url, priority: "high", confidence: hasTerms ? "high" : "high", detectionMethod: "link_pattern",
    recommendedFix: "Add a Terms of Service page and link from footer.",
    geoImpact: "Terms of Service signals business legitimacy and professional operation, improving entity trustworthiness scores in AI citations.",
    bestPageToFix: "All pages — footer",
    suggestedSection: "Footer — Legal links",
    validationMethod: "Verify all pages link to a working Terms of Service page in the footer.",
    effortLevel: "quick-win",
    relatedFixPlanId: "fix-trust-02",
  }));

  // Case studies — needs 2+ distinct indicators
  const caseClues = [
    /\b(?:case stud|success stor|client result)\b/i.test(lowerText),
    /\b(?:how we helped|project result|client outcome|client impact)\b/i.test(lowerText),
    // Result metrics pattern: something improved/reduced/achieved + client reference
    /\b(?:increased|reduced|improved|achieved|delivered|saved)\b/i.test(lowerText) &&
    /\b(?:client|customer|brand|organisation|organization)\b/i.test(lowerText),
  ].filter(Boolean).length;
  const casesStatus: EvidenceSignalStatus =
    caseClues >= 2 ? "found" : caseClues === 1 ? "needs_review" : "missing";

  signals.push(buildSig({
    category: "trust", signalName: "Case Studies / Client Results",
    status: casesStatus,
    evidence: caseClues >= 2
      ? "Multiple case study or client results signals detected."
      : caseClues === 1
      ? "Single case study signal — may be incidental. Needs human review."
      : "No case study content found.",
    pageUrl: url, priority: "medium",
    confidence: caseClues >= 2 ? "medium" : caseClues === 1 ? "low" : "high",
    detectionMethod: "keyword_pattern",
    recommendedFix: "Add case studies with Problem → Solution → Result format including specific metrics.",
    geoImpact: "Case studies demonstrate real-world expertise and results, making your content significantly more citable as evidence in AI-generated recommendations.",
    bestPageToFix: "Dedicated /case-studies page or embedded in service pages",
    suggestedSection: "'Client Success Stories' or 'Case Studies' section",
    suggestedContent: "Challenge: [Client's problem]. Approach: [How you solved it]. Result: [Specific metric — e.g., 40% cost reduction]. — [Client name or industry].",
    validationMethod: "Verify each case study includes a measurable result (%, time saved, cost reduction, etc.).",
    effortLevel: "high",
  }));

  return signals;
}

// ── Site-wide signal aggregation ─────────────────────────────

const STATUS_RANK: Record<EvidenceSignalStatus, number> = {
  found: 5,
  weak: 4,
  needs_review: 3,
  unable_to_check: 2,
  missing: 1,
};

/** For each signal name+category, keep best status across all pages */
function bestSignals(signals: EvidenceSignal[]): EvidenceSignal[] {
  const map = new Map<string, EvidenceSignal>();
  for (const s of signals) {
    const key = `${s.category}::${s.signalName}`;
    const existing = map.get(key);
    if (!existing || STATUS_RANK[s.status] > STATUS_RANK[existing.status]) {
      map.set(key, s);
    }
  }
  return Array.from(map.values());
}

/** Weighted score: priority × status multiplier */
function computeScore(signals: EvidenceSignal[]): number {
  if (signals.length === 0) return 0;
  const w: Record<EvidenceSignal["priority"], number> = {
    critical: 4, high: 3, medium: 2, low: 1,
  };
  let total = 0;
  let found = 0;
  for (const s of signals) {
    if (s.signalName === "Robots NoIndex Detected") continue;
    const weight = w[s.priority] ?? 1;
    total += weight;
    if (s.status === "found") found += weight;
    else if (s.status === "weak") found += weight * 0.4;
    else if (s.status === "needs_review") found += weight * 0.2;
  }
  return total > 0 ? Math.min(100, Math.round((found / total) * 100)) : 0;
}

// ── Main export ───────────────────────────────────────────────

export interface AggregatedEvidenceScan {
  pagesScanned: EvidencePageResult[];
  signalsFound: EvidenceSignal[];
  signalsMissing: EvidenceSignal[];
  overallEvidenceScore: number;
}

export function aggregateEvidenceScan(
  pages: PageFetchResult[]
): AggregatedEvidenceScan {
  _sigCounter = 0;

  const allSignals: EvidenceSignal[] = [];
  const pagesScanned: EvidencePageResult[] = [];

  for (const page of pages) {
    if (page.error || !page.html) {
      pagesScanned.push({
        url: page.url,
        pageType: "unknown",
        title: "Failed to load",
        metaDescription: "",
        statusCode: page.statusCode || 0,
        wordCount: 0,
        h1: "",
        headings: [],
        detectedSchemas: [],
        internalLinksFound: 0,
        evidenceSignals: [],
        missingSignals: [],
        recommendations: [],
        error: page.error ?? "No HTML content received",
      });
      continue;
    }

    const pageUrl = page.finalUrl || page.url;
    const titleText = extractTitle(page.html);
    const h1Text = extractH1(page.html);
    const pageType = classifyPageType(pageUrl, titleText, h1Text);
    const signals = analyzePageSignals(page.html, pageUrl, pageType);
    allSignals.push(...signals);

    const schemas = extractJsonLd(page.html);
    const types = schemaTypes(schemas);
    const text = stripHtml(page.html);
    const headings = extractHeadings(page.html);

    const evidenceSignals = signals.filter((s) => s.status === "found");
    const missingSignals = signals.filter((s) => s.status !== "found");

    const priorityOrder: Record<EvidenceSignal["priority"], number> = {
      critical: 0, high: 1, medium: 2, low: 3,
    };

    pagesScanned.push({
      url: pageUrl,
      pageType,
      title: titleText,
      metaDescription: extractMeta(page.html, "description"),
      statusCode: page.statusCode,
      wordCount: wordCount(text),
      h1: h1Text,
      headings,
      detectedSchemas: types,
      internalLinksFound: countInternalLinks(page.html, pageUrl),
      evidenceSignals,
      missingSignals,
      recommendations: missingSignals
        .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority])
        .slice(0, 5)
        .map((s) => s.recommendedFix),
    });
  }

  const siteSignals = bestSignals(allSignals);
  const signalsFound = siteSignals.filter((s) => s.status === "found");
  const signalsMissing = siteSignals.filter((s) => s.status !== "found");
  const overallEvidenceScore = computeScore(siteSignals);

  return { pagesScanned, signalsFound, signalsMissing, overallEvidenceScore };
}

/** Get the set of relatedFixPlanId values from found signals */
export function getEvidenceBackedFixIds(
  signalsFound: EvidenceSignal[]
): Set<string> {
  const ids = new Set<string>();
  for (const s of signalsFound) {
    if (s.relatedFixPlanId) ids.add(s.relatedFixPlanId);
  }
  return ids;
}
