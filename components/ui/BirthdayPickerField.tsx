import { Ionicons } from '@expo/vector-icons';
import type { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { BottomSheet, useKeyboardListMaxHeight } from '@/components/ui/BottomSheet';
import { BirthdayWheelPicker } from '@/components/ui/BirthdayWheelPicker';
import { MonthPicker } from '@/components/ui/DateFields';
import { theme, type PaperPalette } from '@/constants/theme';
import { loadDateTimePicker } from '@/lib/native/datetimepicker';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';
import {
  birthdayToDate,
  daysInMonth,
  formatBirthdayHeader,
  formatBirthdayWheelHeader,
  partsFromDate,
} from '@/lib/utils/dates';

const YEAR_MIN = 1920;

export type BirthdayPickerValue = {
  day: number;
  month: number;
  year: number | null;
};

type BirthdayPickerFieldProps = {
  day: number | null;
  month: number | null;
  year: number | null;
  onChange: (value: BirthdayPickerValue | null) => void;
  placeholder?: string;
};

function defaultDraftDate(): Date {
  const now = new Date();
  return birthdayToDate(now.getDate(), now.getMonth() + 1, now.getFullYear());
}

function draftDateFromValue(
  day: number | null,
  month: number | null,
  year: number | null,
  yearMax: number,
): Date {
  if (day != null && month != null) {
    return birthdayToDate(day, month, year ?? yearMax);
  }
  return defaultDraftDate();
}

function minimumBirthdayDate(): Date {
  return birthdayToDate(1, 1, YEAR_MIN);
}

function maximumBirthdayDate(yearMax: number): Date {
  return birthdayToDate(31, 12, yearMax);
}

type NativeBirthdayPickerProps = BirthdayPickerFieldProps & {
  DateTimePicker: NonNullable<ReturnType<typeof loadDateTimePicker>>;
};

function NativeBirthdayPicker({
  day,
  month,
  year,
  onChange,
  placeholder = 'Pick birthday',
  DateTimePicker: Picker,
}: NativeBirthdayPickerProps) {
  const styles = useThemedStyles(createStyles);
  const isAndroid = Platform.OS === 'android';
  const [open, setOpen] = useState(false);
  const [draftDate, setDraftDate] = useState<Date>(defaultDraftDate());
  const [includeYear, setIncludeYear] = useState(false);

  const yearMax = new Date().getFullYear();
  const hasValue = day != null && month != null;
  const displayLabel = hasValue
    ? (formatBirthdayHeader(day, month, year) ?? undefined)
    : undefined;

  const draftParts = partsFromDate(draftDate);
  const leapYear = includeYear ? draftParts.year : 2000;
  const maxDay = daysInMonth(draftParts.month, leapYear);
  const clampedDay = Math.min(draftParts.day, maxDay);

  function openPicker() {
    setDraftDate(draftDateFromValue(day, month, year, yearMax));
    setIncludeYear(year != null);
    setOpen(true);
  }

  function handleCancel() {
    setOpen(false);
  }

  function handleConfirm() {
    const parts = partsFromDate(draftDate);
    const safeDay = Math.min(parts.day, daysInMonth(parts.month, includeYear ? parts.year : 2000));
    onChange({
      day: safeDay,
      month: parts.month,
      year: includeYear ? parts.year : null,
    });
    setOpen(false);
  }

  function handleClear() {
    onChange(null);
    setOpen(false);
  }

  function handleIosPickerChange(_event: DateTimePickerEvent, selectedDate?: Date) {
    if (selectedDate) {
      setDraftDate(selectedDate);
    }
  }

  function handleWheelChange(value: { day: number; month: number; year: number }) {
    setDraftDate(birthdayToDate(value.day, value.month, value.year));
  }

  return (
    <>
      <TriggerRow
        displayLabel={displayLabel}
        placeholder={placeholder}
        hasValue={hasValue}
        onOpen={openPicker}
        onClear={handleClear}
      />

      <BottomSheet
        visible={open}
        onClose={handleCancel}
        animationType="slide"
        sheetStyle={styles.sheet}>
        <Text style={styles.sheetHeader}>
          {formatBirthdayWheelHeader(
            clampedDay,
            draftParts.month,
            draftParts.year,
            includeYear,
          )}
        </Text>

        {isAndroid ? (
          <BirthdayWheelPicker
            day={clampedDay}
            month={draftParts.month}
            year={draftParts.year}
            includeYear={includeYear}
            yearMin={YEAR_MIN}
            yearMax={yearMax}
            onChange={handleWheelChange}
          />
        ) : (
          <View style={styles.nativePickerWrap}>
            <Picker
              value={draftDate}
              mode="date"
              display="spinner"
              onChange={handleIosPickerChange}
              minimumDate={minimumBirthdayDate()}
              maximumDate={maximumBirthdayDate(yearMax)}
              themeVariant="light"
              style={styles.nativePicker}
            />
          </View>
        )}

        <IncludeYearToggle value={includeYear} onChange={setIncludeYear} />
        <SheetActions
          hasValue={hasValue}
          onClear={handleClear}
          onCancel={handleCancel}
          onConfirm={handleConfirm}
        />
      </BottomSheet>
    </>
  );
}

function FallbackBirthdayPicker({
  day,
  month,
  year,
  onChange,
  placeholder = 'Pick birthday',
}: BirthdayPickerFieldProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const [draftMonth, setDraftMonth] = useState<number | null>(null);
  const [draftDay, setDraftDay] = useState('');
  const [draftYear, setDraftYear] = useState('');
  const [includeYear, setIncludeYear] = useState(false);

  const yearMax = new Date().getFullYear();
  const hasValue = day != null && month != null;
  const displayLabel = hasValue
    ? (formatBirthdayHeader(day, month, year) ?? undefined)
    : undefined;

  const parsedYear = includeYear ? Number.parseInt(draftYear, 10) : yearMax;
  const leapYear = includeYear && Number.isFinite(parsedYear) ? parsedYear : 2000;
  const maxDay = draftMonth ? daysInMonth(draftMonth, leapYear) : 31;

  const dayOptions = useMemo(
    () =>
      Array.from({ length: maxDay }, (_, index) => ({
        value: index + 1,
        label: String(index + 1).padStart(2, '0'),
      })),
    [maxDay],
  );

  function openPicker() {
    if (hasValue && day != null && month != null) {
      setDraftMonth(month);
      setDraftDay(String(day));
      setDraftYear(year != null ? String(year) : String(yearMax));
      setIncludeYear(year != null);
    } else {
      const now = defaultDraftDate();
      const parts = partsFromDate(now);
      setDraftMonth(parts.month);
      setDraftDay(String(parts.day));
      setDraftYear(String(parts.year));
      setIncludeYear(false);
    }
    setOpen(true);
  }

  function handleCancel() {
    setOpen(false);
  }

  function handleConfirm() {
    const nextDay = Number.parseInt(draftDay, 10);
    if (!draftMonth || !Number.isFinite(nextDay) || nextDay < 1 || nextDay > maxDay) {
      return;
    }

    let nextYear: number | null = null;
    if (includeYear) {
      const parsed = Number.parseInt(draftYear, 10);
      if (!Number.isFinite(parsed) || parsed < YEAR_MIN || parsed > yearMax) {
        return;
      }
      nextYear = parsed;
    }

    onChange({
      day: nextDay,
      month: draftMonth,
      year: nextYear,
    });
    setOpen(false);
  }

  function handleClear() {
    onChange(null);
    setOpen(false);
  }

  const dayMaxHeight = useKeyboardListMaxHeight(open, 220, includeYear ? 340 : 270);
  const draftMonthLabel = draftMonth ?? 0;
  const draftDayNumber = Number.parseInt(draftDay, 10);
  const draftYearNumber = Number.parseInt(draftYear, 10);

  return (
    <>
      <TriggerRow
        displayLabel={displayLabel}
        placeholder={placeholder}
        hasValue={hasValue}
        onOpen={openPicker}
        onClear={handleClear}
      />

      <BottomSheet
        visible={open}
        onClose={handleCancel}
        animationType="slide"
        sheetStyle={styles.sheet}>
        <Text style={styles.sheetHeader}>
          {draftMonth
            ? formatBirthdayWheelHeader(
                Number.isFinite(draftDayNumber) ? draftDayNumber : 1,
                draftMonthLabel,
                Number.isFinite(draftYearNumber) ? draftYearNumber : yearMax,
                includeYear,
              )
            : 'Pick birthday'}
        </Text>

        <View style={styles.fallbackFields}>
          <Text style={styles.fallbackLabel}>Month</Text>
          <MonthPicker value={draftMonth} onChange={setDraftMonth} />
          <Text style={styles.fallbackLabel}>Day</Text>
          <FlatList
            data={dayOptions}
            keyExtractor={(item) => String(item.value)}
            numColumns={7}
            style={[styles.dayGrid, { maxHeight: dayMaxHeight }]}
            renderItem={({ item }) => {
              const selected = draftDay === String(item.value);
              return (
                <Pressable
                  style={[styles.dayCell, selected && styles.dayCellSelected]}
                  onPress={() => setDraftDay(String(item.value))}>
                  <Text style={[styles.dayCellText, selected && styles.dayCellTextSelected]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            }}
          />
          {includeYear ? (
            <>
              <Text style={styles.fallbackLabel}>Year</Text>
              <TextInput
                value={draftYear}
                onChangeText={setDraftYear}
                keyboardType="number-pad"
                placeholder={`${YEAR_MIN}–${yearMax}`}
                placeholderTextColor={paper.text.tertiary}
                style={styles.yearInput}
              />
            </>
          ) : null}
        </View>

        <IncludeYearToggle value={includeYear} onChange={setIncludeYear} />
        <SheetActions
          hasValue={hasValue}
          onClear={handleClear}
          onCancel={handleCancel}
          onConfirm={handleConfirm}
        />
      </BottomSheet>
    </>
  );
}

function TriggerRow({
  displayLabel,
  placeholder,
  hasValue,
  onOpen,
  onClear,
}: {
  displayLabel?: string;
  placeholder: string;
  hasValue: boolean;
  onOpen: () => void;
  onClear: () => void;
}) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.triggerRow}>
      <Pressable
        style={styles.trigger}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel="Pick birthday">
        <Ionicons name="calendar-outline" size={16} color={paper.navy} />
        <Text style={[styles.triggerText, !displayLabel && styles.placeholder]}>
          {displayLabel ?? placeholder}
        </Text>
      </Pressable>

      {hasValue ? (
        <Pressable
          onPress={onClear}
          hitSlop={8}
          style={styles.clearIconButton}
          accessibilityRole="button"
          accessibilityLabel="Clear birthday">
          <Ionicons name="close-circle" size={20} color={paper.text.tertiary} />
        </Pressable>
      ) : null}
    </View>
  );
}

