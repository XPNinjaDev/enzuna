import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/constants/theme';
import { formatNotificationTime } from '@/lib/database';
import { loadDateTimePicker } from '@/lib/native/datetimepicker';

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
        style={styles.control}
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel="Pick reminder time">
        <Ionicons name="time-outline" size={18} color={theme.colors.accent} />
        <Text style={styles.controlText}>{formatNotificationTime(hour, minute)}</Text>
        <Ionicons name="chevron-forward" size={16} color={theme.colors.text.tertiary} />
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
        <Modal visible transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
            <Pressable style={styles.sheet} onPress={(event) => event.stopPropagation()}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>Reminder time</Text>
                <Pressable onPress={() => applyTime(draft)}>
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
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  control: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 10,
    minHeight: 44,
  },
  controlText: {
    flex: 1,
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.primary,
  },
  fallbackText: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radius['2xl'],
    borderTopRightRadius: theme.radius['2xl'],
    paddingTop: theme.spacing[4],
    paddingBottom: theme.spacing[6],
    paddingHorizontal: theme.spacing[4],
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing[2],
  },
  sheetTitle: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
  },
  doneLabel: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.accent,
  },
});
