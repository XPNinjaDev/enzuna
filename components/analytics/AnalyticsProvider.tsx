import { useGlobalSearchParams, usePathname } from 'expo-router';
import { PostHogProvider, usePostHog } from 'posthog-react-native';
import { useEffect, type ReactNode } from 'react';

import { applyAnalyticsConsent } from '@/lib/analytics/consent';
import { bindPostHogClient } from '@/lib/analytics/client';
import { captureInstallSource } from '@/lib/analytics/install-source';
import { isPostHogEnabled, POSTHOG_API_KEY, POSTHOG_HOST } from '@/lib/analytics/posthog-config';

function AnalyticsConsentSync() {
  const posthog = usePostHog();

  useEffect(() => {
    if (!posthog) return;
    applyAnalyticsConsent(posthog)
      .then(() => captureInstallSource(posthog))
      .catch(console.error);
  }, [posthog]);

  return null;
}

function PostHogClientBinder() {
  const posthog = usePostHog();

  useEffect(() => {
    bindPostHogClient(posthog);
    return () => bindPostHogClient(undefined);
  }, [posthog]);

  return null;
}

function PostHogScreenTracker() {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const posthog = usePostHog();

  useEffect(() => {
    if (!posthog || !pathname) return;
    posthog.screen(pathname, params);
  }, [pathname, params, posthog]);

  return null;
}

type AnalyticsProviderProps = {
  children: ReactNode;
};

export function AnalyticsProvider({ children }: AnalyticsProviderProps) {
  const enabled = isPostHogEnabled();

  return (
    <PostHogProvider
      apiKey={POSTHOG_API_KEY || 'disabled'}
      options={{
        host: POSTHOG_HOST,
        disabled: !enabled,
        defaultOptIn: true,
      }}
      autocapture={{
        // expo-router: manual screen events (PostHog docs); lifecycle events stay on by default.
        captureScreens: false,
        captureTouches: false,
      }}
    >
      {enabled ? <PostHogClientBinder /> : null}
      {enabled ? <AnalyticsConsentSync /> : null}
      {enabled ? <PostHogScreenTracker /> : null}
      {children}
    </PostHogProvider>
  );
}
