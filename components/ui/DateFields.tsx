import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme, type PaperPalette } from '@/constants/theme';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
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
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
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
        <Ionicons name="chevron-down" size={16} color={paper.text.tertiary} />
      </Pressable>

      <BottomSheet visible={open} onClose={() => setOpen(false)} sheetStyle={styles.sheet}>
        <Text style={styles.sheetTitle}>Month</Text>
        <FlatList
          style={styles.monthList}
          data={MONTH_OPTIONS}
          keyExtractor={(item) => String(item.value)}
          keyboardShouldPersistTaps="handled"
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
      </BottomSheet>
    </>
  );
}

type DatePickerFieldProps = FieldControlProps & {
  value: string | null;
  onChange: (isoDate: string | null) => void;
  placeholder?: string;
  displayLabel?: string;
  onClear?: () => void;
  maximumDate?: Date;
  pill?: boolean;
};

function FallbackDatePickerField({
  value,
  onChange,
  placeholder = 'dd/mm/yyyy',
  onClear,
  style,
  maximumDate,
  pill = false,
}: DatePickerFieldProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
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
    if (iso && (!maximumDate || iso <= dateToIso(maximumDate))) {
      onChange(iso);
    } else {
      setInput(formatIsoDate(value));
    }
  }

  return (
    <View style={[styles.fieldRow, style]}>
      <View style={pill ? styles.pillInputWrap : styles.fallbackWrap}>
        {pill ? (
          <Ionicons name="calendar-outline" size={13} color={paper.text.secondary} />
        ) : null}
        <TextInput
          value={input}
          onChangeText={setInput}
          onBlur={commit}
          placeholder={placeholder}
          placeholderTextColor={paper.text.tertiary}
          style={pill ? styles.pillInput : styles.fallbackInput}
        />
      </View>
      {value && onClear ? (
        <Pressable
          onPress={onClear}
          hitSlop={8}
          style={styles.clearIconButton}
          accessibilityRole="button"
          accessibilityLabel="Clear date">
          <Ionicons name="close-circle" size={20} color={paper.text.tertiary} />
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
  maximumDate,
  pill = false,
}: DatePickerFieldProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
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
        maximumDate={maximumDate}
        pill={pill}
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
        style={pill ? styles.pillControl : styles.control}
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel="Pick date">
        <Ionicons
          name="calendar-outline"
          size={pill ? 13 : 16}
          color={pill ? paper.text.secondary : paper.navy}
        />
        <Text
          style={[
            pill ? styles.pillText : styles.controlText,
            !pill && styles.dateText,
            !value && styles.placeholder,
          ]}>
          {value ? displayLabel || formatPickerDate(value) : placeholder}
        </Text>
        {pill ? (
          <Ionicons name="chevron-down" size={12} color={paper.text.secondary} />
        ) : null}
      </Pressable>

      {value && onClear ? (
        <Pressable
          onPress={onClear}
          hitSlop={8}
          style={styles.clearIconButton}
          accessibilityRole="button"
          accessibilityLabel="Clear date">
          <Ionicons name="close-circle" size={20} color={paper.text.tertiary} />
        </Pressable>
      ) : null}

      {open && Platform.OS === 'android' ? (
        <DateTimePicker
          value={draft}
          mode="date"
          display="calendar"
          maximumDate={maximumDate}
          onChange={handleChange}
        />
      ) : null}

      {open && Platform.OS === 'ios' ? (
        <BottomSheet visible onClose={() => setOpen(false)} sheetStyle={styles.dateSheet}>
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
            maximumDate={maximumDate}
            onChange={handleChange}
            themeVariant="light"
          />
        </BottomSheet>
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

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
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
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 11,
      paddingHorizontal: 12,
      paddingVertical: 9,
      minHeight: 40,
    },
    pillControl: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: theme.radius.full,
      backgroundColor: paper.pillNeutral,
    },
    pillText: {
      fontSize: 12.5,
      fontWeight: theme.font.weights.medium,
      color: paper.text.secondary,
    },
    pillInputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: theme.radius.full,
      backgroundColor: paper.pillNeutral,
    },
    pillInput: {
      fontSize: 12.5,
      fontWeight: theme.font.weights.medium,
      color: paper.text.secondary,
      padding: 0,
      minWidth: 92,
    },
    controlText: {
      flex: 1,
      fontSize: 14.5,
      color: paper.text.primary,
    },
    dateText: {
      marginLeft: 2,
    },
    placeholder: {
      color: paper.text.tertiary,
    },
    fallbackWrap: {
      flex: 1,
    },
    fallbackInput: {
      flex: 1,
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 11,
      paddingHorizontal: 12,
      paddingVertical: 9,
      fontSize: 14.5,
      color: paper.text.primary,
    },
    sheet: {
      maxHeight: '70%',
    },
    dateSheet: {
      paddingHorizontal: 22,
    },
    dateSheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: theme.spacing[2],
    },
    dateSheetTitle: {
      fontFamily: theme.font.serifSemibold,
      fontSize: 20,
      color: paper.text.primary,
    },
    monthList: {
      flexGrow: 0,
      flexShrink: 1,
      minHeight: 0,
    },
    sheetTitle: {
      flexShrink: 0,
      fontFamily: theme.font.serifSemibold,
      fontSize: 20,
      color: paper.text.primary,
      paddingHorizontal: 22,
      marginBottom: theme.spacing[2],
    },
    doneLabel: {
      fontSize: 15,
      fontWeight: theme.font.weights.semibold,
      color: paper.navy,
    },
    option: {
      paddingHorizontal: 22,
      paddingVertical: 13,
      borderBottomWidth: 1,
      borderBottomColor: paper.hairline,
    },
    optionSelected: {
      backgroundColor: paper.accentSoft,
    },
    optionText: {
      fontSize: 15,
      color: paper.text.primary,
    },
    optionTextSelected: {
      color: paper.navy,
      fontWeight: theme.font.weights.semibold,
    },
    clearOption: {
      flexShrink: 0,
      paddingHorizontal: 22,
      paddingTop: theme.spacing[3],
    },
    clearOptionText: {
      fontSize: 13,
      color: paper.text.tertiary,
    },
    clearIconButton: {
      padding: 4,
    },
  });
