import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useKeyboardScroll } from '@/components/ui/KeyboardAwareScrollView';
import { theme, type PaperPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

const COLLAPSE_MS = 280;
const COLLAPSE_EASING = Easing.bezier(0.4, 0, 0.2, 1);

function CollapsibleChevron({ open, size = 16 }: { open: boolean; size?: number }) {
  const { paper } = useTheme();
  const rotation = useSharedValue(open ? 180 : 0);

  useEffect(() => {
    rotation.value = withTiming(open ? 180 : 0, {
      duration: COLLAPSE_MS,
      easing: COLLAPSE_EASING,
    });
  }, [open, rotation]);

  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <Animated.View style={chevronStyle}>
      <Ionicons name="chevron-down" size={size} color={paper.text.tertiary} />
    </Animated.View>
  );
}

function AnimatedCollapsible({
  open,
  children,
  contentStyle,
  onExpandStart,
}: {
  open: boolean;
  children: React.ReactNode;
  contentStyle?: object;
  onExpandStart?: (contentHeight: number) => void;
}) {
  const styles = useThemedStyles(createStyles);
  const [mounted, setMounted] = useState(open);
  const height = useSharedValue(0);
  const measuredHeightRef = useRef(0);
  const pendingExpandScrollRef = useRef(false);

  const notifyExpandStart = useCallback(
    (contentHeight: number) => {
      onExpandStart?.(contentHeight);
    },
    [onExpandStart],
  );

  const animateOpen = useCallback(
    (measured: number) => {
      height.value = withTiming(measured, {
        duration: COLLAPSE_MS,
        easing: COLLAPSE_EASING,
      });
    },
    [height],
  );

  useEffect(() => {
    if (open) {
      pendingExpandScrollRef.current = true;
      if (!mounted) {
        setMounted(true);
        return;
      }
      if (measuredHeightRef.current > 0) {
        if (pendingExpandScrollRef.current) {
          pendingExpandScrollRef.current = false;
          notifyExpandStart(measuredHeightRef.current);
        }
        animateOpen(measuredHeightRef.current);
      }
      return;
    }

    pendingExpandScrollRef.current = false;
    if (measuredHeightRef.current > 0) {
      height.value = withTiming(0, { duration: COLLAPSE_MS, easing: COLLAPSE_EASING });
    }
  }, [open, mounted, height, animateOpen, notifyExpandStart]);

  const animatedStyle = useAnimatedStyle(() => ({
    height: height.value,
    overflow: 'hidden',
  }));

  return (
    <Animated.View style={animatedStyle} pointerEvents={open ? 'auto' : 'none'}>
      {mounted ? (
        <View
          pointerEvents={open ? 'auto' : 'none'}
          style={[styles.collapsibleContent, contentStyle]}
          onLayout={(event) => {
            const measured = event.nativeEvent.layout.height;
            if (measured <= 0) return;

            const heightChanged = Math.abs(measuredHeightRef.current - measured) > 1;
            measuredHeightRef.current = measured;

            if (!open) return;

            if (pendingExpandScrollRef.current) {
              pendingExpandScrollRef.current = false;
              runOnJS(notifyExpandStart)(measured);
              animateOpen(measured);
              return;
            }

            if (height.value === 0) {
              animateOpen(measured);
            } else if (heightChanged) {
              height.value = measured;
            }
          }}>
          {children}
        </View>
      ) : null}
    </Animated.View>
  );
}

