import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { theme } from '@/constants/theme';
import {
  isOtherRelationshipStatus,
  isPresetRelationshipStatus,
  OTHER_RELATIONSHIP_STATUS,
  RELATIONSHIP_STATUS_OPTIONS,
  relationshipStatusLabel,
} from '@/lib/constants/relationship-statuses';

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
        <Ionicons name="chevron-down" size={16} color={theme.colors.text.tertiary} />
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
          placeholderTextColor={theme.colors.text.tertiary}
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

const styles = StyleSheet.create({
  wrapper: {
    gap: theme.spacing[2],
  },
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
  otherInput: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: 10,
    fontSize: theme.font.sizes.body,
    color: theme.colors.text.primary,
  },
  sheet: {
    maxHeight: '75%',
    paddingTop: theme.spacing[4],
  },
  sheetTitle: {
    fontSize: theme.font.sizes.section,
    fontWeight: theme.font.weights.semibold,
    color: theme.colors.text.primary,
    paddingHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[2],
  },
  optionList: {
    flexGrow: 0,
    flexShrink: 1,
  },
  sheetFooter: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: theme.spacing[3],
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
  },
  clearOptionText: {
    fontSize: theme.font.sizes.meta,
    color: theme.colors.text.tertiary,
  },
});
