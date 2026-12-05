"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Flame,
  Globe,
  KeyRound,
  Layers,
  Lock,
  Plus,
  Power,
  Printer,
  Radar,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shield,
  SlidersHorizontal,
  Trash2,
  Workflow,
} from "lucide-react";
import { verifyAdminPassword } from "@/app/actions/admin-auth";
import type {
  FinSightAdminConfig,
  FinSightHotTopic,
  FinSightQueryLog,
} from "@/lib/finsight/admin-store";
import {
  exportLogsAsCsv,
  exportLogsAsExcel,
  exportLogsAsPdf,
} from "@/lib/finsight/export-logs";
import { RESEARCH_CATEGORIES, ResearchCategory } from "@/lib/finsight/types";

interface UsageSnapshot {
  dateKey: string;
  todayCount: number;
  dailyBudget: number;
  hourlyIpLimit: number;
}

interface ProviderStatus {
  hasGeminiKey: boolean;
  geminiKeyMasked?: string;
  geminiModel: string;
  hasTavilyKey: boolean;
  tavilyKeyMasked?: string;
  activeSearchProvider: string;
}

type AdminTab = "controls" | "pipeline" | "logs";

export default function AdminFinSightPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>("controls");
  const [logFilter, setLogFilter] = useState<"all" | "success" | "error">("all");
  const [config, setConfig] = useState<FinSightAdminConfig | null>(null);
  const [logs, setLogs] = useState<FinSightQueryLog[]>([]);
  const [usage, setUsage] = useState<UsageSnapshot | null>(null);
  const [providers, setProviders] = useState<ProviderStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [reauthPassword, setReauthPassword] = useState("");
  const [reauthBusy, setReauthBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [newTopic, setNewTopic] = useState<Omit<FinSightHotTopic, "id">>({
    title: "",
    subtitle: "",
    query: "",
    category: "industry",
    tag: "Featured",
    active: true,
  });
  const [showAddTopic, setShowAddTopic] = useState(false);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const fetchAdminPayload = useCallback(async () => {
    const res = await fetch("/api/finsight/admin", { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      const err = new Error("Admin session cookie missing or expired.");
      (err as Error & { status?: number }).status = 401;
      throw err;
    }
    if (!res.ok || !data.success) {
      throw new Error(data.error || "Failed to load FinSight controls");
    }
    return data;
  }, []);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setNeedsReauth(false);
    try {
      const data = await fetchAdminPayload();
      setConfig(data.config);
      setLogs(data.logs || []);
      setUsage(data.usage || null);
      setProviders(data.providers || null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not load FinSight controls";
      setLoadError(msg);
      if ((err as Error & { status?: number })?.status === 401) {
        setNeedsReauth(true);
      }
      showNotice("error", msg);
    } finally {
      setLoading(false);
    }
  }, [fetchAdminPayload, showNotice]);

  useEffect(() => {
    let active = true;
    fetchAdminPayload()
      .then((data) => {
        if (!active) return;
        setConfig(data.config);
        setLogs(data.logs || []);
        setUsage(data.usage || null);
        setProviders(data.providers || null);
        setLoadError(null);
        setNeedsReauth(false);
      })
      .catch((err) => {
        if (!active) return;
        const msg =
          err instanceof Error ? err.message : "Could not load FinSight controls";
        setLoadError(msg);
        if ((err as Error & { status?: number })?.status === 401) {
          setNeedsReauth(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAdminPayload]);

  const handleReauthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReauthBusy(true);
    try {
      const res = await verifyAdminPassword(reauthPassword);
      if (!res.success) {
        showNotice("error", res.error || "Invalid admin password.");
        return;
      }
      setReauthPassword("");
      await loadAdminData();
    } finally {
      setReauthBusy(false);
    }
  };

  const saveConfig = async (nextConfig: FinSightAdminConfig) => {
    setSaving(true);
    try {
      const res = await fetch("/api/finsight/admin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextConfig),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save settings");
      }
      setConfig(data.config);
      showNotice("success", "FinSight settings saved.");
    } catch (err) {
      showNotice(
        "error",
        err instanceof Error ? err.message : "Failed to save settings"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleClearLogs = async () => {
    try {
      const res = await fetch("/api/finsight/admin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear_logs" }),
      });
      const data = await res.json();
      if (data.success) {
        setLogs([]);
        showNotice("success", "Query logs cleared.");
      }
    } catch {
      showNotice("error", "Failed to clear logs.");
    }
  };

  const handleResetDefaults = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/finsight/admin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_defaults" }),
      });
      const data = await res.json();
      if (data.success && data.config) {
        setConfig(data.config);
        showNotice("success", "FinSight controls reset to defaults.");
      }
    } catch {
      showNotice("error", "Failed to reset defaults.");
    } finally {
      setSaving(false);
    }
  };

  const toggleCategory = (catId: ResearchCategory) => {
    if (!config) return;
    const exists = config.enabledCategories.includes(catId);
    const nextCats = exists
      ? config.enabledCategories.filter((c) => c !== catId)
      : [...config.enabledCategories, catId];
    setConfig({ ...config, enabledCategories: nextCats });
  };

  const toggleTopicActive = (topicId: string) => {
    if (!config) return;
    setConfig({
      ...config,
      hotTopics: config.hotTopics.map((t) =>
        t.id === topicId ? { ...t, active: !t.active } : t
      ),
    });
  };

  const deleteTopic = (topicId: string) => {
    if (!config) return;
    setConfig({
      ...config,
      hotTopics: config.hotTopics.filter((t) => t.id !== topicId),
    });
  };

  const handleAddTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    if (!newTopic.title.trim() || !newTopic.query.trim()) {
      showNotice("error", "Topic title and research query are required.");
      return;
    }
    const created: FinSightHotTopic = {
      id: `topic-${Date.now()}`,
      title: newTopic.title.trim(),
      subtitle: newTopic.subtitle.trim(),
      query: newTopic.query.trim(),
      category: newTopic.category,
      tag: newTopic.tag.trim() || "Featured",
      active: true,
    };
    const updated = {
      ...config,
      hotTopics: [created, ...config.hotTopics],
    };
    setConfig(updated);
    setNewTopic({
      title: "",
      subtitle: "",
      query: "",
      category: "industry",
      tag: "Featured",
      active: true,
    });
    setShowAddTopic(false);
    saveConfig(updated);
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 bg-[#E7E4DC]/60 rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-white rounded-3xl border border-[#E7E4DC]" />
          ))}
        </div>
        <div className="h-80 bg-white rounded-3xl border border-[#E7E4DC]" />
      </div>
    );
  }

  if (!config) {
    return (
      <div className="max-w-lg mx-auto mt-12 bg-white rounded-3xl border border-[#E7E4DC] p-8 shadow-sm text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-[#B5723B]/10 text-[#B5723B] flex items-center justify-center mx-auto">
          <Lock size={22} />
        </div>
        <div>
          <h2 className="font-heading font-bold text-xl text-[#14213A]">
            {needsReauth
              ? "Verify Admin Session"
              : "Could Not Load FinSight Controls"}
          </h2>
          <p className="text-xs text-[#7A7F8C] mt-1.5">
            {loadError || "Unable to connect to the FinSight admin endpoint."}
          </p>
        </div>

        {needsReauth ? (
          <form onSubmit={handleReauthSubmit} className="space-y-3 text-left">
            <input
              type="password"
              required
              placeholder="Enter admin password"
              value={reauthPassword}
              onChange={(e) => setReauthPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[#E7E4DC] text-sm text-[#14213A] outline-none focus:border-[#B5723B]"
            />
            <button
              type="submit"
              disabled={reauthBusy}
              className="w-full py-2.5 rounded-xl bg-[#14213A] text-white text-xs font-semibold hover:bg-[#1e3256] transition-colors cursor-pointer disabled:opacity-50"
            >
              {reauthBusy ? "Verifying..." : "Unlock FinSight Controls"}
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={loadAdminData}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#14213A] text-white text-xs font-semibold hover:bg-[#1e3256] transition-colors cursor-pointer"
          >
            <RefreshCw size={14} />
            Retry
          </button>
        )}
      </div>
    );
  }

  const filteredLogs =
    logFilter === "all"
      ? logs
      : logs.filter((l) => l.status === logFilter);

  return (
    <div className="space-y-7 w-full max-w-full pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 rounded-lg bg-[#B5723B]/10 text-[#B5723B]">
              <Radar size={18} />
            </span>
            <h1 className="font-heading font-extrabold text-2xl md:text-3xl text-[#14213A]">
              FinSight Controls
            </h1>
          </div>
          <p className="text-xs text-[#7A7F8C]">
            Manage AI research availability, API pipeline visibility, highlighted topics, and exportable logs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={loadAdminData}
            disabled={loading}
            className="p-2.5 rounded-xl border border-[#E7E4DC] bg-white text-[#7A7F8C] hover:text-[#14213A] hover:bg-[#FAFAF8] transition-all shadow-sm cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>

          <Link
            href="/finsight"
            target="_blank"
            className="px-4 py-2 rounded-xl border border-[#E7E4DC] bg-white text-xs font-semibold text-[#14213A] hover:bg-[#FAFAF8] flex items-center gap-1.5 transition-colors shadow-sm"
          >
            <span>Open FinSight</span>
            <ExternalLink size={13} />
          </Link>

          <button
            onClick={() => saveConfig(config)}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-[#14213A] text-white text-xs font-semibold hover:bg-[#1e3256] transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <Save size={14} />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E7E4DC] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("controls")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "controls"
              ? "bg-[#14213A] text-white shadow-sm"
              : "bg-white text-[#7A7F8C] hover:text-[#14213A] border border-[#E7E4DC]"
          }`}
        >
          <SlidersHorizontal size={14} />
          Controls &amp; Topics
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("pipeline")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "pipeline"
              ? "bg-[#14213A] text-white shadow-sm"
              : "bg-white text-[#7A7F8C] hover:text-[#14213A] border border-[#E7E4DC]"
          }`}
        >
          <Workflow size={14} />
          Pipeline &amp; API Flow
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("logs")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "logs"
              ? "bg-[#14213A] text-white shadow-sm"
              : "bg-white text-[#7A7F8C] hover:text-[#14213A] border border-[#E7E4DC]"
          }`}
        >
          <FileText size={14} />
          Logs &amp; Export
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] ${
              activeTab === "logs"
                ? "bg-white/20 text-white"
                : "bg-[#FAFAF8] text-[#7A7F8C]"
            }`}
          >
            {logs.length}
          </span>
        </button>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`rounded-2xl px-4 py-3 border flex items-center gap-2.5 text-sm font-medium ${
            toast.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 size={16} />
          ) : (
            <AlertCircle size={16} />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* TAB 1: CONTROLS & TOPICS */}
      {activeTab === "controls" && (
        <>
          {/* Status & Quota Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-6 rounded-3xl bg-white border border-[#E7E4DC] shadow-sm flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#7A7F8C] uppercase tracking-wider">
                  Public Access
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    config.enabled
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {config.enabled ? "Live" : "Paused"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="font-heading font-bold text-lg text-[#14213A]">
                  {config.enabled ? "Research Active" : "Maintenance Mode"}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setConfig({ ...config, enabled: !config.enabled })
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    config.enabled
                      ? "bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  <Power size={13} />
                  {config.enabled ? "Pause" : "Enable"}
                </button>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-white border border-[#E7E4DC] shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#7A7F8C] uppercase tracking-wider">
                  Today&apos;s Usage
                </span>
                <Activity size={16} className="text-[#B5723B]" />
              </div>
              <div>
                <p className="font-heading font-extrabold text-3xl text-[#14213A]">
                  {usage?.todayCount ?? 0}{" "}
                  <span className="text-base font-medium text-[#7A7F8C]">
                    / {config.dailyBudget}
                  </span>
                </p>
                <p className="text-xs text-[#7A7F8C] mt-1">
                  {config.hourlyIpLimit} queries/hour per visitor
                </p>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-white border border-[#E7E4DC] shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#7A7F8C] uppercase tracking-wider">
                  AI &amp; Search Engine
                </span>
                <Shield size={16} className="text-[#14213A]" />
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#7A7F8C]">Gemini API:</span>
                  <span
                    className={`font-semibold ${
                      providers?.hasGeminiKey
                        ? "text-emerald-700"
                        : "text-red-600"
                    }`}
                  >
                    {providers?.hasGeminiKey
                      ? `Connected (${providers.geminiModel})`
                      : "Missing Key"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#7A7F8C]">Search Provider:</span>
                  <span className="font-semibold text-[#14213A]">
                    {providers?.activeSearchProvider || "Live Web Discovery"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Engine & Rate Limit Settings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E7E4DC] p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-[#E7E4DC]/70 pb-3">
                <h2 className="font-heading font-bold text-lg text-[#14213A]">
                  Research Engine &amp; Quota Controls
                </h2>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#7A7F8C] hover:text-[#14213A] cursor-pointer"
                >
                  <RotateCcw size={12} />
                  Reset defaults
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#14213A] mb-1.5">
                    Daily Global Query Budget
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={config.dailyBudget}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        dailyBudget: Number(e.target.value) || 1,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7E4DC] text-sm text-[#14213A] outline-none focus:border-[#B5723B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213A] mb-1.5">
                    Hourly Limit per Visitor (IP)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={config.hourlyIpLimit}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        hourlyIpLimit: Number(e.target.value) || 1,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7E4DC] text-sm text-[#14213A] outline-none focus:border-[#B5723B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213A] mb-1.5">
                    Max Sources per Report (3–15)
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={15}
                    value={config.maxSources}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        maxSources: Number(e.target.value) || 10,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7E4DC] text-sm text-[#14213A] outline-none focus:border-[#B5723B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#14213A] mb-1.5">
                    Default Region Focus
                  </label>
                  <select
                    value={config.defaultRegion}
                    onChange={(e) =>
                      setConfig({ ...config, defaultRegion: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7E4DC] text-sm text-[#14213A] bg-white outline-none focus:border-[#B5723B]"
                  >
                    <option value="IN">India (IN)</option>
                    <option value="Global">Global</option>
                    <option value="US">United States (US)</option>
                    <option value="SG">Singapore (SG)</option>
                    <option value="UK">United Kingdom (UK)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14213A] mb-1.5">
                  Paused / Maintenance Message
                </label>
                <input
                  type="text"
                  value={config.pausedMessage}
                  onChange={(e) =>
                    setConfig({ ...config, pausedMessage: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E7E4DC] text-sm text-[#14213A] outline-none focus:border-[#B5723B]"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#E7E4DC]/60">
                <div>
                  <p className="text-sm font-semibold text-[#14213A]">
                    Show Hot &amp; Highlighted Topics
                  </p>
                  <p className="text-xs text-[#7A7F8C]">
                    Display curated topic cards below the FinSight search bar
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfig({
                      ...config,
                      showHotTopics: !config.showHotTopics,
                    })
                  }
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    config.showHotTopics
                      ? "bg-[#14213A] text-white"
                      : "bg-[#E7E4DC] text-[#7A7F8C]"
                  }`}
                >
                  {config.showHotTopics ? "Visible" : "Hidden"}
                </button>
              </div>
            </div>

            {/* Category Toggles */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-[#E7E4DC] p-6 shadow-sm space-y-4">
              <div className="border-b border-[#E7E4DC]/70 pb-3">
                <h2 className="font-heading font-bold text-lg text-[#14213A]">
                  Active Categories
                </h2>
                <p className="text-xs text-[#7A7F8C]">
                  Choose which research categories appear in the FinSight selector
                </p>
              </div>

              <div className="space-y-2.5">
                {RESEARCH_CATEGORIES.map((cat) => {
                  const active = config.enabledCategories.includes(cat.id);
                  return (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-[#E7E4DC]/70 bg-[#FAFAF8]/60"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#14213A]">
                          {cat.label}
                        </p>
                        <p className="text-[11px] text-[#7A7F8C] truncate">
                          {cat.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleCategory(cat.id)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                          active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-[#E7E4DC] text-[#7A7F8C]"
                        }`}
                      >
                        {active ? "Active" : "Off"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Hot & Highlighted Topics Manager */}
          <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E7E4DC]/70 pb-4">
              <div className="flex items-center gap-2">
                <Flame size={18} className="text-[#B5723B]" />
                <div>
                  <h2 className="font-heading font-bold text-lg text-[#14213A]">
                    Hot &amp; Highlighted Topics
                  </h2>
                  <p className="text-xs text-[#7A7F8C]">
                    Manage the featured research cards shown below the search bar on /finsight
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAddTopic(!showAddTopic)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B5723B] text-white text-xs font-semibold hover:bg-[#9a5d2b] transition-colors cursor-pointer shrink-0"
              >
                <Plus size={14} />
                Add Topic
              </button>
            </div>

            {showAddTopic && (
              <form
                onSubmit={handleAddTopic}
                className="p-4 rounded-2xl bg-[#FAFAF8] border border-[#E7E4DC] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Card Title (e.g. SEBI AIF Norms)"
                    value={newTopic.title}
                    onChange={(e) =>
                      setNewTopic({ ...newTopic, title: e.target.value })
                    }
                    className="px-3.5 py-2 rounded-xl border border-[#E7E4DC] bg-white text-sm outline-none focus:border-[#B5723B]"
                  />
                  <select
                    value={newTopic.category}
                    onChange={(e) =>
                      setNewTopic({
                        ...newTopic,
                        category: e.target.value as ResearchCategory,
                      })
                    }
                    className="px-3.5 py-2 rounded-xl border border-[#E7E4DC] bg-white text-sm outline-none focus:border-[#B5723B]"
                  >
                    {RESEARCH_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Tag (e.g. Hot Topic, Regulatory)"
                    value={newTopic.tag}
                    onChange={(e) =>
                      setNewTopic({ ...newTopic, tag: e.target.value })
                    }
                    className="px-3.5 py-2 rounded-xl border border-[#E7E4DC] bg-white text-sm outline-none focus:border-[#B5723B]"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Short 1-line subtitle shown on card"
                  value={newTopic.subtitle}
                  onChange={(e) =>
                    setNewTopic({ ...newTopic, subtitle: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E7E4DC] bg-white text-sm outline-none focus:border-[#B5723B]"
                />
                <input
                  type="text"
                  placeholder="Exact research query to run when clicked"
                  value={newTopic.query}
                  onChange={(e) =>
                    setNewTopic({ ...newTopic, query: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E7E4DC] bg-white text-sm outline-none focus:border-[#B5723B]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddTopic(false)}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-[#7A7F8C] hover:text-[#14213A] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-[#14213A] text-white text-xs font-semibold hover:bg-[#1e3256] cursor-pointer"
                  >
                    Save Topic
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {config.hotTopics.map((topic) => (
                <div
                  key={topic.id}
                  className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                    topic.active
                      ? "bg-white border-[#E7E4DC]"
                      : "bg-[#FAFAF8] border-[#E7E4DC]/60 opacity-65"
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#B5723B]">
                        {topic.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#FAFAF8] border border-[#E7E4DC] text-[10px] text-[#7A7F8C]">
                        {topic.tag}
                      </span>
                    </div>
                    <p className="font-heading font-bold text-sm text-[#14213A]">
                      {topic.title}
                    </p>
                    {topic.subtitle && (
                      <p className="text-xs text-[#7A7F8C] line-clamp-1">
                        {topic.subtitle}
                      </p>
                    )}
                    <p className="text-[11px] text-[#14213A]/60 italic truncate">
                      Query: &ldquo;{topic.query}&rdquo;
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleTopicActive(topic.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        topic.active
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-[#E7E4DC] text-[#7A7F8C]"
                      }`}
                    >
                      {topic.active ? "Active" : "Hidden"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTopic(topic.id)}
                      title="Delete topic"
                      className="p-1.5 rounded-lg text-[#7A7F8C] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* TAB 2: PIPELINE & API FLOW */}
      {activeTab === "pipeline" && (
        <div className="space-y-6">
          {/* Server-Side Credentials & Active Models */}
          <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-[#E7E4DC]/70 pb-3">
              <KeyRound size={18} className="text-[#B5723B]" />
              <div>
                <h2 className="font-heading font-bold text-lg text-[#14213A]">
                  Server-Side API Keys &amp; Providers
                </h2>
                <p className="text-xs text-[#7A7F8C]">
                  All credentials live strictly in server environment variables (never exposed to the browser)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#FAFAF8] border border-[#E7E4DC] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-heading font-bold text-sm text-[#14213A]">
                    1. AI Synthesis Engine (Gemini)
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      providers?.hasGeminiKey
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {providers?.hasGeminiKey ? "Active" : "Missing"}
                  </span>
                </div>
                <p className="text-xs text-[#7A7F8C]">
                  <strong>Key:</strong>{" "}
                  <code className="bg-white px-1.5 py-0.5 rounded border border-[#E7E4DC]">
                    {providers?.geminiKeyMasked || "Not configured"}
                  </code>{" "}
                  (via <code className="text-[#14213A]">GEMINI_API_KEY</code>)
                </p>
                <p className="text-xs text-[#7A7F8C]">
                  <strong>Model:</strong>{" "}
                  <code className="bg-white px-1.5 py-0.5 rounded border border-[#E7E4DC]">
                    {providers?.geminiModel}
                  </code>
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAFAF8] border border-[#E7E4DC] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-heading font-bold text-sm text-[#14213A]">
                    2. Live Web Discovery Engine
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800">
                    {providers?.activeSearchProvider || "Live Web Discovery"}
                  </span>
                </div>
                <p className="text-xs text-[#7A7F8C]">
                  <strong>Tavily Key:</strong>{" "}
                  <code className="bg-white px-1.5 py-0.5 rounded border border-[#E7E4DC]">
                    {providers?.hasTavilyKey
                      ? providers.tavilyKeyMasked
                      : "Not set (using built-in DuckDuckGo + Bing News RSS)"}
                  </code>
                </p>
                <p className="text-xs text-[#7A7F8C]">
                  <strong>Max Sources:</strong> {config.maxSources} per report
                </p>
              </div>
            </div>
          </div>

          {/* 4-Stage End-to-End Processing & Arrangement Flow */}
          <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 shadow-sm space-y-5">
            <div className="border-b border-[#E7E4DC]/70 pb-3">
              <h2 className="font-heading font-bold text-lg text-[#14213A]">
                How Every FinSight Report Is Generated &amp; Arranged
              </h2>
              <p className="text-xs text-[#7A7F8C]">
                End-to-end execution flow inside <code className="text-[#14213A]">POST /api/finsight/research</code>
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-2xl bg-[#FAFAF8] border border-[#E7E4DC] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="w-8 h-8 rounded-xl bg-[#14213A] text-white flex items-center justify-center text-xs font-bold">
                    01
                  </span>
                  <Shield size={16} className="text-[#B5723B]" />
                </div>
                <h3 className="font-heading font-bold text-sm text-[#14213A]">
                  Query Intake &amp; Guard
                </h3>
                <p className="text-xs text-[#7A7F8C] leading-relaxed">
                  Validates 3–500 char query, enforces daily budget ({config.dailyBudget}) and hourly IP limit ({config.hourlyIpLimit}), and auto-detects category &amp; region ({config.defaultRegion}).
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#FAFAF8] border border-[#E7E4DC] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="w-8 h-8 rounded-xl bg-[#14213A] text-white flex items-center justify-center text-xs font-bold">
                    02
                  </span>
                  <Search size={16} className="text-[#B5723B]" />
                </div>
                <h3 className="font-heading font-bold text-sm text-[#14213A]">
                  Live Search &amp; Ranking
                </h3>
                <p className="text-xs text-[#7A7F8C] leading-relaxed">
                  Fetches live URLs via <strong>{providers?.activeSearchProvider}</strong>, deduplicates links, and prioritizes Regulators (RBI, SEBI, NPCI) → Disclosures → Financial Media → Web.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#FAFAF8] border border-[#E7E4DC] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="w-8 h-8 rounded-xl bg-[#14213A] text-white flex items-center justify-center text-xs font-bold">
                    03
                  </span>
                  <Cpu size={16} className="text-[#B5723B]" />
                </div>
                <h3 className="font-heading font-bold text-sm text-[#14213A]">
                  Gemini AI Synthesis
                </h3>
                <p className="text-xs text-[#7A7F8C] leading-relaxed">
                  Sends indexed <code className="text-[#14213A]">S1..S{config.maxSources}</code> source excerpts to <strong>{providers?.geminiModel}</strong> with strict zero-fabrication &amp; citation-only JSON instructions.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#FAFAF8] border border-[#E7E4DC] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="w-8 h-8 rounded-xl bg-[#14213A] text-white flex items-center justify-center text-xs font-bold">
                    04
                  </span>
                  <Layers size={16} className="text-[#B5723B]" />
                </div>
                <h3 className="font-heading font-bold text-sm text-[#14213A]">
                  Validation &amp; Arrangement
                </h3>
                <p className="text-xs text-[#7A7F8C] leading-relaxed">
                  Strips unverified source IDs, preserves metric currency/period, and arranges the brief into Overview, Key Highlights, Figures, Analysis, Timeline &amp; Sources.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#14213A]/[0.03] border border-[#E7E4DC] flex flex-wrap items-center justify-between gap-3 text-xs text-[#14213A]/80">
              <div className="flex items-center gap-2">
                <Globe size={15} className="text-[#B5723B]" />
                <span>
                  Progress is streamed live to the user via Server-Sent Events (SSE) across all 5 stages.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("logs")}
                className="inline-flex items-center gap-1 font-semibold text-[#B5723B] hover:underline cursor-pointer"
              >
                Inspect timestamped logs <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LOGS & EXPORT */}
      {activeTab === "logs" && (
        <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 shadow-sm space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E7E4DC]/70 pb-4">
            <div>
              <h2 className="font-heading font-bold text-lg text-[#14213A]">
                Timestamped Research Logs
              </h2>
              <p className="text-xs text-[#7A7F8C]">
                Showing {filteredLogs.length} of {logs.length} recorded queries with engine, source count, duration, and status
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Filter pills */}
              <div className="inline-flex rounded-xl border border-[#E7E4DC] p-0.5 bg-[#FAFAF8] mr-1">
                {(["all", "success", "error"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setLogFilter(f)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      logFilter === f
                        ? "bg-[#14213A] text-white"
                        : "text-[#7A7F8C] hover:text-[#14213A]"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              {/* Export Buttons */}
              <button
                type="button"
                disabled={filteredLogs.length === 0}
                onClick={() => exportLogsAsCsv(filteredLogs)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E4DC] bg-white hover:bg-[#FAFAF8] text-xs font-semibold text-[#14213A] disabled:opacity-40 cursor-pointer"
              >
                <Download size={13} className="text-[#B5723B]" />
                CSV
              </button>

              <button
                type="button"
                disabled={filteredLogs.length === 0}
                onClick={() => exportLogsAsExcel(filteredLogs)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E4DC] bg-white hover:bg-[#FAFAF8] text-xs font-semibold text-[#14213A] disabled:opacity-40 cursor-pointer"
              >
                <FileSpreadsheet size={13} className="text-emerald-700" />
                Excel (.xls)
              </button>

              <button
                type="button"
                disabled={filteredLogs.length === 0}
                onClick={() => exportLogsAsPdf(filteredLogs)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E4DC] bg-white hover:bg-[#FAFAF8] text-xs font-semibold text-[#14213A] disabled:opacity-40 cursor-pointer"
              >
                <Printer size={13} className="text-[#14213A]" />
                Save PDF
              </button>

              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearLogs}
                  className="px-3 py-2 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <p className="text-xs text-[#7A7F8C] py-10 text-center">
              No FinSight research queries recorded yet. Run a query on{" "}
              <Link href="/finsight" target="_blank" className="text-[#B5723B] underline">
                /finsight
              </Link>{" "}
              to see live timestamped telemetry here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="text-[11px] uppercase tracking-wider text-[#7A7F8C] border-b border-[#E7E4DC]">
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">Query</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Engine (Search / AI)</th>
                    <th className="py-2.5 px-3">Sources</th>
                    <th className="py-2.5 px-3">Duration</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E4DC]/60 text-xs">
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#FAFAF8]">
                      <td className="py-3 px-3 text-[#7A7F8C] whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString(undefined, {
                          dateStyle: "short",
                          timeStyle: "medium",
                        })}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#14213A] max-w-xs">
                        <p className="truncate" title={log.query}>
                          {log.query}
                        </p>
                        {log.errorMessage && (
                          <p className="text-[11px] text-red-600 mt-0.5 line-clamp-1">
                            {log.errorMessage}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-[#7A7F8C] whitespace-nowrap">
                        {log.category}
                        {log.region ? ` (${log.region})` : ""}
                      </td>
                      <td className="py-3 px-3 text-[#7A7F8C] whitespace-nowrap">
                        {log.provider}
                        {log.model ? ` · ${log.model}` : ""}
                      </td>
                      <td className="py-3 px-3 text-[#14213A] font-semibold">
                        {log.sourcesCount}
                      </td>
                      <td className="py-3 px-3 text-[#7A7F8C] whitespace-nowrap">
                        {log.durationMs
                          ? `${(log.durationMs / 1000).toFixed(1)}s`
                          : "—"}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            log.status === "success"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