function useCollapsibleSection(
  defaultOpen: boolean,
  scrollAlign: 'auto' | 'bottom' = 'auto',
  controlledOpen?: boolean,
  onOpenChange?: (open: boolean) => void,
) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen ?? internalOpen;
  const containerRef = useRef<View>(null);
  const keyboardScroll = useKeyboardScroll();
  const shouldScrollRef = useRef(false);
  const previousOpenRef = useRef(open);

  useEffect(() => {
    if (open && !previousOpenRef.current) {
      shouldScrollRef.current = true;
    }
    previousOpenRef.current = open;
  }, [open]);

  const toggleOpen = useCallback(() => {
    const next = !open;
    shouldScrollRef.current = next;
    if (controlledOpen === undefined) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
  }, [controlledOpen, onOpenChange, open]);

  const handleExpandStart = useCallback(
    (contentHeight: number) => {
      if (!shouldScrollRef.current) return;
      shouldScrollRef.current = false;
      keyboardScroll?.scrollToElement(containerRef.current, {
        animated: true,
        expandedBodyHeight: contentHeight,
        scrollAlign,
      });
    },
    [keyboardScroll, scrollAlign],
  );

  return { open, toggleOpen, containerRef, handleExpandStart };
}

type SectionCardProps = {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
};

export function SectionCard({
  title,
  subtitle,
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  children,
}: SectionCardProps) {
  const styles = useThemedStyles(createStyles);
  const { open, toggleOpen, containerRef, handleExpandStart } = useCollapsibleSection(
    defaultOpen,
    'auto',
    controlledOpen,
    onOpenChange,
  );

  return (
    <View ref={containerRef} style={styles.card}>
      <Pressable style={styles.header} onPress={toggleOpen}>
        <View style={styles.headerText}>
          <Text style={styles.title}>{title}</Text>
          {!open && subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <CollapsibleChevron open={open} />
      </Pressable>
      <AnimatedCollapsible open={open} contentStyle={styles.body} onExpandStart={handleExpandStart}>
        {children}
      </AnimatedCollapsible>
    </View>
  );
}

type CollapsibleSubSectionProps = {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
};

export function CollapsibleSubSection({
  title,
  count,
  defaultOpen = false,
  children,
}: CollapsibleSubSectionProps) {
  const styles = useThemedStyles(createStyles);
  const { open, toggleOpen, containerRef, handleExpandStart } = useCollapsibleSection(
    defaultOpen,
    'bottom',
  );

  return (
    <View ref={containerRef} style={styles.collapsibleSubSection}>
      <Pressable style={styles.collapsibleSubSectionHeader} onPress={toggleOpen}>
        <Text style={styles.collapsibleSubSectionTitle}>
          {title}
          {count != null ? ` (${count})` : ''}
        </Text>
        <CollapsibleChevron open={open} size={14} />
      </Pressable>
      <AnimatedCollapsible
        open={open}
        contentStyle={styles.collapsibleSubSectionBody}
        onExpandStart={handleExpandStart}>
        {children}
      </AnimatedCollapsible>
    </View>
  );
}

type FieldLabelProps = {
  label: string;
  children: React.ReactNode;
};

export function FieldLabel({ label, children }: FieldLabelProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

export function InlineInput({
  value,
  onChangeText,
  onBlur,
  onFocus,
  onPressIn,
  autoFocus,
  placeholder,
  multiline,
  style,
  onSubmitEditing,
  returnKeyType,
}: {
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  onPressIn?: () => void;
  autoFocus?: boolean;
  placeholder?: string;
  multiline?: boolean;
  style?: object;
  onSubmitEditing?: () => void;
  returnKeyType?: 'done' | 'next' | 'default';
}) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const inputRef = useRef<TextInput>(null);
  const keyboardScroll = useKeyboardScroll();

  return (
    <TextInput
      ref={inputRef}
      value={value}
      onChangeText={onChangeText}
      onBlur={onBlur}
      onPressIn={onPressIn}
      autoFocus={autoFocus}
      onFocus={() => {
        keyboardScroll?.scrollToFocusedInput(inputRef.current);
        onFocus?.();
      }}
      placeholder={placeholder}
      placeholderTextColor={paper.text.tertiary}
      multiline={multiline}
      returnKeyType={returnKeyType}
      blurOnSubmit={returnKeyType === 'next' ? false : undefined}
      onSubmitEditing={onSubmitEditing}
      style={[styles.input, multiline && styles.inputMultiline, style]}
    />
  );
}

export function DashedAddButton({ label, onPress }: { label: string; onPress: () => void }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      style={({ pressed }) => [styles.dashedButton, pressed && styles.pressed]}
      onPress={onPress}>
      <Text style={styles.dashedLabel}>{label}</Text>
    </Pressable>
  );
}

