import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme, type PaperPalette } from '@/constants/theme';
import { profileListChips, type ContactListSummary } from '@/lib/database/contact-lists';
import { useThemedStyles } from '@/lib/theme-pack/useTheme';

type ProfileListChipsProps = {
  lists: ContactListSummary[];
  onPress: () => void;
  centered?: boolean;
};

export function ProfileListChips({ lists, onPress, centered = false }: ProfileListChipsProps) {
  const styles = useThemedStyles(createStyles);
  if (lists.length === 0) {
    return (
      <Pressable
        onPress={onPress}
        style={[styles.addChip, centered && styles.addChipCentered]}
        accessibilityRole="button"
        accessibilityLabel="Add to list">
        <Text style={styles.addLabel}>+ Add to list</Text>
      </Pressable>
    );
  }

  const { visible, overflow } = profileListChips(lists);
  return (
    <View style={[styles.row, centered && styles.rowCentered]}>
      {visible.map((list) => (
        <Pressable
          key={list.id}
          onPress={onPress}
          style={styles.chip}
          accessibilityRole="button"
          accessibilityLabel={`Lists, including ${list.name}`}>
          <Text style={styles.chipLabel} numberOfLines={1}>
            {list.name}
          </Text>
        </Pressable>
      ))}
      {overflow > 0 ? (
        <Pressable
          onPress={onPress}
          style={styles.chip}
          accessibilityRole="button"
          accessibilityLabel={`${overflow} more lists`}>
          <Text style={styles.chipLabel}>+{overflow}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 8,
    },
    rowCentered: {
      justifyContent: 'center',
    },
    chip: {
      maxWidth: 140,
      minHeight: 26,
      borderRadius: theme.radius.full,
      backgroundColor: paper.accentSoft,
      borderWidth: 1,
      borderColor: paper.accentBorder,
      paddingHorizontal: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipLabel: {
      fontSize: 12,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    addChip: {
      alignSelf: 'flex-start',
      minHeight: 26,
      marginTop: 8,
      borderRadius: theme.radius.full,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: paper.dashedBorder,
      paddingHorizontal: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addChipCentered: {
      alignSelf: 'center',
    },
    addLabel: {
      fontSize: 12,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
  });
