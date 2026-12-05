import {
  EvidenceClassification,
  FinSightReport,
  FinSightResponse,
  FinSightSource,
  LimitationLabel,
  RESEARCH_CATEGORIES,
  ResearchCategory,
} from "./types";

const VALID_CATEGORIES = new Set<ResearchCategory>(
  RESEARCH_CATEGORIES.map((c) => c.id)
);

const VALID_EVIDENCE = new Set<EvidenceClassification>([
  "Primary-source supported",
  "Independently corroborated",
  "Secondary-source reported",
  "Uncertain or unsupported",
]);

const VALID_LIMITATIONS = new Set<LimitationLabel>([
  "Insufficient evidence",
  "Conflicting sources",
  "Secondary-source reporting",
  "Data not publicly disclosed",
  "Reporting period unavailable",
]);

export const MAX_QUERY_LENGTH = 500;
export const MIN_QUERY_LENGTH = 3;

export interface ValidatedResearchRequest {
  query: string;
  category?: ResearchCategory;
  region: string;
  period: string;
}

export function validateResearchRequest(
  body: unknown
): { ok: true; data: ValidatedResearchRequest } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Invalid request payload." };
  }

  const record = body as Record<string, unknown>;
  const rawQuery = typeof record.query === "string" ? record.query.trim() : "";

  if (rawQuery.length < MIN_QUERY_LENGTH) {
    return {
      ok: false,
      error: `Please enter a research query of at least ${MIN_QUERY_LENGTH} characters.`,
    };
  }

  if (rawQuery.length > MAX_QUERY_LENGTH) {
    return {
      ok: false,
      error: `Query exceeds maximum length of ${MAX_QUERY_LENGTH} characters.`,
    };
  }

  let category: ResearchCategory | undefined;
  if (typeof record.category === "string" && record.category.trim() !== "") {
    const normalized = record.category.trim().toLowerCase() as ResearchCategory;
    if (!VALID_CATEGORIES.has(normalized)) {
      return { ok: false, error: "Invalid research category selected." };
    }
    category = normalized;
  }

  const region =
    typeof record.region === "string" && record.region.trim()
      ? record.region.trim().slice(0, 16)
      : "IN";

  const period =
    typeof record.period === "string" && record.period.trim()
      ? record.period.trim().slice(0, 32)
      : "latest";

  return {
    ok: true,
    data: { query: rawQuery, category, region, period },
  };
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function filterValidSourceIds(
  ids: unknown,
  validSourceIds: Set<string>
): string[] {
  if (!Array.isArray(ids)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (typeof id === "string") {
      const cleaned = id.trim();
      if (validSourceIds.has(cleaned) && !seen.has(cleaned)) {
        seen.add(cleaned);
        out.push(cleaned);
      }
    }
  }
  return out;
}

/**
 * Sanitizes and validates the AI-generated report against the real collected sources.
 * Ensures no fabricated source IDs survive and all required structures are safe for rendering.
 */
