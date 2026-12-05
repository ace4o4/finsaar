import fs from "fs";
import path from "path";
import { RESEARCH_CATEGORIES, ResearchCategory } from "./types";

export interface FinSightHotTopic {
  id: string;
  title: string;
  subtitle: string;
  query: string;
  category: ResearchCategory;
  tag: string;
  active: boolean;
}

export interface FinSightQueryLog {
  id: string;
  timestamp: string;
  query: string;
  category: string;
  region?: string;
  sourcesCount: number;
  provider: string;
  model?: string;
  durationMs?: number;
  status: "success" | "error";
  errorMessage?: string;
}

export interface FinSightAdminConfig {
  enabled: boolean;
  pausedMessage: string;
  defaultRegion: string;
  dailyBudget: number;
  hourlyIpLimit: number;
  maxSources: number;
  showHotTopics: boolean;
  enabledCategories: ResearchCategory[];
  hotTopics: FinSightHotTopic[];
}

interface FinSightPersistedState {
  config: FinSightAdminConfig;
  logs: FinSightQueryLog[];
}

export const DEFAULT_HOT_TOPICS: FinSightHotTopic[] = [
  {
    id: "topic-upi",
    title: "India's Digital Payments & UPI Ecosystem",
    subtitle:
      "UPI transaction growth, NPCI initiatives, and merchant monetization shifts.",
    query: "Analyse India's digital payments ecosystem",
    category: "payments",
    tag: "Hot Topic",
    active: true,
  },
  {
    id: "topic-rbi-lending",
    title: "Latest RBI Digital Lending Guidelines",
    subtitle:
      "Key provisions, FLDG norms, KFS mandates, and compliance impact for fintechs.",
    query: "Research the latest RBI digital lending guidelines",
    category: "regulatory",
    tag: "Regulatory",
    active: true,
  },
  {
    id: "topic-razorpay-cashfree",
    title: "Razorpay vs Cashfree",
    subtitle:
      "Side-by-side comparison of business models, products, and market positioning.",
    query: "Compare Razorpay and Cashfree",
    category: "company",
    tag: "Comparison",
    active: true,
  },
  {
    id: "topic-funding",
    title: "Indian FinTech Funding Developments",
    subtitle:
      "Recent venture rounds, investor focus on profitability, and M&A activity.",
    query: "Find recent funding developments in Indian fintech",
    category: "funding",
    tag: "Funding",
    active: true,
  },
  {
    id: "topic-rbi-policy",
    title: "RBI Monetary Policy & Credit Growth",
    subtitle:
      "Repo rate stance, NBFC liquidity conditions, and banking credit trends.",
    query: "Analyse RBI monetary policy stance and India credit growth trends",
    category: "markets",
    tag: "Markets",
    active: true,
  },
  {
    id: "topic-aa-embedded",
    title: "Account Aggregator & Embedded Finance",
    subtitle:
      "Consent-based financial data sharing and adoption across Indian lenders.",
    query: "Analyse India Account Aggregator and embedded finance adoption",
    category: "industry",
    tag: "Ecosystem",
    active: true,
  },
];

export function getDefaultAdminConfig(): FinSightAdminConfig {
  return {
    enabled: true,
    pausedMessage:
      "FinSight AI Research is temporarily paused for scheduled maintenance. Please check back shortly.",
    defaultRegion: "IN",
    dailyBudget: Number(process.env.FINSIGHT_DAILY_BUDGET || 150),
    hourlyIpLimit: Number(process.env.FINSIGHT_IP_HOURLY_LIMIT || 15),
    maxSources: 10,
    showHotTopics: true,
    enabledCategories: RESEARCH_CATEGORIES.map((c) => c.id),
    hotTopics: DEFAULT_HOT_TOPICS,
  };
}

const DATA_DIR = path.join(process.cwd(), "data");
const CONFIG_FILE = path.join(DATA_DIR, "finsight-config.json");

let memoryState: FinSightPersistedState | null = null;

