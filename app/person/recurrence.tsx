import { useNavigation, useRouter } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { DatePickerField } from '@/components/ui/DateFields';
import { Screen } from '@/components/ui/Screen';
import { theme, type PaperPalette, type PaperTextStyles } from '@/constants/theme';
import {
  clearRecurrenceEditSession,
  getRecurrenceEditSession,
} from '@/lib/recurrence-edit-store';
import { useThemedStyles } from '@/lib/theme-pack/useTheme';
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
  const styles = useThemedStyles(createStyles);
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
          <View style={styles.card}>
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
        </View>

        {frequency === 'weekly' ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Repeats on</Text>
            <View style={styles.card}>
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
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Ends</Text>
          <View style={styles.card}>
            <Pressable style={styles.endRow} onPress={() => setEndType('never')}>
              <RadioDot selected={endType === 'never'} />
              <Text style={styles.endLabel}>Never</Text>
            </Pressable>

            <View style={styles.divider} />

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

            <View style={styles.divider} />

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
        </View>
      </ScrollView>
    </Screen>
  );
}

function RadioDot({ selected }: { selected: boolean }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
      {selected ? <View style={styles.radioInner} /> : null}
    </View>
  );
}

function defaultEndDate(anchorDate: string | null): string {
  return anchorDate ?? todayIsoDate();
}

const createStyles = (paper: PaperPalette, paperText: PaperTextStyles) =>
  StyleSheet.create({
    screen: {
      flex: 1,
    },
    content: {
      paddingHorizontal: theme.spacing[5],
      paddingTop: theme.spacing[3],
      gap: 18,
      paddingBottom: theme.spacing[8],
    },
    doneLabel: {
      fontSize: 15,
      fontWeight: theme.font.weights.semibold,
      color: paper.navy,
      paddingHorizontal: theme.spacing[2],
    },
    section: {
      gap: 8,
    },
    sectionLabel: {
      ...paperText.eyebrow,
      paddingHorizontal: 4,
    },
    card: {
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: theme.radius.xl,
      padding: 14,
    },
    divider: {
      height: 1,
      backgroundColor: paper.hairline,
      marginVertical: 8,
    },
    repeatsEveryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
    },
    intervalInput: {
      width: 54,
      minHeight: 42,
      textAlign: 'center',
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 11,
      backgroundColor: paper.surfaceWarm,
      fontSize: 15,
      color: paper.text.primary,
    },
    unitPills: {
      flex: 1,
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    unitPill: {
      borderRadius: theme.radius.full,
      borderWidth: 1,
      borderColor: paper.border,
      backgroundColor: paper.surfaceWarm,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    unitPillActive: {
      backgroundColor: paper.navy,
      borderColor: paper.navy,
    },
    unitPillLabel: {
      fontSize: 13,
      fontWeight: theme.font.weights.medium,
      color: paper.text.secondary,
    },
    unitPillLabelActive: {
      color: paper.onAccent,
    },
    dayRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    dayChip: {
      width: 38,
      height: 38,
      borderRadius: theme.radius.full,
      borderWidth: 1,
      borderColor: paper.border,
      backgroundColor: paper.surfaceWarm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayChipActive: {
      backgroundColor: paper.navy,
      borderColor: paper.navy,
    },
    dayChipLabel: {
      fontSize: 14,
      fontWeight: theme.font.weights.medium,
      color: paper.text.secondary,
    },
    dayChipLabelActive: {
      color: paper.onAccent,
    },
    endRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing[3],
      minHeight: 42,
    },
    endLabel: {
      fontSize: 15,
      color: paper.text.primary,
    },
    endControl: {
      flex: 1,
    },
    occurrencesInput: {
      width: 54,
      minHeight: 40,
      textAlign: 'center',
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 11,
      backgroundColor: paper.surfaceWarm,
      fontSize: 15,
      color: paper.text.primary,
    },
    radioOuter: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 1.75,
      borderColor: paper.text.tertiary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioOuterSelected: {
      borderColor: paper.navy,
    },
    radioInner: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: paper.navy,
    },
  });
