export type ResearchCategory =
  | "company"
  | "industry"
  | "regulatory"
  | "payments"
  | "markets"
  | "funding";

export const RESEARCH_CATEGORIES: {
  id: ResearchCategory;
  label: string;
  description: string;
}[] = [
  {
    id: "company",
    label: "Company Intelligence",
    description: "Business models, financials, competitors, and risks",
  },
  {
    id: "industry",
    label: "FinTech Industry",
    description: "Sector trends, ecosystem shifts, and market structure",
  },
  {
    id: "regulatory",
    label: "Regulatory Research",
    description: "RBI, SEBI, NPCI circulars, compliance, and deadlines",
  },
  {
    id: "payments",
    label: "Banking & Payments",
    description: "UPI, digital lending, cards, and payment infrastructure",
  },
  {
    id: "markets",
    label: "Financial Markets",
    description: "Capital markets, macro rates, credit, and liquidity",
  },
  {
    id: "funding",
    label: "Startup Funding",
    description: "Venture rounds, valuations, M&A, and investor activity",
  },
];

export type EvidenceClassification =
  | "Primary-source supported"
  | "Independently corroborated"
  | "Secondary-source reported"
  | "Uncertain or unsupported";

export type LimitationLabel =
  | "Insufficient evidence"
  | "Conflicting sources"
  | "Secondary-source reporting"
  | "Data not publicly disclosed"
  | "Reporting period unavailable";

export type SourceClassification =
  | "Regulator"
  | "Official Disclosure"
  | "Company Report"
  | "Financial Media"
  | "Industry Research"
  | "Web Source";

export interface FinSightSource {
  id: string;
  title: string;
  url: string;
  websiteName: string;
  classification: SourceClassification;
  publishedAt?: string;
  description: string;
}

export interface FinSightHighlight {
  heading: string;
  finding: string;
  periodOrDate: string;
  sourceIds: string[];
  evidence: EvidenceClassification;
}

export interface FinSightSection {
  title: string;
  content: string;
  keyPoints?: string[];
  sourceIds: string[];
}

export interface FinSightMetric {
  label: string;
  value: string;
  currency?: string;
  unit?: string;
  reportingPeriod: string;
  reportingBasis?: string;
  publishedAt?: string;
  sourceId: string;
}

export interface FinSightDevelopment {
  heading: string;
  summary: string;
  announcementDate: string;
  effectiveDate?: string;
  publishedAt?: string;
  sourceId: string;
}

export interface FinSightComparison {
  entities: string[];
  rows: {
    dimension: string;
    values: string[];
    sourceIds: string[];
  }[];
}

export interface FinSightLimitation {
  label: LimitationLabel;
  detail: string;
}

export interface FinSightReport {
  title: string;
  summary: string;
  highlights: FinSightHighlight[];
  sections: FinSightSection[];
  metrics: FinSightMetric[];
  developments: FinSightDevelopment[];
  comparison?: FinSightComparison | null;
  limitations: FinSightLimitation[];
}

export interface FinSightResponse {
  success: boolean;
  report: FinSightReport;
  sources: FinSightSource[];
  meta: {
    query: string;
    category: ResearchCategory;
    categoryLabel: string;
    region: string;
    generatedAt: string;
    sourcesCount: number;
    searchProvider: string;
    model: string;
  };
}

export interface FinSightProgressEvent {
  stage: 1 | 2 | 3 | 4 | 5;
  label: string;
  detail?: string;
}

export const SUGGESTED_PROMPTS: {
  query: string;
  category: ResearchCategory;
}[] = [
  {
    query: "Analyse India's digital payments ecosystem",
    category: "payments",
  },
  {
    query: "Research the latest RBI digital lending guidelines",
    category: "regulatory",
  },
  {
    query: "Compare Razorpay and Cashfree",
    category: "company",
  },
  {
    query: "Find recent funding developments in Indian fintech",
    category: "funding",
  },
];