export function sanitizeFinSightReport(
  raw: unknown,
  sources: FinSightSource[],
  fallbackTitle: string
): FinSightReport {
  const validIds = new Set(sources.map((s) => s.id));
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;

  const title = asString(obj.title, fallbackTitle) || fallbackTitle;
  const summary = asString(
    obj.summary,
    "Insufficient verified source data was available to generate a full summary."
  );

  const rawHighlights = Array.isArray(obj.highlights) ? obj.highlights : [];
  const highlights = rawHighlights
    .slice(0, 6)
    .map((item) => {
      const h = (item && typeof item === "object" ? item : {}) as Record<
        string,
        unknown
      >;
      const sourceIds = filterValidSourceIds(h.sourceIds, validIds);
      const rawEvidence = asString(
        h.evidence,
        "Secondary-source reported"
      ) as EvidenceClassification;
      const evidence: EvidenceClassification =
        sourceIds.length === 0
          ? "Uncertain or unsupported"
          : VALID_EVIDENCE.has(rawEvidence)
          ? rawEvidence
          : "Secondary-source reported";

      return {
        heading: asString(h.heading, "Key Finding"),
        finding: asString(h.finding),
        periodOrDate: asString(h.periodOrDate, "Period not specified"),
        sourceIds,
        evidence,
      };
    })
    .filter((h) => h.finding.length > 0);

  const rawSections = Array.isArray(obj.sections) ? obj.sections : [];
  const sections = rawSections
    .slice(0, 8)
    .map((item) => {
      const s = (item && typeof item === "object" ? item : {}) as Record<
        string,
        unknown
      >;
      const keyPoints = Array.isArray(s.keyPoints)
        ? s.keyPoints
            .map((p) => asString(p))
            .filter(Boolean)
            .slice(0, 8)
        : undefined;
      return {
        title: asString(s.title, "Analysis"),
        content: asString(s.content),
        keyPoints: keyPoints && keyPoints.length > 0 ? keyPoints : undefined,
        sourceIds: filterValidSourceIds(s.sourceIds, validIds),
      };
    })
    .filter((s) => s.content.length > 0);

  const rawMetrics = Array.isArray(obj.metrics) ? obj.metrics : [];
  const metrics = rawMetrics
    .slice(0, 8)
    .map((item) => {
      const m = (item && typeof item === "object" ? item : {}) as Record<
        string,
        unknown
      >;
      const sourceId = asString(m.sourceId);
      if (!validIds.has(sourceId)) return null;
      const value = asString(m.value);
      const label = asString(m.label);
      if (!value || !label) return null;

      return {
        label,
        value,
        currency: asString(m.currency) || undefined,
        unit: asString(m.unit) || undefined,
        reportingPeriod: asString(
          m.reportingPeriod,
          "Reporting period unavailable"
        ),
        reportingBasis: asString(m.reportingBasis) || undefined,
        publishedAt: asString(m.publishedAt) || undefined,
        sourceId,
      };
    })
    .filter((m): m is NonNullable<typeof m> => m !== null);

  const rawDevelopments = Array.isArray(obj.developments)
    ? obj.developments
    : [];
  const developments = rawDevelopments
    .slice(0, 8)
    .map((item) => {
      const d = (item && typeof item === "object" ? item : {}) as Record<
        string,
        unknown
      >;
      const sourceId = asString(d.sourceId);
      if (!validIds.has(sourceId)) return null;
      const heading = asString(d.heading);
      const devSummary = asString(d.summary);
      if (!heading || !devSummary) return null;

      return {
        heading,
        summary: devSummary,
        announcementDate: asString(d.announcementDate, "Date not disclosed"),
        effectiveDate: asString(d.effectiveDate) || undefined,
        publishedAt: asString(d.publishedAt) || undefined,
        sourceId,
      };
    })
    .filter((d): d is NonNullable<typeof d> => d !== null);

  let comparison: FinSightReport["comparison"] = null;
  if (obj.comparison && typeof obj.comparison === "object") {
    const c = obj.comparison as Record<string, unknown>;
    const entities = Array.isArray(c.entities)
      ? c.entities.map((e) => asString(e)).filter(Boolean)
      : [];
    const rawRows = Array.isArray(c.rows) ? c.rows : [];
    const rows = rawRows
      .map((r) => {
        const row = (r && typeof r === "object" ? r : {}) as Record<
          string,
          unknown
        >;
        const dimension = asString(row.dimension);
        const values = Array.isArray(row.values)
          ? row.values.map((v) => asString(v, "Not disclosed"))
          : [];
        if (!dimension || values.length !== entities.length) return null;
        return {
          dimension,
          values,
          sourceIds: filterValidSourceIds(row.sourceIds, validIds),
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    if (entities.length >= 2 && rows.length > 0) {
      comparison = { entities, rows };
    }
  }

  const rawLimitations = Array.isArray(obj.limitations) ? obj.limitations : [];
  const limitations = rawLimitations
    .slice(0, 6)
    .map((item) => {
      const l = (item && typeof item === "object" ? item : {}) as Record<
        string,
        unknown
      >;
      const rawLabel = asString(
        l.label,
        "Insufficient evidence"
      ) as LimitationLabel;
      const label: LimitationLabel = VALID_LIMITATIONS.has(rawLabel)
        ? rawLabel
        : "Insufficient evidence";
      const detail = asString(l.detail);
      if (!detail) return null;
      return { label, detail };
    })
    .filter((l): l is NonNullable<typeof l> => l !== null);

  if (sources.length === 0) {
    limitations.push({
      label: "Insufficient evidence",
      detail:
        "No live web sources could be retrieved for this query. Verify findings against primary disclosures.",
    });
  }

  return {
    title,
    summary,
    highlights,
    sections,
    metrics,
    developments,
    comparison,
    limitations,
  };
}

export function validateResearchResponse(
  payload: unknown
): payload is FinSightResponse {
  if (!payload || typeof payload !== "object") return false;
  const p = payload as Record<string, unknown>;
  if (p.success !== true) return false;
  if (!p.report || typeof p.report !== "object") return false;
  if (!Array.isArray(p.sources)) return false;
  if (!p.meta || typeof p.meta !== "object") return false;
  const report = p.report as Record<string, unknown>;
  return (
    typeof report.title === "string" &&
    typeof report.summary === "string" &&
    Array.isArray(report.highlights) &&
    Array.isArray(report.sections) &&
    Array.isArray(report.metrics) &&
    Array.isArray(report.developments) &&
    Array.isArray(report.limitations)
  );
}