function IncludeYearToggle({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>Include year</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: paper.border, true: paper.navy }}
        thumbColor={paper.surface}
      />
    </View>
  );
}

function SheetActions({
  hasValue,
  onClear,
  onCancel,
  onConfirm,
}: {
  hasValue: boolean;
  onClear: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.actions}>
      {hasValue ? (
        <Pressable onPress={onClear} style={styles.actionButton}>
          <Text style={styles.clearActionLabel}>Clear</Text>
        </Pressable>
      ) : (
        <View style={styles.actionSpacer} />
      )}
      <View style={styles.actionsRight}>
        <Pressable onPress={onCancel} style={styles.actionButton}>
          <Text style={styles.cancelLabel}>Cancel</Text>
        </Pressable>
        <Pressable onPress={onConfirm} style={styles.actionButton}>
          <Text style={styles.okLabel}>OK</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function BirthdayPickerField(props: BirthdayPickerFieldProps) {
  const DateTimePickerComponent = useMemo(() => loadDateTimePicker(), []);

  if (DateTimePickerComponent && (Platform.OS === 'ios' || Platform.OS === 'android')) {
    return <NativeBirthdayPicker {...props} DateTimePicker={DateTimePickerComponent} />;
  }

  return <FallbackBirthdayPicker {...props} />;
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    triggerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
    },
    trigger: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[2],
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 11,
      paddingHorizontal: 12,
      paddingVertical: 9,
      minHeight: 40,
    },
    triggerText: {
      flex: 1,
      fontSize: 14.5,
      color: paper.text.primary,
    },
    placeholder: {
      color: paper.text.tertiary,
    },
    clearIconButton: {
      padding: 4,
    },
    sheet: {
      paddingHorizontal: 22,
      gap: theme.spacing[4],
    },
    sheetHeader: {
      flexShrink: 0,
      fontFamily: theme.font.serifSemibold,
      fontSize: 22,
      color: paper.text.primary,
    },
    nativePickerWrap: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 216,
    },
    nativePicker: {
      width: '100%',
      height: 216,
    },
    toggleRow: {
      flexShrink: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: theme.spacing[1],
    },
    toggleLabel: {
      fontSize: 15,
      color: paper.text.primary,
    },
    actions: {
      flexShrink: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    actionSpacer: {
      flex: 1,
    },
    actionsRight: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: theme.spacing[4],
    },
    actionButton: {
      paddingVertical: theme.spacing[2],
      paddingHorizontal: theme.spacing[2],
    },
    clearActionLabel: {
      fontSize: 15,
      fontWeight: theme.font.weights.medium,
      color: paper.clay,
    },
    cancelLabel: {
      fontSize: 15,
      fontWeight: theme.font.weights.medium,
      color: paper.text.secondary,
    },
    okLabel: {
      fontSize: 15,
      fontWeight: theme.font.weights.semibold,
      color: paper.navy,
    },
    fallbackFields: {
      flexShrink: 1,
      minHeight: 0,
      gap: theme.spacing[2],
    },
    fallbackLabel: {
      fontSize: 12,
      color: paper.text.secondary,
      fontWeight: theme.font.weights.medium,
    },
    dayGrid: {
      flexGrow: 0,
      flexShrink: 1,
      maxHeight: 220,
      minHeight: 0,
    },
    dayCell: {
      flex: 1,
      margin: 2,
      minWidth: 36,
      height: 36,
      borderRadius: theme.radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: paper.surface,
    },
    dayCellSelected: {
      backgroundColor: paper.accentSoft,
    },
    dayCellText: {
      fontSize: 14,
      color: paper.text.primary,
    },
    dayCellTextSelected: {
      color: paper.navy,
      fontWeight: theme.font.weights.semibold,
    },
    yearInput: {
      flexShrink: 0,
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 11,
      paddingHorizontal: 12,
      paddingVertical: 9,
      fontSize: 15,
      color: paper.text.primary,
    },
  });
