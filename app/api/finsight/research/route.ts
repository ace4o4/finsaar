import { NextRequest, NextResponse } from "next/server";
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

  const wantsStream =
    req.headers.get("accept")?.includes("text/event-stream") ||
    req.nextUrl.searchParams.get("stream") === "true";

  if (!wantsStream) {
    try {
      const result = await runFinSightResearch(validated.data);
      return NextResponse.json(result);
    } catch (err) {
      if (err instanceof FinSightServiceError) {
        return NextResponse.json(
          { success: false, error: err.message, code: err.code },
          { status: err.status }
        );
      }
      return NextResponse.json(
        {
          success: false,
          error: "An unexpected error occurred while running financial research.",
        },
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
        const result = await runFinSightResearch(validated.data, (progress) => {
          sendEvent("progress", progress);
        });
        sendEvent("complete", result);
      } catch (err) {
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
            error:
              "An unexpected error occurred while running financial research.",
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

