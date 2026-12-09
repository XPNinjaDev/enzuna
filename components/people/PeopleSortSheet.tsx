import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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
      <Text style={styles.title}>Sort people</Text>
      <View style={styles.card}>
        {OPTIONS.map((option, index) => {
          const selected = option.value === value;
          return (
            <View key={option.value}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <Pressable
                onPress={() => onChange(option.value)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={option.label}>
                <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
                {selected ? (
                  <Ionicons name="checkmark" size={18} color={theme.paper.navy} />
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingHorizontal: 22,
  },
  title: {
    fontFamily: theme.font.serifSemibold,
    fontSize: 21,
    color: theme.paper.text.primary,
    marginBottom: 14,
  },
  card: {
    backgroundColor: theme.paper.surface,
    borderWidth: 1,
    borderColor: theme.paper.border,
    borderRadius: 16,
    overflow: 'hidden',
  },
  divider: {
    height: 1,
    backgroundColor: theme.paper.hairline,
  },
  row: {
    minHeight: 50,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 15,
    color: theme.paper.text.primary,
  },
  labelSelected: {
    color: theme.paper.navy,
    fontWeight: theme.font.weights.semibold,
  },
  pressed: {
    opacity: 0.7,
  },
});
