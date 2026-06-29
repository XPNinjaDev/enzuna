import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';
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

/** Decide which quick-pick row matches the current rule (so we can show the radio dot). */
function selectedOption(rule: RecurrenceRule | null, anchorDate: string | null): OptionId {
  if (!rule) return 'none';
  const interval = Math.max(1, Math.floor(rule.interval || 1));
  if (interval !== 1) return 'custom';
  if (rule.endType !== 'never') return 'custom';

  if (rule.frequency === 'daily') return 'daily';
  if (rule.frequency === 'monthly') return 'monthly';
  if (rule.frequency === 'yearly') return 'yearly';

  // weekly: only a "simple" weekly when it repeats on the single anchor weekday.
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel}>
        <Pressable style={styles.sheet} onPress={(event) => event.stopPropagation()}>
          <Text style={styles.title}>Repeat</Text>
          {options.map((option) => {
            const isSelected = option.id === selected;
            return (
              <Pressable
                key={option.id}
                onPress={option.onPress}
                style={styles.optionRow}
                accessibilityRole="button"
                accessibilityLabel={option.label}>
                <Ionicons
                  name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={isSelected ? theme.colors.accent : theme.colors.text.tertiary}
                />
                <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                  {option.label}
                </Text>
                {option.id === 'custom' ? (
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={theme.colors.text.tertiary}
                    style={styles.optionChevron}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radius['2xl'],
    borderTopRightRadius: theme.radius['2xl'],
    paddingTop: theme.spacing[5],
    paddingBottom: theme.spacing[6],
    paddingHorizontal: theme.spacing[4],
    gap: theme.spacing[1],
  },
  title: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
    marginBottom: theme.spacing[2],
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[3],
  },
  optionLabel: {
    flex: 1,
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  optionLabelSelected: {
    fontWeight: theme.font.weights.medium,
    color: theme.colors.accent,
  },
  optionChevron: {
    marginLeft: 'auto',
  },
});
