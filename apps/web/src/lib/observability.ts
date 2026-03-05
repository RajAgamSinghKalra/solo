import * as Sentry from '@sentry/react';
import {
  initializeFirebaseAnalytics,
  logFirebaseAnalyticsEvent,
  setFirebaseAnalyticsUserId,
} from '@/lib/firebase';
import { useSystemLogStore, type LogTone, type RuntimeLogSource } from '@/stores/systemLogStore';

type AnalyticsEventParams = Record<string, string | number | boolean | null | undefined>;

interface ObservabilityUser {
  uid: string;
  email?: string | null;
  displayName?: string | null;
}

interface CaptureExceptionOptions {
  source?: string;
  level?: 'warning' | 'error';
  tags?: Record<string, string>;
  extra?: Record<string, unknown>;
}

let observabilityInitialized = false;
let sentryEnabled = false;
let lastTrackedPath = '';
let lastTrackedPathAtMs = 0;
let lastTrackedUserId: string | null | undefined = undefined;

const trackedPerformanceMetrics = new Set<string>();

function parseSampleRate(rawValue: string | undefined, fallback: number): number {
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(1, Math.max(0, parsed));
}

function truncate(input: string, maxLength: number): string {
  if (input.length <= maxLength) return input;
  return `${input.slice(0, maxLength - 3)}...`;
}

function toError(value: unknown): Error {
  if (value instanceof Error) return value;
  if (typeof value === 'string') return new Error(value);
  return new Error('Unknown runtime exception');
}

function addRuntimeLog(
  source: RuntimeLogSource,
  label: string,
  detail: string,
  tone: LogTone = 'neutral'
): void {
  useSystemLogStore.getState().addRuntimeEntry({
    source,
    label,
    detail,
    tone,
  });
}

async function emitAnalyticsEvent(eventName: string, params?: AnalyticsEventParams): Promise<void> {
  try {
    await logFirebaseAnalyticsEvent(eventName, params);
  } catch (error) {
    const analyticsError = toError(error);
    addRuntimeLog(
      'analytics',
      'Analytics Event Failed',
      truncate(analyticsError.message, 140),
      'warning'
    );

    if (sentryEnabled) {
      Sentry.captureException(analyticsError, {
        tags: { source: 'analytics.logEvent' },
        extra: { eventName, params },
      });
    }
  }
}

function performanceTone(metricName: string, value: number): LogTone {
  switch (metricName) {
    case 'ttfb_ms':
      if (value > 1800) return 'error';
      if (value > 800) return 'warning';
      return 'success';
    case 'fcp_ms':
      if (value > 3000) return 'error';
      if (value > 1800) return 'warning';
      return 'success';
    case 'lcp_ms':
      if (value > 4000) return 'error';
      if (value > 2500) return 'warning';
      return 'success';
    case 'cls':
      if (value > 0.25) return 'error';
      if (value > 0.1) return 'warning';
      return 'success';
    default:
      return 'accent';
  }
}

function supportsPerformanceEntryType(entryType: string): boolean {
  if (typeof PerformanceObserver === 'undefined') return false;

  const supportedEntryTypes = (
    PerformanceObserver as typeof PerformanceObserver & { supportedEntryTypes?: string[] }
  ).supportedEntryTypes;

  if (!Array.isArray(supportedEntryTypes)) return true;
  return supportedEntryTypes.includes(entryType);
}

function observePerformanceEntry(
  entryType: string,
  callback: (entry: PerformanceEntry) => void
): void {
  if (!supportsPerformanceEntryType(entryType)) return;

  try {
    const observer = new PerformanceObserver((entryList) => {
      for (const entry of entryList.getEntries()) {
        callback(entry);
      }
    });

    observer.observe({ type: entryType, buffered: true });
  } catch {
    // Skip unsupported performance observer entry types.
  }
}

function initializePerformanceTracking(): void {
  if (typeof performance === 'undefined') return;

  const navigationEntry = performance.getEntriesByType('navigation')[0];
  if (navigationEntry && 'responseStart' in navigationEntry) {
    const ttfb = (navigationEntry as PerformanceNavigationTiming).responseStart;
    trackPerformanceMetric('ttfb_ms', ttfb, 'navigation');
  }

  observePerformanceEntry('paint', (entry) => {
    if (entry.name === 'first-contentful-paint') {
      trackPerformanceMetric('fcp_ms', entry.startTime, 'paint');
    }
  });

  observePerformanceEntry('largest-contentful-paint', (entry) => {
    trackPerformanceMetric('lcp_ms', entry.startTime, 'largest-contentful-paint');
  });

  observePerformanceEntry('layout-shift', (entry) => {
    const layoutShiftEntry = entry as PerformanceEntry & {
      hadRecentInput?: boolean;
      value?: number;
    };

    if (layoutShiftEntry.hadRecentInput) return;
    if (typeof layoutShiftEntry.value !== 'number') return;
    trackPerformanceMetric('cls', layoutShiftEntry.value, 'layout-shift');
  });
}

