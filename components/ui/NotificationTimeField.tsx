import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme, type PaperPalette } from '@/constants/theme';
import { formatNotificationTime } from '@/lib/database';
import { loadDateTimePicker } from '@/lib/native/datetimepicker';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

type DateTimePickerEvent = import('@react-native-community/datetimepicker').DateTimePickerEvent;

type NotificationTimeFieldProps = {
  hour: number;
  minute: number;
  onChange: (hour: number, minute: number) => void;
  style?: object;
};

function timeToDate(hour: number, minute: number): Date {
  const date = new Date();
  date.setHours(hour, minute, 0, 0);
  return date;
}

export function NotificationTimeField({
  hour,
  minute,
  onChange,
  style,
}: NotificationTimeFieldProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const DateTimePicker = useMemo(() => loadDateTimePicker(), []);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(() => timeToDate(hour, minute));

  function openPicker() {
    setDraft(timeToDate(hour, minute));
    setOpen(true);
  }

  function applyTime(date: Date) {
    onChange(date.getHours(), date.getMinutes());
    setOpen(false);
  }

  function handleChange(event: DateTimePickerEvent, selectedDate?: Date) {
    if (Platform.OS === 'android') {
      setOpen(false);
      if (event.type === 'set' && selectedDate) {
        onChange(selectedDate.getHours(), selectedDate.getMinutes());
      }
      return;
    }
    if (selectedDate) {
      setDraft(selectedDate);
    }
  }

  if (!DateTimePicker) {
    return (
      <Text style={[styles.fallbackText, style]}>
        {formatNotificationTime(hour, minute)}
      </Text>
    );
  }

  return (
    <View style={style}>
      <Pressable
        style={({ pressed }) => [styles.control, pressed && styles.controlPressed]}
        onPress={openPicker}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Pick reminder time">
        <Ionicons name="time-outline" size={14} color={paper.navy} />
        <Text style={styles.controlText}>{formatNotificationTime(hour, minute)}</Text>
      </Pressable>

      {open && Platform.OS === 'android' ? (
        <DateTimePicker
          value={draft}
          mode="time"
          is24Hour
          display="default"
          onChange={handleChange}
        />
      ) : null}

      {open && Platform.OS === 'ios' ? (
        <BottomSheet visible onClose={() => setOpen(false)} sheetStyle={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Reminder time</Text>
            <Pressable
              onPress={() => applyTime(draft)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Done">
              <Text style={styles.doneLabel}>Done</Text>
            </Pressable>
          </View>
          <DateTimePicker
            value={draft}
            mode="time"
            is24Hour
            display="spinner"
            onChange={handleChange}
            themeVariant="light"
          />
        </BottomSheet>
      ) : null}
    </View>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    control: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: paper.pillNeutral,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: theme.radius.full,
      paddingHorizontal: 12,
      paddingVertical: 7,
      minHeight: 34,
    },
    controlPressed: {
      opacity: 0.72,
    },
    controlText: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.semibold,
      color: paper.navy,
    },
    fallbackText: {
      fontSize: 13.5,
      fontWeight: theme.font.weights.semibold,
      color: paper.navy,
    },
    sheet: {
      paddingTop: theme.spacing[2],
      paddingHorizontal: theme.spacing[5],
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: theme.spacing[2],
    },
    sheetTitle: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 20,
      color: paper.text.primary,
    },
    doneLabel: {
      fontSize: 15,
      fontWeight: theme.font.weights.semibold,
      color: paper.navy,
    },
  });
