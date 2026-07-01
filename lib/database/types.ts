export type Contact = {
  id: string;
  deviceContactId: string;
  displayName: string;
  phone: string | null;
  email: string | null;
  photoUri: string | null;
  birthdayDay: number | null;
  birthdayMonth: number | null;
  birthdayYear: number | null;
  createdAt: string;
  updatedAt: string;
};

export type PersonProfile = {
  id: string;
  contactId: string;
  howWeMet: string | null;
  firstMetDate: string | null;
  lastMetDate: string | null;
  lastMetNote: string | null;
  freeformNotes: string | null;
  nationality: string | null;
  profession: string | null;
  relationshipStatus: string | null;
  birthdayDay: number | null;
  birthdayMonth: number | null;
  birthdayYear: number | null;
  checkInIntervalMonths: number | null;
  lastContactedDate: string | null;
  checkInSnoozedUntil: string | null;
  checkInMuted: boolean;
  createdAt: string;
  updatedAt: string;
};

export type RelatedPersonRelationship = 'partner' | 'kid' | 'pet' | 'other';
export type PreferenceCategory = 'gifts' | 'topics' | 'places' | 'avoid';
