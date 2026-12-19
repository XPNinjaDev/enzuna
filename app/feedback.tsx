import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { QuickActionButton } from '@/components/ui/Buttons';
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from '@/components/ui/KeyboardAwareScrollView';
import { Card, Screen } from '@/components/ui/Screen';
import { theme, type PaperPalette } from '@/constants/theme';
import { trackFeedbackSubmitted, trackUpdatesEmailSubscribed } from '@/lib/analytics/events';
import {
  FeedbackError,
  MAX_FEEDBACK_ATTACHMENTS,
  feedbackMessagePlaceholder,
  normalizeFeedbackTopic,
  submitFeedback,
} from '@/lib/feedback';
import { recordFeedbackSubmittedTimestamp } from '@/lib/feedback-prompt/storage';
import { type FeedbackImageDraft, pickFeedbackImages } from '@/lib/feedback-images';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import { getUpdatesSubscribed, subscribeToUpdates } from '@/lib/updates-subscribe';

type SubmitPhase = 'form' | 'submitting' | 'success';

function FeedbackSubmittingView() {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View
      style={styles.centeredState}
      accessibilityRole="progressbar"
      accessibilityLabel="Sending your feedback">
      <Card style={styles.stateCard}>
        <ActivityIndicator color={paper.navy} size="large" />
        <Text style={styles.stateMessage}>Sending your feedback…</Text>
      </Card>
    </View>
  );
}

function FeedbackSuccessView({ onBack }: { onBack: () => void }) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(1, { duration: theme.motion.durationBase });
  }, [progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.85 + progress.value * 0.15 }],
  }));

  return (
    <View style={styles.centeredState}>
      <Card style={styles.stateCard}>
        <Animated.View style={[styles.successIconWrap, animatedStyle]}>
          <Ionicons name="checkmark" size={28} color={paper.sage} />
        </Animated.View>
        <View accessibilityLiveRegion="polite">
          <Text style={styles.successTitle}>Thanks, your feedback was sent.</Text>
          <Text style={styles.successSubtitle}>We appreciate you taking the time.</Text>
        </View>
        <QuickActionButton label="Done" onPress={onBack} />
      </Card>
    </View>
  );
}

