/**
 * GEO Visibility Tool — Web Crawler
 * Discovers and fetches pages from a website via the /api/scan server route.
 * Stays same-domain, skips binary files, respects a page limit.
 */

// ── File/extension skip list ──────────────────────────────────
const SKIP_EXT =
  /\.(pdf|jpg|jpeg|png|gif|webp|svg|css|js|jsx|ts|tsx|zip|rar|tar|gz|doc|docx|xls|xlsx|ppt|pptx|mp4|mp3|wav|ogg|ico|woff|woff2|ttf|eot|otf|json|xml|rss|atom|txt|csv|apk|exe|dmg)(\?.*)?$/i;

// ── Priority keyword scoring ──────────────────────────────────
const PRIORITY_PATTERNS: { re: RegExp; score: number }[] = [
  { re: /\babout\b/i,                              score: 12 },
  { re: /\bfaq\b/i,                                score: 11 },
  { re: /\bcontact\b/i,                            score: 10 },
  { re: /\bservice/i,                              score: 9  },
  { re: /\brecruit/i,                              score: 9  },
  { re: /\bstaffing/i,                             score: 9  },
  { re: /\bpayroll/i,                              score: 8  },
  { re: /\beor\b|\bemployer.of.record\b/i,         score: 8  },
  { re: /\bcase.stud/i,                            score: 8  },
  { re: /\btestimonial/i,                          score: 7  },
  { re: /\baward/i,                                score: 7  },
  { re: /\baccreditat/i,                           score: 7  },
  { re: /\bteam\b|\bleadership\b/i,                score: 6  },
  { re: /\binsight/i,                              score: 5  },
  { re: /\bblog\b/i,                               score: 5  },
  { re: /\bprivacy/i,                              score: 5  },
  { re: /\bterms\b/i,                              score: 4  },
  { re: /\bsolution/i,                             score: 4  },
];

function priorityScore(url: string): number {
  const path = url.toLowerCase();
  return PRIORITY_PATTERNS.reduce(
    (acc, { re, score }) => (re.test(path) ? acc + score : acc),
    0
  );
}

// ── Types ─────────────────────────────────────────────────────
export interface PageFetchResult {
  url: string;
  html: string;
  statusCode: number;
  finalUrl: string;
  error?: string;
}

export interface CrawlProgress {
  stage: string;
  currentUrl: string;
  pagesDiscovered: number;
  pagesScanned: number;
  totalPages: number;
}

// ── Internal fetch via server API route ───────────────────────
async function fetchViaApi(url: string): Promise<PageFetchResult> {
  try {
    const res = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });

    const data = (await res.json()) as {
      html?: string;
      statusCode?: number;
      finalUrl?: string;
      error?: string;
    };

    if (data.error) {
      return { url, html: "", statusCode: 0, finalUrl: url, error: data.error };
    }

    return {
      url,
      html: data.html ?? "",
      statusCode: data.statusCode ?? 0,
      finalUrl: data.finalUrl ?? url,
    };
  } catch (err) {
    return {
      url,
      html: "",
      statusCode: 0,
      finalUrl: url,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

// ── Link extractor ────────────────────────────────────────────
function extractInternalLinks(html: string, baseUrl: string): string[] {
  const seen = new Set<string>();
  const links: string[] = [];

  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    return links;
  }

  const hrefRe = /href=["']([^"'#?]+)/gi;
  let m: RegExpExecArray | null;

  while ((m = hrefRe.exec(html)) !== null) {
    const raw = m[1].trim();
    if (!raw) continue;
    if (/^(mailto:|tel:|javascript:|data:|#)/i.test(raw)) continue;

    let parsed: URL;
    try {
      parsed = new URL(raw, baseUrl);
    } catch {
      continue;
    }

    // Same domain only (allow www ↔ non-www)
    const rawHost = parsed.hostname.replace(/^www\./, "");
    const baseHost = base.hostname.replace(/^www\./, "");
    if (rawHost !== baseHost) continue;

    // Skip binary/static files
    if (SKIP_EXT.test(parsed.pathname)) continue;

    // Normalise: drop trailing slash, strip query/hash
    const clean =
      parsed.origin +
      (parsed.pathname === "/" ? "/" : parsed.pathname.replace(/\/$/, ""));

    // Skip homepage duplicates and already-seen
    const isHome =
      clean === base.origin || clean === base.origin + "/";
    if (isHome || seen.has(clean)) continue;

    seen.add(clean);
    links.push(clean);
  }

  return links;
}

// ── Main crawl function ───────────────────────────────────────
export async function crawlWebsite(
  websiteUrl: string,
  maxPages = 12,
  onProgress?: (p: CrawlProgress) => void
): Promise<PageFetchResult[]> {
  // Normalise input URL
  const normalised = /^https?:\/\//i.test(websiteUrl)
    ? websiteUrl
    : `https://${websiteUrl}`;

  const results: PageFetchResult[] = [];

  // ── Step 1: Fetch homepage ───────────────────────────────
  onProgress?.({
    stage: "Fetching homepage…",
    currentUrl: normalised,
    pagesDiscovered: 0,
    pagesScanned: 0,
    totalPages: 1,
  });

  const homepage = await fetchViaApi(normalised);
  results.push(homepage);

  if (homepage.error || !homepage.html) {
    return results;
  }

  // ── Step 2: Discover internal pages ─────────────────────
  const baseForLinks = homepage.finalUrl || normalised;
  const allLinks = extractInternalLinks(homepage.html, baseForLinks);

  // Sort by priority score, take up to (maxPages - 1)
  const queue = allLinks
    .map((url) => ({ url, score: priorityScore(url) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, maxPages - 1)
    .map((x) => x.url);

  const totalPages = queue.length + 1; // +1 for homepage

  onProgress?.({
    stage: `Discovered ${queue.length} pages to scan…`,
    currentUrl: "",
    pagesDiscovered: queue.length,
    pagesScanned: 1,
    totalPages,
  });

  // ── Step 3: Fetch each discovered page ───────────────────
  for (let i = 0; i < queue.length; i++) {
    const url = queue[i];

    onProgress?.({
      stage: `Scanning page ${i + 2} of ${totalPages}…`,
      currentUrl: url,
      pagesDiscovered: queue.length,
      pagesScanned: i + 1,
      totalPages,
    });

    const result = await fetchViaApi(url);
    results.push(result);

    // Polite 250 ms delay between requests
    await new Promise<void>((r) => setTimeout(r, 250));
  }

  return results;
}
