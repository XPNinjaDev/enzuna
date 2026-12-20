import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { CheckInLaterSheet } from '@/components/ui/CheckInLaterSheet';
import {
  CompletedFollowUpList,
  type CompletedFollowUpListItem,
} from '@/components/ui/CompletedFollowUpList';
import { FollowUpDoneToggle, FollowUpLaterButton } from '@/components/ui/FollowUpDoneToggle';
import { FollowUpLaterSheet } from '@/components/ui/FollowUpLaterSheet';
import { FeedbackPromptCard } from '@/components/today/FeedbackPromptCard';
import { SeasonalBannerCard } from '@/components/today/SeasonalBannerCard';
import { UpdatePromptCard } from '@/components/today/UpdatePromptCard';
import { WhatsNewCard } from '@/components/today/WhatsNewCard';
import { PlaceholderText, Screen, ScreenHeader } from '@/components/ui/Screen';
import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import { useDatabase } from '@/contexts/DatabaseContext';
import {
  trackFeedbackPromptResponded,
  trackFeedbackPromptShown,
  trackUpdatePromptLater,
  trackUpdatePromptNow,
  trackUpdatePromptShown,
  trackWhatsNewCardDismissed,
} from '@/lib/analytics/events';
import { useAppUpdate } from '@/lib/app-update/useAppUpdate';
import { getCheckInIntervalMonths } from '@/lib/database';
import { getLocalEngagementCount } from '@/lib/database/engagement';
import { getFirstOpenAtIso } from '@/lib/database/first-open';
import {
  deleteFollowUp,
  logReachedOut,
  setCheckInMuted,
  snoozeCheckIn,
} from '@/lib/database/profiles';
import {
  getTodayFeed,
  hasMeaningfulRelationshipDetails,
  type TodayAnniversary,
  type TodayBirthday,
  type TodayCheckIn,
  type TodayFeed,
  type TodayFollowUp,
} from '@/lib/database/today';
import {
  completeTodayFollowUp,
  dismissTodayAnniversary,
  dismissTodayBirthday,
  reopenTodayFollowUp,
  snoozeFollowUp,
} from '@/lib/database/today-dismissals';
import {
  EMPTY_FEEDBACK_PROMPT_STATE,
  isFeedbackPromptEligible,
  shouldRequestStoreReview,
  type FeedbackPromptState,
} from '@/lib/feedback-prompt/eligibility';
import {
  loadFeedbackPromptState,
  recordFeedbackPromptDismissed,
  recordFeedbackPromptResponded,
} from '@/lib/feedback-prompt/storage';
import { requestStoreReviewIfAvailable } from '@/lib/feedback-prompt/store-review';
import { rescheduleNotificationsInBackground } from '@/lib/notifications';
import { getWalkthroughState, isOnboardingComplete } from '@/lib/storage';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import { subscribeTodayFeedInvalidation } from '@/lib/today-feed-invalidation';
import { useWhatsNew } from '@/lib/whats-new/useWhatsNew';
import {
  ageFromBirthYear,
  formatBirthdayHeader,
  formatFollowUpDue,
  isoToDate,
  yearsSinceIsoDate,
} from '@/lib/utils/dates';
import { WALKTHROUGH_COPY } from '@/lib/walkthrough/copy';

