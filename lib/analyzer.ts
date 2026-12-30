export interface OffendingAsset {
  label: string;
  impact: string;
}

export interface NextJsFix {
  id: string;
  severity: 'critical' | 'warning';
  title: string;
  metricImpact: string;
  nextJsRootCause: string;
  recommendedFix: string;
  evidence: OffendingAsset[];
}

export interface AuditSummary {
  url: string;
  strategy: 'mobile' | 'desktop';
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  performanceScore: number;
  totalBlockingTimeMs: number;
  clsScore: number;
  lcpMs: number;
  wastedJsKb: number;
  fixes: NextJsFix[];
}

function cleanScriptUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const parts = parsed.pathname.split('/').filter(Boolean);
    return parts.slice(-2).join('/') || parsed.hostname;
  } catch {
    return rawUrl.slice(0, 60);
  }
}

export function analyzeNextJsBottlenecks(
  url: string,
  strategy: 'mobile' | 'desktop',
  psiData: any
): AuditSummary {
  const lighthouse = psiData?.lighthouseResult;
  const audits = lighthouse?.audits || {};
  const perfScore = Math.round((lighthouse?.categories?.performance?.score || 0) * 100);

  const tbtMs = Math.round(audits['total-blocking-time']?.numericValue || 0);
  const clsScore = Number((audits['cumulative-layout-shift']?.numericValue || 0).toFixed(3));
  const lcpMs = Math.round(audits['largest-contentful-paint']?.numericValue || 0);
  const unusedJsBytes = audits['unused-javascript']?.details?.overallSavingsBytes || 0;
  const wastedJsKb = Math.round(unusedJsBytes / 1024);

  const fixes: NextJsFix[] = [];

  // 1. Main-Thread & Hydration Blocking
  if (tbtMs > 150) {
    const bootupItems = (audits['bootup-time']?.details?.items || [])
      .slice(0, 3)
      .map((item: any) => ({
        label: cleanScriptUrl(item.url || 'Inline script'),
        impact: `${Math.round(item.total || 0)} ms CPU time`,
      }));

    fixes.push({
      id: 'hydration-blocking',
      severity: tbtMs > 400 ? 'critical' : 'warning',
      title: 'Heavy Client Hydration & Main-Thread Lock',
      metricImpact: `${tbtMs} ms Total Blocking Time`,
      nextJsRootCause:
        'Large client component trees or synchronous third-party scripts hydrating on initial load.',
      recommendedFix:
        'Audit top-level "use client" boundaries, keep static layouts as React Server Components, and lazy-load below-the-fold widgets via next/dynamic ({ ssr: false }).',
      evidence: bootupItems,
    });
  }

  // 2. Unused / Oversized Client Bundles
  if (wastedJsKb > 40) {
    const unusedItems = (audits['unused-javascript']?.details?.items || [])
      .slice(0, 3)
      .map((item: any) => ({
        label: cleanScriptUrl(item.url || 'Chunk'),
        impact: `${Math.round((item.wastedBytes || 0) / 1024)} KB unused`,
      }));

    fixes.push({
      id: 'bundle-bloat',
      severity: wastedJsKb > 150 ? 'critical' : 'warning',
      title: 'Oversized Client JavaScript Chunks',
      metricImpact: `~${wastedJsKb} KB unused JS shipped`,
      nextJsRootCause:
        'Barrel file imports, unsplit route dependencies, or heavy UI/chart libraries bundled eagerly.',
      recommendedFix:
        'Replace barrel imports with direct paths, enable optimizePackageImports in next.config.ts, and code-split modals or editors.',
      evidence: unusedItems,
    });
  }

  // 3. Cumulative Layout Shift
  if (clsScore > 0.05) {
    const clsItems = (audits['layout-shift-elements']?.details?.items || [])
      .slice(0, 3)
      .map((item: any) => ({
        label: item.node?.snippet?.slice(0, 70) || 'DOM element',
        impact: `Shift score: ${Number(item.score || 0).toFixed(3)}`,
      }));

    fixes.push({
      id: 'layout-shift',
      severity: clsScore > 0.1 ? 'critical' : 'warning',
      title: 'Cumulative Layout Shift (CLS) Regression',
      metricImpact: `${clsScore} CLS score`,
      nextJsRootCause:
        'Images, web fonts, or client-fetched banners injecting into the DOM without reserved dimensions.',
      recommendedFix:
        'Enforce explicit width/height or aspect-ratio containers, configure next/font with size-adjust, and size Suspense fallbacks.',
      evidence: clsItems,
    });
  }

  // 4. Delayed Largest Contentful Paint
  if (lcpMs > 2500) {
    const lcpSnippet =
      audits['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node?.snippet ||
      audits['largest-contentful-paint-element']?.details?.items?.[0]?.node?.snippet;

    fixes.push({
      id: 'lcp-delay',
      severity: lcpMs > 4000 ? 'critical' : 'warning',
      title: 'Delayed Largest Contentful Paint (LCP)',
      metricImpact: `${(lcpMs / 1000).toFixed(2)}s LCP`,
      nextJsRootCause:
        'Hero media is lazy-loaded or above-the-fold content depends on a client-side fetch waterfall.',
      recommendedFix:
        'Add priority={true} to the hero next/image, preload critical fonts, and move initial data fetching to Server Components.',
      evidence: lcpSnippet ? [{ label: lcpSnippet.slice(0, 80), impact: 'LCP element' }] : [],
    });
  }

  const grade =
    perfScore >= 90 ? 'A' :
    perfScore >= 75 ? 'B' :
    perfScore >= 60 ? 'C' :
    perfScore >= 45 ? 'D' : 'F';

  return {
    url,
    strategy,
    grade,
    performanceScore: perfScore,
    totalBlockingTimeMs: tbtMs,
    clsScore,
    lcpMs,
    wastedJsKb,
    fixes,
  };
}
