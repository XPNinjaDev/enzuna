import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme, type PaperPalette } from '@/constants/theme';
import { useThemedStyles } from '@/lib/theme-pack/useTheme';

type SortPillsProps<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function SortPills<T extends string>({ options, value, onChange }: SortPillsProps<T>) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.row}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            style={[styles.pill, active && styles.pillActive]}>
            <Text style={[styles.label, active && styles.labelActive]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing[2],
      paddingHorizontal: theme.spacing[4],
      marginBottom: theme.spacing[3],
    },
    pill: {
      borderRadius: theme.radius.full,
      borderWidth: 1,
      borderColor: paper.border,
      backgroundColor: paper.surfaceWarm,
      paddingHorizontal: theme.spacing[3],
      paddingVertical: 6,
    },
    pillActive: {
      backgroundColor: paper.navy,
      borderColor: paper.navy,
    },
    label: {
      fontSize: theme.font.sizes.caption,
      fontWeight: theme.font.weights.medium,
      color: paper.text.secondary,
    },
    labelActive: {
      color: paper.onAccent,
    },
  });
