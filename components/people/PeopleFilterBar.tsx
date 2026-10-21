import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';

type ListChip = {
  id: string;
  name: string;
};

type PeopleFilterBarProps = {
  lists: ListChip[];
  activeListId: string | null;
  onSelect: (listId: string | null) => void;
  onCreate: () => void;
};

export function PeopleFilterBar({ lists, activeListId, onSelect, onCreate }: PeopleFilterBarProps) {
  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!activeListId) return;
    const offset = offsets.current[activeListId];
    if (offset == null) return;
    scrollRef.current?.scrollTo({ x: Math.max(0, offset - 12), animated: true });
  }, [activeListId, lists]);

  return (
    <View style={styles.row}>
      <FilterChip
        label="All"
        active={activeListId == null}
        onPress={() => onSelect(null)}
        accessibilityLabel="Show all people"
      />
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}>
        {lists.map((list) => (
          <View
            key={list.id}
            onLayout={(event) => {
              offsets.current[list.id] = event.nativeEvent.layout.x;
            }}>
            <FilterChip
              label={list.name}
              active={activeListId === list.id}
              onPress={() => onSelect(list.id)}
              accessibilityLabel={`Show ${list.name}`}
            />
          </View>
        ))}
      </ScrollView>
      <FilterChip label="+" onPress={onCreate} accessibilityLabel="Create list" dashed />
    </View>
  );
}

function FilterChip({
  label,
  active = false,
  dashed = false,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  active?: boolean;
  dashed?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive, dashed && styles.chipDashed]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={accessibilityLabel}>
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
    paddingHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[3],
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    gap: theme.spacing[2],
    paddingRight: theme.spacing[1],
  },
  chip: {
    minHeight: 32,
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing[3],
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  chipDashed: {
    borderStyle: 'dashed',
    paddingHorizontal: theme.spacing[3],
  },
  chipLabel: {
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.secondary,
  },
  chipLabelActive: {
    color: theme.colors.onAccent,
  },
});
