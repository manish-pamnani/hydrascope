"use client";

import { useState } from "react";

interface OffendingAsset {
  label: string;
  impact: string;
}

interface NextJsFix {
  id: string;
  severity: "critical" | "warning";
  title: string;
  metricImpact: string;
  nextJsRootCause: string;
  recommendedFix: string;
  evidence: OffendingAsset[];
}

interface AuditSummary {
  url: string;
  strategy: "mobile" | "desktop";
  grade: "A" | "B" | "C" | "D" | "F";
  performanceScore: number;
  totalBlockingTimeMs: number;
  clsScore: number;
  lcpMs: number;
  wastedJsKb: number;
  fixes: NextJsFix[];
}

function gradeColor(grade: string) {
  switch (grade) {
    case "A": return "bg-emerald-500/20 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-500";
    case "B": return "bg-emerald-400/20 text-emerald-800 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-500";
    case "C": return "bg-amber-500/20 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-500";
    case "D": return "bg-orange-500/20 text-orange-800 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-500";
    default: return "bg-rose-500/20 text-rose-800 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-500";
  }
}

function severityColor(severity: string) {
  return severity === "critical"
    ? "bg-rose-500/20 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-500"
    : "bg-amber-500/20 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-500";
}

export default function AuditForm() {
  const [url, setUrl] = useState("");
  const [strategy, setStrategy] = useState<"mobile" | "desktop">("mobile");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AuditSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, strategy }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `Request failed with status ${res.status}`);
      }

      const data: AuditSummary = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error while running the audit.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black min-h-screen py-12 px-4">
      <main className="flex flex-col w-full max-w-3xl items-center justify-between py-0 px-0">
        <div className="flex flex-col items-center gap-6 text-center sm:items-start sm:text-left">
          <h1 className="max-w-xs text-3xl font-semibold leading-10 tracking-tight text-black dark:text-zinc-50">
            HydraScope{" "}
            <span className="text-zinc-500 dark:text-zinc-400 font-normal text-lg">— Web Vitals Audit</span>
          </h1>
          <p className="max-w-md text-lg leading-8 text-zinc-600 dark:text-zinc-400">
            Run a PageSpeed-powered audit on any URL and get Next.js-specific
            bottlenecks with recommended fixes.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 w-full max-w-md"
        >
          <div className="flex flex-col gap-1 w-full">
            <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              URL to audit
            </label>
            <input
              className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-zinc-900 dark:bg-zinc-900 dark:border-zinc-700 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:focus:ring-blue-500/30 transition-all placeholder:text-zinc-400"
              placeholder="https://example.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          <div className="flex flex-col gap-1 w-full sm:w-auto">
            <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Strategy
            </label>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as "mobile" | "desktop")}
              className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-zinc-900 dark:bg-zinc-900 dark:border-zinc-700 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
              disabled={loading}
            >
              <option value="mobile">Mobile</option>
              <option value="desktop">Desktop</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground px-5 text-background transition-colors hover:bg-[#383838] hover:cursor-pointer dark:hover:bg-[#ccc] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Auditing…" : "Run Audit"}
          </button>
        </form>

        {error && (
          <div className="w-full max-w-md mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800 dark:border-rose-900/30 dark:bg-rose-900/20 dark:text-rose-400 text-sm">
            {error}
          </div>
        )}

        {result && (
          <AuditResult result={result} />
        )}
      </main>
    </div>
  );
}

function AuditResult({ result }: { result: AuditSummary }) {
  const {
    url,
    strategy,
    grade,
    performanceScore,
    totalBlockingTimeMs,
    clsScore,
    lcpMs,
    wastedJsKb,
    fixes,
  } = result;

  return (
    <section className="mt-8 w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:max-w-none">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">Audit Results</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 truncate max-w-xs">
            {url} · {strategy}
          </p>
        </div>
        <div className={`rounded-full px-3 py-1 text-xs font-bold ${gradeColor(grade)}`}>
          Grade {grade}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3 text-center">
        <MetricCard label="Performance" value={performanceScore} unit="" />
        <MetricCard label="TBT" value={totalBlockingTimeMs} unit="ms" />
        <MetricCard label="CLS" value={clsScore.toFixed(3)} unit="" />
        <MetricCard label="LCP" value={lcpMs} unit="ms" />
      </div>

      {wastedJsKb > 0 && (
        <div className="mt-6 flex items-center gap-2 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-amber-800 dark:border-amber-900/30 dark:bg-amber-900/20 dark:text-amber-300 text-sm">
          <span className="text-amber-600 dark:text-amber-400">⚠</span>
          {wastedJsKb} KB of unused JavaScript shipped
        </div>
      )}

      {fixes.length > 0 && (
        <>
          <h3 className="mt-8 mb-4 text-sm font-semibold text-zinc-900 dark:text-white uppercase tracking-wider">
            Next.js Fixes
          </h3>
          <div className="space-y-3">
            {fixes.map((fix) => (
              <div
                key={fix.id}
                className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-800/50"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h4 className="text-sm font-semibold text-zinc-900 dark:text-white">{fix.title}</h4>
                  <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${severityColor(fix.severity)}`}>
                    {fix.severity}
                  </span>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-2 leading-relaxed">
                  {fix.metricImpact}
                </p>
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] uppercase font-bold text-zinc-500 dark:text-zinc-400">Root Cause</span>
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      {fix.nextJsRootCause}
                    </p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] uppercase font-bold text-zinc-500 dark:text-zinc-400">Recommended Fix</span>
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      {fix.recommendedFix}
                    </p>
                  </div>
                </div>
                {fix.evidence.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] uppercase font-bold text-zinc-500 dark:text-zinc-400">Evidence</span>
                    <ul className="text-xs text-zinc-600 dark:text-zinc-400 list-disc list-inside space-y-1">
                      {fix.evidence.map((asset) => (
                        <li key={asset.label}>
                          <span className="font-mono text-zinc-800 dark:text-zinc-200">{asset.label}</span>{" "}
                          — {asset.impact}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {!fixes.length && (
        <div className="mt-6 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-emerald-800 dark:border-emerald-900/30 dark:bg-emerald-900/20 dark:text-emerald-300 text-sm">
          No major Next.js bottlenecks detected. Your page looks healthy!
        </div>
      )}
    </section>
  );
}

function MetricCard({ label, value, unit }: { label: string; value: number | string; unit: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[10px] uppercase font-bold text-zinc-500 dark:text-zinc-400">{label}</span>
      <span className="text-sm font-semibold text-zinc-900 dark:text-white">{value}{unit}</span>
    </div>
  );
}
