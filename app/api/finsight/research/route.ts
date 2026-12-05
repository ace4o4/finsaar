import { NextRequest, NextResponse } from "next/server";
import {
  getFinSightConfig,
  recordFinSightQueryLog,
} from "@/lib/finsight/admin-store";
import { FinSightServiceError, runFinSightResearch } from "@/lib/finsight/gemini";
import { checkFinSightRateLimit } from "@/lib/finsight/rate-limit";
import { validateResearchRequest } from "@/lib/finsight/schema";

export const runtime = "nodejs";
export const maxDuration = 60;

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip") || "local";
}

export async function POST(req: NextRequest) {
  const config = getFinSightConfig();
  if (!config.enabled) {
    return NextResponse.json(
      {
        success: false,
        error: config.pausedMessage,
        code: "FINSIGHT_PAUSED",
      },
      { status: 503 }
    );
  }

  const clientIp = getClientIp(req);
  const rate = checkFinSightRateLimit(clientIp);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: rate.reason },
      {
        status: 429,
        headers: rate.retryAfterSeconds
          ? { "Retry-After": String(rate.retryAfterSeconds) }
          : undefined,
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const validated = validateResearchRequest(body);
  if (!validated.ok) {
    return NextResponse.json(
      { success: false, error: validated.error },
      { status: 400 }
    );
  }

  const researchParams = {
    ...validated.data,
    region:
      validated.data.region === "IN" && config.defaultRegion
        ? config.defaultRegion
        : validated.data.region,
  };

  const wantsStream =
    req.headers.get("accept")?.includes("text/event-stream") ||
    req.nextUrl.searchParams.get("stream") === "true";

  const startedAt = Date.now();

  if (!wantsStream) {
    try {
      const result = await runFinSightResearch(researchParams);
      recordFinSightQueryLog({
        query: researchParams.query,
        category: result.meta.categoryLabel,
        region: result.meta.region,
        sourcesCount: result.meta.sourcesCount,
        provider: result.meta.searchProvider,
        model: result.meta.model,
        durationMs: Date.now() - startedAt,
        status: "success",
      });
      return NextResponse.json(result);
    } catch (err) {
      const message =
        err instanceof FinSightServiceError
          ? err.message
          : "An unexpected error occurred while running financial research.";
      recordFinSightQueryLog({
        query: researchParams.query,
        category: researchParams.category || "Auto-detect",
        region: researchParams.region,
        sourcesCount: 0,
        provider: process.env.TAVILY_API_KEY?.trim()
          ? "Tavily"
          : "Live Web Discovery",
        model: process.env.GEMINI_MODEL?.trim() || "gemini-3-flash-preview",
        durationMs: Date.now() - startedAt,
        status: "error",
        errorMessage: message,
      });
      if (err instanceof FinSightServiceError) {
        return NextResponse.json(
          { success: false, error: err.message, code: err.code },
          { status: err.status }
        );
      }
      return NextResponse.json(
        { success: false, error: message },
        { status: 500 }
      );
    }
  }

  // Server-Sent Events (SSE) stream for real backend progress updates
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        );
      };

      try {
        const result = await runFinSightResearch(researchParams, (progress) => {
          sendEvent("progress", progress);
        });
        recordFinSightQueryLog({
          query: researchParams.query,
          category: result.meta.categoryLabel,
          region: result.meta.region,
          sourcesCount: result.meta.sourcesCount,
          provider: result.meta.searchProvider,
          model: result.meta.model,
          durationMs: Date.now() - startedAt,
          status: "success",
        });
        sendEvent("complete", result);
      } catch (err) {
        const message =
          err instanceof FinSightServiceError
            ? err.message
            : "An unexpected error occurred while running financial research.";
        recordFinSightQueryLog({
          query: researchParams.query,
          category: researchParams.category || "Auto-detect",
          region: researchParams.region,
          sourcesCount: 0,
          provider: process.env.TAVILY_API_KEY?.trim()
            ? "Tavily"
            : "Live Web Discovery",
          model: process.env.GEMINI_MODEL?.trim() || "gemini-3-flash-preview",
          durationMs: Date.now() - startedAt,
          status: "error",
          errorMessage: message,
        });

        if (err instanceof FinSightServiceError) {
          sendEvent("error", {
            success: false,
            error: err.message,
            code: err.code,
            status: err.status,
          });
        } else {
          sendEvent("error", {
            success: false,
            error: message,
            status: 500,
          });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
