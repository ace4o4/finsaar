"use client";

import { KeyboardEvent } from "react";
import { ArrowRight, Loader2, Search } from "lucide-react";
import Button from "@/components/ui/Button";
import { MAX_QUERY_LENGTH, MIN_QUERY_LENGTH } from "@/lib/finsight/schema";
import { ResearchCategory } from "@/lib/finsight/types";
import ResearchCategories from "./ResearchCategories";

interface ResearchInputProps {
  query: string;
  onQueryChange: (value: string) => void;
  selectedCategory: ResearchCategory | null;
  onSelectCategory: (category: ResearchCategory | null) => void;
  onSubmit: (overrideQuery?: string, overrideCategory?: ResearchCategory) => void;
  isLoading: boolean;
  validationError: string | null;
  enabledCategories?: ResearchCategory[];
}

export default function ResearchInput({
  query,
  onQueryChange,
  selectedCategory,
  onSelectCategory,
  onSubmit,
  isLoading,
  validationError,
  enabledCategories,
}: ResearchInputProps) {
  const remaining = MAX_QUERY_LENGTH - query.length;
  const isTooShort = query.trim().length < MIN_QUERY_LENGTH;

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isLoading && !isTooShort) {
        onSubmit();
      }
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="bg-white rounded-3xl border border-sand/50 shadow-[0_20px_60px_-20px_rgba(20,33,58,0.12)] p-4 sm:p-6 transition-all focus-within:border-copper/50 focus-within:shadow-[0_24px_70px_-20px_rgba(181,114,59,0.18)]"
      >
        <div className="flex items-start gap-3">
          <Search
            size={20}
            className="text-copper shrink-0 mt-3 hidden sm:block"
            aria-hidden="true"
          />
          <div className="flex-1">
            <label htmlFor="finsight-query" className="sr-only">
              Financial research query
            </label>
            <textarea
              id="finsight-query"
              rows={3}
              maxLength={MAX_QUERY_LENGTH}
              value={query}
              disabled={isLoading}
              onChange={(e) => onQueryChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Research a company, financial trend, regulation or market development..."
              className="w-full resize-none bg-transparent font-body text-base sm:text-[17px] text-navy placeholder:text-navy/40 outline-none leading-relaxed disabled:opacity-60"
            />
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-sand/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs font-body text-navy/50">
            <span>
              {remaining} / {MAX_QUERY_LENGTH} characters
            </span>
            <span className="hidden sm:inline text-navy/25">·</span>
            <span className="hidden sm:inline">Press Enter to research</span>
          </div>

          <Button
            type="submit"
            size="sm"
            disabled={isLoading || isTooShort}
            className="w-full sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Researching...
              </>
            ) : (
              <>
                Run Research
                <ArrowRight size={16} />
              </>
            )}
          </Button>
        </div>

        {validationError && (
          <p
            role="alert"
            className="mt-3 text-sm font-body text-terracotta bg-terracotta/10 border border-terracotta/20 rounded-xl px-3.5 py-2"
          >
            {validationError}
          </p>
        )}
      </form>

      <div className="mt-6">
        <ResearchCategories
          selected={selectedCategory}
          onSelect={onSelectCategory}
          disabled={isLoading}
          enabledCategories={enabledCategories}
        />
      </div>
    </div>
  );
}
