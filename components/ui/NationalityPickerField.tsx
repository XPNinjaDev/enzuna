import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme } from '@/constants/theme';
import { filterNationalities, NATIONALITIES } from '@/lib/constants/nationalities';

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
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!open) return;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [open]);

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
    setKeyboardHeight(0);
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
        <Ionicons name="chevron-down" size={16} color={theme.paper.text.tertiary} />
      </Pressable>

      <BottomSheet
        visible={open}
        onClose={closePicker}
        keyboardHeight={keyboardHeight}
        sheetStyle={styles.sheet}>
            <Text style={styles.sheetTitle}>Nationality</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search nationalities"
              placeholderTextColor={theme.paper.text.tertiary}
              style={styles.searchInput}
              autoCorrect={false}
              autoCapitalize="words"
              clearButtonMode="while-editing"
            />
            <FlatList
              style={styles.list}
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

const styles = StyleSheet.create({
  control: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing[2],
    backgroundColor: theme.paper.surface,
    borderWidth: 1,
    borderColor: theme.paper.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    minHeight: 40,
  },
  controlText: {
    flex: 1,
    fontSize: 14.5,
    color: theme.paper.text.primary,
  },
  placeholder: {
    color: theme.paper.text.tertiary,
  },
  sheet: {
    flexShrink: 1,
    maxHeight: '75%',
  },
  list: {
    flexShrink: 1,
  },
  sheetTitle: {
    fontFamily: theme.font.serifSemibold,
    fontSize: 20,
    color: theme.paper.text.primary,
    paddingHorizontal: 22,
    marginBottom: theme.spacing[2],
  },
  searchInput: {
    marginHorizontal: 22,
    marginBottom: theme.spacing[2],
    backgroundColor: theme.paper.surface,
    borderWidth: 1,
    borderColor: theme.paper.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 15,
    color: theme.paper.text.primary,
  },
  option: {
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: theme.paper.hairline,
  },
  optionSelected: {
    backgroundColor: theme.paper.accentSoft,
  },
  optionText: {
    fontSize: 15,
    color: theme.paper.text.primary,
  },
  optionTextSelected: {
    color: theme.paper.navy,
    fontWeight: theme.font.weights.medium,
  },
  clearOption: {
    paddingHorizontal: 22,
    paddingTop: theme.spacing[3],
  },
  clearOptionText: {
    fontSize: 13,
    color: theme.paper.text.tertiary,
  },
  emptyState: {
    paddingHorizontal: 22,
    paddingVertical: theme.spacing[4],
  },
  emptyStateText: {
    fontSize: 13.5,
    color: theme.paper.text.tertiary,
    textAlign: 'center',
  },
});
