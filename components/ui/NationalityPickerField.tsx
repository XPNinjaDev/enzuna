import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomSheet, useKeyboardListMaxHeight } from '@/components/ui/BottomSheet';
import { theme, type PaperPalette } from '@/constants/theme';
import { filterNationalities, NATIONALITIES } from '@/lib/constants/nationalities';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

type NationalityPickerFieldProps = {
  value: string | null;
  onChange: (nationality: string | null) => void;
  placeholder?: string;
  style?: object;
};

export function NationalityPickerField({
  value,
  onChange,
  placeholder = 'Select nationality',
  style,
}: NationalityPickerFieldProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const listMaxHeight = useKeyboardListMaxHeight(open, 1200, 160);

  const options = useMemo(() => {
    const filtered = filterNationalities(query);
    const trimmed = value?.trim();
    const isCustom =
      trimmed &&
      !NATIONALITIES.includes(trimmed as (typeof NATIONALITIES)[number]) &&
      trimmed.toLowerCase().includes(query.trim().toLowerCase());
    if (!isCustom) return filtered;
    return [trimmed, ...filtered.filter((item) => item !== trimmed)];
  }, [query, value]);

  function openPicker() {
    setQuery('');
    setOpen(true);
  }

  function closePicker() {
    setOpen(false);
    setQuery('');
  }

  function selectNationality(nationality: string | null) {
    onChange(nationality);
    closePicker();
  }

  const displayValue = value?.trim() || null;

  return (
    <>
      <Pressable
        style={[styles.control, style]}
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel="Select nationality">
        <Text style={[styles.controlText, !displayValue && styles.placeholder]}>
          {displayValue ?? placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={paper.text.tertiary} />
      </Pressable>

      <BottomSheet
        visible={open}
        onClose={closePicker}
        sheetStyle={styles.sheet}>
            <Text style={styles.sheetTitle}>Nationality</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search nationalities"
              placeholderTextColor={paper.text.tertiary}
              style={styles.searchInput}
              autoCorrect={false}
              autoCapitalize="words"
              clearButtonMode="while-editing"
            />
            <FlatList
              style={[styles.list, { maxHeight: listMaxHeight }]}
              data={options}
              keyExtractor={(item) => item}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Text style={styles.emptyStateText}>No matches</Text>
                </View>
              }
              renderItem={({ item }) => (
                <Pressable
                  style={[styles.option, displayValue === item && styles.optionSelected]}
                  onPress={() => selectNationality(item)}>
                  <Text
                    style={[
                      styles.optionText,
                      displayValue === item && styles.optionTextSelected,
                    ]}>
                    {item}
                  </Text>
                </Pressable>
              )}
            />
            <Pressable style={styles.clearOption} onPress={() => selectNationality(null)}>
              <Text style={styles.clearOptionText}>Clear nationality</Text>
            </Pressable>
      </BottomSheet>
    </>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    control: {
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
    controlText: {
      flex: 1,
      fontSize: 14.5,
      color: paper.text.primary,
    },
    placeholder: {
      color: paper.text.tertiary,
    },
    sheet: {
      flexShrink: 1,
      maxHeight: '75%',
    },
    list: {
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
    searchInput: {
      flexShrink: 0,
      marginHorizontal: 22,
      marginBottom: theme.spacing[2],
      backgroundColor: paper.surface,
      borderWidth: 1,
      borderColor: paper.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 9,
      fontSize: 15,
      color: paper.text.primary,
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
      fontWeight: theme.font.weights.medium,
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
    emptyState: {
      paddingHorizontal: 22,
      paddingVertical: theme.spacing[4],
    },
    emptyStateText: {
      fontSize: 13.5,
      color: paper.text.tertiary,
      textAlign: 'center',
    },
  });
