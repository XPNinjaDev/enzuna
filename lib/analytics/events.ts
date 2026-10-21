import { trackEvent } from '@/lib/analytics/track';

export type OnboardingStep = 'welcome' | 'contacts' | 'notifications';

export type ContactCountBucket = '1–10' | '11–100' | '100+';

export type ReminderType = 'birthday' | 'checkin' | 'followup';

export function bucketContactCount(count: number): ContactCountBucket {
  if (count <= 10) return '1–10';
  if (count <= 100) return '11–100';
  return '100+';
}

export function trackOnboardingStepViewed(step: OnboardingStep): void {
  trackEvent('onboarding_step_viewed', { step });
}

export function trackOnboardingCompleted(): void {
  trackEvent('onboarding_completed');
}

export function trackContactsPermissionGranted(): void {
  trackEvent('contacts_permission_granted');
}

export function trackContactsPermissionDenied(): void {
  trackEvent('contacts_permission_denied');
}

export function trackContactSyncCompleted(syncedCount: number): void {
  trackEvent('contact_sync_completed', { count_bucket: bucketContactCount(syncedCount) });
}

export function trackPersonProfileOpened(): void {
  trackEvent('person_profile_opened');
}

export function trackNoteAdded(): void {
  trackEvent('note_added');
}

export function trackReminderCreated(type: ReminderType): void {
  trackEvent('reminder_created', { type });
}

export function trackFeedbackSubmitted(properties: {
  attachment_count: number;
  has_reply_email: boolean;
}): void {
  trackEvent('feedback_submitted', properties);
}

export function trackPlaceSearchUsed(): void {
  trackEvent('place_search_used');
}

export function trackBackupExported(contactCount: number): void {
  trackEvent('backup_exported', { count_bucket: bucketContactCount(contactCount) });
}

export function trackBackupImported(contactCount: number): void {
  trackEvent('backup_imported', { count_bucket: bucketContactCount(contactCount) });
}

export function trackListCreated(memberCount: number): void {
  trackEvent('list_created', { member_count_bucket: bucketContactCount(memberCount) });
}

export function trackListDeleted(): void {
  trackEvent('list_deleted');
}

export function trackListViewed(): void {
  trackEvent('list_viewed');
}

export function trackListMembersAdded(count: number): void {
  trackEvent('list_members_added', { count_bucket: bucketContactCount(count) });
}

export function trackListMembersRemoved(count: number): void {
  trackEvent('list_members_removed', { count_bucket: bucketContactCount(count) });
}
