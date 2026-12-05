import { NextRequest, NextResponse } from "next/server";
import { checkAdminSession } from "@/app/actions/admin-auth";
import {
  clearFinSightQueryLogs,
  getDefaultAdminConfig,
  getFinSightConfig,
  getFinSightQueryLogs,
  updateFinSightConfig,
} from "@/lib/finsight/admin-store";
import { getFinSightUsageSnapshot } from "@/lib/finsight/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function requireAdmin() {
  const session = await checkAdminSession();
  return session.isAuthenticated;
}

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const config = getFinSightConfig();
  const logs = getFinSightQueryLogs();
  const usage = getFinSightUsageSnapshot();

  const geminiKey = process.env.GEMINI_API_KEY?.trim() || "";
  const tavilyKey = process.env.TAVILY_API_KEY?.trim() || "";
  const maskKey = (k: string) =>
    k.length > 10 ? `${k.slice(0, 6)}...${k.slice(-4)}` : k ? "Configured" : "";

  return NextResponse.json({
    success: true,
    config,
    logs,
    usage,
    providers: {
      hasGeminiKey: Boolean(geminiKey),
      geminiKeyMasked: maskKey(geminiKey),
      geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3-flash-preview",
      hasTavilyKey: Boolean(tavilyKey),
      tavilyKeyMasked: maskKey(tavilyKey),
      activeSearchProvider: tavilyKey ? "Tavily" : "Live Web Discovery",
    },
  });
}

export async function PUT(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;

    if (body.action === "clear_logs") {
      clearFinSightQueryLogs();
      return NextResponse.json({ success: true, logs: [] });
    }

    if (body.action === "reset_defaults") {
      const reset = updateFinSightConfig(getDefaultAdminConfig());
      return NextResponse.json({ success: true, config: reset });
    }

    const updated = updateFinSightConfig(body);
    return NextResponse.json({ success: true, config: updated });
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request payload" },
      { status: 400 }
    );
  }
}

