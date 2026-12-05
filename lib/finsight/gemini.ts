import { getFinSightConfig } from "./admin-store";
import { sanitizeFinSightReport } from "./schema";
import { getSearchProvider, prioritizeAndIndexSources } from "./search";
import {
  FinSightProgressEvent,
  FinSightResponse,
  FinSightSource,
  RESEARCH_CATEGORIES,
  ResearchCategory,
} from "./types";

export class FinSightServiceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 500, code = "FINSIGHT_ERROR") {
    super(message);
    this.name = "FinSightServiceError";
    this.status = status;
    this.code = code;
  }
}

interface QueryPlan {
  category: ResearchCategory;
  region: string;
  isComparison: boolean;
  searchQueries: string[];
}

const DEFAULT_MODEL = "gemini-3-flash-preview";

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new FinSightServiceError(
      "Research AI service is not configured on the server (missing GEMINI_API_KEY).",
      503,
      "MISSING_API_KEY"
    );
  }
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  return { apiKey, model };
}

async function callGeminiJson<T>(
  prompt: string,
  systemInstruction: string,
  options?: { maxOutputTokens?: number; timeoutMs?: number }
): Promise<T> {
  const { apiKey, model } = getGeminiConfig();
  const controller = new AbortController();
  const timeoutMs = options?.timeoutMs ?? 28000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: options?.maxOutputTokens ?? 4096,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      if (res.status === 429) {
        throw new FinSightServiceError(
          "The free-tier AI research quota is currently exhausted. Please try again in a few minutes.",
          429,
          "QUOTA_EXHAUSTED"
        );
      }
      if (res.status === 503) {
        throw new FinSightServiceError(
          "The AI research model is experiencing temporary high demand. Please retry shortly.",
          503,
          "MODEL_UNAVAILABLE"
        );
      }
      throw new FinSightServiceError(
        `AI synthesis failed (${res.status}). ${errText.slice(0, 140)}`,
        502,
        "AI_PROVIDER_ERROR"
      );
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || "")
        .join("")
        .trim() || "";

    if (!rawText) {
      throw new FinSightServiceError(
        "The AI model returned an empty response. Please retry.",
        502,
        "EMPTY_AI_RESPONSE"
      );
    }

    // Strip markdown code fences if present despite responseMimeType
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    try {
      return JSON.parse(cleaned) as T;
    } catch {
      const firstBrace = cleaned.indexOf("{");
      const lastBrace = cleaned.lastIndexOf("}");
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      }
      throw new FinSightServiceError(
        "Failed to parse structured research report from AI response.",
        502,
        "INVALID_AI_JSON"
      );
    }
  } catch (err) {
    if (err instanceof FinSightServiceError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new FinSightServiceError(
        "Research request timed out while analysing sources. Please try a more specific query.",
        504,
        "AI_TIMEOUT"
      );
    }
    throw new FinSightServiceError(
      err instanceof Error ? err.message : "Unexpected AI service error.",
      500,
      "AI_UNKNOWN_ERROR"
    );
  } finally {
    clearTimeout(timer);
  }
}

function heuristicQueryPlan(
  query: string,
  explicitCategory?: ResearchCategory,
  explicitRegion = "IN"
): QueryPlan {
  const lower = query.toLowerCase();
  let category: ResearchCategory = explicitCategory || "industry";

  if (!explicitCategory) {
    if (
      /\b(rbi|sebi|npci|circular|guideline|regulation|compliance|act|license|kyc|fema|gst)\b/.test(
        lower
      )
    ) {
      category = "regulatory";
    } else if (
      /\b(funding|raised|series [a-f]|seed|valuation|investor|vc|acquisition|ipo)\b/.test(
        lower
      )
    ) {
      category = "funding";
    } else if (
      /\b(upi|payment|payments|lending|neobank|credit card|bnpl|banking|wallet)\b/.test(
        lower
      )
    ) {
      category = "payments";
    } else if (
      /\b(compare|vs|versus|razorpay|cashfree|paytm|phonepe|zerodha|groww|cred|pine labs|bharatpe|slice|jupiter)\b/.test(
        lower
      )
    ) {
      category = "company";
    } else if (
      /\b(market|nifty|sensex|repo rate|bond|yield|inflation|gdp|credit growth|liquidity)\b/.test(
        lower
      )
    ) {
      category = "markets";
    }
  }

  const isComparison = /\b(compare|vs|versus|difference between)\b/.test(lower);
  const region = /\b(us|usa|uk|europe|singapore|global)\b/.test(lower)
    ? explicitRegion === "IN" && !/\bindia\b/.test(lower)
      ? "Global"
      : explicitRegion
    : explicitRegion;

  const year = new Date().getFullYear();
  const base = query.replace(/[?]+$/, "").trim();
  const searchQueries = [
    base,
    category === "regulatory"
      ? `${base} official circular notification ${year}`
      : `${base} financial data report ${year}`,
  ];

  return { category, region, isComparison, searchQueries };
}

