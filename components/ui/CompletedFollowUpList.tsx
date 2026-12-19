import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FollowUpDoneToggle } from '@/components/ui/FollowUpDoneToggle';
import { theme, type PaperPalette } from '@/constants/theme';
import { useThemedStyles } from '@/lib/theme-pack/useTheme';

export type CompletedFollowUpListItem = {
  id: string;
  displayName: string;
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  label: string;
  completedLabel?: string;
};

type CompletedFollowUpListProps = {
  items: CompletedFollowUpListItem[];
  onOpen?: (item: CompletedFollowUpListItem) => void;
  onReopen: (item: CompletedFollowUpListItem) => void;
  expandedId?: string | null;
  renderExpanded?: (item: CompletedFollowUpListItem) => ReactNode;
  hideContactName?: boolean;
};

export function CompletedFollowUpList({
  items,
  onOpen,
  onReopen,
  expandedId,
  renderExpanded,
  hideContactName = false,
}: CompletedFollowUpListProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.rowList}>
      {items.map((item, index) => {
        const expanded = expandedId === item.id && renderExpanded != null;
        return (
          <View key={item.id}>
            {index > 0 ? <View style={styles.rowDivider} /> : null}
            {expanded ? (
              <View style={styles.expandedWrap}>{renderExpanded(item)}</View>
            ) : (
              <View style={styles.completedRow}>
                <FollowUpDoneToggle
                  completed
                  size="sm"
                  onToggle={() => onReopen(item)}
                  accessibilityLabel={`Undo follow-up for ${item.displayName}`}
                />
                <Pressable
                  style={({ pressed }) => [
                    styles.completedRowMain,
                    onOpen && pressed && styles.completedRowMainPressed,
                  ]}
                  onPress={onOpen ? () => onOpen(item) : undefined}
                  disabled={!onOpen}
                  accessibilityRole={onOpen ? 'button' : undefined}
                  accessibilityLabel={onOpen ? `Open follow-up ${item.label}` : undefined}>
                  {hideContactName ? (
                    <Text style={styles.completedInline} numberOfLines={2}>
                      <Text style={styles.completedLabelText}>{item.label}</Text>
                      {item.completedLabel ? (
                        <Text style={styles.completedMetaText}>{` · ${item.completedLabel}`}</Text>
                      ) : null}
                    </Text>
                  ) : (
                    <Text style={styles.completedInline} numberOfLines={2}>
                      <Text style={styles.completedName}>{item.displayName}</Text>
                      <Text style={styles.completedMetaText}>{` · ${item.label}`}</Text>
                    </Text>
                  )}
                </Pressable>
                <Pressable
                  onPress={() => onReopen(item)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Undo follow-up for ${item.displayName}`}
                  style={({ pressed }) => [styles.undoButton, pressed && styles.completedRowMainPressed]}>
                  <Text style={styles.undoLabel}>Undo</Text>
                </Pressable>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    rowList: {},
    rowDivider: {
      height: 1,
      backgroundColor: paper.hairline,
    },
    completedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 8,
    },
    completedRowMain: {
      flex: 1,
      minWidth: 0,
    },
    completedRowMainPressed: {
      opacity: 0.65,
    },
    expandedWrap: {
      paddingVertical: theme.spacing[1],
    },
    completedInline: {
      fontSize: 13.5,
      lineHeight: 19,
      color: paper.text.secondary,
    },
    completedName: {
      fontFamily: theme.font.serifSemibold,
      color: paper.text.primary,
    },
    completedLabelText: {
      color: paper.text.secondary,
    },
    completedMetaText: {
      color: paper.text.secondary,
    },
    undoButton: {
      paddingVertical: 4,
      paddingLeft: 6,
    },
    undoLabel: {
      fontSize: 12.5,
      fontWeight: theme.font.weights.medium,
      color: paper.navy,
    },
  });
