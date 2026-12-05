import { FinSightReport, FinSightResponse, RESEARCH_CATEGORIES } from "./types";

export function formatReportAsMarkdown(data: FinSightResponse): string {
  const { report, sources, meta } = data;
  const lines: string[] = [];

  lines.push(`# ${report.title}`);
  lines.push("");
  lines.push(`- **Original Query:** ${meta.query}`);
  lines.push(`- **Category:** ${meta.categoryLabel}`);
  lines.push(`- **Region:** ${meta.region}`);
  lines.push(`- **Generated:** ${new Date(meta.generatedAt).toLocaleString()}`);
  lines.push(`- **Sources Consulted:** ${meta.sourcesCount}`);
  lines.push("");

  lines.push("## Executive Summary");
  lines.push("");
  lines.push(report.summary);
  lines.push("");

  if (report.highlights.length > 0) {
    lines.push("## Key Financial Highlights");
    lines.push("");
    for (const h of report.highlights) {
      const cites = h.sourceIds.map((id) => `[${id}]`).join(" ");
      lines.push(
        `- **${h.heading}** (${h.periodOrDate} · *${h.evidence}*): ${h.finding} ${cites}`
      );
    }
    lines.push("");
  }

  if (report.metrics.length > 0) {
    lines.push("## Financial Metrics");
    lines.push("");
    lines.push("| Metric | Value | Period | Basis | Source |");
    lines.push("| --- | --- | --- | --- | --- |");
    for (const m of report.metrics) {
      const formattedVal = [m.currency, m.value, m.unit].filter(Boolean).join(" ");
      lines.push(
        `| ${m.label} | ${formattedVal} | ${m.reportingPeriod} | ${m.reportingBasis || "—"} | [${m.sourceId}] |`
      );
    }
    lines.push("");
  }

  for (const section of report.sections) {
    const cites = section.sourceIds.map((id) => `[${id}]`).join(" ");
    lines.push(`## ${section.title}`);
    lines.push("");
    lines.push(`${section.content}${cites ? ` ${cites}` : ""}`);
    if (section.keyPoints && section.keyPoints.length > 0) {
      lines.push("");
      for (const kp of section.keyPoints) {
        lines.push(`- ${kp}`);
      }
    }
    lines.push("");
  }

  if (report.comparison && report.comparison.rows.length > 0) {
    lines.push("## Comparison");
    lines.push("");
    lines.push(
      `| Dimension | ${report.comparison.entities.join(" | ")} |`
    );
    lines.push(
      `| --- | ${report.comparison.entities.map(() => "---").join(" | ")} |`
    );
    for (const row of report.comparison.rows) {
      lines.push(`| ${row.dimension} | ${row.values.join(" | ")} |`);
    }
    lines.push("");
  }

  if (report.developments.length > 0) {
    lines.push("## Recent Developments");
    lines.push("");
    for (const d of report.developments) {
      const effective = d.effectiveDate ? ` · Effective: ${d.effectiveDate}` : "";
      lines.push(
        `- **${d.heading}** (Announced: ${d.announcementDate}${effective}) [${d.sourceId}]: ${d.summary}`
      );
    }
    lines.push("");
  }

  if (report.limitations.length > 0) {
    lines.push("## Research Limitations");
    lines.push("");
    for (const l of report.limitations) {
      lines.push(`- **${l.label}:** ${l.detail}`);
    }
    lines.push("");
  }

  if (sources.length > 0) {
    lines.push("## Sources & References");
    lines.push("");
    for (const s of sources) {
      const dateStr = s.publishedAt ? ` (${s.publishedAt})` : "";
      lines.push(
        `- **[${s.id}]** [${s.title}](${s.url}) — ${s.websiteName} · *${s.classification}*${dateStr}`
      );
    }
    lines.push("");
  }

  lines.push("---");
  lines.push(
    "*Disclaimer: FinSight provides AI-assisted financial information and research for educational and informational purposes. Information may be incomplete, delayed or inaccurate. It does not constitute investment, legal, tax, credit or financial advice. Users should independently verify important information using original sources.*"
  );

  return lines.join("\n");
}

export function getCategoryLabel(categoryId: string): string {
  return (
    RESEARCH_CATEGORIES.find((c) => c.id === categoryId)?.label ||
    "FinTech Industry"
  );
}

export type ReportSectionOrder = keyof FinSightReport;