function readStateFromDisk(): FinSightPersistedState {
  if (memoryState) return memoryState;

  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = fs.readFileSync(CONFIG_FILE, "utf8");
      const parsed = JSON.parse(raw) as Partial<FinSightPersistedState>;
      const defaults = getDefaultAdminConfig();
      const merged: FinSightPersistedState = {
        config: {
          ...defaults,
          ...(parsed.config || {}),
          enabledCategories: Array.isArray(parsed.config?.enabledCategories)
            ? parsed.config!.enabledCategories
            : defaults.enabledCategories,
          hotTopics: Array.isArray(parsed.config?.hotTopics)
            ? parsed.config!.hotTopics
            : defaults.hotTopics,
        },
        logs: Array.isArray(parsed.logs) ? parsed.logs.slice(0, 50) : [],
      };
      memoryState = merged;
      return merged;
    }
  } catch {
    // fallback to defaults if disk read fails
  }

  memoryState = {
    config: getDefaultAdminConfig(),
    logs: [],
  };
  return memoryState;
}

function writeStateToDisk(state: FinSightPersistedState): void {
  memoryState = state;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // In read-only serverless environments, keep in-memory state
  }
}

export function getFinSightConfig(): FinSightAdminConfig {
  return readStateFromDisk().config;
}

export function updateFinSightConfig(
  next: Partial<FinSightAdminConfig>
): FinSightAdminConfig {
  const current = readStateFromDisk();
  const defaults = getDefaultAdminConfig();
  const validCategories = new Set(RESEARCH_CATEGORIES.map((c) => c.id));

  const updated: FinSightAdminConfig = {
    enabled:
      typeof next.enabled === "boolean" ? next.enabled : current.config.enabled,
    pausedMessage:
      typeof next.pausedMessage === "string" && next.pausedMessage.trim()
        ? next.pausedMessage.trim().slice(0, 300)
        : current.config.pausedMessage || defaults.pausedMessage,
    defaultRegion:
      typeof next.defaultRegion === "string" && next.defaultRegion.trim()
        ? next.defaultRegion.trim().slice(0, 16)
        : current.config.defaultRegion,
    dailyBudget:
      typeof next.dailyBudget === "number" && Number.isFinite(next.dailyBudget)
        ? Math.min(Math.max(Math.round(next.dailyBudget), 1), 5000)
        : current.config.dailyBudget,
    hourlyIpLimit:
      typeof next.hourlyIpLimit === "number" &&
      Number.isFinite(next.hourlyIpLimit)
        ? Math.min(Math.max(Math.round(next.hourlyIpLimit), 1), 500)
        : current.config.hourlyIpLimit,
    maxSources:
      typeof next.maxSources === "number" && Number.isFinite(next.maxSources)
        ? Math.min(Math.max(Math.round(next.maxSources), 3), 15)
        : current.config.maxSources,
    showHotTopics:
      typeof next.showHotTopics === "boolean"
        ? next.showHotTopics
        : current.config.showHotTopics,
    enabledCategories: Array.isArray(next.enabledCategories)
      ? next.enabledCategories.filter((c) => validCategories.has(c))
      : current.config.enabledCategories,
    hotTopics: Array.isArray(next.hotTopics)
      ? next.hotTopics
          .filter(
            (t) =>
              t &&
              typeof t.title === "string" &&
              t.title.trim() &&
              typeof t.query === "string" &&
              t.query.trim()
          )
          .map((t, idx) => ({
            id: (t.id || `topic-${Date.now()}-${idx}`).trim(),
            title: t.title.trim().slice(0, 120),
            subtitle: (t.subtitle || "").trim().slice(0, 220),
            query: t.query.trim().slice(0, 500),
            category: validCategories.has(t.category) ? t.category : "industry",
            tag: (t.tag || "Featured").trim().slice(0, 32),
            active: typeof t.active === "boolean" ? t.active : true,
          }))
      : current.config.hotTopics,
  };

  writeStateToDisk({ ...current, config: updated });
  return updated;
}

export function recordFinSightQueryLog(
  entry: Omit<FinSightQueryLog, "id" | "timestamp">
): void {
  const current = readStateFromDisk();
  const nextLog: FinSightQueryLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  const nextLogs = [nextLog, ...current.logs].slice(0, 50);
  writeStateToDisk({ ...current, logs: nextLogs });
}

export function getFinSightQueryLogs(): FinSightQueryLog[] {
  return readStateFromDisk().logs;
}

export function clearFinSightQueryLogs(): void {
  const current = readStateFromDisk();
  writeStateToDisk({ ...current, logs: [] });
}

