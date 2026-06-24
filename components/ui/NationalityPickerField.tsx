import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  const insets = useSafeAreaInsets();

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
        <Ionicons name="chevron-down" size={16} color={theme.colors.text.tertiary} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={closePicker}>
        <Pressable style={[styles.backdrop, { paddingBottom: keyboardHeight }]} onPress={closePicker}>
          <Pressable
            style={[
              styles.sheet,
              { paddingBottom: theme.spacing[6] + (keyboardHeight > 0 ? 0 : insets.bottom) },
            ]}
            onPress={(event) => event.stopPropagation()}>
            <Text style={styles.sheetTitle}>Nationality</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search nationalities"
              placeholderTextColor={theme.colors.text.tertiary}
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
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  control: {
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
  placeholder: {
    color: theme.colors.text.tertiary,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    flexShrink: 1,
    maxHeight: '75%',
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radius['2xl'],
    borderTopRightRadius: theme.radius['2xl'],
    paddingTop: theme.spacing[4],
    paddingBottom: theme.spacing[6],
  },
  list: {
    flexShrink: 1,
  },
  sheetTitle: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
    paddingHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[2],
  },
  searchInput: {
    marginHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[2],
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 10,
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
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
  emptyState: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[4],
  },
  emptyStateText: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.tertiary,
    textAlign: 'center',
  },
});