function initializeSentry(): void {
  const sentryDsn = import.meta.env.VITE_SENTRY_DSN;
  if (!sentryDsn) {
    addRuntimeLog(
      'observability',
      'Sentry Disabled',
      'VITE_SENTRY_DSN is not configured',
      'warning'
    );
    return;
  }

  const tracesSampleRate = parseSampleRate(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE, 0.2);

  Sentry.init({
    dsn: sentryDsn,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT ?? import.meta.env.MODE,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate,
  });

  sentryEnabled = true;
  addRuntimeLog('observability', 'Sentry Enabled', 'Error reporting connected', 'success');
}

function installGlobalErrorHandlers(): void {
  window.addEventListener('error', (event) => {
    captureException(event.error ?? new Error(event.message), {
      source: 'window.error',
      extra: {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      },
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    captureException(event.reason, {
      source: 'window.unhandledrejection',
    });
  });
}

export function initObservability(): void {
  if (observabilityInitialized) return;
  if (typeof window === 'undefined') return;

  observabilityInitialized = true;

  initializeSentry();
  installGlobalErrorHandlers();
  initializePerformanceTracking();

  void initializeFirebaseAnalytics()
    .then((analytics) => {
      if (analytics) {
        addRuntimeLog(
          'analytics',
          'Firebase Analytics Ready',
          'Event reporting enabled',
          'success'
        );
      } else {
        addRuntimeLog(
          'analytics',
          'Firebase Analytics Disabled',
          'Measurement ID missing or runtime unsupported',
          'warning'
        );
      }
    })
    .catch((error) => {
      const analyticsError = toError(error);
      addRuntimeLog(
        'analytics',
        'Analytics Init Failed',
        truncate(analyticsError.message, 140),
        'error'
      );
      if (sentryEnabled) {
        Sentry.captureException(analyticsError, {
          tags: { source: 'analytics.init' },
        });
      }
    });

  void emitAnalyticsEvent('app_boot', {
    environment: import.meta.env.MODE,
    sentry_enabled: sentryEnabled,
  });
}

export function captureException(error: unknown, options: CaptureExceptionOptions = {}): void {
  const normalized = toError(error);
  const source = options.source ?? 'runtime';
  const tone: LogTone = options.level === 'warning' ? 'warning' : 'error';
  const label = options.level === 'warning' ? 'Runtime Warning' : 'Runtime Error';

  addRuntimeLog('runtime', label, `${source}: ${truncate(normalized.message, 140)}`, tone);

  if (sentryEnabled) {
    Sentry.captureException(normalized, {
      tags: { source, ...options.tags },
      extra: options.extra,
    });
  }

  void emitAnalyticsEvent('client_exception', {
    source,
    message: truncate(normalized.message, 90),
    level: options.level ?? 'error',
  });
}

export async function trackAnalyticsEvent(
  eventName: string,
  params?: AnalyticsEventParams
): Promise<void> {
  await emitAnalyticsEvent(eventName, params);

  if (sentryEnabled) {
    Sentry.addBreadcrumb({
      category: 'analytics',
      level: 'info',
      message: eventName,
      data: params as Record<string, unknown> | undefined,
    });
  }
}

export function trackPageView(pathname: string): void {
  const normalizedPath = pathname || '/';
  const nowMs = Date.now();
  if (normalizedPath === lastTrackedPath && nowMs - lastTrackedPathAtMs < 1200) {
    return;
  }

  lastTrackedPath = normalizedPath;
  lastTrackedPathAtMs = nowMs;

  addRuntimeLog('analytics', 'Page View', normalizedPath, 'neutral');
  void trackAnalyticsEvent('page_view', { page_path: normalizedPath });

  if (sentryEnabled) {
    Sentry.addBreadcrumb({
      category: 'navigation',
      level: 'info',
      message: normalizedPath,
    });
  }
}

export async function setObservabilityUser(user: ObservabilityUser | null): Promise<void> {
  const nextUserId = user?.uid ?? null;
  if (lastTrackedUserId === nextUserId) return;
  lastTrackedUserId = nextUserId;

  if (user) {
    Sentry.setUser({
      id: user.uid,
      email: user.email ?? undefined,
      username: user.displayName ?? undefined,
    });

    await setFirebaseAnalyticsUserId(user.uid);
    addRuntimeLog('analytics', 'User Context Attached', user.uid, 'accent');
    return;
  }

  Sentry.setUser(null);
  await setFirebaseAnalyticsUserId(null);
  addRuntimeLog('analytics', 'User Context Cleared', 'Signed out', 'neutral');
}

function trackPerformanceMetric(
  metricName: string,
  value: number,
  source = 'performance-observer'
): void {
  if (!Number.isFinite(value)) return;
  if (trackedPerformanceMetrics.has(metricName)) return;
  trackedPerformanceMetrics.add(metricName);

  const roundedValue = metricName === 'cls' ? Number(value.toFixed(4)) : Number(value.toFixed(2));

  addRuntimeLog(
    'performance',
    `Performance ${metricName.toUpperCase()}`,
    `${roundedValue} (${source})`,
    performanceTone(metricName, roundedValue)
  );

  void emitAnalyticsEvent('web_performance_metric', {
    metric_name: metricName,
    metric_value: roundedValue,
    metric_source: source,
  });

  if (sentryEnabled) {
    Sentry.addBreadcrumb({
      category: 'performance',
      level: 'info',
      message: metricName,
      data: {
        source,
        value: roundedValue,
      },
    });
  }
}
