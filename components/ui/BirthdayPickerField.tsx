import { Ionicons } from '@expo/vector-icons';
import {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { MonthPicker } from '@/components/ui/DateFields';
import { theme } from '@/constants/theme';
import { loadDateTimePicker } from '@/lib/native/datetimepicker';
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

function IosBirthdayPicker({
  day,
  month,
  year,
  onChange,
  placeholder = 'Pick birthday',
  DateTimePicker: Picker,
}: NativeBirthdayPickerProps) {
  const [open, setOpen] = useState(false);
  const [draftDate, setDraftDate] = useState<Date>(defaultDraftDate());
  const [includeYear, setIncludeYear] = useState(false);

  const yearMax = new Date().getFullYear();
  const hasValue = day != null && month != null;
  const displayLabel = hasValue
    ? (formatBirthdayHeader(day, month, year) ?? undefined)
    : undefined;

  const draftParts = partsFromDate(draftDate);
  const maxDay = daysInMonth(
    draftParts.month,
    includeYear ? draftParts.year : 2000,
  );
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

  function handlePickerChange(_event: DateTimePickerEvent, selectedDate?: Date) {
    if (selectedDate) {
      setDraftDate(selectedDate);
    }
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

      <Modal visible={open} transparent animationType="slide" onRequestClose={handleCancel}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.backdrop} onPress={handleCancel} />
          <View style={styles.sheet}>
            <Text style={styles.sheetHeader}>
              {formatBirthdayWheelHeader(
                clampedDay,
                draftParts.month,
                draftParts.year,
                includeYear,
              )}
            </Text>

            <View style={styles.nativePickerWrap}>
              <Picker
                value={draftDate}
                mode="date"
                display="spinner"
                onChange={handlePickerChange}
                minimumDate={minimumBirthdayDate()}
                maximumDate={maximumBirthdayDate(yearMax)}
                themeVariant="light"
                style={styles.nativePicker}
              />
            </View>

            <IncludeYearToggle value={includeYear} onChange={setIncludeYear} />
            <SheetActions hasValue={hasValue} onClear={handleClear} onCancel={handleCancel} onConfirm={handleConfirm} />
          </View>
        </View>
      </Modal>
    </>
  );
}

function applyBirthdayValue(
  date: Date,
  includeYear: boolean,
  onChange: (value: BirthdayPickerValue) => void,
) {
  const parts = partsFromDate(date);
  const leapYear = includeYear ? parts.year : 2000;
  const safeDay = Math.min(parts.day, daysInMonth(parts.month, leapYear));
  onChange({
    day: safeDay,
    month: parts.month,
    year: includeYear ? parts.year : null,
  });
}

function AndroidBirthdayPicker({
  day,
  month,
  year,
  onChange,
  placeholder = 'Pick birthday',
}: BirthdayPickerFieldProps) {
  const yearMax = new Date().getFullYear();
  const hasValue = day != null && month != null;
  const displayLabel = hasValue
    ? (formatBirthdayHeader(day, month, year) ?? undefined)
    : undefined;

  function openPicker() {
    const initial = draftDateFromValue(day, month, year, yearMax);
    DateTimePickerAndroid.open({
      value: initial,
      mode: 'date',
      display: 'spinner',
      design: 'default',
      minimumDate: minimumBirthdayDate(),
      maximumDate: maximumBirthdayDate(yearMax),
      positiveButton: { label: 'OK' },
      negativeButton: { label: 'Cancel' },
      neutralButton: { label: 'Day & month only' },
      onChange: (event, selectedDate) => {
        if (!selectedDate) return;
        if (event.type === 'set') {
          applyBirthdayValue(selectedDate, true, onChange);
        }
        if (event.type === 'neutralButtonPressed') {
          applyBirthdayValue(selectedDate, false, onChange);
        }
      },
    });
  }

  function handleClear() {
    onChange(null);
  }

  return (
    <TriggerRow
      displayLabel={displayLabel}
      placeholder={placeholder}
      hasValue={hasValue}
      onOpen={openPicker}
      onClear={handleClear}
    />
  );
}

function FallbackBirthdayPicker({
  day,
  month,
  year,
  onChange,
  placeholder = 'Pick birthday',
}: BirthdayPickerFieldProps) {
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

      <Modal visible={open} transparent animationType="slide" onRequestClose={handleCancel}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.backdrop} onPress={handleCancel} />
          <View style={styles.sheet}>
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
                style={styles.dayGrid}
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
                    placeholderTextColor={theme.colors.text.tertiary}
                    style={styles.yearInput}
                  />
                </>
              ) : null}
            </View>

            <IncludeYearToggle value={includeYear} onChange={setIncludeYear} />
            <SheetActions hasValue={hasValue} onClear={handleClear} onCancel={handleCancel} onConfirm={handleConfirm} />
          </View>
        </View>
      </Modal>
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
  return (
    <View style={styles.triggerRow}>
      <Pressable
        style={styles.trigger}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel="Pick birthday">
        <Ionicons name="calendar-outline" size={18} color={theme.colors.accent} />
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
          <Ionicons name="close-circle" size={22} color={theme.colors.text.tertiary} />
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
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>Include year</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
        thumbColor={theme.colors.surface}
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

  if (Platform.OS === 'android' && DateTimePickerComponent) {
    return <AndroidBirthdayPicker {...props} />;
  }

  if (Platform.OS === 'ios' && DateTimePickerComponent) {
    return <IosBirthdayPicker {...props} DateTimePicker={DateTimePickerComponent} />;
  }

  return <FallbackBirthdayPicker {...props} />;
}

const styles = StyleSheet.create({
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
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 10,
    minHeight: 44,
  },
  triggerText: {
    flex: 1,
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  placeholder: {
    color: theme.colors.text.tertiary,
  },
  clearIconButton: {
    padding: theme.spacing[1],
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radius['2xl'],
    borderTopRightRadius: theme.radius['2xl'],
    paddingTop: theme.spacing[5],
    paddingBottom: theme.spacing[6],
    paddingHorizontal: theme.spacing[4],
    gap: theme.spacing[4],
  },
  sheetHeader: {
    fontSize: theme.font.sizes.title,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing[1],
  },
  toggleLabel: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  actions: {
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
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.destructive,
  },
  cancelLabel: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.secondary,
  },
  okLabel: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.accent,
  },
  fallbackFields: {
    gap: theme.spacing[2],
  },
  fallbackLabel: {
    fontSize: theme.font.sizes.caption,
    color: theme.colors.text.secondary,
    fontWeight: theme.font.weights.medium,
  },
  dayGrid: {
    maxHeight: 220,
  },
  dayCell: {
    flex: 1,
    margin: 2,
    minWidth: 36,
    height: 36,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.background,
  },
  dayCellSelected: {
    backgroundColor: theme.colors.accentSoft,
  },
  dayCellText: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  dayCellTextSelected: {
    color: theme.colors.accent,
    fontWeight: theme.font.weights.semibold,
  },
  yearInput: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 10,
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
});
