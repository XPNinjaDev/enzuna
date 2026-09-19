import type { PostHog } from 'posthog-react-native';

let posthogClient: PostHog | null = null;

export function bindPostHogClient(client: PostHog | undefined): void {
  posthogClient = client ?? null;
}

export function getPostHogClient(): PostHog | null {
  return posthogClient;
}
