import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme, type PaperPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import { isoToDate } from '@/lib/utils/dates';
import {
  simpleRule,
  type RecurrenceFrequency,
  type RecurrenceRule,
} from '@/lib/utils/recurrence';

type RecurrencePickerSheetProps = {
  visible: boolean;
  anchorDate: string | null;
  rule: RecurrenceRule | null;
  onSelect: (rule: RecurrenceRule | null) => void;
  onCustom: () => void;
  onCancel: () => void;
};

type OptionId = 'none' | RecurrenceFrequency | 'custom';

function weekdayName(anchorDate: string | null): string {
  const date = isoToDate(anchorDate);
  if (!date) return '';
  return date.toLocaleDateString(undefined, { weekday: 'long' });
}

function selectedOption(rule: RecurrenceRule | null, anchorDate: string | null): OptionId {
  if (!rule) return 'none';
  const interval = Math.max(1, Math.floor(rule.interval || 1));
  if (interval !== 1) return 'custom';
  if (rule.endType !== 'never') return 'custom';

  if (rule.frequency === 'daily') return 'daily';
  if (rule.frequency === 'monthly') return 'monthly';
  if (rule.frequency === 'yearly') return 'yearly';

  const anchor = isoToDate(anchorDate);
  const days = (rule.daysOfWeek ?? []).filter((d) => d >= 0 && d <= 6);
  if (anchor && days.length === 1 && days[0] === anchor.getDay()) return 'weekly';
  if (days.length === 0) return 'weekly';
  return 'custom';
}

export function RecurrencePickerSheet({
  visible,
  anchorDate,
  rule,
  onSelect,
  onCustom,
  onCancel,
}: RecurrencePickerSheetProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const selected = selectedOption(rule, anchorDate);
  const weekday = weekdayName(anchorDate);

  const options: { id: OptionId; label: string; onPress: () => void }[] = [
    { id: 'none', label: 'Does not repeat', onPress: () => onSelect(null) },
    { id: 'daily', label: 'Every day', onPress: () => onSelect(simpleRule('daily', anchorDate)) },
    {
      id: 'weekly',
      label: weekday ? `Every week on ${weekday}` : 'Every week',
      onPress: () => onSelect(simpleRule('weekly', anchorDate)),
    },
    { id: 'monthly', label: 'Every month', onPress: () => onSelect(simpleRule('monthly', anchorDate)) },
    { id: 'yearly', label: 'Every year', onPress: () => onSelect(simpleRule('yearly', anchorDate)) },
    { id: 'custom', label: 'Custom…', onPress: onCustom },
  ];

  return (
    <BottomSheet visible={visible} onClose={onCancel} sheetStyle={styles.sheet}>
      <Text style={styles.title}>Repeat</Text>
      <View style={styles.card}>
        {options.map((option, index) => {
          const isSelected = option.id === selected;
          return (
            <View key={option.id}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <Pressable
                onPress={option.onPress}
                style={({ pressed }) => [styles.optionRow, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={option.label}>
                <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                  {option.label}
                </Text>
                {option.id === 'custom' ? (
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={paper.text.tertiary}
                  />
                ) : isSelected ? (
                  <Ionicons name="checkmark" size={18} color={paper.navy} />
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    sheet: {
      paddingHorizontal: 22,
    },
    title: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 21,
      color: paper.text.primary,
      marginBottom: 14,
    },
    card: {
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 16,
      overflow: 'hidden',
    },
    divider: {
      height: 1,
      backgroundColor: paper.hairline,
    },
    optionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 14,
      paddingHorizontal: 16,
    },
    optionLabel: {
      flex: 1,
      fontSize: 15,
      color: paper.text.primary,
    },
    optionLabelSelected: {
      fontWeight: theme.font.weights.semibold,
      color: paper.navy,
    },
    pressed: {
      opacity: 0.7,
    },
  });
