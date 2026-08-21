type AnalyticsValue = string | number | boolean | null | undefined;
type AnalyticsProperties = Record<string, AnalyticsValue>;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const analyticsEndpoint = import.meta.env.VITE_ANALYTICS_ENDPOINT as string | undefined;
const blockedPropertyNames = new Set(['roomId', 'sessionToken', 'nickname', 'word', 'guess']);

function sanitizeProperties(properties: AnalyticsProperties = {}): AnalyticsProperties {
  return Object.fromEntries(
    Object.entries(properties)
      .filter(([key]) => !blockedPropertyNames.has(key))
      .slice(0, 20),
  );
}

export const trackEvent = (eventName: string, properties: AnalyticsProperties = {}): void => {
  if (typeof window === 'undefined') return;
  const safeEventName = eventName.replace(/[^a-z0-9_]/gi, '_').slice(0, 48);
  const safeProperties = sanitizeProperties(properties);

  if (import.meta.env.DEV) console.info('[Analytics]', safeEventName, safeProperties);
  window.gtag?.('event', safeEventName, safeProperties);

  if (!analyticsEndpoint) return;
  const payload = JSON.stringify({
    event: safeEventName,
    properties: safeProperties,
    path: window.location.pathname,
    timestamp: new Date().toISOString(),
  });

  if (navigator.sendBeacon) {
    navigator.sendBeacon(analyticsEndpoint, new Blob([payload], { type: 'application/json' }));
    return;
  }
  void fetch(analyticsEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    keepalive: true,
  }).catch(() => undefined);
};

export const trackPageView = (): void => trackEvent('page_view');
export const trackGameStart = (gameMode: string, isPublic: boolean): void => trackEvent('game_start', { gameMode, isPublic });
export const trackMatchFound = (playerCount: number): void => trackEvent('match_found', { playerCount });
export const trackDisconnect = (reason?: string): void => trackEvent('disconnect', { reason: reason || 'unknown' });
export const trackShare = (type: 'invite_link' | 'score'): void => trackEvent('share', { type });
export const trackError = (errorName: string): void => trackEvent('app_error', { errorName: errorName.slice(0, 80) });
