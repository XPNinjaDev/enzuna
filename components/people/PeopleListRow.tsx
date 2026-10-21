import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ReminderBadge } from '@/components/ui/Buttons';
import { Avatar } from '@/components/ui/Avatar';
import { theme } from '@/constants/theme';
import type { PeopleListItem } from '@/lib/database/contacts';
import { formatBirthdayMeta, formatLastInTouch, isBirthdayThisWeek } from '@/lib/utils/dates';

function PeopleRowMeta({
  person,
  showCheckIn,
}: {
  person: PeopleListItem;
  showCheckIn: boolean;
}) {
  const lastInTouch = formatLastInTouch(person.lastMetDate, person.lastContactedDate);
  const birthdayMeta = formatBirthdayMeta(
    person.birthdayDay,
    person.birthdayMonth,
    person.birthdayYear,
  );
  const showBirthday = isBirthdayThisWeek(person.birthdayDay, person.birthdayMonth);
  const metaParts: string[] = [];
  if (lastInTouch) metaParts.push(`Last in touch ${lastInTouch}`);
  else if (person.phone) metaParts.push(person.phone);
  else if (birthdayMeta) metaParts.push(birthdayMeta);

  return (
    <View style={styles.metaRow}>
      {metaParts.length > 0 ? <Text style={styles.rowMeta}>{metaParts.join(' · ')}</Text> : null}
      {(showBirthday || showCheckIn) && (
        <View style={styles.badges}>
          {showBirthday ? <ReminderBadge kind="birthday" /> : null}
          {showCheckIn ? <ReminderBadge kind="checkin" /> : null}
        </View>
      )}
    </View>
  );
}

type PeopleListRowProps = {
  person: PeopleListItem;
  onPress?: () => void;
  showCheckIn?: boolean;
  trailing?: React.ReactNode;
  accessibilityLabel?: string;
};

export function PeopleListRow({
  person,
  onPress,
  showCheckIn = false,
  trailing,
  accessibilityLabel,
}: PeopleListRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        style={[styles.main, !trailing && styles.mainEnd]}
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={accessibilityLabel ?? person.displayName}>
        <Avatar
          name={person.displayName}
          firstName={person.firstName}
          middleName={person.middleName}
          lastName={person.lastName}
          photoUri={person.photoUri}
          cacheKey={person.updatedAt}
        />
        <View style={styles.rowText}>
          <Text style={styles.rowName}>{person.displayName}</Text>
          <PeopleRowMeta person={person} showCheckIn={showCheckIn} />
        </View>
      </Pressable>
      {trailing && onPress ? (
        <Pressable
          onPress={onPress}
          hitSlop={8}
          style={styles.trailing}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          {trailing}
        </Pressable>
      ) : trailing ? (
        <View style={styles.trailing}>{trailing}</View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  trailing: {
    paddingLeft: theme.spacing[2],
    paddingRight: theme.spacing[4],
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
    paddingLeft: theme.spacing[4],
    paddingVertical: theme.spacing[3],
  },
  mainEnd: {
    paddingRight: theme.spacing[4],
  },
  rowText: {
    flex: 1,
    gap: 4,
  },
  rowName: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.primary,
  },
  metaRow: {
    gap: 6,
  },
  rowMeta: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.secondary,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[1],
  },
});
