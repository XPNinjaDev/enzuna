const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;

export type UtmKey = (typeof UTM_KEYS)[number];
export type UtmParams = Partial<Record<UtmKey, string>>;

export type InstallAttribution = 'play_referrer' | 'link' | 'sideload' | 'unattributed';

export type PlayReferrerStatus = 'value' | 'unavailable' | 'unsupported';

export type InstallSource = {
  attribution: InstallAttribution;
  utm: UtmParams;
};

const MAX_UTM_LENGTH = 100;

export function hasUtmParams(params: UtmParams): boolean {
  return UTM_KEYS.some((key) => Boolean(params[key]));
}

function readUtm(params: URLSearchParams): UtmParams {
  const result: UtmParams = {};
  for (const key of UTM_KEYS) {
    const value = params.get(key)?.trim();
    if (!value) continue;
    result[key] = value.slice(0, MAX_UTM_LENGTH);
  }
  return result;
}

function queryFromRaw(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes('://')) {
    try {
      return new URL(trimmed).search.replace(/^\?/, '');
    } catch {
      // Not a URL. Fall through to query-string parsing.
    }
  }
  const queryIndex = trimmed.indexOf('?');
  if (queryIndex >= 0) return trimmed.slice(queryIndex + 1);
  return trimmed;
}

function parseOnce(raw: string): UtmParams {
  return readUtm(new URLSearchParams(queryFromRaw(raw)));
}

/**
 * Read campaign parameters from a Play install referrer or a link.
 * Only the standard UTM keys are kept. Other referrer fields (click ids,
 * emails, raw query junk) are dropped.
 */
export function parseUtmParams(raw: string | null | undefined, depth = 0): UtmParams {
  if (!raw?.trim() || depth > 2) return {};

  const direct = parseOnce(raw);
  if (hasUtmParams(direct)) return direct;

  const nested = new URLSearchParams(queryFromRaw(raw)).get('referrer');
  if (nested && nested !== raw) {
    const fromReferrer = parseUtmParams(nested, depth + 1);
    if (hasUtmParams(fromReferrer)) return fromReferrer;
  }

  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  if (decoded === raw) return {};
  return parseOnce(decoded);
}

const PLACEHOLDER_UTM = new Set([
  '(not set)',
  '(not provided)',
  '(none)',
  '(direct)',
  'not set',
  'none',
  'null',
  'undefined',
]);

/** A Play referrer string with no characters is not a finished answer yet. */
export function isBlankPlayReferrer(raw: string | null | undefined): boolean {
  return !raw?.trim();
}

function isPlaceholderUtmValue(value: string | undefined): boolean {
  if (!value?.trim()) return true;
  return PLACEHOLDER_UTM.has(value.trim().toLowerCase());
}

/**
 * Play's own "no campaign" referrer is `utm_source=(not set)&utm_medium=(not set)`,
 * or an empty string. That install still came from the Play Store.
 */
export function playReferrerUtm(raw: string | null | undefined): UtmParams {
  const parsed = parseUtmParams(raw);
  const cleaned: UtmParams = {};
  for (const key of UTM_KEYS) {
    const value = parsed[key];
    if (!value || isPlaceholderUtmValue(value)) continue;
    cleaned[key] = value;
  }
  if (!hasUtmParams(cleaned)) {
    return { utm_source: 'google-play', utm_medium: 'organic' };
  }
  return cleaned;
}

/**
 * A Play referrer that the store actually returned is the install source,
 * including organic installs whose referrer is `(not set)` or empty.
 * A link is the source only when Play never answered. A phone without the
 * Play Store is still a source: sideload.
 */
export function pickInstallSource(input: {
  playReferrer: string | null;
  playReferrerStatus: PlayReferrerStatus;
  initialUrl: string | null;
}): InstallSource {
  if (input.playReferrerStatus === 'value') {
    return { attribution: 'play_referrer', utm: playReferrerUtm(input.playReferrer) };
  }

  const fromLink = parseUtmParams(input.initialUrl);
  if (hasUtmParams(fromLink)) {
    return { attribution: 'link', utm: fromLink };
  }

  if (input.playReferrerStatus === 'unavailable') {
    return { attribution: 'sideload', utm: { utm_source: 'sideload' } };
  }

  return { attribution: 'unattributed', utm: {} };
}

export function installSourceProperties(source: InstallSource): {
  event: Record<string, string>;
  person: Record<string, string>;
} {
  const event: Record<string, string> = { attribution: source.attribution };
  const person: Record<string, string> = {
    initial_install_attribution: source.attribution,
  };

  for (const key of UTM_KEYS) {
    const value = source.utm[key];
    if (!value) continue;
    event[key] = value;
    person[`initial_${key}`] = value;
  }

  return { event, person };
}