function getCategorySectionGuidance(category: ResearchCategory): string {
  switch (category) {
    case "company":
      return "Appropriate sections (include only those supported by sources): Company Overview, Business Model, Products & Services, Financial Performance, Competitors, Recent Developments, Business Risks.";
    case "regulatory":
      return "Appropriate sections (include only those supported by sources): Regulatory Background, Key Provisions, Effective Dates & Timelines, Affected Entities, Operational Implications, Compliance Considerations.";
    case "payments":
      return "Appropriate sections (include only those supported by sources): Ecosystem Overview, Key Infrastructure & Rails, Market Leaders & Share, Transaction Trends, Regulatory Framework, Outlook & Risks.";
    case "funding":
      return "Appropriate sections (include only those supported by sources): Funding Landscape, Notable Rounds & Valuations, Active Investors, Sector Themes, M&A / IPO Pipeline, Headwinds & Risks.";
    case "markets":
      return "Appropriate sections (include only those supported by sources): Market Overview, Macro & Policy Drivers, Sector Performance, Liquidity & Flows, Key Risks & Outlook.";
    case "industry":
    default:
      return "Appropriate sections (include only those supported by sources): Industry Overview, Key Drivers, Competitive Landscape, Monetization & Unit Economics, Regulatory Context, Risks & Outlook.";
  }
}

