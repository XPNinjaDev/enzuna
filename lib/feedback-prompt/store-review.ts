import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

import { isExpoGo } from '@/lib/notifications/core';

/**
 * Safely invokes the native OS store review dialog when supported.
 * Returns true if the request was dispatched, false on web/Expo Go/unavailable.
 */
export async function requestStoreReviewIfAvailable(): Promise<boolean> {
  if (Platform.OS === 'web' || isExpoGo()) {
    return false;
  }

  // The JS package can be newer than the installed Dev build. Loading
  // expo-store-review without the native module throws before our catch runs.
  if (!requireOptionalNativeModule('ExpoStoreReview')) {
    return false;
  }

  try {
    const StoreReview = await import('expo-store-review');
    const available = await StoreReview.isAvailableAsync();
    if (!available) return false;
    await StoreReview.requestReview();
    return true;
  } catch {
    return false;
  }
}
