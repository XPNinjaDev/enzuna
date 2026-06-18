type TodayFeedInvalidationListener = () => void;

const listeners = new Set<TodayFeedInvalidationListener>();

export function subscribeTodayFeedInvalidation(
  listener: TodayFeedInvalidationListener,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function invalidateTodayFeed(): void {
  for (const listener of listeners) {
    listener();
  }
}
