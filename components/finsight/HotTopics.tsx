"use client";

import { ArrowRight, Flame } from "lucide-react";
import type { FinSightHotTopic } from "@/lib/finsight/admin-store";
import { RESEARCH_CATEGORIES, ResearchCategory } from "@/lib/finsight/types";

const FALLBACK_TOPICS: FinSightHotTopic[] = [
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

interface HotTopicsProps {
  onSelectTopic: (query: string, category: ResearchCategory) => void;
  disabled?: boolean;
  topics?: FinSightHotTopic[];
}

export default function HotTopics({
  onSelectTopic,
  disabled = false,
  topics,
}: HotTopicsProps) {
  const list = topics && topics.length > 0 ? topics : FALLBACK_TOPICS;
  const categoryLabelMap = new Map(
    RESEARCH_CATEGORIES.map((c) => [c.id, c.label])
  );

  if (topics && topics.length === 0) {
    return null;
  }

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2">
          <Flame size={18} className="text-copper" />
          <h2 className="font-heading font-bold text-lg sm:text-xl text-navy">
            Hot &amp; Highlighted Topics
          </h2>
        </div>
        <span className="font-body text-xs text-navy/45 hidden sm:inline">
          Click any topic for an instant research brief
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((topic) => (
          <button
            key={topic.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelectTopic(topic.query, topic.category)}
            className="text-left bg-white hover:bg-sand-light/20 rounded-2xl border border-sand/40 hover:border-copper/40 p-5 transition-all duration-200 flex flex-col justify-between gap-4 group cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_4px_20px_-12px_rgba(20,33,58,0.08)]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="font-body text-[11px] font-semibold uppercase tracking-wider text-copper">
                  {categoryLabelMap.get(topic.category) || topic.tag}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-sand-light/70 text-navy/65 font-body text-[10px] font-medium">
                  {topic.tag}
                </span>
              </div>
              <h3 className="font-heading font-bold text-base text-navy group-hover:text-copper transition-colors leading-snug">
                {topic.title}
              </h3>
              <p className="font-body text-xs sm:text-[13px] text-navy/60 mt-2 leading-relaxed line-clamp-2">
                {topic.subtitle}
              </p>
            </div>

            <div className="pt-2 border-t border-sand/25 flex items-center justify-between text-xs font-body font-semibold text-navy/70 group-hover:text-copper transition-colors">
              <span>Read brief</span>
              <ArrowRight
                size={14}
                className="group-hover:translate-x-1 transition-transform"
              />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
