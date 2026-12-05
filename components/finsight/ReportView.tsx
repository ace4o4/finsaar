"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Globe,
} from "lucide-react";
import Heading from "@/components/ui/Heading";
import { FinSightResponse, FinSightSource } from "@/lib/finsight/types";

interface ReportViewProps {
  data: FinSightResponse;
  onNewResearch: () => void;
}

function CitationChips({
  sourceIds,
  sourcesById,
  onCiteClick,
}: {
  sourceIds: string[];
  sourcesById: Map<string, FinSightSource>;
  onCiteClick: (id: string) => void;
}) {
  if (!sourceIds || sourceIds.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {sourceIds.map((id) => {
        const src = sourcesById.get(id);
        return (
          <button
            key={id}
            type="button"
            title={src ? `${src.title} (${src.websiteName})` : id}
            onClick={() => onCiteClick(id)}
            className="inline-flex items-center px-1.5 py-0.5 rounded bg-sand-light/70 hover:bg-copper hover:text-white text-navy/75 font-body text-[11px] font-semibold transition-colors cursor-pointer"
          >
            [{id}]
          </button>
        );
      })}
    </span>
  );
}

export default function ReportView({ data, onNewResearch }: ReportViewProps) {
  const { report, sources, meta } = data;
  const [highlightedSourceId, setHighlightedSourceId] = useState<string | null>(
    null
  );

  const sourcesById = new Map(sources.map((s) => [s.id, s]));

  const scrollToSource = (sourceId: string) => {
    setHighlightedSourceId(sourceId);
    const el = document.getElementById(`finsight-source-${sourceId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    setTimeout(() => {
      setHighlightedSourceId((prev) => (prev === sourceId ? null : prev));
    }, 2200);
  };

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-[96px] pb-20">
      {/* Back to Search */}
      <button
        type="button"
        onClick={onNewResearch}
        className="inline-flex items-center gap-2 font-body text-sm font-medium text-navy/60 hover:text-copper transition-colors mb-6 cursor-pointer"
      >
        <ArrowLeft size={16} />
        New Research
      </button>

      {/* Editorial Article Header */}
      <header className="pb-8 border-b border-sand/40">
        <div className="flex flex-wrap items-center gap-2.5 mb-4">
          <span className="px-3 py-1 rounded-full bg-navy text-white font-body text-xs font-semibold">
            {meta.categoryLabel}
          </span>
          <span className="inline-flex items-center gap-1 font-body text-xs text-navy/60">
            <Globe size={12} className="text-copper" />
            {meta.region}
          </span>
          <span className="text-navy/25">·</span>
          <span className="inline-flex items-center gap-1 font-body text-xs text-navy/60">
            <BookOpen size={12} className="text-copper" />
            {meta.sourcesCount} sources
          </span>
          <span className="text-navy/25">·</span>
          <span className="inline-flex items-center gap-1 font-body text-xs text-navy/60">
            <Calendar size={12} className="text-copper" />
            {new Date(meta.generatedAt).toLocaleDateString(undefined, {
              dateStyle: "medium",
            })}
          </span>
        </div>

        <Heading as="h1" className="text-3xl sm:text-4xl lg:text-[42px] leading-tight">
          {report.title}
        </Heading>

        <p className="font-body text-sm text-navy/55 mt-3">
          Query: &ldquo;{meta.query}&rdquo;
        </p>
      </header>

      {/* Quick Overview (Executive Summary) */}
      <section className="py-8 border-b border-sand/30">
        <h2 className="font-body text-xs font-semibold uppercase tracking-[0.16em] text-copper mb-3">
          Overview
        </h2>
        <p className="font-body text-base sm:text-[17.5px] text-navy/85 leading-[1.8] whitespace-pre-line">
          {report.summary}
        </p>
      </section>

      {/* Key Highlights — Clean & Easy to Scan */}
      {report.highlights.length > 0 && (
        <section className="py-8 border-b border-sand/30">
          <h2 className="font-heading font-bold text-xl sm:text-2xl text-navy mb-5">
            Key Highlights
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {report.highlights.map((item, idx) => (
              <div
                key={`${item.heading}-${idx}`}
                className="rounded-2xl bg-sand-light/20 border border-sand/40 p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-body text-navy/50 mb-1.5">
                    <span className="font-semibold text-copper">
                      {item.evidence}
                    </span>
                    <span>{item.periodOrDate}</span>
                  </div>
                  <h3 className="font-heading font-bold text-[15.5px] text-navy mb-1.5">
                    {item.heading}
                  </h3>
                  <p className="font-body text-sm text-navy/75 leading-relaxed">
                    {item.finding}
                  </p>
                </div>
                <div className="pt-1">
                  <CitationChips
                    sourceIds={item.sourceIds}
                    sourcesById={sourcesById}
                    onCiteClick={scrollToSource}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Key Financial Metrics (Minimal Strip) */}
      {report.metrics.length > 0 && (
        <section className="py-8 border-b border-sand/30">
          <h2 className="font-heading font-bold text-xl sm:text-2xl text-navy mb-5">
            Key Figures
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {report.metrics.map((metric, idx) => (
              <div
                key={`${metric.label}-${idx}`}
                className="rounded-2xl bg-white border border-sand/40 p-4"
              >
                <p className="font-body text-xs text-navy/55 uppercase tracking-wider">
                  {metric.label}
                </p>
                <p className="font-heading font-extrabold text-2xl text-navy mt-1">
                  {[metric.currency, metric.value, metric.unit]
                    .filter(Boolean)
                    .join(" ")}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-body text-navy/55">
                  <span>
                    {metric.reportingPeriod}
                    {metric.reportingBasis ? ` · ${metric.reportingBasis}` : ""}
                  </span>
                  <CitationChips
                    sourceIds={[metric.sourceId]}
                    sourcesById={sourcesById}
                    onCiteClick={scrollToSource}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Blog-Style Detailed Analysis Sections */}
      {report.sections.length > 0 && (
        <section className="py-8 space-y-10 border-b border-sand/30">
          {report.sections.map((sec, idx) => (
            <div key={`${sec.title}-${idx}`} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-heading font-bold text-xl sm:text-2xl text-navy">
                  {sec.title}
                </h2>
                <CitationChips
                  sourceIds={sec.sourceIds}
                  sourcesById={sourcesById}
                  onCiteClick={scrollToSource}
                />
              </div>

              <p className="font-body text-base text-navy/80 leading-[1.8] whitespace-pre-line">
                {sec.content}
              </p>

              {sec.keyPoints && sec.keyPoints.length > 0 && (
                <ul className="pt-2 space-y-2">
                  {sec.keyPoints.map((kp, kIdx) => (
                    <li
                      key={kIdx}
                      className="flex items-start gap-2.5 font-body text-[15px] text-navy/75 leading-relaxed"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-copper mt-2.5 shrink-0" />
                      <span>{kp}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Comparison Table (when relevant) */}
      {report.comparison && report.comparison.rows.length > 0 && (
        <section className="py-8 border-b border-sand/30">
          <h2 className="font-heading font-bold text-xl sm:text-2xl text-navy mb-5">
            Side-by-Side Comparison
          </h2>
          <div className="rounded-2xl border border-sand/40 overflow-hidden bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="bg-sand-light/35 border-b border-sand/40">
                    <th className="py-3 px-4 font-heading font-semibold text-xs uppercase tracking-wider text-navy/60">
                      Dimension
                    </th>
                    {report.comparison.entities.map((entity) => (
                      <th
                        key={entity}
                        className="py-3 px-4 font-heading font-bold text-sm text-navy"
                      >
                        {entity}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand/25">
                  {report.comparison.rows.map((row, rIdx) => (
                    <tr key={`${row.dimension}-${rIdx}`}>
                      <td className="py-3 px-4 font-body text-sm font-semibold text-navy align-top">
                        {row.dimension}
                      </td>
                      {row.values.map((val, vIdx) => (
                        <td
                          key={vIdx}
                          className="py-3 px-4 font-body text-sm text-navy/75 align-top leading-relaxed"
                        >
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Recent Developments */}
      {report.developments.length > 0 && (
        <section className="py-8 border-b border-sand/30">
          <h2 className="font-heading font-bold text-xl sm:text-2xl text-navy mb-5">
            Recent Developments
          </h2>
          <ol className="relative border-l-2 border-sand/50 ml-2 space-y-5">
            {report.developments.map((dev, idx) => (
              <li key={`${dev.heading}-${idx}`} className="pl-5 relative">
                <span className="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full bg-copper ring-4 ring-white" />
                <div className="flex flex-wrap items-center gap-2 text-xs font-body text-navy/55 mb-1">
                  <span className="font-semibold text-copper">
                    {dev.announcementDate}
                  </span>
                  {dev.effectiveDate && (
                    <span>· Effective {dev.effectiveDate}</span>
                  )}
                  <CitationChips
                    sourceIds={[dev.sourceId]}
                    sourcesById={sourcesById}
                    onCiteClick={scrollToSource}
                  />
                </div>
                <h3 className="font-heading font-bold text-base text-navy mb-1">
                  {dev.heading}
                </h3>
                <p className="font-body text-sm text-navy/75 leading-relaxed">
                  {dev.summary}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Limitations */}
      {report.limitations.length > 0 && (
        <section className="py-6 border-b border-sand/30">
          <div className="rounded-2xl bg-sand-light/30 border border-sand/50 p-5">
            <div className="flex items-center gap-2 font-heading font-semibold text-sm text-navy mb-2.5">
              <AlertTriangle size={16} className="text-terracotta" />
              <span>Notes &amp; Data Limitations</span>
            </div>
            <ul className="space-y-1.5">
              {report.limitations.map((lim, idx) => (
                <li
                  key={idx}
                  className="font-body text-xs sm:text-sm text-navy/75 leading-relaxed"
                >
                  <strong className="text-terracotta">{lim.label}:</strong>{" "}
                  {lim.detail}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Compact Sources Reference List */}
      {sources.length > 0 && (
        <section className="py-8">
          <h2 className="font-heading font-bold text-lg text-navy mb-4">
            Sources ({sources.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {sources.map((src) => {
              const isHighlighted = highlightedSourceId === src.id;
              return (
                <a
                  key={src.id}
                  id={`finsight-source-${src.id}`}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`block rounded-xl p-3.5 border transition-all duration-200 group ${
                    isHighlighted
                      ? "bg-sand-light/60 border-copper shadow-sm"
                      : "bg-white hover:bg-sand-light/20 border-sand/40 hover:border-copper/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-body text-navy/55 mb-1">
                        <span className="font-bold text-navy">{src.id}</span>
                        <span>·</span>
                        <span>{src.classification}</span>
                        {src.publishedAt && (
                          <>
                            <span>·</span>
                            <span>{src.publishedAt}</span>
                          </>
                        )}
                      </div>
                      <p className="font-heading font-semibold text-sm text-navy group-hover:text-copper transition-colors line-clamp-1">
                        {src.title}
                      </p>
                      <p className="font-body text-xs text-navy/50 mt-0.5 truncate">
                        {src.websiteName}
                      </p>
                    </div>
                    <ArrowUpRight
                      size={14}
                      className="text-navy/35 group-hover:text-copper shrink-0 mt-1"
                    />
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* Financial Disclaimer */}
      <footer className="mt-4 rounded-xl bg-navy/[0.03] border border-sand/40 px-4 py-3.5">
        <p className="font-body text-xs text-navy/60 leading-relaxed">
          <strong className="text-navy/80">Disclaimer:</strong> FinSight
          provides AI-assisted financial information and research for
          educational and informational purposes. Information may be incomplete,
          delayed or inaccurate. It does not constitute investment, legal, tax,
          credit or financial advice. Users should independently verify
          important information using original sources.
        </p>
      </footer>
    </article>
  );
}
