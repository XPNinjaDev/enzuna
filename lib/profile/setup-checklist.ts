import type { FollowUp, PersonProfile } from '@/lib/database/profiles';

type NoteBody = { body: string };

export function setupChecklistName(
  firstName: string | null | undefined,
  displayName: string,
): string {
  const explicit = firstName?.trim();
  if (explicit) return explicit;
  return displayName.trim().split(/\s+/)[0] || 'this person';
}

export function isNoteTaskComplete(notes: NoteBody[]): boolean {
  return notes.some((note) => note.body.trim().length > 0);
}

export function isLastMetTaskComplete(profile: PersonProfile): boolean {
  return profile.lastMetDate != null;
}

export function isFollowUpTaskComplete(followUps: FollowUp[]): boolean {
  return followUps.some((item) => Boolean(item.description.trim()) || item.dueDate != null);
}

export function areRequiredSetupTasksComplete(profile: PersonProfile, notes: NoteBody[]): boolean {
  return isNoteTaskComplete(notes) && isLastMetTaskComplete(profile);
}
