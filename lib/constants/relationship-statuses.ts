export const OTHER_RELATIONSHIP_STATUS = 'Other';

export const RELATIONSHIP_STATUS_OPTIONS = [
  'Single',
  'In a relationship',
  'Engaged',
  'Married',
  'Domestic partnership',
  'Divorced',
  'Separated',
  'Widowed',
  OTHER_RELATIONSHIP_STATUS,
] as const;

export type RelationshipStatusOption = (typeof RELATIONSHIP_STATUS_OPTIONS)[number];

const PRESET_OPTIONS = RELATIONSHIP_STATUS_OPTIONS.filter(
  (option) => option !== OTHER_RELATIONSHIP_STATUS,
);

export function isPresetRelationshipStatus(value: string | null | undefined): boolean {
  if (!value?.trim()) return false;
  return PRESET_OPTIONS.includes(value.trim() as (typeof PRESET_OPTIONS)[number]);
}

export function isOtherRelationshipStatus(value: string | null | undefined): boolean {
  if (!value?.trim()) return false;
  return !isPresetRelationshipStatus(value);
}

export function relationshipStatusLabel(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed || null;
}
