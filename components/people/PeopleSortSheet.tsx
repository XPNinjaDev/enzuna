import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme } from '@/constants/theme';
import type { SortMode } from '@/lib/database/contacts';

const OPTIONS: { value: SortMode; label: string }[] = [
  { value: 'az', label: 'A–Z' },
  { value: 'last_met', label: 'Last in touch' },
  { value: 'recent', label: 'Recently updated' },
];

export function sortModeLabel(sort: SortMode): string {
  return OPTIONS.find((option) => option.value === sort)?.label ?? 'A–Z';
}

type PeopleSortSheetProps = {
  visible: boolean;
  value: SortMode;
  onChange: (sort: SortMode) => void;
  onClose: () => void;
};

export function PeopleSortSheet({ visible, value, onChange, onClose }: PeopleSortSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onClose} sheetStyle={styles.sheet}>
      <Text style={styles.title}>Sort</Text>
      {OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={styles.row}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}>
            <Ionicons
              name={selected ? 'radio-button-on' : 'radio-button-off'}
              size={22}
              color={selected ? theme.colors.accent : theme.colors.text.tertiary}
            />
            <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingTop: theme.spacing[5],
    paddingHorizontal: theme.spacing[4],
  },
  title: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
    marginBottom: theme.spacing[2],
  },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
  },
  label: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  labelSelected: {
    color: theme.colors.accent,
    fontWeight: theme.font.weights.medium,
  },
});