export default function FeedbackScreen() {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const params = useLocalSearchParams<{
    topic?: string | string[];
    intent?: string | string[];
  }>();
  const topic = normalizeFeedbackTopic(params.topic);
  const messagePlaceholder = feedbackMessagePlaceholder(params.intent);
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const formRef = useRef<View>(null);

  function scrollFormIntoView(scrollAlign: 'auto' | 'bottom' = 'auto') {
    const scroll = () => scrollRef.current?.scrollToElement(formRef.current, { scrollAlign });
    scroll();
    requestAnimationFrame(scroll);
    setTimeout(scroll, 120);
    setTimeout(scroll, 280);
  }
  const [message, setMessage] = useState('');
  const [replyEmail, setReplyEmail] = useState('');
  const [subscribeUpdates, setSubscribeUpdates] = useState(false);
  const [alreadySubscribed, setAlreadySubscribed] = useState(false);
  const [images, setImages] = useState<FeedbackImageDraft[]>([]);
  const [submitPhase, setSubmitPhase] = useState<SubmitPhase>('form');
  const [pickingImages, setPickingImages] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    getUpdatesSubscribed()
      .then(setAlreadySubscribed)
      .catch(() => undefined);
  }, []);

  const showUpdatesOptIn = replyEmail.trim().length > 0 && !alreadySubscribed;

  const canAddImages = images.length < MAX_FEEDBACK_ATTACHMENTS;
  const busy = submitPhase === 'submitting' || pickingImages;

  async function handleAddImages() {
    if (!canAddImages || busy) return;

    setErrorMessage(null);
    setPickingImages(true);

    try {
      const result = await pickFeedbackImages(images.length);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      if (result.images.length > 0) {
        setImages((current) => [...current, ...result.images].slice(0, MAX_FEEDBACK_ATTACHMENTS));
      }
    } finally {
      setPickingImages(false);
    }
  }

  function handleRemoveImage(id: string) {
    setImages((current) => current.filter((image) => image.id !== id));
  }

  async function handleSubmit() {
    setErrorMessage(null);
    setSubmitPhase('submitting');

    try {
      await submitFeedback({
        message,
        replyEmail,
        topic,
        attachments: images.map(({ fileName, mimeType, content }) => ({
          fileName,
          mimeType,
          content,
        })),
      });
      trackFeedbackSubmitted({
        attachment_count: images.length,
        has_reply_email: replyEmail.trim().length > 0,
      });
      recordFeedbackSubmittedTimestamp().catch(() => undefined);
      if (subscribeUpdates && replyEmail.trim().length > 0 && !alreadySubscribed) {
        subscribeToUpdates({ email: replyEmail, source: 'feedback' })
          .then(() => {
            trackUpdatesEmailSubscribed('feedback');
            setAlreadySubscribed(true);
          })
          .catch(() => undefined);
      }
      setSubmitPhase('success');
    } catch (error) {
      setSubmitPhase('form');
      if (error instanceof FeedbackError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Something went wrong. Please try again.');
      }
    }
  }

  return (
    <Screen edges={['bottom']}>
      {submitPhase === 'submitting' ? (
        <FeedbackSubmittingView />
      ) : submitPhase === 'success' ? (
        <FeedbackSuccessView onBack={() => router.back()} />
      ) : (
        <KeyboardAwareScrollView ref={scrollRef} contentContainerStyle={styles.scrollContent}>
          <View ref={formRef}>
            <Card style={styles.formCard}>
              <View style={styles.privacyBanner}>
                <Ionicons name="lock-closed-outline" size={14} color={paper.navy} />
                <Text style={styles.privacyCopy}>
                  Your message and any images you attach are sent. Nothing from your notebook is
                  included.
                </Text>
              </View>

              {topic ? (
                <View style={styles.topicChip}>
                  <Ionicons name="pricetag-outline" size={13} color={paper.navy} />
                  <Text style={styles.topicChipText} numberOfLines={1}>
                    About: {topic}
                  </Text>
                </View>
              ) : null}

              <Text style={styles.fieldLabel}>Your message</Text>
              <TextInput
                value={message}
                onChangeText={setMessage}
                onFocus={() => scrollFormIntoView()}
                placeholder={messagePlaceholder}
                placeholderTextColor={paper.text.tertiary}
                style={[styles.input, styles.messageInput]}
                multiline
                scrollEnabled
                textAlignVertical="top"
                editable={!busy}
              />

              <Text style={styles.fieldLabel}>Screenshots or photos (optional)</Text>
              <Text style={styles.fieldHint}>
                Up to {MAX_FEEDBACK_ATTACHMENTS} images, 2 MB each
              </Text>

              {images.length > 0 ? (
                <View style={styles.imageRow}>
                  {images.map((image) => (
                    <View key={image.id} style={styles.imageTile}>
                      <Image source={{ uri: image.uri }} style={styles.imagePreview} />
                      <Pressable
                        onPress={() => handleRemoveImage(image.id)}
                        disabled={busy}
                        style={styles.removeImageButton}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${image.fileName}`}>
                        <Text style={styles.removeImageLabel}>×</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}

              {canAddImages ? (
                <Pressable
                  onPress={handleAddImages}
                  disabled={busy}
                  style={({ pressed }) => [
                    styles.addImagesButton,
                    pressed && styles.addImagesButtonPressed,
                    busy && styles.addImagesButtonDisabled,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Add photos">
                  <Ionicons name="image-outline" size={15} color={paper.navy} />
                  <Text style={styles.addImagesLabel}>
                    {pickingImages ? 'Opening photos…' : 'Add photos'}
                  </Text>
                </Pressable>
              ) : null}

              <Text style={styles.fieldLabel}>Reply email (optional)</Text>
              <Text style={styles.fieldHint}>If you&apos;d like a reply</Text>
              <TextInput
                value={replyEmail}
                onChangeText={setReplyEmail}
                onFocus={() => scrollFormIntoView('bottom')}
                placeholder="you@example.com"
                placeholderTextColor={paper.text.tertiary}
                style={[styles.input, showUpdatesOptIn && styles.inputTight]}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!busy}
              />

              {showUpdatesOptIn ? (
                <Pressable
                  onPress={() => setSubscribeUpdates((prev) => !prev)}
                  disabled={busy}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: subscribeUpdates }}
                  accessibilityLabel="Also email me when major updates ship"
                  style={({ pressed }) => [styles.optInRow, pressed && styles.pressed]}>
                  <View style={[styles.checkbox, subscribeUpdates && styles.checkboxChecked]}>
                    {subscribeUpdates ? (
                      <Ionicons name="checkmark" size={13} color={paper.onAccent} />
                    ) : null}
                  </View>
                  <Text style={styles.optInLabel}>
                    Also email me when major updates ship.
                  </Text>
                </Pressable>
              ) : null}

              {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

              <View style={styles.actions}>
                <Pressable
                  onPress={() => router.back()}
                  disabled={busy}
                  style={({ pressed }) => [styles.cancelButton, pressed && styles.pressed]}>
                  <Text style={styles.cancelLabel}>Cancel</Text>
                </Pressable>
                <QuickActionButton label="Send" onPress={handleSubmit} disabled={busy} flex />
              </View>
            </Card>
          </View>
        </KeyboardAwareScrollView>
      )}
    </Screen>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    scrollContent: {
      paddingTop: theme.spacing[2],
      paddingBottom: theme.spacing[8],
    },
    formCard: {
      padding: theme.spacing[4],
    },
    centeredState: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: theme.spacing[5],
    },
    stateCard: {
      alignItems: 'center',
      gap: theme.spacing[4],
      marginHorizontal: 0,
      marginBottom: 0,
      paddingVertical: theme.spacing[8],
      paddingHorizontal: theme.spacing[5],
    },
    stateMessage: {
      fontSize: 15,
      color: paper.text.secondary,
      textAlign: 'center',
    },
    successIconWrap: {
      width: 60,
      height: 60,
      borderRadius: theme.radius.full,
      backgroundColor: paper.sageSoft,
      borderWidth: 1,
      borderColor: paper.sageBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    successTitle: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 22,
      lineHeight: 28,
      letterSpacing: -0.3,
      color: paper.text.primary,
      textAlign: 'center',
      marginBottom: theme.spacing[2],
    },
    successSubtitle: {
      fontSize: 15,
      color: paper.text.secondary,
      textAlign: 'center',
      lineHeight: 22,
      marginBottom: theme.spacing[2],
    },
    privacyBanner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      backgroundColor: paper.surfaceWarm,
      borderWidth: 1,
      borderColor: paper.hairline,
      borderRadius: theme.radius.lg,
      paddingVertical: 10,
      paddingHorizontal: 12,
      marginBottom: theme.spacing[4],
    },
    privacyCopy: {
      flex: 1,
      fontSize: 13,
      color: paper.text.secondary,
      lineHeight: 19,
    },
    topicChip: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: paper.accentSoft,
      borderWidth: 1,
      borderColor: paper.accentBorder,
      borderRadius: theme.radius.full,
      paddingHorizontal: 11,
      paddingVertical: 5,
      marginBottom: theme.spacing[4],
      maxWidth: '100%',
    },
    topicChipText: {
      fontSize: 12.5,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
      flexShrink: 1,
    },
    fieldLabel: {
      fontSize: 14,
      fontWeight: theme.font.weights.semibold,
      color: paper.text.primary,
      marginBottom: 4,
    },
    fieldHint: {
      fontSize: 12.5,
      color: paper.text.tertiary,
      marginBottom: theme.spacing[2],
    },
    input: {
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 12,
      paddingHorizontal: theme.spacing[3],
      paddingVertical: 11,
      fontSize: 15.5,
      lineHeight: 22,
      color: paper.text.primary,
      backgroundColor: paper.composerSurface,
      marginBottom: theme.spacing[4],
    },
    inputTight: {
      marginBottom: theme.spacing[2],
    },
    optInRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: theme.spacing[4],
      paddingVertical: 4,
    },
    checkbox: {
      width: 20,
      height: 20,
      borderRadius: 6,
      borderWidth: 1.5,
      borderColor: paper.border,
      backgroundColor: paper.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxChecked: {
      backgroundColor: paper.navy,
      borderColor: paper.navy,
    },
    optInLabel: {
      flex: 1,
      fontSize: 13.5,
      lineHeight: 19,
      color: paper.text.secondary,
    },
    messageInput: {
      minHeight: 140,
      maxHeight: 180,
    },
    imageRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
      marginBottom: theme.spacing[3],
    },
    imageTile: {
      position: 'relative',
    },
    imagePreview: {
      width: 88,
      height: 88,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: paper.border,
      backgroundColor: paper.surfaceWarm,
    },
    removeImageButton: {
      position: 'absolute',
      top: -6,
      right: -6,
      width: 24,
      height: 24,
      borderRadius: theme.radius.full,
      backgroundColor: paper.text.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    removeImageLabel: {
      color: paper.surface,
      fontSize: 16,
      lineHeight: 18,
      fontWeight: theme.font.weights.semibold,
    },
    addImagesButton: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: paper.dashedBorder,
      borderRadius: theme.radius.full,
      paddingHorizontal: 14,
      paddingVertical: 8,
      marginBottom: theme.spacing[4],
      backgroundColor: paper.surfaceWarm,
    },
    addImagesButtonPressed: {
      opacity: 0.72,
    },
    addImagesButtonDisabled: {
      opacity: 0.45,
    },
    addImagesLabel: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    errorText: {
      fontSize: 13,
      color: paper.destructive,
      marginBottom: theme.spacing[3],
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      marginTop: theme.spacing[1],
    },
    cancelButton: {
      paddingHorizontal: theme.spacing[4],
      paddingVertical: 12,
    },
    cancelLabel: {
      fontSize: 15,
      fontWeight: theme.font.weights.medium,
      color: paper.text.secondary,
    },
    pressed: {
      opacity: 0.72,
    },
  });
