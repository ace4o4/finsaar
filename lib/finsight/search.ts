import { FinSightSource, SourceClassification } from "./types";

export interface RawSearchResult {
  title: string;
  url: string;
  content: string;
  publishedAt?: string;
  score?: number;
}

export interface SearchProvider {
  readonly name: string;
  search(queries: string[], options?: { maxResults?: number }): Promise<RawSearchResult[]>;
}

const OFFICIAL_REGULATOR_DOMAINS = [
  "rbi.org.in",
  "sebi.gov.in",
  "npci.org.in",
  "mca.gov.in",
  "incometaxindia.gov.in",
  "gst.gov.in",
  "pib.gov.in",
  "irdai.gov.in",
  "pfrda.org.in",
  "sec.gov",
  "federalreserve.gov",
  "imf.org",
  "worldbank.org",
  "bis.org",
];

const FINANCIAL_MEDIA_DOMAINS = [
  "livemint.com",
  "economictimes.indiatimes.com",
  "moneycontrol.com",
  "business-standard.com",
  "reuters.com",
  "bloomberg.com",
  "ft.com",
  "wsj.com",
  "cnbc.com",
  "entrackr.com",
  "inc42.com",
  "yourstory.com",
  "themorningcontext.com",
  "finshots.in",
];

function extractDomain(urlStr: string): string {
  try {
    const u = new URL(urlStr);
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "web";
  }
}

export function classifySource(urlStr: string, title: string): {
  classification: SourceClassification;
  priority: number;
} {
  const domain = extractDomain(urlStr);
  const lowerTitle = title.toLowerCase();

  if (
    OFFICIAL_REGULATOR_DOMAINS.some(
      (d) => domain === d || domain.endsWith(`.${d}`)
    ) ||
    domain.endsWith(".gov.in") ||
    domain.endsWith(".gov")
  ) {
    return { classification: "Regulator", priority: 100 };
  }

  if (
    lowerTitle.includes("annual report") ||
    lowerTitle.includes("investor presentation") ||
    lowerTitle.includes("financial results") ||
    lowerTitle.includes("q1 ") ||
    lowerTitle.includes("q2 ") ||
    lowerTitle.includes("q3 ") ||
    lowerTitle.includes("q4 ") ||
    lowerTitle.includes("fy2") ||
    domain.startsWith("ir.") ||
    domain.startsWith("investor.")
  ) {
    return { classification: "Official Disclosure", priority: 90 };
  }

  if (
    lowerTitle.includes("press release") ||
    lowerTitle.includes("official blog") ||
    urlStr.includes("/newsroom") ||
    urlStr.includes("/press")
  ) {
    return { classification: "Company Report", priority: 80 };
  }

  if (
    FINANCIAL_MEDIA_DOMAINS.some(
      (d) => domain === d || domain.endsWith(`.${d}`)
    )
  ) {
    return { classification: "Financial Media", priority: 70 };
  }

  if (
    domain.includes("pwc") ||
    domain.includes("deloitte") ||
    domain.includes("kpmg") ||
    domain.includes("ey.com") ||
    domain.includes("mckinsey") ||
    domain.includes("bain") ||
    domain.includes("bcg") ||
    domain.includes("crisil") ||
    domain.includes("icra")
  ) {
    return { classification: "Industry Research", priority: 75 };
  }

  return { classification: "Web Source", priority: 40 };
}

function normalizeUrlForDedup(urlStr: string): string {
  try {
    const u = new URL(urlStr);
    u.hash = "";
    const params = new URLSearchParams(u.search);
    for (const key of Array.from(params.keys())) {
      if (key.startsWith("utm_") || key === "ref" || key === "source") {
        params.delete(key);
      }
    }
    u.search = params.toString();
    return u.toString().replace(/\/$/, "");
  } catch {
    return urlStr.trim();
  }
}

export function prioritizeAndIndexSources(
  rawResults: RawSearchResult[],
  limit = 10
): { sources: FinSightSource[]; snippetsById: Map<string, string> } {
  const deduped = new Map<string, RawSearchResult & { priority: number; classification: SourceClassification }>();

  for (const item of rawResults) {
    if (!item.url || !item.url.startsWith("http")) continue;
    const norm = normalizeUrlForDedup(item.url);
    const { classification, priority } = classifySource(item.url, item.title || "");
    const existing = deduped.get(norm);
    if (!existing || (item.content?.length || 0) > (existing.content?.length || 0)) {
      deduped.set(norm, {
        ...item,
        priority: priority + (item.score ? Math.min(item.score * 10, 15) : 0),
        classification,
      });
    }
  }

  const sorted = Array.from(deduped.values())
    .sort((a, b) => b.priority - a.priority)
    .slice(0, limit);

  const snippetsById = new Map<string, string>();
  const sources: FinSightSource[] = sorted.map((item, idx) => {
    const id = `S${idx + 1}`;
    const websiteName = extractDomain(item.url);
    const cleanContent = (item.content || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 1200);
    snippetsById.set(id, cleanContent);

    return {
      id,
      title: (item.title || websiteName).trim(),
      url: item.url,
      websiteName,
      classification: item.classification,
      publishedAt: item.publishedAt || undefined,
      description: cleanContent.slice(0, 220) + (cleanContent.length > 220 ? "..." : ""),
    };
  });

  return { sources, snippetsById };
}