function formatTodayDate() {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

function SeasonalHeaderArt({ imageUrl }: { imageUrl?: string }) {
  const styles = useThemedStyles(createStyles);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  if (!imageUrl || failed) return null;

  return (
    <Image
      source={{ uri: imageUrl }}
      onError={() => setFailed(true)}
      style={styles.headerDecoration}
      resizeMode="cover"
      accessibilityIgnoresInvertColors
    />
  );
}

function HighlightCard({
  tag,
  tagIcon,
  name,
  firstName,
  middleName,
  lastName,
  meta,
  onPress,
  onDismiss,
}: {
  tag: string;
  tagIcon: 'gift-outline' | 'sparkles-outline';
  name: string;
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  meta: string;
  onPress: () => void;
  onDismiss: () => void;
}) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.highlightCard}>
      <Pressable
        style={({ pressed }) => [styles.highlightMain, pressed && styles.buttonPressed]}
        onPress={onPress}>
        <Avatar
          name={name}
          firstName={firstName}
          middleName={middleName}
          lastName={lastName}
          size="md"
        />
        <View style={styles.rowText}>
          <View style={styles.highlightTagRow}>
            <Ionicons name={tagIcon} size={11} color={paper.sandFg} />
            <Text style={styles.highlightTag}>{tag}</Text>
          </View>
          <Text style={styles.rowName}>{name}</Text>
          <Text style={styles.rowMeta}>{meta}</Text>
        </View>
      </Pressable>
      <Pressable
        onPress={onDismiss}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Dismiss reminder for ${name}`}
        style={({ pressed }) => [styles.iconDismissButton, pressed && styles.buttonPressed]}>
        <Ionicons name="close" size={15} color={paper.clay} />
      </Pressable>
    </View>
  );
}

function BirthdayCards({
  items,
  onOpen,
  onDismiss,
}: {
  items: TodayBirthday[];
  onOpen: (contactId: string) => void;
  onDismiss: (birthdayId: string) => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.highlightStack}>
      {items.map((item) => {
        const birthday = formatBirthdayHeader(
          item.birthdayDay,
          item.birthdayMonth,
          item.birthdayYear,
        );
        const age = ageFromBirthYear(item.birthdayYear);
        const dateParts: string[] = [];
        if (item.relationContext) dateParts.push(item.relationContext);
        if (age != null) dateParts.push(`Turning ${age}`);
        if (birthday) dateParts.push(birthday);
        const meta = dateParts.length > 0 ? dateParts.join(' · ') : 'Birthday today';
        return (
          <HighlightCard
            key={item.id}
            tag="Birthday today"
            tagIcon="gift-outline"
            name={item.displayName}
            firstName={item.firstName}
            middleName={item.middleName}
            lastName={item.lastName}
            meta={meta}
            onPress={() => onOpen(item.contactId)}
            onDismiss={() => onDismiss(item.id)}
          />
        );
      })}
    </View>
  );
}

function AnniversaryCards({
  items,
  onOpen,
  onDismiss,
}: {
  items: TodayAnniversary[];
  onOpen: (contactId: string) => void;
  onDismiss: (contactId: string) => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.highlightStack}>
      {items.map((item) => {
        const date = isoToDate(item.firstMetDate);
        const header = date
          ? formatBirthdayHeader(date.getDate(), date.getMonth() + 1, null)
          : null;
        const years = yearsSinceIsoDate(item.firstMetDate);
        const meta =
          years != null && header
            ? `${years} ${years === 1 ? 'year' : 'years'} · ${header}`
            : (header ?? 'Anniversary today');
        return (
          <HighlightCard
            key={item.contactId}
            tag="Anniversary today"
            tagIcon="sparkles-outline"
            name={item.displayName}
            firstName={item.firstName}
            middleName={item.middleName}
            lastName={item.lastName}
            meta={meta}
            onPress={() => onOpen(item.contactId)}
            onDismiss={() => onDismiss(item.contactId)}
          />
        );
      })}
    </View>
  );
}

function FeedSection({
  title,
  countText,
  children,
  empty,
}: {
  title: string;
  countText?: string;
  children: React.ReactNode;
  empty?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  if (empty) return null;
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionLabel}>{title}</Text>
        {countText ? <Text style={styles.sectionCount}>{countText}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function sortFollowUps(items: TodayFollowUp[]): TodayFollowUp[] {
  return [...items].sort((a, b) => {
    const aKey = a.dueDate ?? '9999';
    const bKey = b.dueDate ?? '9999';
    return aKey.localeCompare(bKey);
  });
}

function toCompletedFollowUpListItem(item: TodayFollowUp): CompletedFollowUpListItem {
  return {
    id: item.id,
    displayName: item.displayName,
    firstName: item.firstName,
    middleName: item.middleName,
    lastName: item.lastName,
    label: item.label,
  };
}

function FollowUpRow({
  item,
  onOpen,
  onComplete,
  onLater,
}: {
  item: TodayFollowUp;
  onOpen: (contactId: string) => void;
  onComplete: (item: TodayFollowUp) => void;
  onLater: (item: TodayFollowUp) => void;
}) {
  const styles = useThemedStyles(createStyles);
  const dueText = formatFollowUpDue(item.dueDate);
  const highlightDue = dueText === 'Due today' || dueText.startsWith('Overdue');

  return (
    <View style={styles.listRow}>
      <FollowUpDoneToggle
        completed={false}
        onToggle={() => onComplete(item)}
        accessibilityLabel={`Mark follow-up for ${item.displayName} as done`}
      />
      <Pressable
        style={({ pressed }) => [styles.rowGrow, pressed && styles.buttonPressed]}
        onPress={() => onOpen(item.contactId)}>
        <Text style={styles.rowName}>{item.displayName}</Text>
        <Text style={styles.rowMeta} numberOfLines={2}>
          {item.label}
          {dueText ? (
            <>
              {' · '}
              <Text style={highlightDue ? styles.dueTag : undefined}>{dueText}</Text>
            </>
          ) : null}
        </Text>
      </Pressable>
      <FollowUpLaterButton
        onPress={() => onLater(item)}
        accessibilityLabel={`Later for ${item.displayName}`}
      />
    </View>
  );
}

function FollowUpRows({
  items,
  onOpen,
  onComplete,
  onLater,
}: {
  items: TodayFollowUp[];
  onOpen: (contactId: string) => void;
  onComplete: (item: TodayFollowUp) => void;
  onLater: (item: TodayFollowUp) => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View>
      {items.map((item, index) => (
        <View key={item.id}>
          {index > 0 ? <View style={styles.rowDivider} /> : null}
          <FollowUpRow item={item} onOpen={onOpen} onComplete={onComplete} onLater={onLater} />
        </View>
      ))}
    </View>
  );
}

function formatCheckInMeta(item: TodayCheckIn): string {
  if (item.monthsSince == null) return 'Never logged a meetup';
  if (item.monthsSince === 0) return 'Last in touch recently';
  if (item.monthsSince === 1) return 'Last in touch 1 month ago';
  return `Last in touch ${item.monthsSince} months ago`;
}

function CheckInRow({
  item,
  onOpen,
  onReachedOut,
  onLater,
}: {
  item: TodayCheckIn;
  onOpen: (contactId: string) => void;
  onReachedOut: (contactId: string) => void;
  onLater: (item: TodayCheckIn) => void;
}) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.listRow}>
      <Pressable
        style={({ pressed }) => [styles.checkInMain, pressed && styles.buttonPressed]}
        onPress={() => onOpen(item.contactId)}>
        <Avatar
          name={item.displayName}
          firstName={item.firstName}
          middleName={item.middleName}
          lastName={item.lastName}
          size="sm"
        />
        <View style={styles.rowGrow}>
          <Text style={styles.rowName}>{item.displayName}</Text>
          <Text style={styles.rowMeta} numberOfLines={1}>
            {formatCheckInMeta(item)}
          </Text>
        </View>
      </Pressable>
      <View style={styles.checkInActions}>
        <Pressable
          onPress={() => onReachedOut(item.contactId)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Reached out to ${item.displayName}`}
          style={({ pressed }) => [styles.reachedOutPill, pressed && styles.buttonPressed]}>
          <Text style={styles.reachedOutLabel}>Reached out</Text>
        </Pressable>
        <Pressable
          onPress={() => onLater(item)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Later for ${item.displayName}`}
          style={({ pressed }) => [styles.moreIconButton, pressed && styles.buttonPressed]}>
          <Ionicons name="ellipsis-horizontal" size={16} color={paper.text.tertiary} />
        </Pressable>
      </View>
    </View>
  );
}

function CheckInRows({
  items,
  onOpen,
  onReachedOut,
  onLater,
}: {
  items: TodayCheckIn[];
  onOpen: (contactId: string) => void;
  onReachedOut: (contactId: string) => void;
  onLater: (item: TodayCheckIn) => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View>
      {items.map((item, index) => (
        <View key={item.contactId}>
          {index > 0 ? <View style={styles.rowDivider} /> : null}
          <CheckInRow
            item={item}
            onOpen={onOpen}
            onReachedOut={onReachedOut}
            onLater={onLater}
          />
        </View>
      ))}
    </View>
  );
}

export default function TodayScreen() {
  const router = useRouter();
  const { paper, activeBanner, decorations, dismissBanner } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { ready, healthy } = useDatabase();
  const { prominentBannerRelease, dismissProminentBanner } = useWhatsNew();
  const { availableRelease, updateNow, updateLater } = useAppUpdate();
  const [feed, setFeed] = useState<TodayFeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkInMonths, setCheckInMonths] = useState(3);
  const [laterSheetItem, setLaterSheetItem] = useState<TodayCheckIn | null>(null);
  const [followUpLaterSheetItem, setFollowUpLaterSheetItem] = useState<TodayFollowUp | null>(null);
  const [hasMeaningfulDetails, setHasMeaningfulDetails] = useState(false);
  const [showCompletedInline, setShowCompletedInline] = useState(false);
  const [onboardingReady, setOnboardingReady] = useState(false);
  const [walkthroughActive, setWalkthroughActive] = useState(false);
  const [firstOpenAtIso, setFirstOpenAtIso] = useState<string | null>(null);
  const [engagementCount, setEngagementCount] = useState(0);
  const [feedbackPromptState, setFeedbackPromptState] = useState<FeedbackPromptState>(
    EMPTY_FEEDBACK_PROMPT_STATE,
  );
  const [promptPhase, setPromptPhase] = useState<'ask' | 'thankyou' | 'hidden'>('ask');
  const promptShownTrackedRef = useRef(false);
  const updatePromptShownIdRef = useRef<string | null>(null);
  const hasLoadedOnceRef = useRef(false);

  const loadFeed = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setLoading(true);
    }
    setError(null);
    try {
      const [next, hasDetails, onboardingDone, walkthrough, openedIso, engagement, promptState] =
        await Promise.all([
          getTodayFeed(),
          hasMeaningfulRelationshipDetails(),
          isOnboardingComplete(),
          getWalkthroughState(),
          getFirstOpenAtIso().catch(() => null),
          getLocalEngagementCount().catch(() => 0),
          loadFeedbackPromptState(),
        ]);
      setFeed(next);
      setHasMeaningfulDetails(hasDetails);
      setOnboardingReady(onboardingDone);
      setWalkthroughActive(walkthrough.status === 'pending');
      setFirstOpenAtIso(openedIso);
      setEngagementCount(engagement);
      setFeedbackPromptState(promptState);
    } catch (err) {
      console.error(err);
      setError('Could not load your Today feed.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      loadFeed({ silent: hasLoadedOnceRef.current });
      hasLoadedOnceRef.current = true;
    }, [ready, loadFeed]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      getCheckInIntervalMonths().then(setCheckInMonths).catch(console.error);
    }, [ready]),
  );

  useEffect(() => {
    if (!ready) return;
    return subscribeTodayFeedInvalidation(() => {
      loadFeed({ silent: true });
    });
  }, [ready, loadFeed]);

  function openPerson(contactId: string, options?: { followUpId?: string }) {
    router.push({
      pathname: '/person/[id]',
      params: options?.followUpId
        ? { id: contactId, openFollowUp: options.followUpId }
        : { id: contactId },
    });
  }

  function handleDismissBirthday(birthdayId: string) {
    setFeed((prev) =>
      prev ? { ...prev, birthdays: prev.birthdays.filter((item) => item.id !== birthdayId) } : prev,
    );
    dismissTodayBirthday(birthdayId).catch((err) => {
      console.error(err);
      loadFeed({ silent: true });
    });
  }

  function handleDismissAnniversary(contactId: string) {
    setFeed((prev) =>
      prev
        ? { ...prev, anniversaries: prev.anniversaries.filter((item) => item.contactId !== contactId) }
        : prev,
    );
    dismissTodayAnniversary(contactId).catch((err) => {
      console.error(err);
      loadFeed({ silent: true });
    });
  }

  function handleCompleteFollowUp(item: TodayFollowUp) {
    setFeed((prev) =>
      prev
        ? {
            ...prev,
            followUps: prev.followUps.filter((row) => row.id !== item.id),
            completedFollowUps: [item, ...prev.completedFollowUps],
          }
        : prev,
    );
    completeTodayFollowUp(item.id)
      .then(() => rescheduleNotificationsInBackground())
      .catch((err) => {
        console.error(err);
        loadFeed({ silent: true });
      });
  }

  function handleOpenFollowUpLaterSheet(item: TodayFollowUp) {
    setFollowUpLaterSheetItem(item);
  }

  function removeFollowUpFromFeed(followUpId: string) {
    setFeed((prev) =>
      prev
        ? {
            ...prev,
            followUps: prev.followUps.filter((row) => row.id !== followUpId),
            completedFollowUps: prev.completedFollowUps.filter((row) => row.id !== followUpId),
          }
        : prev,
    );
  }

  function handleDeleteFollowUp() {
    if (!followUpLaterSheetItem) return;
    const item = followUpLaterSheetItem;
    setFollowUpLaterSheetItem(null);
    removeFollowUpFromFeed(item.id);
    deleteFollowUp(item.id)
      .then(() => rescheduleNotificationsInBackground())
      .catch((err) => {
        console.error(err);
        loadFeed({ silent: true });
      });
  }

  function handleSnoozeFollowUpTomorrow() {
    if (!followUpLaterSheetItem) return;
    const item = followUpLaterSheetItem;
    setFollowUpLaterSheetItem(null);
    removeFollowUpFromFeed(item.id);
    snoozeFollowUp(item.id, 1)
      .then(() => rescheduleNotificationsInBackground())
      .catch((err) => {
        console.error(err);
        loadFeed({ silent: true });
      });
  }

  function handleReopenFollowUp(item: TodayFollowUp) {
    setFeed((prev) =>
      prev
        ? {
            ...prev,
            followUps: sortFollowUps([...prev.followUps, item]),
            completedFollowUps: prev.completedFollowUps.filter((row) => row.id !== item.id),
          }
        : prev,
    );
    reopenTodayFollowUp(item.id)
      .then(() => {
        rescheduleNotificationsInBackground();
        loadFeed({ silent: true });
      })
      .catch((err) => {
        console.error(err);
        loadFeed({ silent: true });
      });
  }

  function removeCheckInFromFeed(contactId: string) {
    setFeed((prev) =>
      prev ? { ...prev, checkIns: prev.checkIns.filter((item) => item.contactId !== contactId) } : prev,
    );
  }

  function handleReachedOut(contactId: string) {
    removeCheckInFromFeed(contactId);
    logReachedOut(contactId).catch((err) => {
      console.error(err);
      loadFeed({ silent: true });
    });
  }

  function handleOpenLaterSheet(item: TodayCheckIn) {
    setLaterSheetItem(item);
  }

  function handleSnoozeCheckIn() {
    if (!laterSheetItem) return;
    const { contactId } = laterSheetItem;
    setLaterSheetItem(null);
    removeCheckInFromFeed(contactId);
    snoozeCheckIn(contactId, checkInMonths).catch((err) => {
      console.error(err);
      loadFeed({ silent: true });
    });
  }

  function handleMuteCheckIn() {
    if (!laterSheetItem) return;
    const { contactId } = laterSheetItem;
    setLaterSheetItem(null);
    removeCheckInFromFeed(contactId);
    setCheckInMuted(contactId, true).catch((err) => {
      console.error(err);
      loadFeed({ silent: true });
    });
  }

  function onRefresh() {
    setRefreshing(true);
    loadFeed({ silent: true });
  }

  const hasOpenItems =
    feed != null &&
    (feed.birthdays.length > 0 ||
      feed.anniversaries.length > 0 ||
      feed.followUps.length > 0 ||
      feed.checkIns.length > 0);

  const completedCount = feed?.completedFollowUps.length ?? 0;

  const activeUpdateRelease =
    onboardingReady && !walkthroughActive ? availableRelease : null;

  const activeWhatsNewBanner =
    onboardingReady && !walkthroughActive && !activeUpdateRelease
      ? prominentBannerRelease
      : null;

  // Coordinate with the update prompt and What's New so two prominent banners never stack.
  const activeSeasonalBanner =
    onboardingReady && !walkthroughActive && !activeUpdateRelease && !activeWhatsNewBanner
      ? activeBanner
      : null;

  const feedbackPromptEligible =
    (__DEV__ && onboardingReady && !walkthroughActive) ||
    isFeedbackPromptEligible({
      onboardingComplete: onboardingReady,
      walkthroughActive,
      hasProminentWhatsNew: activeUpdateRelease != null || activeWhatsNewBanner != null,
      firstOpenAtIso,
      engagementCount,
      state: feedbackPromptState,
      nowMs: Date.now(),
    });

  const showFeedbackPrompt =
    promptPhase === 'thankyou' || (promptPhase === 'ask' && feedbackPromptEligible);

  useEffect(() => {
    if (!showFeedbackPrompt || promptPhase !== 'ask' || promptShownTrackedRef.current) return;
    promptShownTrackedRef.current = true;
    trackFeedbackPromptShown();
  }, [showFeedbackPrompt, promptPhase]);

  useEffect(() => {
    if (!activeUpdateRelease) return;
    if (updatePromptShownIdRef.current === activeUpdateRelease.id) return;
    updatePromptShownIdRef.current = activeUpdateRelease.id;
    trackUpdatePromptShown(activeUpdateRelease.id, activeUpdateRelease.version);
  }, [activeUpdateRelease]);

  function handleReadWhatsNew() {
    router.push('/whats-new');
  }

  function handleUpdateNow() {
    if (!activeUpdateRelease) return;
    trackUpdatePromptNow(activeUpdateRelease.id, activeUpdateRelease.version);
    updateNow().catch(console.error);
  }

  function handleUpdateLater() {
    if (!activeUpdateRelease) return;
    trackUpdatePromptLater(activeUpdateRelease.id, activeUpdateRelease.version);
    updateLater().catch(console.error);
  }

  function handleDismissWhatsNew() {
    if (!activeWhatsNewBanner) return;
    trackWhatsNewCardDismissed(activeWhatsNewBanner.id);
    dismissProminentBanner().catch(console.error);
  }

  async function handleFeedbackPromptHelpful() {
    trackFeedbackPromptResponded('helpful');
    setPromptPhase('thankyou');
    const appVersion = Constants.expoConfig?.version ?? '';
    let requestedVersion: string | undefined;
    if (shouldRequestStoreReview(feedbackPromptState, appVersion)) {
      const requested = await requestStoreReviewIfAvailable();
      if (requested) {
        requestedVersion = appVersion;
      }
    }
    const nextState = await recordFeedbackPromptResponded('helpful', {
      storeReviewVersion: requestedVersion,
    });
    setFeedbackPromptState(nextState);
  }

  function handleFeedbackPromptImprove() {
    trackFeedbackPromptResponded('improve');
    setPromptPhase('hidden');
    recordFeedbackPromptResponded('improve')
      .then(setFeedbackPromptState)
      .catch(console.error);
    router.push({
      pathname: '/feedback',
      params: { topic: 'Quick check-in', intent: 'improve' },
    });
  }

  function handleFeedbackPromptShareThought() {
    setPromptPhase('hidden');
    router.push({
      pathname: '/feedback',
      params: { topic: 'Quick check-in' },
    });
  }

  function handleDismissFeedbackPrompt() {
    const wasAsk = promptPhase === 'ask';
    setPromptPhase('hidden');
    if (wasAsk) {
      trackFeedbackPromptResponded('dismissed');
      recordFeedbackPromptDismissed()
        .then(setFeedbackPromptState)
        .catch(console.error);
    }
  }

  return (
    <Screen edges={['top']}>
      <ScreenHeader
        title="Today"
        subtitle={formatTodayDate()}
        description="A quiet look at who you might be thinking of."
        decoration={
          decorations.todayHeaderImageUrl ? (
            <SeasonalHeaderArt imageUrl={decorations.todayHeaderImageUrl} />
          ) : undefined
        }
      />

      {!ready || loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={paper.navy} />
        </View>
      ) : !healthy ? (
        <View style={styles.centered}>
          <Text style={styles.emptyTitle}>Something went wrong</Text>
          <PlaceholderText style={styles.emptyCopy}>
            Your local data could not be read. Try restarting the app.
          </PlaceholderText>
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.emptyTitle}>Could not load Today</Text>
          <PlaceholderText style={styles.emptyCopy}>{error}</PlaceholderText>
          <Pressable
            onPress={() => loadFeed()}
            accessibilityRole="button"
            style={({ pressed }) => [styles.emptyPillButton, pressed && styles.buttonPressed]}>
            <Text style={styles.emptyPillLabel}>Try again</Text>
          </Pressable>
        </View>
      ) : !hasOpenItems ? (
        <ScrollView
          contentContainerStyle={styles.emptyScrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={paper.navy}
            />
          }>
          {activeUpdateRelease ? (
            <UpdatePromptCard
              release={activeUpdateRelease}
              onUpdateNow={handleUpdateNow}
              onUpdateLater={handleUpdateLater}
            />
          ) : activeWhatsNewBanner ? (
            <WhatsNewCard
              release={activeWhatsNewBanner}
              onReadMore={handleReadWhatsNew}
              onDismiss={handleDismissWhatsNew}
            />
          ) : activeSeasonalBanner ? (
            <SeasonalBannerCard
              banner={activeSeasonalBanner}
              onDismiss={() => {
                void dismissBanner();
              }}
            />
          ) : null}

          <View style={styles.emptyStage}>
            <View style={styles.emptyEmblem}>
              <Ionicons name="book-outline" size={24} color={paper.sandFg} />
            </View>
            <Text style={styles.emptyTitle}>
              {hasMeaningfulDetails ? 'Nothing due today' : WALKTHROUGH_COPY.firstEmptyTitle}
            </Text>
            <Text style={styles.emptyCopy}>
              {hasMeaningfulDetails
                ? "You're all caught up. When a birthday, follow-up, or check-in comes up, it will quietly appear here."
                : WALKTHROUGH_COPY.firstEmptyBody}
            </Text>
            <Pressable
              onPress={() => router.push('/(tabs)/people')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.emptyPillButton, pressed && styles.buttonPressed]}>
              <Text style={styles.emptyPillLabel}>
                {hasMeaningfulDetails ? 'Open People notebook' : 'Pick someone'}
              </Text>
            </Pressable>
          </View>

          {completedCount > 0 ? (
            <View style={styles.completedStripCard}>
              <View style={styles.completedStripHeader}>
                <Text style={styles.sectionLabel}>Completed today</Text>
                <Text style={styles.sectionCount}>
                  {`${completedCount} ${completedCount === 1 ? 'item' : 'items'}`}
                </Text>
              </View>
              <CompletedFollowUpList
                items={feed!.completedFollowUps.map(toCompletedFollowUpListItem)}
                onOpen={(item) => {
                  const followUp = feed!.completedFollowUps.find((row) => row.id === item.id);
                  if (followUp) {
                    openPerson(followUp.contactId, { followUpId: followUp.id });
                  }
                }}
                onReopen={(item) => {
                  const followUp = feed!.completedFollowUps.find((row) => row.id === item.id);
                  if (followUp) handleReopenFollowUp(followUp);
                }}
              />
            </View>
          ) : null}

          {showFeedbackPrompt ? (
            <FeedbackPromptCard
              phase={promptPhase === 'thankyou' ? 'thankyou' : 'ask'}
              onHelpful={() => {
                void handleFeedbackPromptHelpful();
              }}
              onImprove={handleFeedbackPromptImprove}
              onShareThought={handleFeedbackPromptShareThought}
              onDismiss={handleDismissFeedbackPrompt}
            />
          ) : null}
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={paper.navy}
            />
          }>
          {activeUpdateRelease ? (
            <UpdatePromptCard
              release={activeUpdateRelease}
              onUpdateNow={handleUpdateNow}
              onUpdateLater={handleUpdateLater}
            />
          ) : activeWhatsNewBanner ? (
            <WhatsNewCard
              release={activeWhatsNewBanner}
              onReadMore={handleReadWhatsNew}
              onDismiss={handleDismissWhatsNew}
            />
          ) : activeSeasonalBanner ? (
            <SeasonalBannerCard
              banner={activeSeasonalBanner}
              onDismiss={() => {
                void dismissBanner();
              }}
            />
          ) : null}

          {feed!.birthdays.length > 0 ? (
            <BirthdayCards
              items={feed!.birthdays}
              onOpen={openPerson}
              onDismiss={handleDismissBirthday}
            />
          ) : null}

          {feed!.anniversaries.length > 0 ? (
            <AnniversaryCards
              items={feed!.anniversaries}
              onOpen={openPerson}
              onDismiss={handleDismissAnniversary}
            />
          ) : null}

          <FeedSection
            title="Follow-ups"
            countText={feed!.followUps.length > 0 ? `${feed!.followUps.length} open` : undefined}
            empty={feed!.followUps.length === 0 && completedCount === 0}>
            {feed!.followUps.length > 0 ? (
              <FollowUpRows
                items={feed!.followUps}
                onOpen={openPerson}
                onComplete={handleCompleteFollowUp}
                onLater={handleOpenFollowUpLaterSheet}
              />
            ) : null}
            {completedCount > 0 ? (
              <View style={styles.completedInlineWrap}>
                <Pressable
                  onPress={() => setShowCompletedInline((prev) => !prev)}
                  hitSlop={6}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.completedLinkRow, pressed && styles.buttonPressed]}>
                  <View style={styles.completedMiniDot}>
                    <Ionicons name="checkmark" size={10} color={paper.sage} />
                  </View>
                  <Text style={styles.completedLinkText} numberOfLines={1}>
                    {completedCount === 1
                      ? `1 completed today · ${feed!.completedFollowUps[0].displayName}`
                      : `${completedCount} completed today`}
                  </Text>
                  <Ionicons
                    name={showCompletedInline ? 'chevron-up' : 'chevron-down'}
                    size={13}
                    color={paper.text.tertiary}
                  />
                </Pressable>
                {showCompletedInline ? (
                  <View style={styles.completedInlineList}>
                    <CompletedFollowUpList
                      items={feed!.completedFollowUps.map(toCompletedFollowUpListItem)}
                      onOpen={(item) => {
                        const followUp = feed!.completedFollowUps.find((row) => row.id === item.id);
                        if (followUp) {
                          openPerson(followUp.contactId, { followUpId: followUp.id });
                        }
                      }}
                      onReopen={(item) => {
                        const followUp = feed!.completedFollowUps.find((row) => row.id === item.id);
                        if (followUp) handleReopenFollowUp(followUp);
                      }}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}
          </FeedSection>

          <FeedSection
            title="Maybe reach out"
            countText="Gentle nudges"
            empty={feed!.checkIns.length === 0}>
            <CheckInRows
              items={feed!.checkIns}
              onOpen={openPerson}
              onReachedOut={handleReachedOut}
              onLater={handleOpenLaterSheet}
            />
          </FeedSection>

          {showFeedbackPrompt ? (
            <FeedbackPromptCard
              phase={promptPhase === 'thankyou' ? 'thankyou' : 'ask'}
              onHelpful={() => {
                void handleFeedbackPromptHelpful();
              }}
              onImprove={handleFeedbackPromptImprove}
              onShareThought={handleFeedbackPromptShareThought}
              onDismiss={handleDismissFeedbackPrompt}
            />
          ) : null}
        </ScrollView>
      )}

      <CheckInLaterSheet
        visible={laterSheetItem != null}
        displayName={laterSheetItem?.displayName ?? ''}
        firstName={laterSheetItem?.firstName}
        middleName={laterSheetItem?.middleName}
        lastName={laterSheetItem?.lastName}
        subtitle={laterSheetItem ? formatCheckInMeta(laterSheetItem) : undefined}
        intervalMonths={checkInMonths}
        onSnooze={handleSnoozeCheckIn}
        onMute={handleMuteCheckIn}
        onCancel={() => setLaterSheetItem(null)}
      />

      <FollowUpLaterSheet
        visible={followUpLaterSheetItem != null}
        displayName={followUpLaterSheetItem?.displayName ?? ''}
        followUpLabel={followUpLaterSheetItem?.label ?? ''}
        onSnoozeTomorrow={handleSnoozeFollowUpTomorrow}
        onDeleteFollowUp={handleDeleteFollowUp}
        onCancel={() => setFollowUpLaterSheetItem(null)}
      />
    </Screen>
  );
}

const createStyles = (paper: PaperPalette, paperText: PaperTextStyles) =>
  StyleSheet.create({
    headerDecoration: {
      width: '100%',
      height: 54,
      borderRadius: theme.radius.lg,
      backgroundColor: paper.accentSoft,
    },
    scrollContent: {
      paddingBottom: theme.spacing[8],
    },
    emptyScrollContent: {
      flexGrow: 1,
      justifyContent: 'space-between',
      paddingBottom: theme.spacing[5],
    },
    highlightStack: {
      paddingHorizontal: theme.spacing[5],
      gap: theme.spacing[3],
      marginBottom: theme.spacing[5],
    },
    highlightCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
      backgroundColor: paper.sand,
      borderWidth: 1,
      borderColor: paper.sandBorder,
      borderRadius: theme.radius.xl,
      paddingVertical: 15,
      paddingHorizontal: 16,
    },
    highlightMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
      minWidth: 0,
    },
    highlightTagRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginBottom: 2,
    },
    highlightTag: {
      fontSize: 10.5,
      fontWeight: theme.font.weights.semibold,
      letterSpacing: 0.9,
      textTransform: 'uppercase',
      color: paper.sandFg,
    },
    iconDismissButton: {
      width: 32,
      height: 32,
      borderRadius: theme.radius.full,
      backgroundColor: 'rgba(255, 255, 255, 0.6)',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    section: {
      paddingHorizontal: theme.spacing[6],
      marginBottom: theme.spacing[5],
    },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: paper.border,
    },
    sectionLabel: {
      ...paperText.eyebrow,
    },
    sectionCount: {
      fontSize: 12,
      color: paper.text.tertiary,
    },
    listRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 13,
    },
    rowDivider: {
      height: 1,
      backgroundColor: paper.hairline,
    },
    rowText: {
      flex: 1,
      minWidth: 0,
    },
    rowGrow: {
      flex: 1,
      minWidth: 0,
    },
    rowName: {
      ...paperText.personName,
    },
    rowMeta: {
      fontSize: 13,
      color: paper.text.secondary,
      marginTop: 2,
      lineHeight: 18,
    },
    dueTag: {
      fontSize: 12,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    checkInMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minWidth: 0,
    },
    checkInActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      flexShrink: 0,
    },
    reachedOutPill: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: theme.radius.full,
      backgroundColor: paper.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    reachedOutLabel: {
      fontSize: 12.5,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    moreIconButton: {
      width: 28,
      height: 32,
      borderRadius: theme.radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    completedInlineWrap: {
      paddingTop: 8,
    },
    completedLinkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 4,
    },
    completedMiniDot: {
      width: 16,
      height: 16,
      borderRadius: theme.radius.full,
      backgroundColor: paper.sageSoft,
      borderWidth: 1.5,
      borderColor: paper.sage,
      alignItems: 'center',
      justifyContent: 'center',
    },
    completedLinkText: {
      fontSize: 12.5,
      color: paper.text.tertiary,
      flexShrink: 1,
    },
    completedInlineList: {
      marginTop: 6,
      paddingTop: 4,
      borderTopWidth: 1,
      borderTopColor: paper.hairline,
    },
    completedStripCard: {
      marginHorizontal: theme.spacing[5],
      marginBottom: theme.spacing[2],
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 16,
      paddingVertical: 13,
      paddingHorizontal: 16,
    },
    completedStripHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 36,
      gap: 8,
    },
    emptyStage: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 36,
      paddingVertical: 32,
    },
    emptyEmblem: {
      width: 60,
      height: 60,
      borderRadius: theme.radius.full,
      backgroundColor: paper.sand,
      borderWidth: 1,
      borderColor: paper.sandBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 18,
    },
    emptyTitle: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 24,
      color: paper.text.primary,
      letterSpacing: -0.3,
      textAlign: 'center',
      marginBottom: 8,
    },
    emptyCopy: {
      fontSize: 14.5,
      color: paper.text.secondary,
      lineHeight: 22,
      textAlign: 'center',
      marginBottom: 22,
    },
    emptyPillButton: {
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: theme.radius.full,
      borderWidth: 1,
      borderColor: paper.border,
      backgroundColor: paper.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyPillLabel: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    buttonPressed: {
      opacity: 0.7,
    },
  });
