export type ContactNameParts = {
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  displayName?: string | null;
};

function firstLetter(part: string): string {
  const match = part.match(/\p{L}/u);
  return match ? match[0].toUpperCase() : '';
}

function isParentheticalLabel(name: string | null | undefined): boolean {
  if (!name?.trim()) return false;
  return /^\s*\(/.test(name);
}

function getInitialsFromDisplayName(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) {
    const letters = [...parts[0].matchAll(/\p{L}/gu)].map((m) => m[0].toUpperCase());
    if (letters.length === 0) return '?';
    return letters.slice(0, 2).join('');
  }

  const first = firstLetter(parts[0]);
  let lastPart = parts[parts.length - 1];
  if (isParentheticalLabel(lastPart) && parts.length >= 2) {
    lastPart = parts[parts.length - 2];
  }

  const last = firstLetter(lastPart);
  const initials = `${first}${last}`;
  return initials || '?';
}

export function getContactInitials(parts: ContactNameParts): string {
  const firstName = parts.firstName?.trim() || null;
  const middleName = parts.middleName?.trim() || null;
  const lastName = parts.lastName?.trim() || null;
  const displayName = parts.displayName?.trim() || null;

  const hasStructured = Boolean(firstName || middleName || lastName);
  if (!hasStructured) {
    return displayName ? getInitialsFromDisplayName(displayName) : '?';
  }

  const first = firstLetter(firstName ?? displayName?.split(/\s+/)[0] ?? '');
  let lastSource: string | null = null;

  if (isParentheticalLabel(lastName) && middleName) {
    lastSource = middleName;
  } else if (lastName) {
    lastSource = lastName;
  } else if (middleName) {
    lastSource = middleName;
  } else if (displayName) {
    return getInitialsFromDisplayName(displayName);
  }

  if (!first) {
    return displayName ? getInitialsFromDisplayName(displayName) : '?';
  }

  const last = lastSource ? firstLetter(lastSource) : '';
  const initials = `${first}${last}`;
  return initials || (displayName ? getInitialsFromDisplayName(displayName) : '?');
}
