import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from '@/components/ui/KeyboardAwareScrollView';
import { Card, Screen } from '@/components/ui/Screen';
import { paperText, theme } from '@/constants/theme';
import {
  trackUpdatesEmailSubscribed,
  trackWhatsNewFeedbackClicked,
  trackWhatsNewViewed,
} from '@/lib/analytics/events';
import {
  getUpdatesSubscribed,
  subscribeToUpdates,
  UpdatesSubscribeError,
} from '@/lib/updates-subscribe';
import { formatReleaseDate } from '@/lib/whats-new/feed';
import type { WhatsNewRelease } from '@/lib/whats-new/types';
import { useWhatsNew } from '@/lib/whats-new/useWhatsNew';

function ReleaseCard({
  release,
  isLatest,
  onShareFeedback,
}: {
  release: WhatsNewRelease;
  isLatest: boolean;
  onShareFeedback: (release: WhatsNewRelease) => void;
}) {
  return (
    <Card style={styles.releaseCard}>
      <View style={styles.metaRow}>
        <View style={[styles.versionPill, isLatest && styles.versionPillLatest]}>
          <Text style={[styles.versionText, isLatest && styles.versionTextLatest]}>
            v{release.version}
          </Text>
        </View>
        <Text style={styles.dateText}>{formatReleaseDate(release.date)}</Text>
      </View>

      <Text style={styles.releaseTitle}>{release.title}</Text>
      <Text style={styles.releaseSummary}>{release.summary}</Text>

      {release.highlights.length > 0 ? (
        <View style={styles.highlightList}>
          {release.highlights.map((item, idx) => (
            <View key={`${release.id}-${idx}`} style={styles.highlightRow}>
              <View style={styles.bulletDot} />
              <Text style={styles.highlightText}>{item}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {isLatest ? (
        <Pressable
          onPress={() => onShareFeedback(release)}
          accessibilityRole="button"
          accessibilityLabel="Share what you think"
          style={({ pressed }) => [styles.feedbackButton, pressed && styles.pressed]}>
          <Ionicons name="chatbubble-outline" size={14} color={theme.paper.navy} />
          <Text style={styles.feedbackButtonText}>Share what you think</Text>
          <Ionicons name="chevron-forward" size={14} color={theme.paper.navy} />
        </Pressable>
      ) : null}
    </Card>
  );
}

function UpdatesEmailCard({
  onFocusInput,
}: {
  onFocusInput: () => void;
}) {
  const [subscribed, setSubscribed] = useState(false);
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    getUpdatesSubscribed()
      .then(setSubscribed)
      .catch(() => undefined);
  }, []);

  async function handleSubscribe() {
    if (submitting) return;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await subscribeToUpdates({ email, source: 'whats_new' });
      trackUpdatesEmailSubscribed('whats_new');
      setSubscribed(true);
      setEmail('');
    } catch (error) {
      if (error instanceof UpdatesSubscribeError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (subscribed) {
    return (
      <Card style={styles.subscribeCard}>
        <View style={styles.subscribedRow}>
          <View style={styles.subscribedIcon}>
            <Ionicons name="checkmark" size={14} color={theme.paper.sage} />
          </View>
          <View style={styles.subscribedCopy}>
            <Text style={styles.subscribeTitle}>You&apos;re subscribed to update notes.</Text>
            <Text style={styles.subscribeHint}>
              Only for major releases. Unsubscribe anytime from any email.
            </Text>
          </View>
        </View>
      </Card>
    );
  }

  return (
    <Card style={styles.subscribeCard}>
      <Text style={styles.subscribeEyebrow}>Optional</Text>
      <Text style={styles.subscribeTitle}>Get occasional update notes by email</Text>
      <Text style={styles.subscribeHint}>
        A short note only when major releases ship. No newsletter spam, unsubscribe anytime.
      </Text>

      <View style={styles.subscribeForm}>
        <TextInput
          value={email}
          onChangeText={setEmail}
          onFocus={onFocusInput}
          placeholder="you@example.com"
          placeholderTextColor={theme.paper.text.tertiary}
          style={styles.subscribeInput}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!submitting}
          returnKeyType="done"
          onSubmitEditing={() => {
            void handleSubscribe();
          }}
        />
        <Pressable
          onPress={() => {
            void handleSubscribe();
          }}
          disabled={submitting}
          accessibilityRole="button"
          accessibilityLabel="Subscribe to update notes"
          style={({ pressed }) => [
            styles.subscribeButton,
            pressed && styles.pressed,
            submitting && styles.subscribeButtonDisabled,
          ]}>
          {submitting ? (
            <ActivityIndicator size="small" color={theme.paper.onAccent} />
          ) : (
            <Text style={styles.subscribeButtonText}>Subscribe</Text>
          )}
        </Pressable>
      </View>

      {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
    </Card>
  );
}

export default function WhatsNewScreen() {
  const router = useRouter();
  const { releases, latestRelease, markLatestSeen, refresh } = useWhatsNew();
  const [refreshing, setRefreshing] = useState(false);
  const trackedRef = useRef(false);
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const subscribeRef = useRef<View>(null);

  function scrollSubscribeIntoView() {
    const scroll = () =>
      scrollRef.current?.scrollToElement(subscribeRef.current, { scrollAlign: 'bottom' });
    scroll();
    requestAnimationFrame(scroll);
    setTimeout(scroll, 140);
  }

  useFocusEffect(
    useCallback(() => {
      markLatestSeen().catch(() => undefined);
      if (!trackedRef.current) {
        trackedRef.current = true;
        trackWhatsNewViewed(latestRelease?.id);
      }
    }, [markLatestSeen, latestRelease?.id]),
  );

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await refresh({ force: true });
    } finally {
      setRefreshing(false);
    }
  }

  function handleShareFeedback(release: WhatsNewRelease) {
    trackWhatsNewFeedbackClicked(release.id);
    const topic = release.feedbackTopic ?? `Whats new: v${release.version}`;
    router.push({
      pathname: '/feedback',
      params: { topic },
    });
  }

  return (
    <Screen edges={['bottom']}>
      <KeyboardAwareScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.paper.navy}
          />
        }>
        <View style={styles.intro}>
          <Text style={styles.introEyebrow}>Release notes</Text>
          <Text style={styles.introCopy}>
            A quiet log of what has changed in Enzuna recently.
          </Text>
        </View>

        {releases.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Nothing here yet</Text>
            <Text style={styles.emptyCopy}>
              Updates and new features will appear here as Enzuna grows.
            </Text>
          </Card>
        ) : (
          releases.map((release, index) => (
            <ReleaseCard
              key={release.id}
              release={release}
              isLatest={index === 0}
              onShareFeedback={handleShareFeedback}
            />
          ))
        )}

        <View ref={subscribeRef}>
          <UpdatesEmailCard onFocusInput={scrollSubscribeIntoView} />
        </View>
      </KeyboardAwareScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingTop: theme.spacing[2],
    paddingBottom: theme.spacing[8],
  },
  intro: {
    paddingHorizontal: theme.spacing[5],
    marginBottom: theme.spacing[4],
    gap: 4,
  },
  introEyebrow: {
    ...paperText.eyebrow,
  },
  introCopy: {
    fontSize: 14,
    lineHeight: 20,
    color: theme.paper.text.secondary,
  },
  releaseCard: {
    padding: theme.spacing[4],
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing[2],
  },
  versionPill: {
    backgroundColor: theme.paper.pillNeutral,
    borderRadius: theme.radius.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  versionPillLatest: {
    backgroundColor: theme.paper.accentSoft,
    borderWidth: 1,
    borderColor: theme.paper.accentBorder,
  },
  versionText: {
    fontSize: 12,
    fontWeight: theme.font.weights.semibold,
    color: theme.paper.text.secondary,
  },
  versionTextLatest: {
    color: theme.paper.navy,
  },
  dateText: {
    fontSize: 12.5,
    color: theme.paper.text.tertiary,
  },
  releaseTitle: {
    fontFamily: theme.font.serifSemibold,
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.2,
    color: theme.paper.text.primary,
    marginBottom: 6,
  },
  releaseSummary: {
    fontSize: 14.5,
    lineHeight: 21,
    color: theme.paper.text.secondary,
  },
  highlightList: {
    marginTop: theme.spacing[3],
    gap: 8,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  bulletDot: {
    width: 5,
    height: 5,
    borderRadius: theme.radius.full,
    backgroundColor: theme.paper.navy,
    marginTop: 7,
  },
  highlightText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: theme.paper.text.primary,
  },
  feedbackButton: {
    marginTop: theme.spacing[4],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: theme.paper.accentSoft,
    borderWidth: 1,
    borderColor: theme.paper.accentBorder,
    borderRadius: theme.radius.lg,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  feedbackButtonText: {
    fontSize: 14,
    fontWeight: theme.font.weights.semibold,
    color: theme.paper.navy,
  },
  subscribeCard: {
    padding: theme.spacing[4],
    backgroundColor: theme.paper.surfaceWarm,
    gap: 6,
  },
  subscribeEyebrow: {
    ...paperText.eyebrow,
  },
  subscribeTitle: {
    fontFamily: theme.font.serifSemibold,
    fontSize: 16.5,
    lineHeight: 22,
    color: theme.paper.text.primary,
  },
  subscribeHint: {
    fontSize: 13,
    lineHeight: 19,
    color: theme.paper.text.secondary,
  },
  subscribeForm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
    marginTop: theme.spacing[2],
  },
  subscribeInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: theme.paper.border,
    borderRadius: 12,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 10,
    fontSize: 14.5,
    color: theme.paper.text.primary,
    backgroundColor: theme.paper.surface,
  },
  subscribeButton: {
    backgroundColor: theme.paper.navy,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 11,
    minWidth: 92,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subscribeButtonDisabled: {
    opacity: 0.6,
  },
  subscribeButtonText: {
    fontSize: 14,
    fontWeight: theme.font.weights.semibold,
    color: theme.paper.onAccent,
  },
  subscribedRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  subscribedIcon: {
    width: 26,
    height: 26,
    borderRadius: theme.radius.full,
    backgroundColor: theme.paper.sageSoft,
    borderWidth: 1,
    borderColor: theme.paper.sageBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  subscribedCopy: {
    flex: 1,
    gap: 2,
  },
  errorText: {
    fontSize: 12.5,
    color: theme.paper.destructive,
    marginTop: 2,
  },
  emptyCard: {
    padding: theme.spacing[5],
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontFamily: theme.font.serifSemibold,
    fontSize: 17,
    color: theme.paper.text.primary,
  },
  emptyCopy: {
    fontSize: 14,
    lineHeight: 20,
    color: theme.paper.text.secondary,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
});
