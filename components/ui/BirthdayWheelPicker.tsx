import { useEffect, useMemo, useRef } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
} from 'react-native';

import { theme, type PaperPalette } from '@/constants/theme';
import { useThemedStyles } from '@/lib/theme-pack/useTheme';
import { daysInMonth, monthShort } from '@/lib/utils/dates';

const ITEM_HEIGHT = 44;
const VISIBLE_ROWS = 5;
const PICKER_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS;
const WHEEL_PAD = ITEM_HEIGHT * Math.floor(VISIBLE_ROWS / 2);

type BirthdayWheelPickerProps = {
  day: number;
  month: number;
  year: number;
  includeYear: boolean;
  yearMin: number;
  yearMax: number;
  onChange: (value: { day: number; month: number; year: number }) => void;
};

type WheelColumnProps<T> = {
  data: T[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  label: (item: T) => string;
  flex?: number;
};

function clampIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  return Math.max(0, Math.min(index, length - 1));
}

function WheelColumn<T>({ data, selectedIndex, onSelect, label, flex = 1 }: WheelColumnProps<T>) {
  const styles = useThemedStyles(createStyles);
  const listRef = useRef<FlatList<T>>(null);
  const safeIndex = clampIndex(selectedIndex, data.length);

  useEffect(() => {
    if (data.length === 0) return;
    listRef.current?.scrollToOffset({
      offset: safeIndex * ITEM_HEIGHT,
      animated: false,
    });
  }, [safeIndex, data.length]);

  function handleScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const index = clampIndex(
      Math.round(event.nativeEvent.contentOffset.y / ITEM_HEIGHT),
      data.length,
    );
    if (index !== safeIndex) {
      onSelect(index);
    }
  }

  function renderItem({ item, index }: ListRenderItemInfo<T>) {
    const selected = index === safeIndex;
    return (
      <View style={styles.wheelItem}>
        <Text style={[styles.wheelItemText, selected && styles.wheelItemTextSelected]}>
          {label(item)}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.wheelColumn, { flex }]}>
      <FlatList
        ref={listRef}
        style={styles.wheelList}
        data={data}
        keyExtractor={(_, index) => String(index)}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        nestedScrollEnabled
        getItemLayout={(_, index) => ({
          length: ITEM_HEIGHT,
          offset: ITEM_HEIGHT * index,
          index,
        })}
        contentContainerStyle={styles.wheelContent}
        onMomentumScrollEnd={handleScrollEnd}
        onScrollEndDrag={handleScrollEnd}
      />
    </View>
  );
}

export function BirthdayWheelPicker({
  day,
  month,
  year,
  includeYear,
  yearMin,
  yearMax,
  onChange,
}: BirthdayWheelPickerProps) {
  const styles = useThemedStyles(createStyles);
  const leapYear = includeYear ? year : 2000;
  const maxDay = daysInMonth(month, leapYear);
  const safeDay = Math.min(day, maxDay);

  const dayOptions = useMemo(
    () => Array.from({ length: maxDay }, (_, index) => index + 1),
    [maxDay],
  );
  const monthOptions = useMemo(
    () => Array.from({ length: 12 }, (_, index) => index + 1),
    [],
  );
  const yearOptions = useMemo(
    () => Array.from({ length: yearMax - yearMin + 1 }, (_, index) => yearMax - index),
    [yearMin, yearMax],
  );

  const dayIndex = clampIndex(safeDay - 1, dayOptions.length);
  const monthIndex = clampIndex(month - 1, monthOptions.length);
  const yearIndex = clampIndex(yearOptions.indexOf(year), yearOptions.length);

  function update(next: { day?: number; month?: number; year?: number }) {
    const nextMonth = next.month ?? month;
    const nextYear = next.year ?? year;
    const nextLeapYear = includeYear ? nextYear : 2000;
    const nextMaxDay = daysInMonth(nextMonth, nextLeapYear);
    const nextDay = Math.min(next.day ?? safeDay, nextMaxDay);
    onChange({ day: nextDay, month: nextMonth, year: nextYear });
  }

  return (
    <View style={styles.wrap}>
      <View pointerEvents="none" style={styles.selectionOverlay}>
        <View style={styles.selectionBand} />
      </View>
      <View style={styles.columns}>
        <WheelColumn
          data={dayOptions}
          selectedIndex={dayIndex}
          onSelect={(index) => update({ day: dayOptions[index] })}
          label={(value) => String(value)}
        />
        <WheelColumn
          data={monthOptions}
          selectedIndex={monthIndex}
          onSelect={(index) => update({ month: monthOptions[index] })}
          label={(value) => monthShort(value) ?? String(value)}
        />
        {includeYear ? (
          <WheelColumn
            data={yearOptions}
            selectedIndex={yearIndex}
            onSelect={(index) => update({ year: yearOptions[index] })}
            label={(value) => String(value)}
          />
        ) : null}
      </View>
    </View>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    wrap: {
      height: PICKER_HEIGHT,
      justifyContent: 'center',
    },
    columns: {
      flexDirection: 'row',
      height: PICKER_HEIGHT,
      overflow: 'hidden',
    },
    wheelColumn: {
      height: PICKER_HEIGHT,
    },
    wheelList: {
      flex: 1,
    },
    wheelContent: {
      paddingVertical: WHEEL_PAD,
    },
    wheelItem: {
      height: ITEM_HEIGHT,
      alignItems: 'center',
      justifyContent: 'center',
    },
    wheelItemText: {
      fontSize: theme.font.sizes.body,
      color: paper.text.tertiary,
    },
    wheelItemTextSelected: {
      color: paper.text.primary,
      fontWeight: theme.font.weights.semibold,
    },
    selectionOverlay: {
      ...StyleSheet.absoluteFillObject,
      alignItems: 'center',
      justifyContent: 'center',
    },
    selectionBand: {
      width: '100%',
      height: ITEM_HEIGHT,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: paper.border,
    },
  });
