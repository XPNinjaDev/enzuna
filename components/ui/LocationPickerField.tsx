import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { BottomSheet, useKeyboardListMaxHeight } from '@/components/ui/BottomSheet';
import { theme, type PaperPalette } from '@/constants/theme';
import { trackPlaceSearchUsed } from '@/lib/analytics/events';
import { searchPlaces, type PlaceSuggestion } from '@/lib/places/search';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

const SEARCH_DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 2;

type LocationPickerFieldProps = {
  value: string | null;
  onChange: (location: string | null) => void;
  placeholder?: string;
  style?: object;
};

export function LocationPickerField({
  value,
  onChange,
  placeholder = 'Select location',
  style,
}: LocationPickerFieldProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const searchRequestId = useRef(0);
  const listMaxHeight = useKeyboardListMaxHeight(open, 1200, 170);
  const searchSessionTrackedRef = useRef(false);

  useEffect(() => {
    if (!open) return;

    const trimmed = query.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setResults([]);
      setLoading(false);
      setSearchError(null);
      return;
    }

    setLoading(true);
    setSearchError(null);
    const requestId = ++searchRequestId.current;
    const timer = setTimeout(async () => {
      try {
        const suggestions = await searchPlaces(trimmed);
        if (searchRequestId.current !== requestId) return;
        if (!searchSessionTrackedRef.current) {
          searchSessionTrackedRef.current = true;
          trackPlaceSearchUsed();
        }
        setResults(suggestions);
        setSearchError(null);
      } catch {
        if (searchRequestId.current !== requestId) return;
        setResults([]);
        setSearchError('Connect to the internet to search locations.');
      } finally {
        if (searchRequestId.current === requestId) {
          setLoading(false);
        }
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [open, query]);

  const trimmedQuery = query.trim();
  const showCustomOption =
    trimmedQuery.length >= MIN_QUERY_LENGTH &&
    !loading &&
    !searchError &&
    !results.some((item) => item.label.toLowerCase() === trimmedQuery.toLowerCase());

  const listData = useMemo(() => {
    const items: Array<PlaceSuggestion | { id: string; label: string; custom: true }> = [...results];
    if (showCustomOption) {
      items.unshift({ id: `custom:${trimmedQuery}`, label: trimmedQuery, custom: true });
    }
    return items;
  }, [results, showCustomOption, trimmedQuery]);

  function openPicker() {
    setQuery('');
    setResults([]);
    setLoading(false);
    setSearchError(null);
    searchSessionTrackedRef.current = false;
    setOpen(true);
  }

  function closePicker() {
    searchRequestId.current += 1;
    searchSessionTrackedRef.current = false;
    setOpen(false);
    setQuery('');
    setResults([]);
    setLoading(false);
    setSearchError(null);
  }

  function selectLocation(location: string | null) {
    onChange(location);
    closePicker();
  }

  const displayValue = value?.trim() || null;

  function renderListEmpty() {
    if (trimmedQuery.length < MIN_QUERY_LENGTH) {
      return (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>Start typing to search locations</Text>
        </View>
      );
    }
    if (loading) return null;
    if (searchError) {
      return (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>{searchError}</Text>
        </View>
      );
    }
    if (showCustomOption) return null;
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyStateText}>No matches</Text>
      </View>
    );
  }

  return (
    <>
      <Pressable
        style={[styles.control, style]}
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel="Select current location">
        <Text style={[styles.controlText, !displayValue && styles.placeholder]}>
          {displayValue ?? placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={paper.text.tertiary} />
      </Pressable>

      <BottomSheet
        visible={open}
        onClose={closePicker}
        sheetStyle={styles.sheet}>
            <Text style={styles.sheetTitle}>Current location</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search villages, towns, cities, countries"
              placeholderTextColor={paper.text.tertiary}
              style={styles.searchInput}
              autoCorrect={false}
              autoCapitalize="words"
              clearButtonMode="while-editing"
              autoFocus
            />
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={paper.navy} />
              </View>
            ) : null}
            <FlatList
              style={[styles.list, { maxHeight: listMaxHeight }]}
              data={listData}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              ListEmptyComponent={renderListEmpty()}
              renderItem={({ item }) => {
                const isCustom = 'custom' in item && item.custom;
                const label = item.label;
                return (
                  <Pressable
                    style={[styles.option, displayValue === label && styles.optionSelected]}
                    onPress={() => selectLocation(label)}>
                    {isCustom ? (
                      <Text style={styles.customOptionText}>Use "{label}"</Text>
                    ) : (
                      <Text
                        style={[
                          styles.optionText,
                          displayValue === label && styles.optionTextSelected,
                        ]}>
                        {label}
                      </Text>
                    )}
                  </Pressable>
                );
              }}
            />
            <Pressable style={styles.clearOption} onPress={() => selectLocation(null)}>
              <Text style={styles.clearOptionText}>Clear location</Text>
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
    loadingRow: {
      flexShrink: 0,
      paddingVertical: theme.spacing[3],
      alignItems: 'center',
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
    customOptionText: {
      fontSize: 15,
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
