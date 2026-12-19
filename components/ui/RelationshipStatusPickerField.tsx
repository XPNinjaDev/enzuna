import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme, type PaperPalette } from '@/constants/theme';
import {
  isOtherRelationshipStatus,
  isPresetRelationshipStatus,
  OTHER_RELATIONSHIP_STATUS,
  RELATIONSHIP_STATUS_OPTIONS,
  relationshipStatusLabel,
} from '@/lib/constants/relationship-statuses';
import { useTheme, useThemedStyles } from '@/lib/theme-pack/useTheme';

type RelationshipStatusPickerFieldProps = {
  value: string | null;
  onChange: (status: string | null) => void;
  onCommit?: (status: string | null) => void;
  placeholder?: string;
  style?: object;
};

export function RelationshipStatusPickerField({
  value,
  onChange,
  onCommit,
  placeholder = 'Select relationship status',
  style,
}: RelationshipStatusPickerFieldProps) {
  const { paper } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const [otherSelected, setOtherSelected] = useState(() => isOtherRelationshipStatus(value));
  const skipBlurCommitRef = useRef(false);

  useEffect(() => {
    if (isOtherRelationshipStatus(value)) {
      setOtherSelected(true);
    } else if (isPresetRelationshipStatus(value)) {
      setOtherSelected(false);
    }
  }, [value]);

  const displayValue = relationshipStatusLabel(value);
  const controlLabel = displayValue ?? (otherSelected ? OTHER_RELATIONSHIP_STATUS : null);

  function openPicker() {
    setOpen(true);
  }

  function closePicker() {
    setOpen(false);
  }

  function selectOption(option: string) {
    if (option === OTHER_RELATIONSHIP_STATUS) {
      setOtherSelected(true);
      if (isPresetRelationshipStatus(value)) {
        onChange('');
        onCommit?.('');
      }
    } else {
      skipBlurCommitRef.current = otherSelected;
      setOtherSelected(false);
      onChange(option);
      onCommit?.(option);
    }
    closePicker();
  }

  function clearStatus() {
    skipBlurCommitRef.current = otherSelected;
    setOtherSelected(false);
    onChange(null);
    onCommit?.(null);
    closePicker();
  }

  return (
    <View style={styles.wrapper}>
      <Pressable
        style={[styles.control, style]}
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel="Select relationship status">
        <Text style={[styles.controlText, !controlLabel && styles.placeholder]}>
          {controlLabel ?? placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={paper.text.tertiary} />
      </Pressable>

      {otherSelected ? (
        <TextInput
          value={isPresetRelationshipStatus(value) ? '' : (value ?? '')}
          onChangeText={onChange}
          onBlur={() => {
            if (skipBlurCommitRef.current) {
              skipBlurCommitRef.current = false;
              return;
            }
            onCommit?.(isPresetRelationshipStatus(value) ? '' : (value ?? ''));
          }}
          placeholder="Describe relationship status"
          placeholderTextColor={paper.text.tertiary}
          style={styles.otherInput}
          autoCapitalize="words"
          autoCorrect={false}
        />
      ) : null}

      <BottomSheet visible={open} onClose={closePicker} sheetStyle={styles.sheet}>
            <Text style={styles.sheetTitle}>Relationship status</Text>
            <ScrollView
              style={styles.optionList}
              bounces={false}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator>
              {RELATIONSHIP_STATUS_OPTIONS.map((option) => {
                const isSelected =
                  option === OTHER_RELATIONSHIP_STATUS
                    ? otherSelected || isOtherRelationshipStatus(value)
                    : controlLabel === option;

                return (
                  <Pressable
                    key={option}
                    style={[styles.option, isSelected && styles.optionSelected]}
                    onPress={() => selectOption(option)}>
                    <Text
                      style={[styles.optionText, isSelected && styles.optionTextSelected]}>
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={styles.sheetFooter}>
              <Pressable style={styles.clearOption} onPress={clearStatus}>
                <Text style={styles.clearOptionText}>Clear relationship status</Text>
              </Pressable>
            </View>
      </BottomSheet>
    </View>
  );
}

const createStyles = (paper: PaperPalette) =>
  StyleSheet.create({
    wrapper: {
      gap: theme.spacing[2],
    },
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
    otherInput: {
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
      maxHeight: '75%',
    },
    sheetTitle: {
      flexShrink: 0,
      fontFamily: theme.font.serifSemibold,
      fontSize: 20,
      color: paper.text.primary,
      paddingHorizontal: 22,
      marginBottom: theme.spacing[2],
    },
    optionList: {
      flexGrow: 0,
      flexShrink: 1,
      minHeight: 0,
    },
    sheetFooter: {
      flexShrink: 0,
      borderTopWidth: 1,
      borderTopColor: paper.hairline,
      paddingTop: theme.spacing[3],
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
      paddingHorizontal: 22,
    },
    clearOptionText: {
      fontSize: 13,
      color: paper.text.tertiary,
    },
  });
