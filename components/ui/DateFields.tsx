import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { theme } from '@/constants/theme';
import {
  dateToIso,
  formatIsoDate,
  formatPickerDate,
  isoToDate,
  monthName,
  MONTH_OPTIONS,
  parseDisplayDate,
} from '@/lib/utils/dates';

type DateTimePickerComponent = typeof import('@react-native-community/datetimepicker').default;
type DateTimePickerEvent = import('@react-native-community/datetimepicker').DateTimePickerEvent;

function loadDateTimePicker(): DateTimePickerComponent | null {
  try {
    return require('@react-native-community/datetimepicker').default as DateTimePickerComponent;
  } catch {
    return null;
  }
}

type FieldControlProps = {
  style?: object;
};

type MonthPickerProps = FieldControlProps & {
  value: number | null;
  onChange: (month: number | null) => void;
  onBlur?: () => void;
};

export function MonthPicker({ value, onChange, onBlur, style }: MonthPickerProps) {
  const [open, setOpen] = useState(false);

  function selectMonth(month: number | null) {
    onChange(month);
    setOpen(false);
    onBlur?.();
  }

  return (
    <>
      <Pressable
        style={[styles.control, style]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Select month">
        <Text style={[styles.controlText, !value && styles.placeholder]}>
          {value ? monthName(value) : 'Month'}
        </Text>
        <Ionicons name="chevron-down" size={16} color={theme.colors.text.tertiary} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={(event) => event.stopPropagation()}>
            <Text style={styles.sheetTitle}>Month</Text>
            <FlatList
              data={MONTH_OPTIONS}
              keyExtractor={(item) => String(item.value)}
              renderItem={({ item }) => (
                <Pressable
                  style={[styles.option, value === item.value && styles.optionSelected]}
                  onPress={() => selectMonth(item.value)}>
                  <Text
                    style={[
                      styles.optionText,
                      value === item.value && styles.optionTextSelected,
                    ]}>
                    {item.label}
                  </Text>
                </Pressable>
              )}
            />
            <Pressable style={styles.clearOption} onPress={() => selectMonth(null)}>
              <Text style={styles.clearOptionText}>Clear month</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

type DatePickerFieldProps = FieldControlProps & {
  value: string | null;
  onChange: (isoDate: string | null) => void;
  placeholder?: string;
  displayLabel?: string;
  onClear?: () => void;
};

function FallbackDatePickerField({
  value,
  onChange,
  placeholder = 'dd/mm/yyyy',
  displayLabel,
  onClear,
  style,
}: DatePickerFieldProps) {
  const [input, setInput] = useState(formatIsoDate(value));

  useEffect(() => {
    setInput(formatIsoDate(value));
  }, [value]);

  function commit() {
    const trimmed = input.trim();
    if (!trimmed) {
      onChange(null);
      return;
    }
    const iso = parseDisplayDate(trimmed);
    if (iso) {
      onChange(iso);
    } else {
      setInput(formatIsoDate(value));
    }
  }

  return (
    <View style={[styles.fieldRow, style]}>
      <TextInput
        value={input}
        onChangeText={setInput}
        onBlur={commit}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.text.tertiary}
        style={styles.fallbackInput}
      />
      {value && onClear ? (
        <Pressable
          onPress={onClear}
          hitSlop={8}
          style={styles.clearIconButton}
          accessibilityRole="button"
          accessibilityLabel="Clear date">
          <Ionicons name="close-circle" size={22} color={theme.colors.text.tertiary} />
        </Pressable>
      ) : null}
    </View>
  );
}

function NativeDatePickerField({
  value,
  onChange,
  placeholder = 'Pick a date',
  displayLabel,
  onClear,
  style,
}: DatePickerFieldProps) {
  const DateTimePicker = useMemo(() => loadDateTimePicker(), []);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(isoToDate(value) ?? new Date());

  if (!DateTimePicker) {
    return (
      <FallbackDatePickerField
        value={value}
        onChange={onChange}
        onClear={onClear}
        placeholder={placeholder}
        style={style}
      />
    );
  }

  function openPicker() {
    setDraft(isoToDate(value) ?? new Date());
    setOpen(true);
  }

  function applyDate(date: Date) {
    onChange(dateToIso(date));
    setOpen(false);
  }

  function handleChange(event: DateTimePickerEvent, selectedDate?: Date) {
    if (Platform.OS === 'android') {
      setOpen(false);
      if (event.type === 'set' && selectedDate) {
        onChange(dateToIso(selectedDate));
      }
      return;
    }
    if (selectedDate) {
      setDraft(selectedDate);
    }
  }

  return (
    <View style={[styles.fieldRow, style]}>
      <Pressable
        style={styles.control}
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel="Pick date">
        <Ionicons name="calendar-outline" size={18} color={theme.colors.accent} />
        <Text style={[styles.controlText, styles.dateText, !value && styles.placeholder]}>
          {value ? displayLabel || formatPickerDate(value) : placeholder}
        </Text>
      </Pressable>

      {value && onClear ? (
        <Pressable
          onPress={onClear}
          hitSlop={8}
          style={styles.clearIconButton}
          accessibilityRole="button"
          accessibilityLabel="Clear date">
          <Ionicons name="close-circle" size={22} color={theme.colors.text.tertiary} />
        </Pressable>
      ) : null}

      {open && Platform.OS === 'android' ? (
        <DateTimePicker
          value={draft}
          mode="date"
          display="calendar"
          onChange={handleChange}
        />
      ) : null}

      {open && Platform.OS === 'ios' ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
            <Pressable style={styles.dateSheet} onPress={(event) => event.stopPropagation()}>
              <View style={styles.dateSheetHeader}>
                <Text style={styles.dateSheetTitle}>Pick a date</Text>
                <Pressable onPress={() => applyDate(draft)}>
                  <Text style={styles.doneLabel}>Done</Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={draft}
                mode="date"
                display="inline"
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

export function DatePickerField(props: DatePickerFieldProps) {
  const hasNativePicker = useMemo(() => loadDateTimePicker() !== null, []);

  if (!hasNativePicker) {
    return <FallbackDatePickerField {...props} />;
  }

  return <NativeDatePickerField {...props} />;
}

const styles = StyleSheet.create({
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
  },
  control: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    color: theme.colors.text.primary,
  },
  dateText: {
    marginLeft: theme.spacing[1],
  },
  placeholder: {
    color: theme.colors.text.tertiary,
  },
  fallbackInput: {
    flex: 1,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 10,
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '70%',
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radius['2xl'],
    borderTopRightRadius: theme.radius['2xl'],
    paddingTop: theme.spacing[4],
    paddingBottom: theme.spacing[6],
  },
  dateSheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radius['2xl'],
    borderTopRightRadius: theme.radius['2xl'],
    paddingTop: theme.spacing[4],
    paddingBottom: theme.spacing[6],
    paddingHorizontal: theme.spacing[4],
  },
  dateSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing[2],
  },
  dateSheetTitle: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
  },
  sheetTitle: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
    paddingHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[2],
  },
  doneLabel: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.accent,
  },
  option: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  optionSelected: {
    backgroundColor: theme.colors.accentSoft,
  },
  optionText: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  optionTextSelected: {
    color: theme.colors.accent,
    fontWeight: theme.font.weights.medium,
  },
  clearOption: {
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[3],
  },
  clearOptionText: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.tertiary,
  },
  clearIconButton: {
    padding: theme.spacing[1],
  },
});
