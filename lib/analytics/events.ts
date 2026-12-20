import { trackEvent } from '@/lib/analytics/track';

export type OnboardingStep = 'welcome' | 'contacts' | 'notifications' | 'intro';
export type WalkthroughChoice = 'people' | 'home';
export type WalkthroughTask = 'note' | 'last_met' | 'follow_up';

export type ContactCountBucket = '1–10' | '11–100' | '100+';

export type ReminderType = 'birthday' | 'checkin' | 'followup';

export type ReturnNotificationKind = 'day_2' | 'day_7' | 'day_14' | 'day_21' | 'day_90';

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

export function trackWalkthroughChoice(choice: WalkthroughChoice): void {
  trackEvent('walkthrough_choice', { choice });
}

export function trackWalkthroughChecklistShown(): void {
  trackEvent('walkthrough_checklist_shown');
}

export function trackWalkthroughTaskCompleted(task: WalkthroughTask): void {
  trackEvent('walkthrough_task_completed', { task });
}

export function trackWalkthroughSkipped(): void {
  trackEvent('walkthrough_skipped');
}

export function trackWalkthroughFinished(): void {
  trackEvent('walkthrough_finished');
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

export function trackReturnNotificationOpened(kind: ReturnNotificationKind): void {
  trackEvent('return_notification_opened', { kind });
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

export function trackWhatsNewViewed(releaseId?: string): void {
  trackEvent('whats_new_viewed', releaseId ? { release_id: releaseId } : undefined);
}

export function trackWhatsNewCardDismissed(releaseId: string): void {
  trackEvent('whats_new_card_dismissed', { release_id: releaseId });
}

export function trackWhatsNewFeedbackClicked(releaseId: string): void {
  trackEvent('whats_new_feedback_clicked', { release_id: releaseId });
}

export function trackUpdatePromptShown(releaseId: string, version: string): void {
  trackEvent('update_prompt_shown', { release_id: releaseId, version });
}

export function trackUpdatePromptNow(releaseId: string, version: string): void {
  trackEvent('update_prompt_now', { release_id: releaseId, version });
}

export function trackUpdatePromptLater(releaseId: string, version: string): void {
  trackEvent('update_prompt_later', { release_id: releaseId, version });
}

export type FeedbackPromptOutcome = 'helpful' | 'improve' | 'dismissed';

export function trackFeedbackPromptShown(): void {
  trackEvent('feedback_prompt_shown');
}

export function trackFeedbackPromptResponded(outcome: FeedbackPromptOutcome): void {
  trackEvent('feedback_prompt_responded', { outcome });
}

export type UpdatesEmailSource = 'whats_new' | 'feedback' | 'settings';

export function trackUpdatesEmailSubscribed(source: UpdatesEmailSource): void {
  trackEvent('updates_email_subscribed', { source });
}

