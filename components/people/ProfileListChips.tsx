import { Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';
import { profileListChips, type ContactListSummary } from '@/lib/database/contact-lists';

type ProfileListChipsProps = {
  lists: ContactListSummary[];
  onPress: () => void;
};

export function ProfileListChips({ lists, onPress }: ProfileListChipsProps) {
  if (lists.length === 0) {
    return (
      <Pressable
        onPress={onPress}
        style={styles.addChip}
        accessibilityRole="button"
        accessibilityLabel="Add to list">
        <Text style={styles.addLabel}>+ Add to list</Text>
      </Pressable>
    );
  }

  const { visible, overflow } = profileListChips(lists);
  return (
    <View style={styles.row}>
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

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
    marginTop: theme.spacing[1],
  },
  chip: {
    maxWidth: 120,
    minHeight: 28,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.accentSoft,
    paddingHorizontal: theme.spacing[2],
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipLabel: {
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.accent,
  },
  addChip: {
    alignSelf: 'flex-start',
    minHeight: 28,
    marginTop: theme.spacing[1],
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing[2],
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLabel: {
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.secondary,
  },
});