export function RemoveButton({ onPress }: { onPress: () => void }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable onPress={onPress} hitSlop={8}>
      <Text style={styles.remove}>Remove</Text>
    </Pressable>
  );
}

export function SaveButton({
  onPress,
  disabled,
  label = 'Save',
}: {
  onPress: () => void;
  disabled?: boolean;
  label?: string;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={() => {
        Keyboard.dismiss();
        onPress();
      }}
      disabled={disabled}
      style={[styles.saveButton, disabled && styles.saveButtonDisabled]}>
      <Text style={styles.saveButtonLabel}>{label}</Text>
    </Pressable>
  );
}

export function SubCard({
  children,
  compact = false,
  completed = false,
  saved: _saved = false,
}: {
  children: React.ReactNode;
  compact?: boolean;
  completed?: boolean;
  saved?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View
      style={[
        styles.subCard,
        compact && styles.subCardCompact,
        completed && styles.subCardCompleted,
      ]}>
      {children}
    </View>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    card: {
      backgroundColor: paper.surface,
      borderRadius: theme.radius.xl,
      borderWidth: 1,
      borderColor: paper.border,
      marginHorizontal: theme.spacing[5],
      marginBottom: theme.spacing[3],
      overflow: 'hidden',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 14,
      paddingHorizontal: 16,
      gap: theme.spacing[3],
    },
    headerText: {
      flex: 1,
      gap: 2,
    },
    title: {
      fontSize: 15,
      fontWeight: theme.font.weights.medium,
      color: paper.text.primary,
    },
    subtitle: {
      fontSize: 12.5,
      color: paper.text.secondary,
    },
    body: {
      paddingHorizontal: 16,
      paddingTop: 4,
      paddingBottom: 16,
      gap: 10,
    },
    collapsibleContent: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: 0,
    },
    collapsibleSubSection: {
      gap: theme.spacing[2],
      marginTop: 4,
    },
    collapsibleSubSectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing[2],
      paddingVertical: 4,
    },
    collapsibleSubSectionTitle: {
      flex: 1,
      fontSize: 12,
      fontWeight: theme.font.weights.medium,
      color: paper.text.tertiary,
    },
    collapsibleSubSectionBody: {
      gap: theme.spacing[2],
    },
    field: {
      gap: 5,
    },
    fieldLabel: {
      fontSize: 11,
      fontWeight: theme.font.weights.semibold,
      color: paper.text.tertiary,
      textTransform: 'uppercase',
      letterSpacing: 0.9,
    },
    input: {
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 11,
      paddingHorizontal: 12,
      paddingVertical: 9,
      fontSize: 15,
      color: paper.text.primary,
    },
    inputMultiline: {
      minHeight: 72,
      textAlignVertical: 'top',
    },
    dashedButton: {
      alignSelf: 'flex-start',
      borderRadius: theme.radius.full,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: paper.dashedBorder,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    dashedLabel: {
      fontSize: 12.5,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    remove: {
      fontSize: 12,
      fontWeight: theme.font.weights.medium,
      color: paper.clay,
    },
    subCard: {
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 13,
      padding: 13,
      gap: 8,
      backgroundColor: paper.surfaceWarm,
    },
    subCardCompact: {
      padding: 12,
      gap: 8,
    },
    subCardCompleted: {
      backgroundColor: paper.sageSoft,
      borderColor: paper.sageBorder,
    },
    saveButton: {
      alignSelf: 'flex-start',
      backgroundColor: paper.navy,
      borderRadius: theme.radius.full,
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    saveButtonDisabled: {
      opacity: 0.5,
    },
    saveButtonLabel: {
      fontSize: 13,
      fontWeight: theme.font.weights.semibold,
      color: paper.onAccent,
    },
    pressed: {
      opacity: 0.7,
    },
  });
