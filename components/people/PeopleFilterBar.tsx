import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { theme, type PaperPalette } from '@/constants/theme';
import { useThemedStyles } from '@/lib/theme-pack/useTheme';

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
  const styles = useThemedStyles(createStyles);
  const scrollRef = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!activeListId) return;
    const offset = offsets.current[activeListId];
    if (offset == null) return;
    scrollRef.current?.scrollTo({ x: Math.max(0, offset - theme.spacing[6]), animated: true });
  }, [activeListId, lists]);

  return (
    <View style={styles.strip}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}>
        <TabLink
          label="All"
          active={activeListId == null}
          onPress={() => onSelect(null)}
          accessibilityLabel="Show all people"
        />
        {lists.map((list) => (
          <View
            key={list.id}
            onLayout={(event) => {
              offsets.current[list.id] = event.nativeEvent.layout.x;
            }}>
            <TabLink
              label={list.name}
              active={activeListId === list.id}
              onPress={() => onSelect(list.id)}
              accessibilityLabel={`Show ${list.name}`}
            />
          </View>
        ))}
        <Pressable
          onPress={onCreate}
          hitSlop={6}
          style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Create new list">
          <Text style={styles.addLabel}>+ New list</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function TabLink({
  label,
  active = false,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={accessibilityLabel}>
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
      {active ? <View style={styles.activeIndicator} /> : null}
    </Pressable>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    strip: {
      borderBottomWidth: 1,
      borderBottomColor: paper.border,
    },
    scroll: {
      flexGrow: 0,
    },
    scrollContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 20,
      paddingHorizontal: theme.spacing[6],
    },
    tab: {
      paddingTop: 4,
      paddingBottom: 10,
      position: 'relative',
    },
    tabLabel: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.medium,
      color: paper.text.tertiary,
    },
    tabLabelActive: {
      color: paper.navy,
      fontWeight: theme.font.weights.semibold,
    },
    activeIndicator: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: 2,
      borderRadius: 2,
      backgroundColor: paper.navy,
    },
    addButton: {
      paddingTop: 4,
      paddingBottom: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addLabel: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
    pressed: {
      opacity: 0.65,
    },
  });
