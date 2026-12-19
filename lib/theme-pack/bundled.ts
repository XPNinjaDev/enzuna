import { THEME_PACK_SCHEMA_VERSION } from './pack';
import type { ThemePackPayload } from './types';

/**
 * Bundled fallback theme pack so the app starts cleanly in Editorial Paper
 * when offline or before the first remote fetch completes.
 */
export const BUNDLED_THEME_PACK: ThemePackPayload = {
  schemaVersion: THEME_PACK_SCHEMA_VERSION,
  themes: [],
};
