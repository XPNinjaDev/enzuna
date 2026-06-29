import { formatPlaceLabel } from '@/lib/places/format-label';

const PHOTON_API = 'https://photon.komoot.io/api/';
const SEARCH_LIMIT = 8;
const MIN_QUERY_LENGTH = 2;

export type PlaceSuggestion = {
  id: string;
  label: string;
};

type PhotonFeature = {
  properties: {
    osm_id?: number;
    osm_type?: string;
    name?: string;
    city?: string;
    state?: string;
    country?: string;
    type?: string;
  };
};

type PhotonResponse = {
  features?: PhotonFeature[];
};

function featureId(feature: PhotonFeature, index: number): string {
  const { osm_type, osm_id } = feature.properties;
  if (osm_type && osm_id != null) return `${osm_type}:${osm_id}`;
  return `index:${index}`;
}

function mapFeature(feature: PhotonFeature, index: number): PlaceSuggestion | null {
  const { name, city, state, country } = feature.properties;
  const label = formatPlaceLabel({ name, city, state, country });
  if (!label) return null;
  return { id: featureId(feature, index), label };
}

export async function searchPlaces(query: string): Promise<PlaceSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < MIN_QUERY_LENGTH) return [];

  const url = `${PHOTON_API}?q=${encodeURIComponent(trimmed)}&limit=${SEARCH_LIMIT}&lang=en`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Places search failed (${response.status})`);
  }

  const data = (await response.json()) as PhotonResponse;
  const features = data.features ?? [];
  const seenLabels = new Set<string>();
  const results: PlaceSuggestion[] = [];

  for (const [index, feature] of features.entries()) {
    const suggestion = mapFeature(feature, index);
    if (!suggestion) continue;
    const key = suggestion.label.toLowerCase();
    if (seenLabels.has(key)) continue;
    seenLabels.add(key);
    results.push(suggestion);
  }

  return results;
}
