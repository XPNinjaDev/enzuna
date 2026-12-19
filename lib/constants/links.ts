/** Public privacy policy hosted on enzuna.app (see enzuna-web). */
export const PRIVACY_POLICY_URL = 'https://enzuna.app/privacy';

/** Remote changelog feed hosted on enzuna.app (overridable for preview/testing). */
export const WHATS_NEW_URL =
  process.env.EXPO_PUBLIC_WHATS_NEW_URL || 'https://enzuna.app/whats-new.json';

/** Remote seasonal theme pack hosted on enzuna.app (overridable for preview/testing). */
export const THEME_PACK_URL =
  process.env.EXPO_PUBLIC_THEME_PACK_URL || 'https://enzuna.app/theme-pack.json';