export async function runFinSightResearch(
  params: {
    query: string;
    category?: ResearchCategory;
    region: string;
    period: string;
  },
  onProgress?: (event: FinSightProgressEvent) => void
): Promise<FinSightResponse> {
  const { model } = getGeminiConfig();

  // Stage 1: Understanding query & planning searches
  onProgress?.({
    stage: 1,
    label: "Understanding your query",
    detail: "Classifying financial domain and planning targeted web searches",
  });

  const plan = heuristicQueryPlan(params.query, params.category, params.region);

  // Stage 2: Searching financial sources
  onProgress?.({
    stage: 2,
    label: "Searching financial sources",
    detail: "Querying live web and financial news sources",
  });

  const config = getFinSightConfig();
  const maxSources = config.maxSources || 10;

  const searchProvider = getSearchProvider();
  let rawResults = [];
  try {
    rawResults = await searchProvider.search(plan.searchQueries, {
      maxResults: maxSources,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "TAVILY_QUOTA_EXCEEDED") {
      throw new FinSightServiceError(
        "The web search quota is currently exhausted. Please try again later.",
        429,
        "SEARCH_QUOTA_EXHAUSTED"
      );
    }
    throw new FinSightServiceError(
      "Unable to retrieve live web sources right now. Please retry.",
      502,
      "SEARCH_ERROR"
    );
  }

  // Stage 3: Collecting & prioritizing relevant information
  onProgress?.({
    stage: 3,
    label: "Collecting relevant information",
    detail: "Deduplicating URLs and prioritizing official & regulatory disclosures",
  });

  const { sources, snippetsById } = prioritizeAndIndexSources(rawResults, maxSources);

  // Stage 4: Analysing financial findings with Gemini
  onProgress?.({
    stage: 4,
    label: "Analysing financial findings",
    detail: `Synthesizing evidence across ${sources.length} collected source(s)`,
  });

  const categoryLabel =
    RESEARCH_CATEGORIES.find((c) => c.id === plan.category)?.label ||
    "FinTech Industry";

  const sourceContext =
    sources.length > 0
      ? sources
          .map((s) => {
            const snippet = snippetsById.get(s.id) || s.description;
            return `[${s.id}] (${s.classification} | ${s.websiteName}${
              s.publishedAt ? ` | ${s.publishedAt}` : ""
            })\nTitle: ${s.title}\nExcerpt: ${snippet}`;
          })
          .join("\n\n")
      : "NO LIVE SOURCES RETRIEVED.";

  const systemInstruction = `You are FinSight, an institutional-grade financial research analyst integrated into Finsaar.
Your job is to produce a factual, structured financial research report grounded STRICTLY in the provided search sources.

NON-NEGOTIABLE FINANCIAL ACCURACY RULES:
1. Never invent financial metrics, revenue, profit, AUM, transaction volumes, funding rounds, valuations, or regulatory dates.
2. Only include a metric in "metrics" if a specific number is explicitly stated in the provided sources, and cite its exact sourceId (e.g. "S1").
3. Preserve original reporting periods, currencies, units, and reporting basis (e.g., standalone vs consolidated, FY24 vs Q3 FY25, audited vs unaudited/estimate).
4. Never fabricate URLs or cite source IDs that do not exist in the provided source list.
5. Do NOT give personalized investment advice, Buy/Sell/Hold ratings, or guaranteed return claims.
6. If evidence is missing, conflicting, or only from secondary media, explicitly state that in "limitations".
7. Distinguish between an announcement date, an effective date, and an article publication date in "developments".
8. ${getCategorySectionGuidance(plan.category)}
9. ${
    plan.isComparison
      ? 'The query asks for a comparison: populate "comparison" with entities and supported comparison dimensions (Business Model, Product Offerings, Positioning, Financial Performance, Market Segments, Funding, Geographic Presence). Use "Not disclosed in retrieved sources" when a cell lacks evidence.'
      : 'Set "comparison" to null unless the query explicitly compares two or more entities.'
  }`;

  const prompt = `Research Query: "${params.query}"
Category: ${categoryLabel} (${plan.category})
Region Focus: ${plan.region}
Time Period Focus: ${params.period}

COLLECTED SOURCES:
${sourceContext}

Return ONLY valid JSON matching this exact schema:
{
  "title": "Concise, professional report title",
  "summary": "Factual executive summary (100-180 words, no fluff or generic intro)",
  "highlights": [
    {
      "heading": "Short finding title",
      "finding": "Specific factual financial development",
      "periodOrDate": "Exact reporting period or date",
      "sourceIds": ["S1"],
      "evidence": "Primary-source supported | Independently corroborated | Secondary-source reported | Uncertain or unsupported"
    }
  ],
  "sections": [
    {
      "title": "Section Title",
      "content": "Concise, analytical paragraph grounded in sources",
      "keyPoints": ["Optional bullet point"],
      "sourceIds": ["S1", "S2"]
    }
  ],
  "metrics": [
    {
      "label": "Metric Name (e.g. Revenue, UPI Volume)",
      "value": "Numeric or formatted value",
      "currency": "INR | USD | etc. (omit if count/percentage)",
      "unit": "Cr | Billion | Million | % | etc.",
      "reportingPeriod": "e.g. FY25 or Oct 2026",
      "reportingBasis": "e.g. Consolidated / Audited / Estimate",
      "publishedAt": "YYYY-MM-DD if known",
      "sourceId": "S1"
    }
  ],
  "developments": [
    {
      "heading": "Development headline",
      "summary": "Brief factual summary",
      "announcementDate": "YYYY-MM-DD or Month Year",
      "effectiveDate": "Optional effective date",
      "publishedAt": "Optional source publication date",
      "sourceId": "S1"
    }
  ],
  "comparison": null,
  "limitations": [
    {
      "label": "Insufficient evidence | Conflicting sources | Secondary-source reporting | Data not publicly disclosed | Reporting period unavailable",
      "detail": "Specific explanation of what could not be verified"
    }
  ]
}`;

  const rawReport = await callGeminiJson<unknown>(prompt, systemInstruction, {
    maxOutputTokens: 4500,
    timeoutMs: 30000,
  });

  // Stage 5: Preparing & validating report
  onProgress?.({
    stage: 5,
    label: "Preparing your research report",
    detail: "Validating citations, metrics, and structural integrity",
  });

  const sanitizedReport = sanitizeFinSightReport(
    rawReport,
    sources,
    params.query
  );

  return {
    success: true,
    report: sanitizedReport,
    sources,
    meta: {
      query: params.query,
      category: plan.category,
      categoryLabel,
      region: plan.region,
      generatedAt: new Date().toISOString(),
      sourcesCount: sources.length,
      searchProvider: searchProvider.name,
      model,
    },
  };
}

export type { FinSightSource };

