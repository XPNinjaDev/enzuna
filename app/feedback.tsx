import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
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
import { theme } from '@/constants/theme';
import { trackFeedbackSubmitted } from '@/lib/analytics/events';
import { FeedbackError, MAX_FEEDBACK_ATTACHMENTS, submitFeedback } from '@/lib/feedback';
import { type FeedbackImageDraft, pickFeedbackImages } from '@/lib/feedback-images';

type SubmitPhase = 'form' | 'submitting' | 'success';

function FeedbackSubmittingView() {
  return (
    <View
      style={styles.centeredState}
      accessibilityRole="progressbar"
      accessibilityLabel="Sending your feedback">
      <Card style={styles.stateCard}>
        <ActivityIndicator color={theme.colors.accent} size="large" />
        <Text style={styles.stateMessage}>Sending your feedback…</Text>
      </Card>
    </View>
  );
}

function FeedbackSuccessView({ onBack }: { onBack: () => void }) {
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
          <Ionicons name="checkmark-circle" size={56} color={theme.colors.success} />
        </Animated.View>
        <View accessibilityLiveRegion="polite">
          <Text style={styles.successTitle}>Thanks — your feedback was sent.</Text>
          <Text style={styles.successSubtitle}>We appreciate you taking the time.</Text>
        </View>
        <QuickActionButton label="Back to Settings" onPress={onBack} />
      </Card>
    </View>
  );
}

export default function FeedbackScreen() {
  const router = useRouter();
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
  const [images, setImages] = useState<FeedbackImageDraft[]>([]);
  const [submitPhase, setSubmitPhase] = useState<SubmitPhase>('form');
  const [pickingImages, setPickingImages] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
        <KeyboardAwareScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}>
          <View ref={formRef}>
            <Card>
              <Text style={styles.privacyCopy}>
                Your message and any images you attach are sent. Nothing from your notebook is
                included.
              </Text>

              <Text style={styles.fieldLabel}>Your message</Text>
              <TextInput
                value={message}
                onChangeText={setMessage}
                onFocus={() => scrollFormIntoView()}
                placeholder="What's on your mind?"
                placeholderTextColor={theme.colors.text.tertiary}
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
                  <Text style={styles.addImagesLabel}>
                    {pickingImages ? 'Opening photos…' : 'Add photos'}
                  </Text>
                </Pressable>
              ) : null}

              <Text style={styles.fieldLabel}>Reply email (optional)</Text>
              <Text style={styles.fieldHint}>If you'd like a reply</Text>
              <TextInput
                value={replyEmail}
                onChangeText={setReplyEmail}
                onFocus={() => scrollFormIntoView('bottom')}
                placeholder="you@example.com"
                placeholderTextColor={theme.colors.text.tertiary}
                style={styles.input}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!busy}
              />

              {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}

              <View style={styles.actions}>
                <Pressable
                  onPress={() => router.back()}
                  disabled={busy}
                  style={styles.cancelButton}>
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

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: theme.spacing[8],
  },
  centeredState: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing[4],
  },
  stateCard: {
    alignItems: 'center',
    gap: theme.spacing[4],
    marginHorizontal: 0,
    marginBottom: 0,
    paddingVertical: theme.spacing[8],
  },
  stateMessage: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.secondary,
    textAlign: 'center',
  },
  successIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
    textAlign: 'center',
    marginBottom: theme.spacing[2],
  },
  successSubtitle: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: theme.spacing[2],
  },
  privacyCopy: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.secondary,
    lineHeight: 22,
    marginBottom: theme.spacing[4],
  },
  fieldLabel: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.primary,
    marginBottom: theme.spacing[1],
  },
  fieldHint: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
    marginBottom: theme.spacing[2],
  },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: theme.spacing[3],
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
    backgroundColor: theme.colors.background,
    marginBottom: theme.spacing[4],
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
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.border,
  },
  removeImageButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 24,
    height: 24,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.text.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeImageLabel: {
    color: theme.colors.surface,
    fontSize: 16,
    lineHeight: 18,
    fontWeight: theme.font.weights.semibold,
  },
  addImagesButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    marginBottom: theme.spacing[4],
    backgroundColor: theme.colors.surface,
  },
  addImagesButtonPressed: {
    opacity: 0.85,
  },
  addImagesButtonDisabled: {
    opacity: 0.5,
  },
  addImagesLabel: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.accent,
  },
  errorText: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.destructive,
    marginBottom: theme.spacing[3],
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
  },
  cancelButton: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: 12,
  },
  cancelLabel: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.secondary,
  },
});
