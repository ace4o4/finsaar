"use client";

import { RESEARCH_CATEGORIES, ResearchCategory } from "@/lib/finsight/types";

interface ResearchCategoriesProps {
  selected: ResearchCategory | null;
  onSelect: (category: ResearchCategory | null) => void;
  disabled?: boolean;
  enabledCategories?: ResearchCategory[];
}

export default function ResearchCategories({
  selected,
  onSelect,
  disabled = false,
  enabledCategories,
}: ResearchCategoriesProps) {
  const visibleCategories = enabledCategories
    ? RESEARCH_CATEGORIES.filter((c) => enabledCategories.includes(c.id))
    : RESEARCH_CATEGORIES;

  return (
    <div className="flex flex-wrap items-center justify-center gap-2.5">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onSelect(null)}
        className={`px-4 py-2 rounded-full text-xs sm:text-sm font-body font-medium transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          selected === null
            ? "bg-navy text-white shadow-sm"
            : "bg-white text-navy/70 border border-sand/50 hover:border-copper/40 hover:text-navy"
        }`}
      >
        Auto-detect
      </button>

      {visibleCategories.map((cat) => {
        const isActive = selected === cat.id;
        return (
          <button
            key={cat.id}
            type="button"
            disabled={disabled}
            title={cat.description}
            onClick={() => onSelect(isActive ? null : cat.id)}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-body font-medium transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              isActive
                ? "bg-navy text-white shadow-sm"
                : "bg-white text-navy/70 border border-sand/50 hover:border-copper/40 hover:text-navy"
            }`}
          >
            {cat.label}
          </button>
        );
      })}
    </div>
  );
}
