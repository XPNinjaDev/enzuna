import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { FollowUpDoneToggle } from '@/components/ui/FollowUpDoneToggle';
import { theme } from '@/constants/theme';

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
};

export function CompletedFollowUpList({
  items,
  onOpen,
  onReopen,
  expandedId,
  renderExpanded,
}: CompletedFollowUpListProps) {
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
                <Pressable
                  style={({ pressed }) => [
                    styles.completedRowMain,
                    onOpen && pressed && styles.completedRowMainPressed,
                  ]}
                  onPress={onOpen ? () => onOpen(item) : undefined}
                  disabled={!onOpen}
                  accessibilityRole={onOpen ? 'button' : undefined}
                  accessibilityLabel={onOpen ? `Open follow-up ${item.label}` : undefined}>
                  <Avatar
                    name={item.displayName}
                    firstName={item.firstName}
                    middleName={item.middleName}
                    lastName={item.lastName}
                    size="md"
                  />
                  <View style={styles.rowText}>
                    <Text style={styles.completedRowName}>{item.displayName}</Text>
                    <Text style={styles.completedRowMeta}>
                      {(() => {
                        const suffix =
                          item.completedLabel === undefined ? 'Done today' : item.completedLabel;
                        return suffix ? `${item.label} · ${suffix}` : item.label;
                      })()}
                    </Text>
                  </View>
                </Pressable>
                <FollowUpDoneToggle
                  completed
                  onToggle={() => onReopen(item)}
                  accessibilityLabel={`Mark follow-up for ${item.displayName} as not done`}
                />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  rowList: {
    marginHorizontal: -theme.spacing[1],
  },
  rowDivider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginLeft: 56,
  },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[1],
    opacity: 0.75,
  },
  completedRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
  },
  completedRowMainPressed: {
    opacity: 0.7,
  },
  expandedWrap: {
    paddingHorizontal: theme.spacing[1],
    paddingVertical: theme.spacing[1],
  },
  completedRowName: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.secondary,
  },
  completedRowMeta: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.tertiary,
  },
  rowText: {
    flex: 1,
    gap: 4,
  },
});
