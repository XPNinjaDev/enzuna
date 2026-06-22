import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { QuickActionButton } from '@/components/ui/Buttons';
import { Card, Screen } from '@/components/ui/Screen';
import { theme } from '@/constants/theme';
import { FeedbackError, submitFeedback } from '@/lib/feedback';

export default function FeedbackScreen() {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [replyEmail, setReplyEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit() {
    setErrorMessage(null);
    setSuccessMessage(null);
    setSubmitting(true);

    try {
      await submitFeedback({ message, replyEmail });
      setSuccessMessage('Thanks — your feedback was sent.');
      setTimeout(() => router.back(), 1200);
    } catch (error) {
      if (error instanceof FeedbackError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <Card>
            <Text style={styles.privacyCopy}>
              Only what you write here is sent. Nothing from your notebook is included.
            </Text>

            <Text style={styles.fieldLabel}>Your message</Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="What's on your mind?"
              placeholderTextColor={theme.colors.text.tertiary}
              style={[styles.input, styles.messageInput]}
              multiline
              textAlignVertical="top"
              editable={!submitting}
            />

            <Text style={styles.fieldLabel}>Reply email (optional)</Text>
            <Text style={styles.fieldHint}>If you'd like a reply</Text>
            <TextInput
              value={replyEmail}
              onChangeText={setReplyEmail}
              placeholder="you@example.com"
              placeholderTextColor={theme.colors.text.tertiary}
              style={styles.input}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!submitting}
            />

            {errorMessage ? <Text style={styles.errorText}>{errorMessage}</Text> : null}
            {successMessage ? <Text style={styles.successText}>{successMessage}</Text> : null}

            <View style={styles.actions}>
              <Pressable
                onPress={() => router.back()}
                disabled={submitting}
                style={styles.cancelButton}>
                <Text style={styles.cancelLabel}>Cancel</Text>
              </Pressable>
              <QuickActionButton
                label={submitting ? 'Sending…' : 'Send'}
                onPress={handleSubmit}
                disabled={submitting}
                flex
              />
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: theme.spacing[8],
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
  },
  errorText: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.destructive,
    marginBottom: theme.spacing[3],
  },
  successText: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.success,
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
