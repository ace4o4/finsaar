"use client";

import { CheckCircle2, Loader2, X } from "lucide-react";
import { FinSightProgressEvent } from "@/lib/finsight/types";

const STAGES: { stage: 1 | 2 | 3 | 4 | 5; label: string }[] = [
  { stage: 1, label: "Understanding your query" },
  { stage: 2, label: "Searching financial sources" },
  { stage: 3, label: "Collecting relevant information" },
  { stage: 4, label: "Analysing financial findings" },
  { stage: 5, label: "Preparing your research report" },
];

interface ResearchLoadingProps {
  query: string;
  progress: FinSightProgressEvent | null;
  onCancel: () => void;
}

export default function ResearchLoading({
  query,
  progress,
  onCancel,
}: ResearchLoadingProps) {
  const currentStage = progress?.stage ?? 1;

  return (
    <section
      aria-live="polite"
      className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 mt-10"
    >
      <div className="bg-white rounded-3xl border border-sand/50 shadow-sm p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-sand/30">
          <div>
            <p className="font-body text-xs uppercase tracking-[0.15em] text-copper font-semibold">
              Active Research
            </p>
            <p className="font-heading font-semibold text-navy text-lg mt-1">
              &ldquo;{query}&rdquo;
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-body font-medium text-navy/60 hover:text-navy hover:bg-sand-light/50 transition-colors cursor-pointer shrink-0"
          >
            <X size={14} />
            Cancel
          </button>
        </div>

        <ol className="mt-6 space-y-3.5">
          {STAGES.map((item) => {
            const isCompleted = item.stage < currentStage;
            const isActive = item.stage === currentStage;

            return (
              <li
                key={item.stage}
                className={`flex items-start gap-3.5 p-3 rounded-2xl transition-colors ${
                  isActive
                    ? "bg-sand-light/40 border border-sand/50"
                    : "bg-transparent"
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {isCompleted ? (
                    <CheckCircle2 size={18} className="text-emerald" />
                  ) : isActive ? (
                    <Loader2 size={18} className="text-copper animate-spin" />
                  ) : (
                    <span className="block w-[18px] h-[18px] rounded-full border-2 border-sand/70" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p
                    className={`font-body text-sm font-medium ${
                      isCompleted
                        ? "text-navy/70"
                        : isActive
                        ? "text-navy font-semibold"
                        : "text-navy/40"
                    }`}
                  >
                    {item.label}
                  </p>
                  {isActive && progress?.detail && (
                    <p className="font-body text-xs text-navy/60 mt-0.5">
                      {progress.detail}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

