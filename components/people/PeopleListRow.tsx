import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { ReminderBadge } from '@/components/ui/Buttons';
import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import type { PeopleListItem } from '@/lib/database/contacts';
import { useThemedStyles } from '@/lib/theme-pack/useTheme';
import { formatBirthdayMeta, formatLastInTouch, isBirthdayThisWeek } from '@/lib/utils/dates';

type PeopleListRowProps = {
  person: PeopleListItem;
  onPress?: () => void;
  showCheckIn?: boolean;
  trailing?: React.ReactNode;
  accessibilityLabel?: string;
  hideBorder?: boolean;
};

export function PeopleListRow({
  person,
  onPress,
  showCheckIn = false,
  trailing,
  accessibilityLabel,
  hideBorder = false,
}: PeopleListRowProps) {
  const styles = useThemedStyles(createStyles);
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

  const badgeNode =
    !trailing && (showBirthday || showCheckIn) ? (
      <View style={styles.badges}>
        {showBirthday ? <ReminderBadge kind="birthday" /> : null}
        {showCheckIn ? <ReminderBadge kind="checkin" /> : null}
      </View>
    ) : null;

  return (
    <View style={[styles.row, hideBorder && styles.rowLast]}>
      <Pressable
        style={({ pressed }) => [
          styles.main,
          !trailing && styles.mainEnd,
          onPress && pressed && styles.pressed,
        ]}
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
          size="md"
        />
        <View style={styles.rowText}>
          <Text style={styles.rowName} numberOfLines={1}>
            {person.displayName}
          </Text>
          {metaParts.length > 0 ? (
            <Text style={styles.rowMeta} numberOfLines={1}>
              {metaParts.join(' · ')}
            </Text>
          ) : null}
        </View>
        {badgeNode}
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

const createStyles = (paper: PaperPalette, paperText: PaperTextStyles) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
    },
    rowLast: {
      borderBottomWidth: 0,
    },
    trailing: {
      paddingLeft: theme.spacing[2],
      paddingRight: theme.spacing[6],
      alignSelf: 'stretch',
      alignItems: 'center',
      justifyContent: 'center',
    },
    main: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
      paddingLeft: theme.spacing[6],
      paddingVertical: 10,
    },
    mainEnd: {
      paddingRight: theme.spacing[6],
    },
    pressed: {
      opacity: 0.72,
    },
    rowText: {
      flex: 1,
      minWidth: 0,
    },
    rowName: {
      ...paperText.personName,
    },
    rowMeta: {
      fontSize: 13,
      color: paper.text.secondary,
      marginTop: 2,
    },
    badges: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexShrink: 0,
    },
  });
