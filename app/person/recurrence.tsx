import { useNavigation, useRouter } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { DatePickerField } from '@/components/ui/DateFields';
import { Screen } from '@/components/ui/Screen';
import { theme } from '@/constants/theme';
import {
  clearRecurrenceEditSession,
  getRecurrenceEditSession,
} from '@/lib/recurrence-edit-store';
import { todayIsoDate } from '@/lib/utils/dates';
import {
  WEEKDAY_INITIALS,
  WEEKDAY_ORDER,
  defaultRecurrenceRule,
  unitLabel,
  type RecurrenceEndType,
  type RecurrenceFrequency,
  type RecurrenceRule,
} from '@/lib/utils/recurrence';

const FREQUENCY_OPTIONS: RecurrenceFrequency[] = ['daily', 'weekly', 'monthly', 'yearly'];

export default function CustomRecurrenceScreen() {
  const navigation = useNavigation();
  const router = useRouter();
  const sessionRef = useRef(getRecurrenceEditSession());
  const session = sessionRef.current;
  const anchorDate = session?.anchorDate ?? null;

  const initial = session?.rule ?? defaultRecurrenceRule(anchorDate);

  const [frequency, setFrequency] = useState<RecurrenceFrequency>(initial.frequency);
  const [intervalText, setIntervalText] = useState(String(Math.max(1, initial.interval || 1)));
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(
    initial.daysOfWeek ?? defaultRecurrenceRule(anchorDate).daysOfWeek ?? [],
  );
  const [endType, setEndType] = useState<RecurrenceEndType>(initial.endType);
  const [endDate, setEndDate] = useState<string | null>(initial.endDate);
  const [occurrencesText, setOccurrencesText] = useState(
    initial.endOccurrences != null ? String(initial.endOccurrences) : '13',
  );

  const interval = Math.max(1, Math.min(99, Number(intervalText) || 1));

  useEffect(() => {
    if (!session) {
      router.back();
    }
  }, [session, router]);

  function buildRule(): RecurrenceRule {
    let days: number[] | null = null;
    if (frequency === 'weekly') {
      days = daysOfWeek.length > 0 ? [...daysOfWeek].sort((a, b) => a - b) : null;
    }

    let resolvedEndType = endType;
    let resolvedEndDate: string | null = null;
    let resolvedOccurrences: number | null = null;

    if (endType === 'on_date') {
      if (endDate) {
        resolvedEndDate = endDate;
      } else {
        resolvedEndType = 'never';
      }
    } else if (endType === 'after') {
      const count = Math.max(1, Math.min(999, Number(occurrencesText) || 1));
      resolvedOccurrences = count;
    }

    return {
      frequency,
      interval,
      daysOfWeek: days,
      endType: resolvedEndType,
      endDate: resolvedEndDate,
      endOccurrences: resolvedOccurrences,
    };
  }

  function handleDone() {
    session?.onDone(buildRule());
    clearRecurrenceEditSession();
    router.back();
  }

  useLayoutEffect(() => {
    navigation.setOptions({
      title: 'Custom recurrence',
      headerRight: () => (
        <Pressable onPress={handleDone} hitSlop={8} accessibilityRole="button">
          <Text style={styles.doneLabel}>Done</Text>
        </Pressable>
      ),
    });
    // handleDone closes over current state; refresh the option each render.
  });

  function toggleDay(day: number) {
    setDaysOfWeek((current) =>
      current.includes(day) ? current.filter((d) => d !== day) : [...current, day],
    );
  }

  return (
    <Screen edges={['bottom']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Repeats every</Text>
          <View style={styles.repeatsEveryRow}>
            <TextInput
              value={intervalText}
              onChangeText={(text) => setIntervalText(text.replace(/[^0-9]/g, '').slice(0, 2))}
              onBlur={() => setIntervalText(String(interval))}
              keyboardType="number-pad"
              style={styles.intervalInput}
              accessibilityLabel="Repeat interval"
            />
            <View style={styles.unitPills}>
              {FREQUENCY_OPTIONS.map((option) => {
                const active = option === frequency;
                return (
                  <Pressable
                    key={option}
                    onPress={() => setFrequency(option)}
                    style={[styles.unitPill, active && styles.unitPillActive]}>
                    <Text style={[styles.unitPillLabel, active && styles.unitPillLabelActive]}>
                      {unitLabel(option, interval)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {frequency === 'weekly' ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Repeats on</Text>
            <View style={styles.dayRow}>
              {WEEKDAY_ORDER.map((day) => {
                const active = daysOfWeek.includes(day);
                return (
                  <Pressable
                    key={day}
                    onPress={() => toggleDay(day)}
                    style={[styles.dayChip, active && styles.dayChipActive]}
                    accessibilityRole="button"
                    accessibilityLabel={`Toggle ${WEEKDAY_INITIALS[day]}`}>
                    <Text style={[styles.dayChipLabel, active && styles.dayChipLabelActive]}>
                      {WEEKDAY_INITIALS[day]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Ends</Text>

          <Pressable style={styles.endRow} onPress={() => setEndType('never')}>
            <RadioDot selected={endType === 'never'} />
            <Text style={styles.endLabel}>Never</Text>
          </Pressable>

          <Pressable
            style={styles.endRow}
            onPress={() => {
              setEndType('on_date');
              if (!endDate) setEndDate(defaultEndDate(anchorDate));
            }}>
            <RadioDot selected={endType === 'on_date'} />
            <Text style={styles.endLabel}>On</Text>
            <View style={styles.endControl}>
              <DatePickerField
                value={endDate}
                onChange={(iso) => {
                  setEndDate(iso);
                  setEndType('on_date');
                }}
                placeholder="Pick a date"
              />
            </View>
          </Pressable>

          <Pressable style={styles.endRow} onPress={() => setEndType('after')}>
            <RadioDot selected={endType === 'after'} />
            <Text style={styles.endLabel}>After</Text>
            <TextInput
              value={occurrencesText}
              onChangeText={(text) => setOccurrencesText(text.replace(/[^0-9]/g, '').slice(0, 3))}
              onFocus={() => setEndType('after')}
              keyboardType="number-pad"
              style={styles.occurrencesInput}
              accessibilityLabel="Number of occurrences"
            />
            <Text style={styles.endLabel}>
              {Number(occurrencesText) === 1 ? 'occurrence' : 'occurrences'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </Screen>
  );
}

function RadioDot({ selected }: { selected: boolean }) {
  return (
    <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
      {selected ? <View style={styles.radioInner} /> : null}
    </View>
  );
}

function defaultEndDate(anchorDate: string | null): string {
  return anchorDate ?? todayIsoDate();
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: theme.spacing[4],
    gap: theme.spacing[5],
    paddingBottom: theme.spacing[8],
  },
  doneLabel: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.accent,
    paddingHorizontal: theme.spacing[2],
  },
  section: {
    gap: theme.spacing[3],
  },
  sectionLabel: {
    fontSize: theme.font.sizes.caption,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  repeatsEveryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
  },
  intervalInput: {
    width: 56,
    minHeight: 44,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  unitPills: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
  },
  unitPill: {
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 8,
  },
  unitPillActive: {
    backgroundColor: theme.colors.accentSoft,
    borderColor: theme.colors.accent,
  },
  unitPillLabel: {
    fontSize: theme.font.sizes.meta,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.secondary,
  },
  unitPillLabelActive: {
    color: theme.colors.accent,
  },
  dayRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
  },
  dayChip: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayChipActive: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  dayChipLabel: {
    fontSize: theme.font.sizes.body,
    fontWeight: theme.font.weights.medium,
    color: theme.colors.text.secondary,
  },
  dayChipLabelActive: {
    color: theme.colors.onAccent,
  },
  endRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
    minHeight: 44,
  },
  endLabel: {
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  endControl: {
    flex: 1,
  },
  occurrencesInput: {
    width: 56,
    minHeight: 44,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: theme.colors.text.tertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: theme.colors.accent,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.accent,
  },
});
