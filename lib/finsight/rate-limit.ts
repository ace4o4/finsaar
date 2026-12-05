import { getFinSightConfig } from "./admin-store";

interface RateBucket {
  count: number;
  resetAt: number;
}

const ipBuckets = new Map<string, RateBucket>();

let dailyUsage = {
  dateKey: new Date().toISOString().slice(0, 10),
  count: 0,
};

const IP_WINDOW_MS = 60 * 60 * 1000; // 1 hour

export function getFinSightUsageSnapshot() {
  const today = new Date().toISOString().slice(0, 10);
  if (dailyUsage.dateKey !== today) {
    dailyUsage = { dateKey: today, count: 0 };
  }
  const config = getFinSightConfig();
  return {
    dateKey: dailyUsage.dateKey,
    todayCount: dailyUsage.count,
    dailyBudget: config.dailyBudget,
    hourlyIpLimit: config.hourlyIpLimit,
  };
}

export function checkFinSightRateLimit(clientIp: string): {
  allowed: boolean;
  reason?: string;
  retryAfterSeconds?: number;
} {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const config = getFinSightConfig();

  if (dailyUsage.dateKey !== today) {
    dailyUsage = { dateKey: today, count: 0 };
  }

  if (dailyUsage.count >= config.dailyBudget) {
    return {
      allowed: false,
      reason:
        "FinSight has reached its daily research budget to stay within free-tier API limits. Please try again tomorrow.",
      retryAfterSeconds: 3600,
    };
  }

  const key = clientIp || "anonymous";
  const existing = ipBuckets.get(key);

  if (!existing || now > existing.resetAt) {
    ipBuckets.set(key, { count: 1, resetAt: now + IP_WINDOW_MS });
    dailyUsage.count += 1;
    return { allowed: true };
  }

  if (existing.count >= config.hourlyIpLimit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1000)
    );
    return {
      allowed: false,
      reason: `Rate limit reached (${config.hourlyIpLimit} research queries per hour). Please wait ${Math.ceil(retryAfterSeconds / 60)} minute(s) before retrying.`,
      retryAfterSeconds,
    };
  }

  existing.count += 1;
  dailyUsage.count += 1;
  return { allowed: true };
}
