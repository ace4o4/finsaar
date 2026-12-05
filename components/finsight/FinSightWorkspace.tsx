"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, PauseCircle, RefreshCw } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ContactForm from "@/components/ContactForm";
import type { FinSightHotTopic } from "@/lib/finsight/admin-store";
import {
  MAX_QUERY_LENGTH,
  MIN_QUERY_LENGTH,
  validateResearchResponse,
} from "@/lib/finsight/schema";
import {
  FinSightProgressEvent,
  FinSightResponse,
  ResearchCategory,
} from "@/lib/finsight/types";
import HotTopics from "./HotTopics";
import ResearchHero from "./ResearchHero";
import ResearchInput from "./ResearchInput";
import ResearchLoading from "./ResearchLoading";
import ReportView from "./ReportView";

interface PublicFinSightConfig {
  enabled: boolean;
  pausedMessage: string;
  defaultRegion: string;
  showHotTopics: boolean;
  enabledCategories: ResearchCategory[];
  hotTopics: FinSightHotTopic[];
}

export default function FinSightWorkspace() {
  const [contactOpen, setContactOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<ResearchCategory | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState<FinSightProgressEvent | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [report, setReport] = useState<FinSightResponse | null>(null);
  const [showInputMode, setShowInputMode] = useState(true);
  const [publicConfig, setPublicConfig] = useState<PublicFinSightConfig | null>(
    null
  );

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/finsight/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: PublicFinSightConfig) => {
        if (active && data && typeof data.enabled === "boolean") {
          setPublicConfig(data);
        }
      })
      .catch(() => {
        // use built-in defaults if config fetch fails
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsLoading(false);
    setProgress(null);
  };

  const runResearch = async (
    overrideQuery?: string,
    overrideCategory?: ResearchCategory
  ) => {
    const activeQuery = (overrideQuery ?? query).trim();
    const activeCategory =
      overrideCategory !== undefined ? overrideCategory : selectedCategory;

    setValidationError(null);
    setRequestError(null);

    if (activeQuery.length < MIN_QUERY_LENGTH) {
      setValidationError(
        `Please enter a research query of at least ${MIN_QUERY_LENGTH} characters.`
      );
      return;
    }
    if (activeQuery.length > MAX_QUERY_LENGTH) {
      setValidationError(
        `Query exceeds maximum length of ${MAX_QUERY_LENGTH} characters.`
      );
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setProgress({
      stage: 1,
      label: "Understanding your query",
      detail: "Submitting research request",
    });

    try {
      const response = await fetch("/api/finsight/research?stream=true", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        signal: controller.signal,
        body: JSON.stringify({
          query: activeQuery,
          category: activeCategory ?? undefined,
          region: "IN",
          period: "latest",
        }),
      });

      if (
        !response.ok &&
        !response.headers.get("content-type")?.includes("text/event-stream")
      ) {
        const errBody = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errBody.error || `Research request failed (${response.status}).`
        );
      }

      if (!response.body) {
        throw new Error("Empty response stream from research server.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() || "";

        for (const frame of frames) {
          const lines = frame.split("\n");
          let eventType = "message";
          let dataPayload = "";

          for (const line of lines) {
            if (line.startsWith("event:")) {
              eventType = line.slice(6).trim();
            } else if (line.startsWith("data:")) {
              dataPayload += line.slice(5).trim();
            }
          }

          if (!dataPayload) continue;
          const parsed = JSON.parse(dataPayload) as unknown;

          if (eventType === "progress") {
            setProgress(parsed as FinSightProgressEvent);
          } else if (eventType === "error") {
            const errObj = parsed as { error?: string };
            throw new Error(errObj.error || "Research failed.");
          } else if (eventType === "complete") {
            if (!validateResearchResponse(parsed)) {
              throw new Error(
                "Received an invalid research report structure from the server."
              );
            }
            setReport(parsed);
            setShowInputMode(false);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setRequestError(
        err instanceof Error
          ? err.message
          : "Unable to complete financial research. Please retry."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <Navbar onOpenContact={() => setContactOpen(true)} />
      <main className="flex-1 bg-white min-h-screen">
        {showInputMode && (
          <>
            <ResearchHero />
            <section className="pb-20">
              {publicConfig && !publicConfig.enabled ? (
                <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
                  <div className="bg-sand-light/40 border border-sand/60 rounded-3xl p-8 text-center space-y-3">
                    <PauseCircle
                      size={32}
                      className="text-copper mx-auto"
                    />
                    <h2 className="font-heading font-bold text-xl text-navy">
                      FinSight Research Temporarily Paused
                    </h2>
                    <p className="font-body text-sm text-navy/70 max-w-lg mx-auto">
                      {publicConfig.pausedMessage}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <ResearchInput
                    query={query}
                    onQueryChange={setQuery}
                    selectedCategory={selectedCategory}
                    onSelectCategory={setSelectedCategory}
                    onSubmit={runResearch}
                    isLoading={isLoading}
                    validationError={validationError}
                    enabledCategories={publicConfig?.enabledCategories}
                  />

                  {report && !isLoading && (
                    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 text-center">
                      <button
                        type="button"
                        onClick={() => setShowInputMode(false)}
                        className="font-body text-sm font-medium text-copper hover:text-copper-dark underline underline-offset-4 cursor-pointer"
                      >
                        Return to previous brief: &ldquo;{report.report.title}&rdquo;
                      </button>
                    </div>
                  )}

                  {isLoading && (
                    <ResearchLoading
                      query={query.trim()}
                      progress={progress}
                      onCancel={handleCancel}
                    />
                  )}

                  {requestError && !isLoading && (
                    <div
                      role="alert"
                      className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 mt-8"
                    >
                      <div className="bg-terracotta/5 border border-terracotta/25 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <AlertCircle
                            size={20}
                            className="text-terracotta shrink-0 mt-0.5"
                          />
                          <div>
                            <p className="font-heading font-semibold text-sm text-navy">
                              Research could not be completed
                            </p>
                            <p className="font-body text-sm text-navy/75 mt-0.5">
                              {requestError}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => runResearch()}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-navy text-white font-body text-xs font-semibold hover:bg-navy-light transition-colors shrink-0 cursor-pointer"
                        >
                          <RefreshCw size={14} />
                          Retry
                        </button>
                      </div>
                    </div>
                  )}

                  {!isLoading && (publicConfig?.showHotTopics ?? true) && (
                    <HotTopics
                      disabled={isLoading}
                      topics={publicConfig?.hotTopics}
                      onSelectTopic={(topicQuery, topicCategory) => {
                        setQuery(topicQuery);
                        setSelectedCategory(topicCategory);
                        runResearch(topicQuery, topicCategory);
                      }}
                    />
                  )}
                </>
              )}
            </section>
          </>
        )}

        {!showInputMode && report && (
          <ReportView
            data={report}
            onNewResearch={() => {
              setRequestError(null);
              setShowInputMode(true);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}
      </main>
      <Footer />
      <ContactForm isOpen={contactOpen} onClose={() => setContactOpen(false)} />
    </>
  );
}
