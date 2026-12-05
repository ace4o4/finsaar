import { NextResponse } from "next/server";
import { getFinSightConfig } from "@/lib/finsight/admin-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const config = getFinSightConfig();
  return NextResponse.json({
    enabled: config.enabled,
    pausedMessage: config.pausedMessage,
    defaultRegion: config.defaultRegion,
    showHotTopics: config.showHotTopics,
    enabledCategories: config.enabledCategories,
    hotTopics: config.hotTopics.filter((t) => t.active),
  });
}

