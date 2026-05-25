/**
 * GEO Visibility Tool — Evidence Scan API Route
 * Server-side page fetcher to bypass browser CORS restrictions.
 * Accepts a URL, fetches it, and returns the HTML content.
 */

import { NextRequest, NextResponse } from "next/server";

const TIMEOUT_MS = 12_000;
const MAX_BYTES = 2_000_000; // 2 MB cap per page
const USER_AGENT =
  "GEOVisibilityBot/2.0 (evidence-scan; +https://geo-visibility.tool/bot)";

interface ScanRequestBody {
  url?: string;
}

interface ScanSuccessResponse {
  html: string;
  statusCode: number;
  finalUrl: string;
  contentType: string;
}

interface ScanErrorResponse {
  error: string;
}

export async function POST(
  req: NextRequest
): Promise<NextResponse<ScanSuccessResponse | ScanErrorResponse>> {
  // Parse body
  let body: ScanRequestBody;
  try {
    body = (await req.json()) as ScanRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { url } = body;
  if (!url || typeof url !== "string") {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  // Validate URL
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return NextResponse.json({ error: "Invalid URL format" }, { status: 400 });
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    return NextResponse.json(
      { error: "Only http:// and https:// URLs are supported" },
      { status: 400 }
    );
  }

  // Abort controller for timeout
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(parsed.href, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
        "Cache-Control": "no-cache",
      },
      signal: controller.signal,
      redirect: "follow",
    });

    clearTimeout(timer);

    const contentType = res.headers.get("content-type") ?? "";

    // Skip non-HTML responses (images, PDFs, etc.)
    if (
      !contentType.includes("text/html") &&
      !contentType.includes("application/xhtml") &&
      contentType !== ""
    ) {
      return NextResponse.json(
        { error: `Non-HTML content type: ${contentType}` },
        { status: 415 }
      );
    }

    // Read body with size cap
    const reader = res.body?.getReader();
    if (!reader) {
      return NextResponse.json({ error: "No response body" }, { status: 502 });
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BYTES) {
        reader.cancel().catch(() => undefined);
        break;
      }
      chunks.push(value);
    }

    // Merge chunks
    const merged = new Uint8Array(chunks.reduce((a, c) => a + c.byteLength, 0));
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const html = new TextDecoder("utf-8", { fatal: false }).decode(merged);

    return NextResponse.json({
      html,
      statusCode: res.status,
      finalUrl: res.url,
      contentType,
    });
  } catch (err) {
    clearTimeout(timer);
    const msg = err instanceof Error ? err.message : String(err);
    const isAbort = msg.includes("abort") || msg.includes("AbortError");
    return NextResponse.json(
      { error: isAbort ? `Request timed out after ${TIMEOUT_MS / 1000}s` : msg },
      { status: 504 }
    );
  }
}