class TavilySearchProvider implements SearchProvider {
  readonly name = "Tavily";
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async search(
    queries: string[],
    options?: { maxResults?: number }
  ): Promise<RawSearchResult[]> {
    const maxPerQuery = Math.max(3, Math.ceil((options?.maxResults ?? 8) / queries.length));
    const results: RawSearchResult[] = [];

    const calls = queries.slice(0, 3).map(async (query) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch("https://api.tavily.com/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            api_key: this.apiKey,
            query,
            search_depth: "advanced",
            max_results: maxPerQuery,
            include_answer: false,
            include_raw_content: false,
          }),
        });

        if (!res.ok) {
          const text = await res.text().catch(() => "");
          if (res.status === 429 || res.status === 432) {
            throw new Error("TAVILY_QUOTA_EXCEEDED");
          }
          throw new Error(`Tavily error (${res.status}): ${text.slice(0, 150)}`);
        }

        const data = (await res.json()) as {
          results?: Array<{
            title?: string;
            url?: string;
            content?: string;
            published_date?: string;
            score?: number;
          }>;
        };

        for (const r of data.results || []) {
          if (r.url && r.title) {
            results.push({
              title: r.title,
              url: r.url,
              content: r.content || "",
              publishedAt: r.published_date || undefined,
              score: r.score,
            });
          }
        }
      } finally {
        clearTimeout(timer);
      }
    });

    await Promise.all(calls);
    return results;
  }
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Live web discovery fallback when TAVILY_API_KEY is not configured.
 * Uses DuckDuckGo HTML search + Bing News RSS to gather real, verifiable URLs & snippets.
 */
class LiveWebDiscoveryProvider implements SearchProvider {
  readonly name = "Live Web Discovery";

  async search(queries: string[]): Promise<RawSearchResult[]> {
    const results: RawSearchResult[] = [];

    const tasks = queries.slice(0, 3).flatMap((q) => [
      this.searchDuckDuckGoHtml(q),
      this.searchBingNewsRss(q),
    ]);

    const settled = await Promise.allSettled(tasks);
    for (const s of settled) {
      if (s.status === "fulfilled") {
        results.push(...s.value);
      }
    }

    return results;
  }

  private async searchDuckDuckGoHtml(query: string): Promise<RawSearchResult[]> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        },
      });
      if (!res.ok) return [];
      const html = await res.text();
      const out: RawSearchResult[] = [];

      const blockRegex =
        /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
      let match: RegExpExecArray | null;
      while ((match = blockRegex.exec(html)) !== null && out.length < 6) {
        let href = match[1];
        if (href.includes("uddg=")) {
          try {
            const parsed = new URL(
              href.startsWith("//") ? `https:${href}` : href
            );
            const realUrl = parsed.searchParams.get("uddg");
            if (realUrl) href = realUrl;
          } catch {
            // keep original
          }
        }
        if (href.startsWith("http")) {
          out.push({
            title: decodeHtmlEntities(match[2]),
            url: href,
            content: decodeHtmlEntities(match[3]),
          });
        }
      }
      return out;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  private async searchBingNewsRss(query: string): Promise<RawSearchResult[]> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const url = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
      });
      if (!res.ok) return [];
      const xml = await res.text();
      const out: RawSearchResult[] = [];
      const itemRegex = /<item>([\s\S]*?)<\/item>/g;
      let m: RegExpExecArray | null;

      while ((m = itemRegex.exec(xml)) !== null && out.length < 5) {
        const block = m[1];
        const title = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "";
        const link = block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "";
        const desc =
          block.match(/<description>([\s\S]*?)<\/description>/)?.[1] || "";
        const pubDate =
          block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || undefined;

        let cleanUrl = decodeHtmlEntities(link);
        if (cleanUrl.includes("url=")) {
          try {
            const u = new URL(cleanUrl);
            const target = u.searchParams.get("url");
            if (target) cleanUrl = target;
          } catch {
            // keep original
          }
        }

        if (cleanUrl.startsWith("http") && title) {
          out.push({
            title: decodeHtmlEntities(title),
            url: cleanUrl,
            content: decodeHtmlEntities(desc),
            publishedAt: pubDate ? new Date(pubDate).toISOString().slice(0, 10) : undefined,
          });
        }
      }
      return out;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }
}

export function getSearchProvider(): SearchProvider {
  const tavilyKey = process.env.TAVILY_API_KEY?.trim();
  if (tavilyKey) {
    return new TavilySearchProvider(tavilyKey);
  }
  return new LiveWebDiscoveryProvider();
}

